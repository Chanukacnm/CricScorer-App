'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import TournamentForm from '@/components/tournaments/TournamentForm';
import TournamentList from '@/components/tournaments/TournamentList';

export default function Page() {
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  return (
    <main className="band">
      <div className="wrap">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h2>Tournaments</h2>
          {!creating && <button type="button" className="btn pri" onClick={() => setCreating(true)}>New tournament</button>}
        </div>
        {creating
          ? <TournamentForm onSaved={(id) => router.push(`/tournament?id=${encodeURIComponent(id)}`)} onCancel={() => setCreating(false)} />
          : <TournamentList />}
      </div>
    </main>
  );
}
