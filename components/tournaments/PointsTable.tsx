'use client';

import Link from 'next/link';
import { usePointsTable } from '@/lib/db/hooks';
import { nrrText } from '@/lib/domain/standings';
import { groupName } from '@/lib/domain/groups';
import type { Team } from '@/lib/domain/types';

const COLS = ['Team', 'P', 'W', 'L', 'T', 'NR', 'Pts', 'NRR'];

export default function PointsTable({ tournamentId, teams }: { tournamentId: string; teams: Team[] }) {
  const table = usePointsTable(tournamentId);
  const names = new Map(teams.map((t) => [t.id, t.name]));
  const name = (id: string) => names.get(id) ?? 'Unknown team';
  let body = <p className="note">Loading points table…</p>;
  if (table && 'broken' in table) {
    const { id, teamA, teamB } = table.broken;
    body = (
      <p className="errbar" role="alert">
        The points table cannot be shown, because the record of one match is broken: <Link href={`/match?id=${id}`}>{name(teamA)} v {name(teamB)}</Link>
      </p>
    );
  } else if (table?.finished === 0) body = <p className="note">The table starts after the first finished match.</p>;
  else if (table) body = (
    <>
      {table.groups.map((rows, i) => (
        <div key={i} className="scroll">
          {table.groups.length > 1 && <h4 id={`points-${i}`}>{groupName(i)}</h4>}
          <table className="points" aria-labelledby={table.groups.length > 1 ? `points-${i}` : 'points-h'}>
            <thead><tr>{COLS.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.teamId}>
                  <th scope="row">{name(r.teamId)}</th>
                  <td>{r.p}</td><td>{r.w}</td><td>{r.l}</td><td>{r.t}</td><td>{r.nr}</td><td className="n">{r.pts}</td><td>{nrrText(r.nrr)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
      <p className="note">P played, W won, L lost, T tied, NR no result, Pts points, NRR net run rate. Only finished matches count.</p>
    </>
  );
  return <section className="card mt" aria-labelledby="points-h"><h3 id="points-h">Points table</h3>{body}</section>;
}
