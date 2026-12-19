import { describe, expect, it } from 'vitest';
import {
  detectImageType,
  fitSquare,
  ImageRejectedError,
  processImage,
  validateImageFile,
  type Encode,
  type ImageDeps,
  type OutputMime,
} from './images';

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0];
const JPEG = [0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46, 0, 1];
const WEBP = [0x52, 0x49, 0x46, 0x46, 0x24, 0, 0, 0, 0x57, 0x45, 0x42, 0x50];
const GIF = [...'GIF89a'].map((c) => c.charCodeAt(0));
const SVG = [...'<svg xmlns="http://www.w3.org/2000/svg">'].map((c) => c.charCodeAt(0));
const PDF = [...'%PDF-1.7'].map((c) => c.charCodeAt(0));

const bytes = (b: number[]) => new Uint8Array(b);
const file = (b: number[], name = 'x.jpg', type = 'image/jpeg') => new File([bytes(b)], name, { type });

/** Fake decoder + encoder: blob size comes from `sizeFor`, WebP optional. */
function fakeDeps(width: number, height: number, sizeFor: (mime: OutputMime, q: number) => number, webp = true) {
  const calls: Array<[OutputMime, number]> = [];
  let renderedSize = 0;
  const deps: ImageDeps = {
    decode: async () => ({ source: {} as CanvasImageSource, width, height }),
    render: (_src, fit) => {
      renderedSize = fit.size;
      const encode: Encode = async (mime, q) => {
        calls.push([mime, q]);
        const outType = mime === 'image/webp' && !webp ? 'image/png' : mime;
        return new Blob([new Uint8Array(sizeFor(mime, q))], { type: outType });
      };
      return encode;
    },
  };
  return { deps, calls, rendered: () => renderedSize };
}

describe('detectImageType', () => {
  it('detects PNG, JPEG and WebP and returns null for GIF, SVG and PDF', () => {
    expect(detectImageType(bytes(PNG))).toBe('png');
    expect(detectImageType(bytes(JPEG))).toBe('jpeg');
    expect(detectImageType(bytes(WEBP))).toBe('webp');
    expect(detectImageType(bytes(GIF))).toBeNull();
    expect(detectImageType(bytes(SVG))).toBeNull();
    expect(detectImageType(bytes(PDF))).toBeNull();
  });
});

describe('validateImageFile', () => {
  it('rejects GIF, SVG and PDF even with an image name and MIME, and files over 10 MB', async () => {
    await expect(validateImageFile(file(GIF, 'a.png', 'image/png'))).rejects.toThrow(ImageRejectedError);
    await expect(validateImageFile(file(SVG, 'a.jpg', 'image/jpeg'))).rejects.toThrow(/PNG, JPEG or WebP/);
    await expect(validateImageFile(file(PDF, 'a.webp', 'image/webp'))).rejects.toThrow(ImageRejectedError);
    const big = new File([bytes(JPEG), new Uint8Array(11 * 1024 * 1024)], 'big.jpg', { type: 'image/jpeg' });
    await expect(validateImageFile(big)).rejects.toThrow(/10 MB/);
    await expect(validateImageFile(file(JPEG))).resolves.toBe('jpeg');
  });
});

describe('fitSquare', () => {
  it('centre-crops and scales down to 512, and never upscales', () => {
    expect(fitSquare(4000, 3000)).toEqual({ sx: 500, sy: 0, side: 3000, size: 512 });
    expect(fitSquare(300, 200)).toEqual({ sx: 50, sy: 0, side: 200, size: 200 });
  });
});

describe('processImage', () => {
  it('returns a WebP of at most 512x512 and 300 KB', async () => {
    const f = fakeDeps(4000, 3000, () => 100 * 1024);
    const out = await processImage(file(JPEG), f.deps);
    expect(out).toMatchObject({ mime: 'image/webp', width: 512, height: 512 });
    expect(out.blob.size).toBeLessThanOrEqual(300 * 1024);
    expect(f.rendered()).toBe(512);
  });

  it('steps quality down when the first encode is too large', async () => {
    const f = fakeDeps(4000, 3000, (_m, q) => (q > 0.8 ? 400 * 1024 : 200 * 1024));
    const out = await processImage(file(JPEG), f.deps);
    expect(f.calls).toEqual([
      ['image/webp', 0.85],
      ['image/webp', 0.75],
    ]);
    expect(out.blob.size).toBe(200 * 1024);
  });

  it('falls back to JPEG when WebP encoding is unsupported', async () => {
    const f = fakeDeps(800, 600, () => 50 * 1024, false);
    const out = await processImage(file(PNG, 'a.png', 'image/png'), f.deps);
    expect(out.mime).toBe('image/jpeg');
    expect(out.blob.type).toBe('image/jpeg');
  });

  it('throws when nothing fits under 300 KB', async () => {
    const f = fakeDeps(4000, 3000, () => 301 * 1024);
    await expect(processImage(file(JPEG), f.deps)).rejects.toThrow(/300 KB/);
  });
});
