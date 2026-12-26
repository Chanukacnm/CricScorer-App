// What the user typed in the match setup, and the checks of each step.
import { matchSchema, MAX_XI } from '@/lib/domain/schemas';
import type { TeamKey } from '@/lib/domain/scoring';
import type { MatchSetup } from '@/lib/db/matchStore';
import type { BallType, Match, TossDecision } from '@/lib/domain/types';

export interface SideDraft { team: string; xi: string[]; captain: string; keeper: string }
export interface Draft extends Record<TeamKey, SideDraft> {
  overs: string; ballType: BallType; ground: string; startsAt: string; toss: TeamKey | ''; decision: TossDecision | '';
}
export type Step = 'teams' | 'xi' | 'toss';

export const newSide = (team = ''): SideDraft => ({ team, xi: [], captain: '', keeper: '' });

/** An ISO time as the value of a date and time input, in the time zone of the device. */
const localTime = (iso: string) => {
  const t = new Date(iso);
  return new Date(t.getTime() - t.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};

export function toDraft(m?: Match): Draft {
  if (!m) return { A: newSide(), B: newSide(), overs: '20', ballType: 'tennis', ground: '', startsAt: '', toss: '', decision: '' };
  return {
    A: { team: m.teamA, xi: m.xiA, captain: m.captainA ?? '', keeper: m.keeperA ?? '' },
    B: { team: m.teamB, xi: m.xiB, captain: m.captainB ?? '', keeper: m.keeperB ?? '' },
    overs: String(m.overs), ballType: m.ballType, ground: m.ground ?? '', startsAt: m.startsAt ? localTime(m.startsAt) : '',
    toss: m.tossWinner === null ? '' : m.tossWinner === m.teamA ? 'A' : 'B', decision: m.tossDecision ?? '',
  };
}

export const toSetup = (d: Draft): MatchSetup => ({
  teamA: d.A.team, xiA: d.A.xi, captainA: d.A.captain || null, keeperA: d.A.keeper || null,
  teamB: d.B.team, xiB: d.B.xi, captainB: d.B.captain || null, keeperB: d.B.keeper || null,
  overs: Number(d.overs), ballType: d.ballType, ground: d.ground.trim() || null,
  startsAt: d.startsAt ? new Date(d.startsAt).toISOString() : null,
  tossWinner: d.toss ? d[d.toss].team : null, tossDecision: d.decision || null,
});

/** A squad can have more players than a playing XI. Such a match cannot be saved, also not for later. */
export function tooMany(d: Draft, names: Record<TeamKey, string>): string {
  const k = (['A', 'B'] as const).find((s) => d[s].xi.length > MAX_XI);
  return k ? `${names[k]} can have at most ${MAX_XI} players.` : '';
}

/** Why this step is not complete, or '' when it is. `offered` are the teams that can be chosen. */
export function problem(step: Step, d: Draft, names: Record<TeamKey, string>, offered: string[]): string {
  const { shape } = matchSchema;
  if (step === 'teams') {
    if (![d.A.team, d.B.team].every((t) => offered.includes(t))) return 'Choose both teams.';
    if (d.A.team === d.B.team) return 'Choose two different teams.';
    if (!shape.overs.safeParse(Number(d.overs)).success) return 'Overs must be a whole number from 1 to 50.';
    if (!shape.ground.safeParse(d.ground.trim() || null).success) return 'The ground can have at most 60 characters.';
  }
  if (step === 'teams' && d.startsAt && !/^\d{4}-\d\d-\d\dT/.test(d.startsAt)) return 'The date is not valid.';
  if (step === 'xi' && d.A.xi.some((id) => d.B.xi.includes(id))) return 'A player can be in only one of the two teams.';
  if (step === 'xi' && tooMany(d, names)) return tooMany(d, names);
  if (step === 'xi') for (const k of ['A', 'B'] as const) {
    if (d[k].xi.length < 2) return `Choose at least 2 players for ${names[k]}.`;
    if (!d[k].xi.includes(d[k].captain)) return `Choose the captain of ${names[k]}.`;
    if (!d[k].xi.includes(d[k].keeper)) return `Choose the wicket-keeper of ${names[k]}.`;
  }
  if (step === 'toss' && (!d.toss || !d.decision)) return 'Choose who won the toss and what they chose.';
  return '';
}
