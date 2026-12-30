// React hooks over the local database. Each re-renders when the data changes.
// A hook returns undefined while loading; single-record hooks return null when
// the record does not exist.

import { useLiveQuery } from 'dexie-react-hooks';
import { loadLeaders } from './leaders';
import { loadPointsTable } from './pointsTable';
import {
  get,
  listEvents,
  listMatches,
  listPlayerTeams,
  listTeamsByPlayer,
  listSquad,
  searchPlayers,
  searchTeams,
  type MatchFilter,
} from './repo';
import { listTournaments, loadTournament } from './tournaments';

export const useTeams = (search = '') => useLiveQuery(() => searchTeams(search), [search]);

export const useTeam = (id: string | null) =>
  useLiveQuery(async () => (id ? ((await get('teams', id)) ?? null) : null), [id]);

export const usePlayers = (search = '') => useLiveQuery(() => searchPlayers(search), [search]);

export const usePlayer = (id: string | null) =>
  useLiveQuery(async () => (id ? ((await get('players', id)) ?? null) : null), [id]);

export const useSquad = (teamId: string | null) =>
  useLiveQuery(() => (teamId ? listSquad(teamId) : []), [teamId]);

export const useMatches = (filter: MatchFilter = {}) =>
  useLiveQuery(() => listMatches(filter), [filter.status, filter.tournamentId, filter.teamId]);

export const useMatch = (id: string | null) =>
  useLiveQuery(async () => (id ? ((await get('matches', id)) ?? null) : null), [id]);

export const useMatchEvents = (matchId: string | null) =>
  useLiveQuery(() => (matchId ? listEvents(matchId) : []), [matchId]);

export const useTournaments = () => useLiveQuery(() => listTournaments(), []);

export const useTournament = (id: string | null) => useLiveQuery(() => (id ? loadTournament(id) : null), [id]);

export const usePointsTable = (tournamentId: string) => useLiveQuery(() => loadPointsTable(tournamentId), [tournamentId]);

export const useLeaders = (tournamentId: string) => useLiveQuery(() => loadLeaders(tournamentId), [tournamentId]);

/** Active teams a player belongs to, sorted by name. */
export const usePlayerTeams = (playerId: string | null) =>
  useLiveQuery(() => (playerId ? listPlayerTeams(playerId) : []), [playerId]);

/** Active team names per player id, for the players list. */
export const useTeamsByPlayer = () => useLiveQuery(() => listTeamsByPlayer(), []);
