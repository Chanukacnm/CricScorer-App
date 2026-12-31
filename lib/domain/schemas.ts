// zod schemas for every stored entity and match event. This is the one
// validation set used by the legacy import, the local repo and /api/sync
// (SR-7, SR-17). Types are inferred from these schemas in ./types.ts.
//
// Rules: objects are strict (unknown keys are refused), optional values are
// written as .nullable() or .optional() on purpose, and no score, status or
// points field has a .default() — a missing value must fail, not be filled.

import { z } from 'zod';

// No eval: zod would otherwise probe `new Function` to speed up parsing, which the
// Content-Security-Policy (no 'unsafe-eval', SR-14) blocks and reports as a violation.
z.config({ jitless: true });

const id = z.uuid();
const isoDateTime = z.iso.datetime();
const isoDate = z.iso.date();
const int = (min: number, max: number) => z.int().min(min).max(max);
const text = (min: number, max: number) => z.string().trim().min(min).max(max);
/** 128-bit random value, base64url encoded (22 chars). */
const shareId = z.string().regex(/^[A-Za-z0-9_-]{22}$/);
/** Hex SHA-256 digest. */
const sha256Hex = z.string().regex(/^[0-9a-f]{64}$/);
/** Local media id or cloud storage path of an image. */
const imagePath = z.string().min(1).max(200);

// ---- allow-lists ----------------------------------------------------------

export const ROLES = ['batter', 'bowler', 'all_rounder', 'wicket_keeper'] as const;
export const BAT_HANDS = ['right', 'left'] as const;
export const BOWL_STYLES = [
  'none',
  'right_arm_fast', 'right_arm_medium', 'right_arm_off_spin', 'right_arm_leg_spin',
  'left_arm_fast', 'left_arm_medium', 'left_arm_orthodox', 'left_arm_wrist_spin',
] as const;
export const BALL_TYPES = ['tennis', 'leather', 'other'] as const;
export const TOURNAMENT_FORMATS = ['league', 'knockout', 'groups_knockout'] as const;
export const MATCH_STAGES = ['league', 'group', 'knockout'] as const;
export const MATCH_STATUSES = ['scheduled', 'live', 'completed', 'abandoned'] as const;
export const TOSS_DECISIONS = ['bat', 'bowl'] as const;
export const EXTRAS = ['none', 'wd', 'nb', 'b', 'lb'] as const;
export const DISMISSALS = [
  'bowled', 'caught', 'caught_and_bowled', 'lbw', 'run_out', 'stumped', 'hit_wicket',
] as const;
export const RETIRE_MODES = ['hurt', 'out'] as const;
export const PENALTY_SIDES = ['batting', 'bowling'] as const;
export const BATTER_ENDS = ['striker', 'non_striker'] as const;
/** How a scorer can stop a match. A walk-over is not here: it has no balls. */
export const STOP_KINDS = ['no_result', 'abandoned'] as const;
/** The highest target that a scorer can type. */
export const MAX_TARGET = 999;

// ---- common columns -------------------------------------------------------

const common = {
  id,
  /** null until a signed-in user claims the record. */
  ownerId: id.nullable(),
  createdAt: isoDateTime,
  updatedAt: isoDateTime,
  /** Soft delete: null while the record is live. */
  deletedAt: isoDateTime.nullable(),
  /** +1 per write. */
  rev: z.int().min(0),
};

// ---- entities -------------------------------------------------------------

export const teamSchema = z.strictObject({
  ...common,
  name: text(2, 40),
  shortName: z.string().regex(/^[A-Z]{2,4}$/, 'Short name must be 2-4 capital letters A-Z'),
  colour: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  logoPath: imagePath.nullable(),
});

export const playerSchema = z.strictObject({
  ...common,
  fullName: text(2, 60),
  shortName: text(1, 20).nullable(),
  role: z.enum(ROLES),
  batHand: z.enum(BAT_HANDS),
  bowlStyle: z.enum(BOWL_STYLES),
  jersey: int(0, 999).nullable(),
  photoPath: imagePath.nullable(),
});

export const squadMemberSchema = z.strictObject({
  ...common,
  teamId: id,
  playerId: id,
});

export const tournamentSchema = z.strictObject({
  ...common,
  name: text(2, 60),
  startsOn: isoDate,
  endsOn: isoDate.nullable(),
  ballType: z.enum(BALL_TYPES),
  overs: int(1, 50),
  format: z.enum(TOURNAMENT_FORMATS),
  groups: int(1, 8),
  qualifyPerGroup: int(1, 32).nullable(),
  pointsWin: int(0, 10),
  pointsTie: int(0, 10),
  pointsNr: int(0, 10),
  shareId: shareId.nullable(),
  shareEnabled: z.boolean(),
});

