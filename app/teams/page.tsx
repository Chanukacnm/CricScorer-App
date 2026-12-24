'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import SearchBox from '@/components/ui/SearchBox';
import TeamForm from '@/components/teams/TeamForm';
import TeamList from '@/components/teams/TeamList';

export default function Page() {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [creating, setCreating] = useState(false);
  return (
    <main className="band">
      <div className="wrap">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h2>Teams</h2>
          {!creating && (
            <button type="button" className="btn pri" onClick={() => setCreating(true)}>
              New team
            </button>
          )}
        </div>
        {creating && (
          <TeamForm
            onSaved={(t) => router.push(`/team?id=${encodeURIComponent(t.id)}`)}
            onCancel={() => setCreating(false)}
          />
        )}
        <SearchBox label="Search teams" value={search} onChange={setSearch} placeholder="Name or short name" />
        <TeamList search={search} />
      </div>
    </main>
  );
}
