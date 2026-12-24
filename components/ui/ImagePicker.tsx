'use client';

import { useEffect, useId, useState } from 'react';
import { getDb } from '@/lib/db/schema';
import type { ImageChoice } from '@/lib/db/repo';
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

/**
 * What the form should do with the image when it saves.
 * keep: leave the stored image as it is. remove: clear it. new: store this processed blob.
 */
export type { ImageChoice };

function usePendingUrl(choice: ImageChoice): string | null {
  const blob = choice.kind === 'new' ? choice.blob : null;
  const [state, setState] = useState<{ blob: Blob; url: string } | null>(null);
  useEffect(() => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    setState({ blob, url });
    return () => URL.revokeObjectURL(url);
  }, [blob]);
  return blob && state?.blob === blob ? state.url : null;
}

/**
 * Picks an image, checks and shrinks it (FR-7) and hands the processed blob back to the form
 * as a choice. Nothing is written to the database here: the form saves the image together with
 * its record (saveWithImage), so cancelling leaves no unused media row.
 */
export default function ImagePicker({
  label,
  current,
  choice,
  onChange,
  onBusyChange,
}: {
  label: string;
  /** Media id already stored on the record, or null. */
  current: string | null;
  choice: ImageChoice;
  onChange: (choice: ImageChoice) => void;
  /** Told true while a picked file is being checked and shrunk, false when done. The form blocks Save meanwhile. */
  onBusyChange?: (busy: boolean) => void;
}) {
  const id = useId();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const storedUrl = useMediaUrl(choice.kind === 'keep' ? current : null);
  const pendingUrl = usePendingUrl(choice);
  const url = pendingUrl ?? storedUrl;
  const hasImage = choice.kind === 'new' || (choice.kind === 'keep' && current !== null);

  async function pick(file: File | undefined) {
    if (!file) return;
    setError(null);
    setBusy(true);
    onBusyChange?.(true);
    try {
      await validateImageFile(file);
      const img = await processImage(file);
      onChange({ kind: 'new', blob: img.blob, mime: img.mime });
    } catch (e) {
      if (e instanceof ImageRejectedError) setError(e.message);
      else {
        console.error('CricScorer: image processing failed', e);
        setError('This image could not be read. Please try another one.');
      }
    } finally {
      setBusy(false);
      onBusyChange?.(false);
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
        {hasImage && (
          <button type="button" className="btn" onClick={() => onChange({ kind: 'remove' })}>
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
