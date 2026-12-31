import { describe, expect, it } from 'vitest';
import {
  matchEventSchema, matchSchema, playerSchema, squadMemberSchema, teamSchema,
  tournamentAdminSchema, tournamentSchema, tournamentTeamSchema,
} from './schemas';

const u = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const now = '2026-12-20T10:00:00.000Z';
const common = (n: number) => ({ id: u(n), ownerId: null, createdAt: now, updatedAt: now, deletedAt: null, rev: 0 });

const team = { ...common(1), name: 'Harbour Hawks', shortName: 'HH', colour: '#1a2b3c', logoPath: null };
const player = {
  ...common(2), fullName: 'Arjun Mehta', shortName: 'Arjun', role: 'all_rounder', batHand: 'right',
  bowlStyle: 'right_arm_off_spin', jersey: 7, photoPath: null,
};
const squad = { ...common(3), teamId: u(1), playerId: u(2) };
const tournament = {
  ...common(4), name: 'Winter Cup', startsOn: '2027-01-05', endsOn: null, ballType: 'tennis', overs: 10,
  format: 'groups_knockout', groups: 2, qualifyPerGroup: 2, pointsWin: 2, pointsTie: 1, pointsNr: 1,
  shareId: 'AbCdEfGhIjKlMnOpQrSt_-', shareEnabled: true,
};
const tournamentTeam = { ...common(5), tournamentId: u(4), teamId: u(1), groupNo: 1, seed: null };
const admin = {
  ...common(6), tournamentId: u(4), userId: null, invitedEmailHash: 'a'.repeat(64),
  inviteTokenHash: 'b'.repeat(64), acceptedAt: null,
};
const match = {
  ...common(7), tournamentId: null, stage: null, round: null, groupNo: null, bracketSlot: null,
  teamA: u(1), teamB: u(8), overs: 20, ballType: 'leather', ground: 'Oval', startsAt: now,
  tossWinner: u(1), tossDecision: 'bowl', xiA: [u(2)], xiB: [], captainA: u(2), captainB: null,
  keeperA: null, keeperB: null, status: 'completed',
  result: { kind: 'win', winner: u(1), text: 'Harbour Hawks won by 3 runs' }, shareId: null, shareEnabled: false,
};
const ev = { ...common(9), matchId: u(7), seq: 0, innings: 1 };
const ball = {
  ...ev, kind: 'ball',
  payload: {
    runs: 1, extra: 'none', boundary: false, striker: u(2), nonStriker: u(10), bowler: u(11),
    wicket: { type: 'run_out', playerOut: u(10), fielder: u(12) }, commentary: 'Quick single, direct hit',
  },
};
const events = [
  ball,
  { ...ev, kind: 'retire', payload: { player: u(2), mode: 'hurt' } },
  { ...ev, kind: 'penalty', payload: { side: 'bowling', runs: 5 } },
  { ...ev, kind: 'reduce', payload: { innings: 2, overs: 8, revisedTarget: 70 } },
  { ...ev, kind: 'bowler_change', payload: { bowler: u(11) } },
  { ...ev, kind: 'batter_in', payload: { player: u(13), end: 'striker' } },
  { ...ev, kind: 'swap', payload: {} },
  { ...ev, kind: 'innings_end', payload: {} },
  { ...ev, kind: 'super_over_start', payload: {} },
  { ...ev, kind: 'result_override', payload: { kind: 'abandoned', reason: 'Rain' } },
];

const withBall = (p: Record<string, unknown>) => ({ ...ball, payload: { ...ball.payload, ...p } });

