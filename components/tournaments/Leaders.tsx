'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useLeaders } from '@/lib/db/hooks';
import { LEADER_LISTS, type LeaderList } from '@/lib/domain/leaders';
import { pl } from '@/lib/domain/engine';
import type { Team } from '@/lib/domain/types';

export default function Leaders({ tournamentId, teams }: { tournamentId: string; teams: Team[] }) {
  const data = useLeaders(tournamentId);
  const [list, setList] = useState<LeaderList>('runs');
  const names = new Map(teams.map((t) => [t.id, t.name]));
  const name = (id: string) => names.get(id) ?? 'Unknown team';
  let body = <p className="note">Loading leaders…</p>;
  if (data && 'broken' in data) {
    const { id, teamA, teamB } = data.broken;
    body = (
      <p className="errbar" role="alert">
        The leaders cannot be shown, because the record of one match is broken: <Link href={`/match?id=${encodeURIComponent(id)}`}>{name(teamA)} v {name(teamB)}</Link>
      </p>
    );
  } else if (data?.finished === 0) body = <p className="note">The leaders start after the first finished match.</p>;
  else if (data) {
    const { rows, more } = data.lists[list];
    body = (
      <>
        <label htmlFor="leaders-list">List</label>
        <select id="leaders-list" value={list} onChange={(e) => setList(e.target.value as LeaderList)}>
          {Object.entries(LEADER_LISTS).map(([k, { title }]) => <option key={k} value={k}>{title}</option>)}
        </select>
        {rows.length === 0 ? <p className="note">{LEADER_LISTS[list].none}</p> : (
          <table className="leaders" aria-label={LEADER_LISTS[list].title}>
            <thead><tr><th scope="col">No.</th><th scope="col">Player</th><th scope="col">Figures</th></tr></thead>
            <tbody>
              {rows.map((r) => {
                const p = data.people.get(r.id)!;
                return (
                  <tr key={r.id}>
                    <td>{r.place}</td>
                    <th scope="row">
                      {p.deletedAt === null ? <Link href={`/player?id=${encodeURIComponent(p.id)}`}>{p.fullName}</Link> : p.fullName}
                      <small>{r.teams.map(name).join(', ')}</small>
                    </th>
                    <td className="n">{r.text}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        {more > 0 && <p className="note">{pl(more, 'more player')} with the same figures as number {rows.at(-1)!.place}.</p>}
        <p className="note">Only finished matches count.</p>
      </>
    );
  }
  return <section className="card mt" aria-labelledby="leaders-h"><h3 id="leaders-h">Leaders</h3>{body}</section>;
}
