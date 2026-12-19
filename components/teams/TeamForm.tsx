'use client';

import { useState, type FormEvent } from 'react';
import ImagePicker, { type ImageChoice } from '@/components/ui/ImagePicker';
import { DuplicateTeamNameError, RowValidationError, saveWithImage } from '@/lib/db/repo';
import type { Team } from '@/lib/domain/types';

const FIELD_MESSAGES: Record<string, string> = {
  name: 'Name must be 2 to 40 characters.',
  shortName: 'Short name must be 2 to 4 capital letters, A to Z only.',
  colour: 'Pick a colour.',
  logoPath: 'The logo is not valid. Remove it and choose it again.',
};

/** Suggests a short name: initials for several words, else the first 3 letters. */
export function suggestShortName(name: string): string {
  const words = name.toUpperCase().match(/[A-Z]+/g) ?? [];
  if (words.length === 0) return '';
  if (words.length === 1) return words[0].slice(0, 3);
  return words.map((w) => w[0]).join('').slice(0, 4);
}

export default function TeamForm({
  team,
  onSaved,
  onCancel,
}: {
  team?: Team;
  onSaved: (team: Team) => void;
  onCancel?: () => void;
}) {
  const [name, setName] = useState(team?.name ?? '');
  const [shortName, setShortName] = useState(team?.shortName ?? '');
  const [shortTouched, setShortTouched] = useState(!!team);
  const [colour, setColour] = useState(team?.colour ?? '#0d4a33');
  const [logo, setLogo] = useState<ImageChoice>({ kind: 'keep' });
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
    setSaving(true);
    const data = { name: name.trim(), shortName, colour };
    try {
      const saved = await saveWithImage('teams', team?.id ?? null, 'logoPath', data, logo);
      onSaved(saved);
    } catch (err) {
      if (err instanceof RowValidationError) {
        const next: Record<string, string> = {};
        for (const issue of err.issues) {
          const key = String(issue.path[0] ?? '');
          next[key] = FIELD_MESSAGES[key] ?? issue.message;
        }
        setFields(next);
      } else if (err instanceof DuplicateTeamNameError) {
        setFields({ name: err.message });
      } else {
        console.error('CricScorer: team save failed', err);
        setFormError('The team could not be saved. Please try again.');
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="card" onSubmit={submit} noValidate aria-label={team ? 'Edit team' : 'New team'}>
      {formError && (
        <p className="errbar" role="alert">
          {formError}
        </p>
      )}
      <div>
        <label htmlFor="team-name">Team name</label>
        <input
          id="team-name"
          value={name}
          aria-invalid={!!fields.name}
          onChange={(e) => {
            setName(e.target.value);
            if (!shortTouched) setShortName(suggestShortName(e.target.value));
          }}
        />
        <p className="err" role={fields.name ? 'alert' : undefined}>
          {fields.name}
        </p>
      </div>
      <div>
        <label htmlFor="team-short">Short name (2 to 4 letters)</label>
        <input
          id="team-short"
          value={shortName}
          aria-invalid={!!fields.shortName}
          onChange={(e) => {
            setShortTouched(true);
            setShortName(e.target.value.toUpperCase());
          }}
        />
        <p className="err" role={fields.shortName ? 'alert' : undefined}>
          {fields.shortName}
        </p>
      </div>
      <div>
        <label htmlFor="team-colour">Team colour</label>
        <input id="team-colour" type="color" value={colour} onChange={(e) => setColour(e.target.value)} />
        <p className="err">{fields.colour}</p>
      </div>
      <ImagePicker label="Logo (optional)" current={team?.logoPath ?? null} choice={logo} onChange={setLogo} onBusyChange={setImageBusy} />
      <p className="err">{fields.logoPath}</p>
      <div className="row">
        <button type="submit" className="btn pri" disabled={saving || imageBusy}>
          {team ? 'Save team' : 'Create team'}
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