export const tournamentTeamSchema = z.strictObject({
  ...common,
  tournamentId: id,
  teamId: id,
  groupNo: int(1, 8).nullable(),
  seed: int(1, 32).nullable(),
});

export const tournamentAdminSchema = z.strictObject({
  ...common,
  tournamentId: id,
  /** null until the invite is accepted. */
  userId: id.nullable(),
  invitedEmailHash: sha256Hex,
  inviteTokenHash: sha256Hex,
  acceptedAt: isoDateTime.nullable(),
});

export const matchResultSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('win'), winner: id, text: text(1, 140) }),
  /** `through`, also below: the team that the scorer sends to the next round of a knockout. */
  z.strictObject({ kind: z.literal('tie'), text: text(1, 140), through: id.optional() }),
  z.strictObject({ kind: z.literal('no_result'), reason: text(1, 140), through: id.optional() }),
  z.strictObject({ kind: z.literal('abandoned'), reason: text(1, 140), through: id.optional() }),
  z.strictObject({ kind: z.literal('walk_over'), winner: id, reason: text(1, 140) }),
]);

/** Most players a side can name for one match. */
export const MAX_XI = 15;
const xi = z.array(id).max(MAX_XI);

export const matchSchema = z.strictObject({
  ...common,
  tournamentId: id.nullable(),
  stage: z.enum(MATCH_STAGES).nullable(),
  round: int(1, 64).nullable(),
  groupNo: int(1, 8).nullable(),
  bracketSlot: int(0, 63).nullable(),
  teamA: id,
  teamB: id,
  overs: int(1, 50),
  ballType: z.enum(BALL_TYPES),
  ground: text(1, 60).nullable(),
  startsAt: isoDateTime.nullable(),
  tossWinner: id.nullable(),
  tossDecision: z.enum(TOSS_DECISIONS).nullable(),
  xiA: xi,
  xiB: xi,
  captainA: id.nullable(),
  captainB: id.nullable(),
  keeperA: id.nullable(),
  keeperB: id.nullable(),
  status: z.enum(MATCH_STATUSES),
  result: matchResultSchema.nullable(),
  shareId: shareId.nullable(),
  shareEnabled: z.boolean(),
});

// ---- match events ---------------------------------------------------------
// Append-only. Undo sets deletedAt on the last live event. M2 adds fields to
// these payloads; add new kinds to matchEventSchema below.

const eventBase = z.strictObject({
  ...common,
  matchId: id,
  seq: z.int().min(0),
  /** 1 and 2 are the main innings; 3+ are super overs. */
  innings: z.int().min(1),
});

const event = <K extends string, P extends z.ZodType>(kind: K, payload: P) =>
  eventBase.extend({ kind: z.literal(kind), payload });

/** Most characters of the note of a ball. */
export const MAX_NOTE = 140;

export const wicketSchema = z.strictObject({
  type: z.enum(DISMISSALS),
  playerOut: id,
  fielder: id.optional(),
});

export const ballPayloadSchema = z.strictObject({
  runs: int(0, 7),
  extra: z.enum(EXTRAS),
  boundary: z.boolean(),
  striker: id,
  nonStriker: id,
  bowler: id,
  wicket: wicketSchema.optional(),
  commentary: text(1, MAX_NOTE).optional(),
});

export const matchEventSchema = z.discriminatedUnion('kind', [
  event('ball', ballPayloadSchema),
  event('retire', z.strictObject({ player: id, mode: z.enum(RETIRE_MODES) })),
  event('penalty', z.strictObject({ side: z.enum(PENALTY_SIDES), runs: z.literal(5) })),
  event('reduce', z.strictObject({
    innings: z.int().min(1),
    overs: int(1, 50),
    revisedTarget: int(1, MAX_TARGET).optional(),
  })),
  event('bowler_change', z.strictObject({ bowler: id })),
  event('batter_in', z.strictObject({ player: id, end: z.enum(BATTER_ENDS) })),
  event('swap', z.strictObject({})),
  /** Only retired hurt batters are left, and none of them comes back. */
  event('innings_end', z.strictObject({})),
  event('super_over_start', z.strictObject({})),
  event('result_override', z.strictObject({
    kind: z.enum(STOP_KINDS),
    reason: text(1, 140),
  })),
]);
