import { setGroup } from '@/lib/db/groups';
import { groupName } from '@/lib/domain/groups';
import type { Team } from '@/lib/domain/types';

interface Props { tournamentId: string; teams: Team[]; groups: string[][]; run: (work: () => Promise<void>) => void }

/** The user puts every team in a group. Each choice is stored at once. */
export default function GroupPicker({ tournamentId, teams, groups, run }: Props) {
  return (
    <>
      <p>Choose a group for every team. {groups.map((ids, i) => `${groupName(i)}: ${ids.length}`).join(' · ')}</p>
      <ul className="mlist">
        {teams.map((t) => (
          <li key={t.id} className="mcard pickgroup">
            <label htmlFor={`g-${t.id}`}>{t.name}</label>
            <select id={`g-${t.id}`} value={groups.findIndex((ids) => ids.includes(t.id)) + 1 || ''}
              onChange={(e) => { const no = Number(e.target.value) || null; run(() => setGroup(tournamentId, t.id, no)); }}>
              <option value="">No group</option>
              {groups.map((_, i) => <option key={i} value={i + 1}>{groupName(i)}</option>)}
            </select>
          </li>
        ))}
      </ul>
    </>
  );
}
