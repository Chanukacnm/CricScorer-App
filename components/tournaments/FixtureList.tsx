'use client';

import { useRef, useState } from 'react';
import MatchCard, { whenWhere } from '@/components/matches/MatchCard';
import { makeDraw } from '@/lib/db/knockout';
import { makeFixtures, removeFixtures, TournamentRuleError } from '@/lib/db/tournaments';
import { groupName } from '@/lib/domain/groups';
import type { Match, Team, Tournament } from '@/lib/domain/types';
import Bracket from './Bracket';
import GroupPicker from './GroupPicker';
import Qualifiers from './Qualifiers';
import SwapTeams from './SwapTeams';

/** The ids in a random order. */
const shuffled = (ids: string[]) => {
  const keys = crypto.getRandomValues(new Uint32Array(ids.length));
  return ids.map((id, i) => ({ id, key: keys[i] })).sort((a, b) => a.key - b.key).map((x) => x.id);
};

interface Props { tournament: Tournament; teams: Team[]; draw: string[]; groups: string[][]; matches: Match[]; knockout: boolean }

/** The league or group matches of a tournament, or its knockout. */
export default function FixtureList({ tournament: { id: tournamentId, format, qualifyPerGroup }, teams, draw, groups, matches: all, knockout }: Props) {
  const [asking, setAsking] = useState<'swap' | 'remove' | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const title = useRef<HTMLHeadingElement>(null), working = useRef(false);

  const names = new Map(teams.map((t) => [t.id, t.name]));
  // By date, matches without a date last ('9' sorts after every year), then by the first team.
  const order = (m: Match) => `${m.startsAt ?? '9'} ${names.get(m.teamA)}`;
  const grouped = format === 'groups_knockout', matches = all.filter((m) => (m.stage === 'knockout') === knockout);
  const what = grouped && knockout ? 'the knockout' : 'all fixtures', titleId = knockout ? 'knock-h' : 'fix-h';
  const lists = knockout ? [] : groups.flatMap((ids, i) => {
    const own = matches.filter((m) => !grouped || m.groupNo === i + 1);
    return [...new Set(own.map((m) => m.round!))].sort((a, b) => a - b).map((round) => ({ ids, round, own, label: grouped ? `${groupName(i)}, round ${round}` : `Round ${round}` }));
  });

  /** The pressed button goes away, so the focus goes to the title. */
  function close() {
    setAsking(null);
    title.current?.focus();
  }

  async function run(work: () => Promise<void>, done = close, wait = true) {
    if (wait && working.current) return; // a second fast tap
    working.current = true;
    setBusy(true);
    setErr('');
    try {
      await work();
      setAsking(null); // a walk-over hides an open question: it must not come back later
      done();
    } catch (e) {
      console.error('CricScorer: could not change the fixtures', tournamentId, e);
      setErr(e instanceof TournamentRuleError ? e.message : 'The fixtures could not be saved. Please try again.');
      close(); // the message is below the title
    }
    working.current = false;
    setBusy(false);
  }

  return (
    <section className="card mt" aria-labelledby={titleId}>
      <h3 id={titleId} ref={title} tabIndex={-1}>{grouped && knockout ? 'Knockout' : 'Fixtures'} ({matches.length})</h3>
      <p className="err" role="alert">{err}</p>
      {knockout && matches.length > 0 && <Bracket draw={draw} matches={matches} names={names} busy={busy} run={run} />}
      {knockout && grouped && matches.length === 0 && (
        <Qualifiers tournamentId={tournamentId} best={qualifyPerGroup!} open={all.filter((m) => m.status !== 'completed' && m.status !== 'abandoned').length} names={names} busy={busy} run={run} />
      )}
      {knockout && !grouped && matches.length === 0 && (
        <>
          <p>Draw the teams at random. You can remove the draw and make it again, until the first match starts.</p>
          <button type="button" className="btn pri" disabled={busy} onClick={() => run(() => makeDraw(tournamentId, shuffled(teams.map((t) => t.id))))}>Make the draw</button>
        </>
      )}
      {!knockout && matches.length === 0 && (
        <>
          {grouped && <GroupPicker tournamentId={tournamentId} teams={teams} groups={groups} run={(work) => run(work, () => {}, false)} />}
          <p>Make all matches of the {grouped ? 'groups' : 'league'}. You can set the date and ground of each match after that.</p>
          <div className="row">
            <button type="button" className="btn pri" disabled={busy} onClick={() => run(() => makeFixtures(tournamentId, false))}>Teams play once</button>
            <button type="button" className="btn pri" disabled={busy} onClick={() => run(() => makeFixtures(tournamentId, true))}>Teams play twice</button>
          </div>
        </>
      )}
      {lists.map(({ ids, round, own, label }) => {
        const list = own.filter((m) => m.round === round).sort((a, b) => order(a).localeCompare(order(b)));
        const rest = teams.filter((t) => ids.includes(t.id) && !list.some((m) => m.teamA === t.id || m.teamB === t.id));
        return (
          <div key={label} role="group" aria-label={label}>
            <h4>{label}</h4>
            <ul className="mlist">
              {list.map((m) => (
                <MatchCard key={m.id} match={m} names={names} info={whenWhere(m)} />
              ))}
            </ul>
            {rest.length > 0 && <p className="note">No match in this round: {rest.map((t) => t.name).join(', ')}</p>}
          </div>
        );
      })}
      {matches.length > 0 && matches.every((m) => m.status === 'scheduled') && (asking === 'swap' ? (
        <SwapTeams tournamentId={tournamentId} draw={draw} teams={teams.filter((t) => draw.includes(t.id))} busy={busy} run={run} onCancel={close} />
      ) : asking === 'remove' ? (
        <div className="row mt" role="group" aria-label="Confirm remove">
          <span>Remove {what}? The dates, grounds and players of these matches are lost.</span>
          <button type="button" className="btn red" disabled={busy} onClick={() => run(() => removeFixtures(tournamentId, knockout ? 'knockout' : undefined))}>Yes, remove</button>
          <button type="button" className="btn" autoFocus onClick={close}>Keep {knockout && grouped ? 'the knockout' : 'fixtures'}</button>
        </div>
      ) : (
        <div className="row mt">
          {knockout && draw.length > 2 && <button type="button" className="btn" onClick={() => setAsking('swap')}>Swap two teams</button>}
          <button type="button" className="btn" onClick={() => setAsking('remove')}>Remove {what}</button>
        </div>
      ))}
    </section>
  );
}
