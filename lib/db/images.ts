// Team logos and player photos (FR-7, AC-7, SR-13 device side).
// Accept only PNG / JPEG / WebP, checked by magic bytes; crop to a centre
// square, resize to at most 512x512 and store as WebP (JPEG fallback) <= 300 KB.

export const MAX_INPUT_BYTES = 10 * 1024 * 1024;
export const MAX_OUTPUT_BYTES = 300 * 1024;
export const MAX_SIDE = 512;
const QUALITIES = [0.85, 0.75, 0.65, 0.5];

export type ImageType = 'png' | 'jpeg' | 'webp';
export type OutputMime = 'image/webp' | 'image/jpeg';

export class ImageRejectedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ImageRejectedError';
  }
}

const startsWith = (b: Uint8Array, sig: number[], at = 0) =>
  b.length >= at + sig.length && sig.every((v, i) => b[at + i] === v);

/** Identify PNG, JPEG or WebP from the first bytes. Anything else is null. */
export function detectImageType(bytes: Uint8Array): ImageType | null {
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'png';
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return 'jpeg';
  // "RIFF" <size> "WEBP"
  if (startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) && startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8)) {
    return 'webp';
  }
  return null;
}

/** Throws ImageRejectedError unless the file is a PNG/JPEG/WebP of at most 10 MB. */
export async function validateImageFile(file: Blob): Promise<ImageType> {
  if (file.size > MAX_INPUT_BYTES) {
    throw new ImageRejectedError('This image is larger than 10 MB. Please choose a smaller file.');
  }
  const head = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const type = detectImageType(head);
  if (!type) {
    throw new ImageRejectedError('Only PNG, JPEG or WebP images are allowed.');
  }
  return type;
}

export interface SquareFit {
  /** Centre-square source rectangle in the original image. */
  sx: number;
  sy: number;
  side: number;
  /** Output width and height (square, never larger than the source). */
  size: number;
}

/** Centre-crop square of a width x height image, scaled down to at most `max`. */
export function fitSquare(width: number, height: number, max = MAX_SIDE): SquareFit {
  if (!(width > 0 && height > 0)) {
    throw new ImageRejectedError('This image has no size and cannot be used.');
  }
  const side = Math.min(width, height);
  return {
    sx: Math.floor((width - side) / 2),
    sy: Math.floor((height - side) / 2),
    side,
    size: Math.min(side, max),
  };
}

/** Encodes the drawn square at a mime/quality. Returns null when the browser cannot. */
export type Encode = (mime: OutputMime, quality: number) => Promise<Blob | null>;

export interface ImageDeps {
  decode: (file: Blob) => Promise<{ source: CanvasImageSource; width: number; height: number; close?: () => void }>;
  /** Draws the centre square once and returns an encoder for it. */
  render: (source: CanvasImageSource, fit: SquareFit) => Encode;
}

const browserDeps: ImageDeps = {
  async decode(file) {
    const bmp = await createImageBitmap(file);
    return { source: bmp, width: bmp.width, height: bmp.height, close: () => bmp.close() };
  },
  render(source, fit) {
    const { sx, sy, side, size } = fit;
    if (typeof OffscreenCanvas !== 'undefined') {
      const canvas = new OffscreenCanvas(size, size);
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new ImageRejectedError('This browser cannot resize images.');
      ctx.drawImage(source, sx, sy, side, side, 0, 0, size, size);
      return async (mime, quality) => {
        try {
          return await canvas.convertToBlob({ type: mime, quality });
        } catch {
          return null;
        }
      };
    }
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new ImageRejectedError('This browser cannot resize images.');
    ctx.drawImage(source, sx, sy, side, side, 0, 0, size, size);
    return (mime, quality) => new Promise((resolve) => canvas.toBlob(resolve, mime, quality));
  },
};

export interface ProcessedImage {
  blob: Blob;
  mime: OutputMime;
  width: number;
  height: number;
}

/**
 * Validate, centre-crop, resize and encode an image for storage.
 * Tries WebP at falling quality; if WebP encoding is not supported (null or a
 * different type comes back) uses JPEG instead. Throws if nothing fits 300 KB.
 */
export async function processImage(file: Blob, deps: ImageDeps = browserDeps): Promise<ProcessedImage> {
  await validateImageFile(file);
  let decoded: Awaited<ReturnType<ImageDeps['decode']>>;
  try {
    decoded = await deps.decode(file);
  } catch {
    throw new ImageRejectedError('This image could not be read. It may be damaged.');
  }
  try {
    const fit = fitSquare(decoded.width, decoded.height);
    const encode = deps.render(decoded.source, fit);
    let mime: OutputMime = 'image/webp';
    for (const quality of QUALITIES) {
      let blob = await encode(mime, quality);
      if (mime === 'image/webp' && (!blob || blob.type !== 'image/webp')) {
        mime = 'image/jpeg';
        blob = await encode(mime, quality);
      }
      if (!blob || blob.type !== mime) {
        throw new ImageRejectedError('This browser cannot save images.');
      }
      if (blob.size <= MAX_OUTPUT_BYTES) {
        return { blob, mime, width: fit.size, height: fit.size };
      }
    }
    throw new ImageRejectedError('This image cannot be made smaller than 300 KB. Please choose a simpler image.');
  } finally {
    decoded.close?.();
  }
}
