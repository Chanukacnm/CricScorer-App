import { useState } from 'react';
import { MAX_XI, playerSchema, teamSchema } from '@/lib/domain/schemas';
import type { Config, TeamKey } from '@/lib/scoring';

export interface Draft { tA: string; tB: string; pA: string; pB: string; ov: string; first: string }

export const defaultDraft = (): Draft => ({
  tA: 'Team 1', tB: 'Team 2',
  pA: Array.from({ length: 11 }, (_, i) => `Batter ${i + 1}`).join('\n'),
  pB: Array.from({ length: 11 }, (_, i) => `Player ${i + 1}`).join('\n'),
  ov: '10', first: 'A',
});

interface Props {
  draft: Draft;
  onDraft: (id: keyof Draft, v: string) => void;
  onStart: (cfg: Config) => void;
  onSample: () => void;
}

// The same rules the save uses, so a match that starts can always be saved.
const teamNameOk = (s: string) => teamSchema.shape.name.safeParse(s).success;
const badPlayerName = (names: string[]) => names.find(n => !playerSchema.shape.fullName.safeParse(n).success);

const lines = (s: string) => s.split('\n').map(x => x.trim()).filter(Boolean);

export default function Setup({ draft, onDraft, onStart, onSample }: Props) {
  const [err, setErr] = useState('');

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const pa = lines(draft.pA), pb = lines(draft.pB), ov = Number.parseInt(draft.ov, 10);
    const badName = badPlayerName([...pa, ...pb]);
    let msg = '';
    if (!draft.tA.trim() || !draft.tB.trim()) msg = 'Give both teams a name.';
    else if (!teamNameOk(draft.tA) || !teamNameOk(draft.tB)) msg = 'Team names must be 2 to 40 characters.';
    else if (draft.tA.trim().toLowerCase() === draft.tB.trim().toLowerCase()) msg = 'The two teams must have different names.';
    else if (pa.length < 2 || pb.length < 2) msg = 'Each team needs at least 2 players.';
    else if (pa.length > MAX_XI || pb.length > MAX_XI) msg = `Each team can have at most ${MAX_XI} players.`;
    else if (badName !== undefined) msg = `Player names must be 2 to 60 characters. Check "${badName}".`;
    else if (new Set(pa).size !== pa.length || new Set(pb).size !== pb.length) msg = 'Player names must be different within a team.';
    else if (!(ov >= 1 && ov <= 50)) msg = 'Overs must be between 1 and 50.';
    else if (draft.first !== 'A' && draft.first !== 'B') msg = 'Choose which team bats first.';
    setErr(msg);
    if (msg) return;
    onStart({
      teams: { A: { name: draft.tA.trim(), pl: pa }, B: { name: draft.tB.trim(), pl: pb } },
      overs: ov, first: draft.first as TeamKey,
    });
  };

  const field = (id: keyof Draft) => ({ id, value: draft[id], onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => onDraft(id, e.target.value) });

  return (
    <section>
      <h2>Start a new match</h2>
      <p className="note">Your other matches are kept. List players in batting order, one name per line.</p>
      <form onSubmit={submit}>
        <div><label htmlFor="tA">Team 1 name</label><input autoComplete="off" {...field('tA')} /></div>
        <div><label htmlFor="tB">Team 2 name</label><input autoComplete="off" {...field('tB')} /></div>
        <div><label htmlFor="pA">Team 1 players</label><textarea {...field('pA')} /></div>
        <div><label htmlFor="pB">Team 2 players</label><textarea {...field('pB')} /></div>
        <div><label htmlFor="ov">Overs per innings</label><input type="number" min={1} max={50} inputMode="numeric" {...field('ov')} /></div>
        <div>
          <label htmlFor="first">Batting first</label>
          <select {...field('first')}>
            <option value="A">{draft.tA || 'Team 1'}</option>
            <option value="B">{draft.tB || 'Team 2'}</option>
          </select>
        </div>
        <p className="err full" role="alert">{err}</p>
        <div className="row full">
          <button className="btn pri" type="submit">Start match</button>
          <button className="btn" type="button" onClick={onSample}>Load sample match</button>
        </div>
      </form>
    </section>
  );
}
