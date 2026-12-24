'use client';

import { useState, type FormEvent } from 'react';
import ImagePicker, { type ImageChoice } from '@/components/ui/ImagePicker';
import { RowValidationError, saveWithImage } from '@/lib/db/repo';
import { BAT_HANDS, BOWL_STYLES, ROLES } from '@/lib/domain/schemas';
import type { BatHand, BowlStyle, Player, Role } from '@/lib/domain/types';

export const ROLE_LABELS: Record<Role, string> = {
  batter: 'Batter',
  bowler: 'Bowler',
  all_rounder: 'All-rounder',
  wicket_keeper: 'Wicket-keeper',
};
const HAND_LABELS: Record<BatHand, string> = { right: 'Right-handed', left: 'Left-handed' };
const BOWL_LABELS: Record<BowlStyle, string> = {
  none: 'None',
  right_arm_fast: 'Right-arm fast',
  right_arm_medium: 'Right-arm medium',
  right_arm_off_spin: 'Right-arm off-spin',
  right_arm_leg_spin: 'Right-arm leg-spin',
  left_arm_fast: 'Left-arm fast',
  left_arm_medium: 'Left-arm medium',
  left_arm_orthodox: 'Left-arm orthodox',
  left_arm_wrist_spin: 'Left-arm wrist-spin',
};

const FIELD_MESSAGES: Record<string, string> = {
  fullName: 'Full name must be 2 to 60 characters.',
  shortName: 'Short name must be 1 to 20 characters, or empty.',
  role: 'Choose a role from the list.',
  batHand: 'Choose a batting hand from the list.',
  bowlStyle: 'Choose a bowling style from the list.',
  jersey: 'Jersey number must be a whole number from 0 to 999.',
  photoPath: 'The photo is not valid. Remove it and choose it again.',
};

/** Parses the jersey text. Empty is null (optional). Anything else must be a whole number; the schema checks 0-999. */
function parseJersey(text: string): number | null | 'bad' {
  const t = text.trim();
  if (t === '') return null;
  return /^-?\d+$/.test(t) ? Number(t) : 'bad';
}

export default function PlayerForm({
  player,
  onSaved,
  onCancel,
}: {
  player?: Player;
  onSaved: (player: Player) => void;
  onCancel?: () => void;
}) {
  const [fullName, setFullName] = useState(player?.fullName ?? '');
  const [shortName, setShortName] = useState(player?.shortName ?? '');
  const [role, setRole] = useState<Role>(player?.role ?? 'batter');
  const [batHand, setBatHand] = useState<BatHand>(player?.batHand ?? 'right');
  const [bowlStyle, setBowlStyle] = useState<BowlStyle>(player?.bowlStyle ?? 'none');
  const [jersey, setJersey] = useState(player?.jersey === null || player?.jersey === undefined ? '' : String(player.jersey));
  const [photo, setPhoto] = useState<ImageChoice>({ kind: 'keep' });
  const [fields, setFields] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [imageBusy, setImageBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    // Saving now would store the old image and drop the one being processed.
    if (imageBusy) return;
    setFields({});
    setFormError(null);
    const j = parseJersey(jersey);
    if (j === 'bad') {
      setFields({ jersey: FIELD_MESSAGES.jersey });
      return;
    }
    setSaving(true);
    const data = {
      fullName: fullName.trim(),
      shortName: shortName.trim() === '' ? null : shortName.trim(),
      role,
      batHand,
      bowlStyle,
      jersey: j,
    };
    try {
      onSaved(await saveWithImage('players', player?.id ?? null, 'photoPath', data, photo));
    } catch (err) {
      if (err instanceof RowValidationError) {
        const next: Record<string, string> = {};
        for (const issue of err.issues) {
          const key = String(issue.path[0] ?? '');
          next[key] = FIELD_MESSAGES[key] ?? issue.message;
        }
        setFields(next);
      } else {
        console.error('CricScorer: player save failed', err);
        setFormError('The player could not be saved. Please try again.');
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="card" onSubmit={submit} noValidate aria-label={player ? 'Edit player' : 'New player'}>
      {formError && (
        <p className="errbar" role="alert">
          {formError}
        </p>
      )}
      <div>
        <label htmlFor="player-name">Full name</label>
        <input
          id="player-name"
          value={fullName}
          aria-invalid={!!fields.fullName}
          onChange={(e) => setFullName(e.target.value)}
        />
        <p className="err" role={fields.fullName ? 'alert' : undefined}>
          {fields.fullName}
        </p>
      </div>
      <div>
        <label htmlFor="player-short">Short name (optional)</label>
        <input
          id="player-short"
          value={shortName}
          aria-invalid={!!fields.shortName}
          onChange={(e) => setShortName(e.target.value)}
        />
        <p className="err" role={fields.shortName ? 'alert' : undefined}>
          {fields.shortName}
        </p>
      </div>
      <div>
        <label htmlFor="player-role">Role</label>
        <select id="player-role" value={role} onChange={(e) => setRole(e.target.value as Role)}>
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {ROLE_LABELS[r]}
            </option>
          ))}
        </select>
        <p className="err">{fields.role}</p>
      </div>
      <div>
        <label htmlFor="player-hand">Batting hand</label>
        <select id="player-hand" value={batHand} onChange={(e) => setBatHand(e.target.value as BatHand)}>
          {BAT_HANDS.map((h) => (
            <option key={h} value={h}>
              {HAND_LABELS[h]}
            </option>
          ))}
        </select>
        <p className="err">{fields.batHand}</p>
      </div>
      <div>
        <label htmlFor="player-bowl">Bowling style</label>
        <select id="player-bowl" value={bowlStyle} onChange={(e) => setBowlStyle(e.target.value as BowlStyle)}>
          {BOWL_STYLES.map((b) => (
            <option key={b} value={b}>
              {BOWL_LABELS[b]}
            </option>
          ))}
        </select>
        <p className="err">{fields.bowlStyle}</p>
      </div>
      <div>
        <label htmlFor="player-jersey">Jersey number (0 to 999, optional)</label>
        <input
          id="player-jersey"
          inputMode="numeric"
          value={jersey}
          aria-invalid={!!fields.jersey}
          onChange={(e) => setJersey(e.target.value)}
        />
        <p className="err" role={fields.jersey ? 'alert' : undefined}>
          {fields.jersey}
        </p>
      </div>
      <ImagePicker label="Photo (optional)" current={player?.photoPath ?? null} choice={photo} onChange={setPhoto} onBusyChange={setImageBusy} />
      <p className="err">{fields.photoPath}</p>
      <div className="row">
        <button type="submit" className="btn pri" disabled={saving || imageBusy}>
          {player ? 'Save player' : 'Create player'}
        </button>
        {imageBusy && <span className="note" role="status">Processing image…</span>}
        {onCancel && (
          <button type="button" className="btn" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
