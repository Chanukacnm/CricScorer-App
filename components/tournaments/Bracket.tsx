'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { action, resultText, whenWhere } from '@/components/matches/MatchCard';
import { chooseWinner } from '@/lib/db/knockout';
import { bracket, isOpen, sameTeams, type Entrant, type Place } from '@/lib/domain/bracket';
import type { Match } from '@/lib/domain/types';

interface Work { busy: boolean; run: (work: () => Promise<void>, done: () => void) => void }
interface Props extends Work { draw: string[]; matches: Match[]; names: Map<string, string> }

function PlaceCard({ p, name, busy, run }: Work & { p: Place; name: (id: string) => string }) {
  const [asking, setAsking] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  const side = (e: Entrant) => ('team' in e ? name(e.team) : `Winner of match ${e.from}`);
  if (!p.b) return <li className="mcard place"><b>{side(p.a)}</b><span className="note">No match in this round</span></li>;
  // After Undo of an earlier result the match is stored, but its teams are not decided.
  const m = p.match && sameTeams(p, p.match.teamA, p.match.teamB) ? p.match : null;
  const open = isOpen(m?.result ?? null), walkOver = m?.result?.kind === 'walk_over';
  // The pressed button goes away, so the focus goes to the title of this match.
  const close = () => { setAsking(false); title.current?.focus(); };
  const choose = (teamId: string | null) => run(() => chooseWinner(m!.id, teamId), close);
  return (
    <li className="mcard place">
      <h5 ref={title} tabIndex={-1}>Match {p.no}</h5>
      {[p.a, p.b].map((e, i) => {
        const won = 'team' in e && e.team === p.winner;
        return <div key={i} className={won ? 'won' : undefined}>{side(e)}{won && ' ✓'}</div>;
      })}
      {m && <span className="note">{whenWhere(m)} · {resultText(m)}</span>}
      {m && ((asking && m.status === 'scheduled') || (open && p.winner === null) ? (
        <div className="row" role="group" aria-label={`Who goes through from match ${p.no}?`}>
          <span>{open ? `${m.result!.kind === 'tie' ? 'The match is tied' : 'The match has no winner'}. Who goes through?` : 'One team does not play. Who goes through?'}</span>
          {[m.teamA, m.teamB].map((id) => <button key={id} type="button" className="btn pri" disabled={busy} onClick={() => choose(id)}>{name(id)}</button>)}
          {!open && <button type="button" className="btn" autoFocus onClick={close}>Cancel</button>}
        </div>
      ) : (
        <div className="row">
          {!walkOver && <Link className="btn pri" href={`/match?id=${m.id}`} aria-label={`${action(m)} match ${p.no}`}>{action(m)}</Link>}
          {m.status === 'scheduled' && <button type="button" className="btn" aria-label={`Walk-over in match ${p.no}`} onClick={() => setAsking(true)}>Walk-over</button>}
          {(open || walkOver) && <button type="button" className="btn" disabled={busy} onClick={() => choose(null)}>{open ? 'Choose again' : 'Undo walk-over'}</button>}
        </div>
      ))}
    </li>
  );
}

export default function Bracket({ draw, matches, names, busy, run }: Props) {
  const name = (id: string) => names.get(id) ?? 'Unknown team';
  let rounds: Place[][];
  try {
    rounds = bracket(draw, matches);
  } catch (e) {
    console.error('CricScorer: the bracket is broken', matches[0].tournamentId, e);
    return <p className="errbar" role="alert">The bracket cannot be shown, because its record is broken. {e instanceof Error && e.message}</p>;
  }
  const title = (i: number) => ['Final', 'Semi-finals', 'Quarter-finals'][rounds.length - 1 - i] ?? `Round ${i + 1}`;
  const winner = rounds.at(-1)![0].winner;
  return (
    <>
      {winner !== null && <p className="hint">Winner of the tournament: <b>{name(winner)}</b></p>}
      <div className="bracket">
        {rounds.map((places, i) => (
          <div key={i} role="group" aria-label={title(i)}>
            <h4>{title(i)}</h4>
            <ul className="mlist">{places.map((p) => <PlaceCard key={p.slot} p={p} name={name} busy={busy} run={run} />)}</ul>
          </div>
        ))}
      </div>
    </>
  );
}