describe('schemas', () => {
  it('accepts a valid record of every entity and event kind', () => {
    expect(teamSchema.parse(team)).toEqual(team);
    expect(playerSchema.parse(player)).toEqual(player);
    expect(squadMemberSchema.parse(squad)).toEqual(squad);
    expect(tournamentSchema.parse(tournament)).toEqual(tournament);
    expect(tournamentTeamSchema.parse(tournamentTeam)).toEqual(tournamentTeam);
    expect(tournamentAdminSchema.parse(admin)).toEqual(admin);
    expect(matchSchema.parse(match)).toEqual(match);
    for (const e of events) expect(matchEventSchema.parse(e)).toEqual(e);
  });

  it.each([
    ['runs 8', matchEventSchema, withBall({ runs: 8 })],
    ['non-integer runs', matchEventSchema, withBall({ runs: 1.5 })],
    ['unknown extra', matchEventSchema, withBall({ extra: 'dead' })],
    ['unknown dismissal', matchEventSchema, withBall({ wicket: { type: 'timed_out', playerOut: u(2) } })],
    ['commentary over 140', matchEventSchema, withBall({ commentary: 'x'.repeat(141) })],
    ['unknown event kind', matchEventSchema, { ...ev, kind: 'dance', payload: {} }],
    ['a target over 999', matchEventSchema, { ...ev, kind: 'reduce', payload: { innings: 2, overs: 8, revisedTarget: 1000 } }],
    ['a stopped match with a winner', matchEventSchema, { ...ev, kind: 'result_override', payload: { kind: 'no_result', reason: 'Rain', winner: u(1) } }],
    ['a walk-over as an event', matchEventSchema, { ...ev, kind: 'result_override', payload: { kind: 'walk_over', reason: 'Late' } }],
    ['a stopped match without a reason', matchEventSchema, { ...ev, kind: 'result_override', payload: { kind: 'abandoned', reason: ' ' } }],
    ['penalty not 5', matchEventSchema, { ...ev, kind: 'penalty', payload: { side: 'batting', runs: 4 } }],
    ['negative seq', matchEventSchema, { ...ball, seq: -1 }],
    ['innings 0', matchEventSchema, { ...ball, innings: 0 }],
    ['team name 41 chars', teamSchema, { ...team, name: 'x'.repeat(41) }],
    ['team name 1 char', teamSchema, { ...team, name: 'x' }],
    ['short name AB1', teamSchema, { ...team, shortName: 'AB1' }],
    ['short name 1 letter', teamSchema, { ...team, shortName: 'A' }],
    ['short name 5 letters', teamSchema, { ...team, shortName: 'ABCDE' }],
    ['bad uuid', teamSchema, { ...team, id: 'not-a-uuid' }],
    ['unknown key', teamSchema, { ...team, admin: true }],
    ['missing rev', teamSchema, { ...team, rev: undefined }],
    ['unknown role', playerSchema, { ...player, role: 'captain' }],
    ['unknown batting hand', playerSchema, { ...player, batHand: 'both' }],
    ['unknown bowl style', playerSchema, { ...player, bowlStyle: 'underarm' }],
    ['jersey 1000', playerSchema, { ...player, jersey: 1000 }],
    ['player short name over 20', playerSchema, { ...player, shortName: 'x'.repeat(21) }],
    ['overs 51', tournamentSchema, { ...tournament, overs: 51 }],
    ['unknown format', tournamentSchema, { ...tournament, format: 'swiss' }],
    ['bad date', tournamentSchema, { ...tournament, startsOn: '05/01/2027' }],
    ['unknown status', matchSchema, { ...match, status: 'paused' }],
    ['ground over 60', matchSchema, { ...match, ground: 'x'.repeat(61) }],
    ['XI over 15', matchSchema, { ...match, xiA: Array.from({ length: 16 }, (_, i) => u(100 + i)) }],
    ['missing result', matchSchema, { ...match, result: undefined }],
  ])('refuses %s', (_name, schema, value) => {
    expect(schema.safeParse(value).success).toBe(false);
  });
});

it('a tie can name the team that goes through, by its id only', () => {
  const tie = (through?: unknown) => matchSchema.safeParse({ ...match, result: { kind: 'tie', text: 'Match tied', ...(through !== undefined && { through }) } }).success;
  expect([tie(), tie(u(1)), tie('Harbour Hawks'), tie(null)]).toEqual([true, true, false, false]);
});
