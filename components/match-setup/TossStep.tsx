import type { TeamKey } from '@/lib/domain/scoring';
import type { Draft } from './draft';

export default function TossStep({ d, names, set }: { d: Draft; names: Record<TeamKey, string>; set: (patch: Partial<Draft>) => void }) {
  return (
    <>
      <div role="group" aria-label="Who won the toss">
        <p className="lbl">Who won the toss</p>
        <div className="opts pick">
          {(['A', 'B'] as const).map((k) => <button key={k} type="button" aria-pressed={d.toss === k} onClick={() => set({ toss: k })}>{names[k]}</button>)}
        </div>
      </div>
      <div role="group" aria-label="They chose to">
        <p className="lbl">They chose to</p>
        <div className="opts pick">
          {(['bat', 'bowl'] as const).map((v) => <button key={v} type="button" aria-pressed={d.decision === v} onClick={() => set({ decision: v })}>{v === 'bat' ? 'Bat' : 'Bowl'}</button>)}
        </div>
      </div>
    </>
  );
}
