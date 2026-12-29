'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { BALL_LABELS } from '@/components/match-setup/TeamStep';
import TeamForm from '@/components/teams/TeamForm';
import { useTeams } from '@/lib/db/hooks';
import { RowValidationError } from '@/lib/db/repo';
import { saveTournament, TournamentRuleError } from '@/lib/db/tournaments';
import { BALL_TYPES } from '@/lib/domain/schemas';
import type { BallType, Team, Tournament, TournamentFormat } from '@/lib/domain/types';

const POINTS = [['pointsWin', 'Points for a win'], ['pointsTie', 'Points for a tie'], ['pointsNr', 'Points for no result']] as const;
const MESSAGES: Record<string, string> = {
  name: 'The name must be 2 to 60 characters.',
  startsOn: 'Choose the start date.',
  endsOn: 'The end date is not complete. Complete it or clear it.',
  overs: 'Overs must be a whole number from 1 to 50.',
  ...Object.fromEntries(POINTS.map(([k, label]) => [k, `${label} must be a whole number from 0 to 10.`])),
};
/** Groups come with 019. */
export const FORMATS: Partial<Record<TournamentFormat, string>> = { league: 'League', knockout: 'Knockout' };
/** An empty field is not 0: it gives NaN, which the save refuses. */
const whole = (text: string) => (/^\d+$/.test(text.trim()) ? Number(text) : Number.NaN);

export default function TournamentForm({ tournament: t, joined = [], onSaved, onCancel }: {
  tournament?: Tournament; joined?: Team[]; onSaved: (id: string) => void; onCancel: () => void;
}) {
  const [v, setV] = useState({
    name: t?.name ?? '', startsOn: t?.startsOn ?? '', endsOn: t?.endsOn ?? '', overs: String(t?.overs ?? 20),
    pointsWin: String(t?.pointsWin ?? 2), pointsTie: String(t?.pointsTie ?? 1), pointsNr: String(t?.pointsNr ?? 1),
  });
  const [ballType, setBallType] = useState<BallType>(t?.ballType ?? 'tennis');
  const [format, setFormat] = useState<TournamentFormat>(t?.format ?? 'league');
  const [picked, setPicked] = useState(joined.map((x) => x.id));
  const [adding, setAdding] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);
  const active = useTeams();
  const teams = active && [...joined.filter((x) => x.deletedAt !== null), ...active];
  // A team that was archived in another tab after it was chosen has no button any more, so it does not count.
  const chosen = teams ? picked.filter((id) => teams.some((x) => x.id === id)) : picked;

  // The team form takes the place of this form: the focus goes to its first field, and then back to the teams.
  const box = useRef<HTMLDivElement>(null), shown = useRef(adding);
  useEffect(() => {
    if (shown.current !== adding) box.current?.querySelector<HTMLElement>(adding ? 'input' : '#t-teams')?.focus();
    shown.current = adding;
  }, [adding]);

  const input = (key: keyof typeof v, label: string, props: object = {}) => (
    <div key={key}>
      <label htmlFor={`t-${key}`}>{label}</label>
      <input id={`t-${key}`} value={v[key]} onChange={(e) => { setErr(''); setV((p) => ({ ...p, [key]: e.target.value })); }} {...props} />
    </div>
  );

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (saving.current) return; // a second fast tap
    setErr('');
    // The browser gives '' for a date that is only half typed. It must not be read as no date.
    const half = [...e.currentTarget.querySelectorAll('input')].find((i) => i.validity.badInput);
    if (half) return setErr(half.id === 't-endsOn' ? MESSAGES.endsOn : MESSAGES.startsOn);
    saving.current = true;
    setBusy(true);
    try {
      onSaved(await saveTournament(t?.id ?? null, {
        name: v.name.trim(), format, startsOn: v.startsOn, endsOn: v.endsOn || null, ballType, overs: whole(v.overs),
        pointsWin: whole(v.pointsWin), pointsTie: whole(v.pointsTie), pointsNr: whole(v.pointsNr),
      }, chosen));
    } catch (x) {
      if (x instanceof RowValidationError) setErr(MESSAGES[String(x.issues[0].path[0])] ?? x.message);
      else if (x instanceof TournamentRuleError) setErr(x.message);
      else {
        console.error('CricScorer: could not save the tournament', t?.id, x);
        setErr('The tournament could not be saved. Please try again.');
      }
      saving.current = false;
      setBusy(false);
    }
  }

  if (adding) return (
    <div ref={box}><TeamForm onCancel={() => setAdding(false)} onSaved={(x) => { setErr(''); setPicked((p) => [...p, x.id]); setAdding(false); }} /></div>
  );
  return (
    <div ref={box}><form className="card" onSubmit={submit} noValidate aria-label={t ? 'Edit tournament' : 'New tournament'}>
      {input('name', 'Tournament name')}
      <div>
        <label htmlFor="t-format">Format</label>
        <select id="t-format" value={format} onChange={(e) => {
          setErr('');
          setFormat(e.target.value as TournamentFormat);
          setV((p) => ({ ...p, pointsWin: '2', pointsTie: '1', pointsNr: '1' })); // a knockout has no points, so a wrong value must not stay hidden
        }}>
          {Object.entries(FORMATS).map(([f, label]) => <option key={f} value={f}>{label}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="t-ball">Ball type</label>
        <select id="t-ball" value={ballType} onChange={(e) => setBallType(e.target.value as BallType)}>
          {BALL_TYPES.map((b) => <option key={b} value={b}>{BALL_LABELS[b]}</option>)}
        </select>
      </div>
      {input('startsOn', 'Start date', { type: 'date' })}
      {input('endsOn', 'End date (optional)', { type: 'date' })}
      {input('overs', 'Overs per innings', { inputMode: 'numeric' })}
      {format === 'league' && POINTS.map(([key, label]) => input(key, label, { inputMode: 'numeric' }))}
      <div className="full" role="group" aria-labelledby="t-teams">
        <h3 id="t-teams" tabIndex={-1}>Teams · {chosen.length} chosen</h3>
        {teams?.length === 0 && <p className="hint">No teams yet. Add a new team.</p>}
        <div className="opts pick">
          {teams?.map((x) => (
            <button key={x.id} type="button" aria-pressed={chosen.includes(x.id)}
              onClick={() => { setErr(''); setPicked((p) => (p.includes(x.id) ? p.filter((id) => id !== x.id) : [...p, x.id])); }}>
              {x.name}{x.deletedAt !== null && <small>archived</small>}
            </button>
          ))}
        </div>
        <button type="button" className="btn" onClick={() => setAdding(true)}>New team</button>
      </div>
      <p className="note full">{format === 'league' ? 'League: every team plays the other teams, and a table shows the points.' : 'Knockout: the winner of a match goes to the next round, the other team is out.'}</p>
      <p className="err full" role="alert">{err}</p>
      <div className="row full">
        <button type="submit" className="btn pri" disabled={busy}>{t ? 'Save tournament' : 'Create tournament'}</button>
        <button type="button" className="btn" onClick={onCancel}>Cancel</button>
      </div>
    </form></div>
  );
}
