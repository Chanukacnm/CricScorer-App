'use client';

import Link from 'next/link';
import { useLiveQuery } from 'dexie-react-hooks';
import { useMediaUrl } from '@/components/ui/ImagePicker';
import { useTeams } from '@/lib/db/hooks';
import { getDb } from '@/lib/db/schema';
import type { Team } from '@/lib/domain/types';

/** Logo, or a colour badge with the short name. All text is rendered as text (SR-16). */
export function TeamBadge({ team, size = 48 }: { team: Team; size?: number }) {
  const url = useMediaUrl(team.logoPath);
  if (url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt="" width={size} height={size} style={{ borderRadius: 12, objectFit: 'cover' }} />;
  }
  return (
    <span
      aria-hidden="true"
      className="num"
      style={{
        background: team.colour,
        color: '#fff',
        width: size,
        height: size,
        borderRadius: 12,
        display: 'grid',
        placeItems: 'center',
        fontWeight: 700,
        fontSize: size / 3,
        textShadow: '0 0 3px #000',
      }}
    >
      {team.shortName}
    </span>
  );
}

/** Active squad size per team id. Archived players do not count. */
function useSquadSizes() {
  return useLiveQuery(async () => {
    const db = getDb();
    const [links, players] = await Promise.all([db.squadMembers.toArray(), db.players.toArray()]);
    const live = new Set(players.filter((p) => p.deletedAt === null).map((p) => p.id));
    const sizes = new Map<string, number>();
    for (const l of links) {
      if (l.deletedAt === null && live.has(l.playerId)) sizes.set(l.teamId, (sizes.get(l.teamId) ?? 0) + 1);
    }
    return sizes;
  }, []);
}

export default function TeamList({ search }: { search: string }) {
  const teams = useTeams(search);
  const sizes = useSquadSizes();
  if (!teams || !sizes) return <p className="note">Loading teams…</p>;
  if (teams.length === 0) {
    return <p className="note">{search.trim() ? 'No team matches this search.' : 'No teams yet. Create your first team.'}</p>;
  }
  return (
    <ul style={{ listStyle: 'none', padding: 0, display: 'grid', gap: 10 }}>
      {teams.map((t) => {
        const n = sizes.get(t.id) ?? 0;
        return (
          <li key={t.id}>
            <Link
              href={`/team?id=${encodeURIComponent(t.id)}`}
              className="mcard"
              style={{ gridTemplateColumns: 'auto minmax(0,1fr)', gap: 12 }}
            >
              <TeamBadge team={t} />
              <span>
                <strong>{t.name}</strong>
                <span className="note" style={{ display: 'block' }}>
                  {t.shortName} · {n} {n === 1 ? 'player' : 'players'}
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
