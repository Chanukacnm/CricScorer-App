'use client';

import { useState } from 'react';
import { makeKnockout } from '@/lib/db/groups';
import { usePointsTable } from '@/lib/db/hooks';
import { cut, groupName } from '@/lib/domain/groups';

interface Props { tournamentId: string; best: number; open: number; names: Map<string, string>; busy: boolean; run: (work: () => Promise<void>) => void }

/** Makes the knockout from the tables. Asks who goes through when teams are level. `open` is the number of matches without a result. */
export default function Qualifiers({ tournamentId, best, open, names, busy, run }: Props) {
  const table = usePointsTable(tournamentId);
  const [picked, setPicked] = useState<string[]>([]);
  if (!table) return <p className="note">Loading…</p>;
  if ('broken' in table) return <p>The knockout can be made when the points tables are shown again.</p>;
  if (!table.finished) return <p className="note">You can make the knockout after the first group match has a result.</p>;
  const cuts = table.groups.map((rows) => cut(rows, best)), chosen = picked.filter((id) => cuts.some((c) => c.level.includes(id)));
  return (
    <>
      <p>The best {best} of each group {best === 1 ? 'goes' : 'go'} to the knockout. After that the group results cannot change, until you remove the knockout.</p>
      {open > 0 && <p><b>Group matches without a result: {open}.</b> They will not count.</p>}
      {cuts.map((c, i) => c.places > 0 && (
        <div key={i} role="group" aria-labelledby={`level${i}`}>
          <p id={`level${i}`}>{groupName(i)}: these teams are level in the table. Who goes through? Choose {c.places}.</p>
          <div className="opts pick">
            {c.level.map((id) => (
              <button key={id} type="button" aria-pressed={chosen.includes(id)}
                onClick={() => setPicked(chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id])}>{names.get(id) ?? 'Unknown team'}</button>
            ))}
          </div>
        </div>
      ))}
      <button type="button" className="btn pri mt" disabled={busy} onClick={() => run(() => makeKnockout(tournamentId, chosen))}>Make the knockout</button>
    </>
  );
}
