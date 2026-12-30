'use client';

import Link from 'next/link';
import { useTournaments } from '@/lib/db/hooks';
import type { Tournament } from '@/lib/domain/types';

/** A stored day (no time) as text. It is read as local time, so it is the same day in every time zone. */
export const day = (iso: string) => new Date(`${iso}T00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
export const dates = (t: Tournament) => (t.endsOn && t.endsOn !== t.startsOn ? `${day(t.startsOn)} to ${day(t.endsOn)}` : day(t.startsOn));
export const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

export default function TournamentList() {
  const rows = useTournaments();
  if (!rows) return <p className="note">Loading tournaments…</p>;
  if (rows.length === 0) return <p className="note">No tournaments yet. Create your first tournament.</p>;
  return (
    <ul className="mlist mt">
      {rows.map(({ tournament: t, teams }) => (
        <li key={t.id}>
          <Link href={`/tournament?id=${encodeURIComponent(t.id)}`} className="mcard">
            <strong>{t.name}</strong>
            <span className="note">{dates(t)} · {count(t.overs, 'over')} · {count(teams, 'team')}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
