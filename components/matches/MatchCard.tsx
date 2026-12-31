import Link from 'next/link';
import { resultText as text } from '@/lib/domain/engine';
import type { Match } from '@/lib/domain/types';

const when = (iso: string) => new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
export const whenWhere = (m: Match) => [m.startsAt ? when(m.startsAt) : 'No date yet', m.ground].filter(Boolean).join(' · ');
export const resultText = (m: Match) => (m.result ? text(m.result) : m.status === 'scheduled' ? 'Not started' : 'In progress');
export const action = (m: Match) => (m.status === 'completed' || m.status === 'abandoned' ? 'View' : m.status === 'scheduled' ? 'Set up' : 'Resume');

/** One match in a list. `info` comes before its status, `names` are the team names by id. */
export default function MatchCard({ match: m, names, info }: { match: Match; names?: Map<string, string>; info: string }) {
  const name = (id: string) => names?.get(id) ?? 'Unknown team';
  return (
    <li>
      <Link className="mcard" href={`/match?id=${m.id}`}>
        <b>{name(m.teamA)} v {name(m.teamB)}</b>
        <span className="note">{info} · {resultText(m)}</span>
        <span className="btn pri">{action(m)}</span>
      </Link>
    </li>
  );
}
