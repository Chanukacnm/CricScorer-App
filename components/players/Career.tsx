'use client';

import Link from 'next/link';
import { useCareer, useFiguresKept } from '@/lib/db/hooks';

function CareerRecord({ playerId }: { playerId: string }) {
  const data = useCareer(playerId);
  if (!data) return <p className="note" role="status">Loading the career record…</p>;
  if ('broken' in data) {
    return (
      <p className="errbar" role="alert">
        The career record cannot be shown, because the record of one match is broken: <Link href={`/match?id=${encodeURIComponent(data.broken.id)}`}>{data.name}</Link>
      </p>
    );
  }
  if (data.matches === 0) return <p className="note">The career record starts after the first finished match of this player.</p>;
  return (
    <>
      <p>{data.matches === 1 ? '1 match' : `${data.matches} matches`}</p>
      {data.parts.map(({ title, none, rows }) => (
        <section key={title} aria-label={title}>
          <h4>{title}</h4>
          {rows.length === 0 ? <p className="note">{none}</p> : (
            <dl className="figs">
              {rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
            </dl>
          )}
        </section>
      ))}
      <p className="note">Only finished matches on this device count. A catch, run out or stumping counts only when the scorer chose the fielder.</p>
    </>
  );
}

export default function Career({ playerId }: { playerId: string }) {
  const kept = useFiguresKept('playerId', playerId);
  return (
    <section className="card career" aria-labelledby="career-h">
      <h3 id="career-h">Career record</h3>
      {kept ? <CareerRecord playerId={playerId} /> : <p className="note" role="status">Working out the figures of the matches…</p>}
    </section>
  );
}
