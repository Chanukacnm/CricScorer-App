import { MAX_NOTE } from '@/lib/domain/schemas';
import type { Actions } from './Scorer';

/** The note is written before the ball is scored: a stored ball never changes. */
export default function NoteField({ note, pad }: { note: string; pad: Actions }) {
  return (
    <label className="ballnote">
      Note for this ball (optional)
      <input value={note} maxLength={MAX_NOTE} autoComplete="off" onChange={(e) => pad.show({ note: e.target.value })} />
    </label>
  );
}
