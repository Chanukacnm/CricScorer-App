'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import NamesBox from '@/components/players/NamesBox';
import PlayerForm from '@/components/players/PlayerForm';
import TeamForm from '@/components/teams/TeamForm';
import { useSquad, useTeam, useTeams } from '@/lib/db/hooks';
import { saveSetup } from '@/lib/db/matchStore';
import { addToSquad, type SquadEntry } from '@/lib/db/repo';
import type { TeamKey } from '@/lib/domain/scoring';
import type { Match, Team, Tournament } from '@/lib/domain/types';
import { newSide, problem, toDraft, tooMany, toSetup, type Draft, type SideDraft, type Step } from './draft';
import TeamStep from './TeamStep';
import TossStep from './TossStep';
import XiStep from './XiStep';

const STEPS: Step[] = ['teams', 'xi', 'toss'];
const TITLE: Record<Step, string> = { teams: 'Teams and details', xi: 'Playing XI', toss: 'Toss' };

/** A side without the players who left the squad after they were chosen. */
function current(s: SideDraft, squad: SquadEntry[] | undefined): SideDraft {
  if (!squad) return s;
  const xi = s.xi.filter((id) => squad.some((e) => e.player.id === id));
  return { ...s, xi, captain: xi.includes(s.captain) ? s.captain : '', keeper: xi.includes(s.keeper) ? s.keeper : '' };
}

/** Sets up a match in three steps. `match` is a match that was saved for later, `cup` is its tournament. */
export default function Wizard({ match, cup }: { match?: Match; cup?: { tournament: Tournament; teams: Team[]; groups: string[][] } }) {
  const router = useRouter();
  const [typed, setTyped] = useState<Draft>(() => toDraft(match));
  const [step, setStep] = useState<Step>(match && !cup ? 'xi' : 'teams'); // a fixture still needs its date and ground
  const [adding, setAdding] = useState<{ what: 'team' | 'player' | 'names'; side: TeamKey } | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const active = useTeams(), group = match?.groupNo && cup?.groups[match.groupNo - 1];
  const teams = group ? cup?.teams.filter((t) => group.includes(t.id)) : (cup?.teams ?? active);
  const home = cup ? `/tournament?id=${cup.tournament.id}` : '/';
  const squads = { A: useSquad(typed.A.team || null), B: useSquad(typed.B.team || null) };
  const names = { A: useTeam(typed.A.team || null)?.name ?? 'Team 1', B: useTeam(typed.B.team || null)?.name ?? 'Team 2' };
  const d: Draft = { ...typed, A: current(typed.A, squads.A), B: current(typed.B, squads.B) };

  // A new step or form gets the focus, so the keyboard and a screen reader start at its top.
  const box = useRef<HTMLDivElement>(null), shown = useRef(step + adding?.what);
  useEffect(() => {
    if (shown.current !== step + adding?.what) box.current?.querySelector<HTMLElement>('h2, input, textarea')?.focus();
    shown.current = step + adding?.what;
  }, [step, adding]);

  const set = (patch: Partial<Draft>) => { setErr(''); setTyped((p) => ({ ...p, ...patch })); };
  const setSide = (k: TeamKey, patch: Partial<SideDraft>) => { setErr(''); setTyped((p) => ({ ...p, [k]: { ...p[k], ...patch } })); };
  // The toss was for the old teams.
  const setTeam = (k: TeamKey, id: string) => set({ [k]: newSide(id), toss: '', decision: '' });
  const why = (s: Step) => problem(s, d, names, teams?.map((t) => t.id) ?? []);
  const fail = (at: Step, msg: string) => { setStep(at); setErr(msg); };
  const show = (to: Step) => fail(to, '');

  async function save(status: 'scheduled' | 'live') {
    setBusy(true);
    try {
      const id = await saveSetup(match?.id ?? null, toSetup(d), status);
      router.push(status === 'live' ? `/match?id=${id}` : home);
    } catch (e) {
      console.error('CricScorer: could not save the match setup', e);
      setErr(`The match was not saved. ${e instanceof Error ? e.message : String(e)}`);
      setBusy(false);
    }
  }

  function next(e: FormEvent) {
    e.preventDefault();
    // Start checks every step again: a saved match opens at the second one, and a team or player may be archived since.
    const wrong = step === 'toss' ? STEPS.find(why) : why(step) && step;
    if (wrong) fail(wrong, why(wrong));
    else if (step === 'toss') void save('live');
    else show(STEPS[STEPS.indexOf(step) + 1]);
  }

  const choose = (k: TeamKey, ids: string[]) => { setErr(''); setTyped((p) => ({ ...p, [k]: { ...p[k], xi: [...p[k].xi, ...ids] } })); };

  async function added(id: string) {
    if (!adding) return;
    const { what, side } = adding;
    setAdding(null);
    setErr('');
    if (what === 'team') return setTeam(side, id);
    try {
      await addToSquad(d[side].team, id);
      choose(side, [id]);
    } catch (e) {
      console.error('CricScorer: could not add the player to the squad', e);
      setErr('The player was created, but could not be added to the squad. Add the player on the team page.');
    }
  }

  if (adding?.what === 'names') {
    const { side } = adding;
    return (
      <div ref={box} className="card">
        <h3>{names[side]}</h3>
        <NamesBox teamId={d[side].team} onCancel={() => setAdding(null)} onAdded={(ids) => { setAdding(null); choose(side, ids); }} />
      </div>
    );
  }
  if (adding) {
    const form = { onSaved: (r: { id: string }) => void added(r.id), onCancel: () => setAdding(null) };
    return <div ref={box}>{adding.what === 'team' ? <TeamForm {...form} /> : <PlayerForm {...form} />}</div>;
  }
  return (
    <div ref={box}>
      {cup && <p><Link href={home}>← {cup.tournament.name}</Link></p>}
      <h2 tabIndex={-1}>{TITLE[step]}</h2>
      <p className="note">Step {STEPS.indexOf(step) + 1} of 3{step !== 'teams' && ` · ${names.A} v ${names.B}`}</p>
      <form onSubmit={next} noValidate aria-label={TITLE[step]}>
        {step === 'teams' && <TeamStep d={d} teams={teams ?? []} cup={cup?.tournament} drawn={match?.stage === 'knockout' ? `${names.A} v ${names.B}` : undefined} set={set} setTeam={setTeam} onNew={(side) => setAdding({ what: 'team', side })} />}
        {step === 'xi' && <XiStep d={d} names={names} squads={squads} setSide={setSide} onNew={(side, what) => setAdding({ what, side })} />}
        {step === 'toss' && <TossStep d={d} names={names} set={set} />}
        <p className="err full" role="alert">{err}</p>
        <div className="row full">
          {step !== 'teams' && <button type="button" className="btn" onClick={() => show(STEPS[STEPS.indexOf(step) - 1])}>Back</button>}
          <button type="submit" className="btn pri" disabled={busy}
            // The second tap of a double tap can land on the button of the next step.
            onClick={(e) => { if (e.detail > 1) e.preventDefault(); }}>{step === 'teams' ? 'Next: playing XI' : step === 'xi' ? 'Next: toss' : 'Start match'}</button>
          <button type="button" className="btn" disabled={busy}
            onClick={() => { const at = why('teams') ? 'teams' : 'xi', msg = why('teams') || tooMany(d, names); if (msg) fail(at, msg); else void save('scheduled'); }}>Save for later</button>
        </div>
      </form>
    </div>
  );
}
