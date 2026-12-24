// Entity and event types shared by all layers. The zod schemas in
// ./schemas.ts are the single source of truth; these types are inferred.
//
// Fields are camelCase here (ownerId, createdAt, ...). Postgres columns are
// snake_case (owner_id, created_at, ...); the sync layer maps between them.

import type { z } from 'zod';
import type * as S from './schemas';

export type Team = z.infer<typeof S.teamSchema>;
export type Player = z.infer<typeof S.playerSchema>;
export type SquadMember = z.infer<typeof S.squadMemberSchema>;
export type Tournament = z.infer<typeof S.tournamentSchema>;
export type TournamentTeam = z.infer<typeof S.tournamentTeamSchema>;
export type TournamentAdmin = z.infer<typeof S.tournamentAdminSchema>;
export type Match = z.infer<typeof S.matchSchema>;
export type MatchResult = z.infer<typeof S.matchResultSchema>;
export type MatchEvent = z.infer<typeof S.matchEventSchema>;
export type MatchEventKind = MatchEvent['kind'];
export type BallPayload = z.infer<typeof S.ballPayloadSchema>;
export type Wicket = z.infer<typeof S.wicketSchema>;

export type Role = (typeof S.ROLES)[number];
export type BatHand = (typeof S.BAT_HANDS)[number];
export type BowlStyle = (typeof S.BOWL_STYLES)[number];
export type BallType = (typeof S.BALL_TYPES)[number];
export type TournamentFormat = (typeof S.TOURNAMENT_FORMATS)[number];
export type MatchStatus = (typeof S.MATCH_STATUSES)[number];
export type TossDecision = (typeof S.TOSS_DECISIONS)[number];
export type ExtraKind = (typeof S.EXTRAS)[number];
export type Dismissal = (typeof S.DISMISSALS)[number];

type DraftOf<E> = E extends MatchEvent ? Pick<E, 'innings' | 'kind' | 'payload'> : never;
/** An event before it is stored: the data layer adds id, match, order and times. */
export type EventDraft = DraftOf<MatchEvent>;
