'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import PlayerForm from '@/components/players/PlayerForm';
import TeamForm from '@/components/teams/TeamForm';
import { useSquad, useTeam, useTeams } from '@/lib/db/hooks';
import { saveSetup } from '@/lib/db/matchStore';
import { addToSquad, type SquadEntry } from '@/lib/db/repo';
import type { TeamKey } from '@/lib/domain/scoring';
import type { Match } from '@/lib/domain/types';
import { newSide, problem, toDraft, toSetup, type Draft, type SideDraft, type Step } from './draft';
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

/** Sets up a match in three steps. `match` is a match that was saved for later. */
export default function Wizard({ match }: { match?: Match }) {
  const router = useRouter();
  const [typed, setTyped] = useState<Draft>(() => toDraft(match));
  const [step, setStep] = useState<Step>(match ? 'xi' : 'teams');
  const [adding, setAdding] = useState<{ what: 'team' | 'player'; side: TeamKey } | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const teams = useTeams();
  const squads = { A: useSquad(typed.A.team || null), B: useSquad(typed.B.team || null) };
  const names = { A: useTeam(typed.A.team || null)?.name ?? 'Team 1', B: useTeam(typed.B.team || null)?.name ?? 'Team 2' };
  const d: Draft = { ...typed, A: current(typed.A, squads.A), B: current(typed.B, squads.B) };

  const set = (patch: Partial<Draft>) => setTyped((p) => ({ ...p, ...patch }));
  const setSide = (k: TeamKey, patch: Partial<SideDraft>) => setTyped((p) => ({ ...p, [k]: { ...p[k], ...patch } }));
  const why = () => problem(step, d, names, teams?.map((t) => t.id) ?? []);
  const show = (to: Step) => { setErr(''); setStep(to); };

  async function save(status: 'scheduled' | 'live') {
    setBusy(true);
    try {
      const id = await saveSetup(match?.id ?? null, toSetup(d), status);
      router.push(status === 'live' ? `/match?id=${id}` : '/');
    } catch (e) {
      console.error('CricScorer: could not save the match setup', e);
      setErr(`The match was not saved. ${e instanceof Error ? e.message : String(e)}`);
      setBusy(false);
    }
  }

  function next(e: FormEvent) {
    e.preventDefault();
    const msg = why();
    if (msg) setErr(msg);
    else if (step === 'toss') void save('live');
    else show(STEPS[STEPS.indexOf(step) + 1]);
  }

  async function added(id: string) {
    if (!adding) return;
    const { what, side } = adding;
    setAdding(null);
    if (what === 'team') return setSide(side, newSide(id));
    try {
      await addToSquad(d[side].team, id);
      setTyped((p) => ({ ...p, [side]: { ...p[side], xi: [...p[side].xi, id] } }));
    } catch (e) {
      console.error('CricScorer: could not add the player to the squad', e);
      setErr('The player was created, but could not be added to the squad. Add the player on the team page.');
    }
  }

  if (adding) {
    const form = { onSaved: (r: { id: string }) => void added(r.id), onCancel: () => setAdding(null) };
    return adding.what === 'team' ? <TeamForm {...form} /> : <PlayerForm {...form} />;
  }
  return (
    <section>
      <h2>{TITLE[step]}</h2>
      <p className="note">Step {STEPS.indexOf(step) + 1} of 3{step !== 'teams' && ` · ${names.A} v ${names.B}`}</p>
      <form onSubmit={next} noValidate aria-label={TITLE[step]}>
        {step === 'teams' && <TeamStep d={d} teams={teams ?? []} set={set} setTeam={(k, id) => setSide(k, newSide(id))} onNew={(side) => setAdding({ what: 'team', side })} />}
        {step === 'xi' && <XiStep d={d} names={names} squads={squads} setSide={setSide} onNew={(side) => setAdding({ what: 'player', side })} />}
        {step === 'toss' && <TossStep d={d} names={names} set={set} />}
        <p className="err full" role="alert">{err}</p>
        <div className="row full">
          {step !== 'teams' && <button type="button" className="btn" onClick={() => show(STEPS[STEPS.indexOf(step) - 1])}>Back</button>}
          <button type="submit" className="btn pri" disabled={busy}>{step === 'teams' ? 'Next: playing XI' : step === 'xi' ? 'Next: toss' : 'Start match'}</button>
          <button type="button" className="btn" disabled={busy}
            onClick={() => { const msg = step === 'teams' ? why() : ''; if (msg) setErr(msg); else void save('scheduled'); }}>Save for later</button>
        </div>
      </form>
    </section>
  );
}
