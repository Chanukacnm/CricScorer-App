'use client';

import { useEffect, useId, useState } from 'react';
import { getDb } from '@/lib/db/schema';
import { ImageRejectedError, processImage, validateImageFile } from '@/lib/db/images';

/** Object URL for a stored image (media table id). Revoked when the id changes or the component unmounts. */
export function useMediaUrl(mediaId: string | null): string | null {
  const [state, setState] = useState<{ id: string; url: string } | null>(null);
  useEffect(() => {
    if (!mediaId) return;
    let url: string | null = null;
    let cancelled = false;
    getDb()
      .media.get(mediaId)
      .then((row) => {
        if (cancelled || !row) return;
        url = URL.createObjectURL(row.blob);
        setState({ id: mediaId, url });
      })
      .catch((e) => console.error('CricScorer: could not read image', mediaId, e));
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [mediaId]);
  return mediaId && state?.id === mediaId ? state.url : null;
}

/** Picks an image, checks and shrinks it (FR-7), stores it in the media table and returns its id. */
export default function ImagePicker({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string | null;
  onChange: (mediaId: string | null) => void;
}) {
  const id = useId();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const url = useMediaUrl(value);

  async function pick(file: File | undefined) {
    if (!file) return;
    setError(null);
    setBusy(true);
    try {
      await validateImageFile(file);
      const img = await processImage(file);
      const mediaId = crypto.randomUUID();
      await getDb().media.put({ id: mediaId, blob: img.blob, mime: img.mime, uploaded: false });
      onChange(mediaId);
    } catch (e) {
      if (e instanceof ImageRejectedError) setError(e.message);
      else {
        console.error('CricScorer: image save failed', e);
        setError('This image could not be saved. Please try another one.');
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <label htmlFor={id}>{label}</label>
      <div className="row">
        {url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt="" width={64} height={64} style={{ borderRadius: 12, objectFit: 'cover' }} />
        )}
        <input
          id={id}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          disabled={busy}
          onChange={(e) => {
            void pick(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        {value && (
          <button type="button" className="btn" onClick={() => onChange(null)}>
            Remove image
          </button>
        )}
      </div>
      {error && (
        <p className="err" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
