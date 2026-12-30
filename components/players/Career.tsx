'use client';

import { useState } from 'react';
import Link from 'next/link';
import { BALL_LABELS } from '@/components/match-setup/TeamStep';
import { day } from '@/components/tournaments/TournamentList';
import { career, filterKeys, filterMatches, lastInnings, type CareerMatch } from '@/lib/domain/career';
import { BALL_TYPES } from '@/lib/domain/schemas';
import { useCareer, useFiguresKept } from '@/lib/db/hooks';

const date = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

function LastInnings({ playerId, matches, teams }: { playerId: string; matches: CareerMatch[]; teams: Map<string, string> }) {
  const rows = lastInnings(playerId, matches);
  return (
    <section aria-labelledby="innings-h">
      <h4 id="innings-h">Last 10 innings</h4>
      {rows.length === 0 ? <p className="note">Has not batted or bowled yet.</p> : (
        <table className="leaders innings" aria-labelledby="innings-h">
          <thead><tr><th scope="col">Against</th><th scope="col">Batting</th><th scope="col">Bowling</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <th scope="row"><Link href={`/match?id=${encodeURIComponent(r.id)}`}>{teams.get(r.against)}</Link><small>{date(r.at)}</small></th>
                <td>{r.bat ?? <span className="no">Did not bat</span>}</td>
                <td>{r.bowl ?? <span className="no">Did not bowl</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

function CareerRecord({ playerId }: { playerId: string }) {
  const data = useCareer(playerId);
  const [chosen, setChosen] = useState('all');
  if (!data) return <p className="note" role="status">Loading the career record…</p>;
  if ('broken' in data) {
    return (
      <p className="errbar" role="alert">
        The career record cannot be shown, because the record of one match is broken: <Link href={`/match?id=${encodeURIComponent(data.broken.id)}`}>{data.name}</Link>
      </p>
    );
  }
  if (data.matches.length === 0) return <p className="note">The career record starts after the first finished match of this player.</p>;
  const { matches, teams, tournaments } = data, keys = new Set(matches.flatMap(filterKeys));
  const groups: [string, [string, string][]][] = [
    ['Tournament', [...tournaments].sort((a, b) => b.startsOn.localeCompare(a.startsOn)).map((t) => [`tournament:${t.id}`, `${t.name} (${day(t.startsOn)})`])],
    ['Team', [...teams].map(([id, name]): [string, string] => [`team:${id}`, name]).sort((a, b) => a[1].localeCompare(b[1]))],
    ['Ball type', BALL_TYPES.map((b) => [`ball:${b}`, BALL_LABELS[b]])],
  ];
  const filter = keys.has(chosen) ? chosen : 'all'; // Undo can take away the only match of a filter
  const shown = filterMatches(matches, filter), record = career(playerId, shown);
  return (
    <>
      <label htmlFor="career-show">Show</label>
      <select id="career-show" value={filter} onChange={(e) => setChosen(e.target.value)}>
        <option value="all">All matches</option>
        {groups.map(([title, all]) => [title, all.filter(([key]) => keys.has(key))] as const).filter(([, all]) => all.length > 0).map(([title, all]) => (
          <optgroup key={title} label={title}>{all.map(([key, label]) => <option key={key} value={key}>{label}</option>)}</optgroup>
        ))}
      </select>
      <p role="status">{record.matches === 1 ? '1 match' : `${record.matches} matches`}</p>
      {record.parts.map(({ title, none, rows }) => (
        <section key={title} aria-label={title}>
          <h4>{title}</h4>
          {rows.length === 0 ? <p className="note">{none}</p> : (
            <dl className="figs">
              {rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
            </dl>
          )}
        </section>
      ))}
      <LastInnings playerId={playerId} matches={shown} teams={teams} />
      <p className="note">Only finished matches on this device count. A catch, run out or stumping counts only when the scorer chose the fielder.</p>
    </>
  );
}

export default function Career({ playerId }: { playerId: string }) {
  const kept = useFiguresKept('playerId', playerId);
  return (
    <section className="card career" aria-labelledby="career-h">
      <h3 id="career-h">Career record</h3>
      {kept ? <CareerRecord key={playerId} playerId={playerId} /> : <p className="note" role="status">Working out the figures of the matches…</p>}
    </section>
  );
}
