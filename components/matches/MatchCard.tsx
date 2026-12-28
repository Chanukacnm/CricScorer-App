import Link from 'next/link';
import type { Match } from '@/lib/domain/types';

const resultText = (m: Match) => (m.result ? ('text' in m.result ? m.result.text : m.result.reason) : null);

/** One match in a list. `info` comes before its status, `names` are the team names by id. */
export default function MatchCard({ match: m, names, info }: { match: Match; names?: Map<string, string>; info: string }) {
  const name = (id: string) => names?.get(id) ?? 'Unknown team';
  return (
    <li>
      <Link className="mcard" href={`/match?id=${m.id}`}>
        <b>{name(m.teamA)} v {name(m.teamB)}</b>
        <span className="note">{info} · {resultText(m) ?? (m.status === 'scheduled' ? 'Not started' : 'In progress')}</span>
        <span className="btn pri">{m.status === 'completed' ? 'View' : m.status === 'scheduled' ? 'Set up' : 'Resume'}</span>
      </Link>
    </li>
  );
}
