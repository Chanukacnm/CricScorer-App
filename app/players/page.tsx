'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import SearchBox from '@/components/ui/SearchBox';
import PlayerForm from '@/components/players/PlayerForm';
import PlayerList from '@/components/players/PlayerList';

export default function Page() {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [creating, setCreating] = useState(false);
  return (
    <main className="band">
      <div className="wrap">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h2>Players</h2>
          {!creating && (
            <button type="button" className="btn pri" onClick={() => setCreating(true)}>
              New player
            </button>
          )}
        </div>
        {creating && (
          <PlayerForm
            onSaved={(p) => router.push(`/player?id=${encodeURIComponent(p.id)}`)}
            onCancel={() => setCreating(false)}
          />
        )}
        <SearchBox label="Search players" value={search} onChange={setSearch} placeholder="Name or short name" />
        <PlayerList search={search} />
      </div>
    </main>
  );
}
