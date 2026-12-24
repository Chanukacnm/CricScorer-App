'use client';

import Link from 'next/link';
import { ROLE_LABELS } from '@/components/players/PlayerForm';
import { useMediaUrl } from '@/components/ui/ImagePicker';
import { usePlayers, useTeamsByPlayer } from '@/lib/db/hooks';
import type { Player } from '@/lib/domain/types';

const initials = (name: string) =>
  (name.match(/\p{L}+/gu) ?? [])
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

/** Photo, or an initials badge. All text is rendered as text (SR-16). */
export function PlayerBadge({ player, size = 48 }: { player: Player; size?: number }) {
  const url = useMediaUrl(player.photoPath);
  if (url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt="" width={size} height={size} style={{ borderRadius: '50%', objectFit: 'cover' }} />;
  }
  return (
    <span
      aria-hidden="true"
      className="num"
      style={{
        background: 'var(--green, #0d4a33)',
        color: '#fff',
        width: size,
        height: size,
        borderRadius: '50%',
        display: 'grid',
        placeItems: 'center',
        fontWeight: 700,
        fontSize: size / 3,
      }}
    >
      {initials(player.fullName)}
    </span>
  );
}

export default function PlayerList({ search }: { search: string }) {
  const players = usePlayers(search);
  const teamsByPlayer = useTeamsByPlayer();
  if (!players || !teamsByPlayer) return <p className="note">Loading players…</p>;
  if (players.length === 0) {
    return (
      <p className="note">{search.trim() ? 'No player matches this search.' : 'No players yet. Create your first player.'}</p>
    );
  }
  return (
    <ul style={{ listStyle: 'none', padding: 0, display: 'grid', gap: 10 }}>
      {players.map((p) => {
        const teams = teamsByPlayer.get(p.id) ?? [];
        return (
          <li key={p.id}>
            <Link
              href={`/player?id=${encodeURIComponent(p.id)}`}
              className="mcard"
              style={{ gridTemplateColumns: 'auto minmax(0,1fr)', gap: 12 }}
            >
              <PlayerBadge player={p} />
              <span>
                <strong>{p.fullName}</strong>
                <span className="note" style={{ display: 'block' }}>
                  {ROLE_LABELS[p.role]}
                  {p.jersey !== null && ` · #${p.jersey}`}
                  {' · '}
                  {teams.length > 0 ? teams.map((t) => t.name).join(', ') : 'No team'}
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
