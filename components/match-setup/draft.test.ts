import { describe, expect, it } from 'vitest';
import { newSide, problem, toDraft, tooMany, toSetup, type Draft } from './draft';

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const names = { A: 'Reds', B: 'Blues' }, offered = [id(1), id(2)];
const good: Draft = {
  ...toDraft(),
  A: { team: id(1), xi: [id(11), id(12)], captain: id(11), keeper: id(12) },
  B: { team: id(2), xi: [id(21), id(22)], captain: id(21), keeper: id(21) },
  toss: 'B', decision: 'bowl',
};
const why = (step: Parameters<typeof problem>[0], patch: Partial<Draft>) => problem(step, { ...good, ...patch }, names, offered);

describe('checks of the setup steps (AC-9)', () => {
  it('accepts a complete match', () => {
    expect((['teams', 'xi', 'toss'] as const).map((s) => why(s, {}))).toEqual(['', '', '']);
  });
  it('refuses missing, same and archived teams, and wrong overs or ground', () => {
    expect(why('teams', { B: newSide() })).toBe('Choose both teams.');
    expect(why('teams', { B: newSide(id(3)) })).toBe('Choose both teams.');
    expect(why('teams', { B: newSide(id(1)) })).toBe('Choose two different teams.');
    for (const overs of ['', '0', '51', '2.5', 'ten']) expect(why('teams', { overs }), overs).toMatch(/^Overs must/);
    for (const overs of ['1', '50']) expect(why('teams', { overs })).toBe('');
    expect(why('teams', { startsAt: '202612-01-01T10:00' })).toBe('The date is not valid.');
    expect(why('teams', { ground: 'x'.repeat(61) })).toMatch(/at most 60/);
  });
  it('refuses a short or long XI, and a missing captain or keeper', () => {
    expect(why('xi', { B: { ...good.B, xi: [id(21)] } })).toBe('Choose at least 2 players for Blues.');
    expect(why('xi', { A: { ...good.A, xi: Array.from({ length: 16 }, (_, i) => id(30 + i)) } })).toBe('Reds can have at most 15 players.');
    expect(why('xi', { B: { ...good.B, xi: [id(21), id(11)] } })).toBe('A player can be in only one of the two teams.');
    expect(why('xi', { A: { ...good.A, captain: id(99) } })).toBe('Choose the captain of Reds.');
    expect(why('xi', { A: { ...good.A, keeper: id(99) } })).toBe('Choose the wicket-keeper of Reds.');
    expect(why('xi', { A: { ...good.A, captain: '' } })).toBe('Choose the captain of Reds.');
    expect(why('xi', { B: { ...good.B, keeper: '' } })).toBe('Choose the wicket-keeper of Blues.');
  });
  it('save for later refuses only an XI that is too long', () => {
    const xi = (n: number) => Array.from({ length: n }, (_, i) => id(30 + i));
    expect(tooMany({ ...good, B: { ...good.B, xi: xi(16) } }, names)).toBe('Blues can have at most 15 players.');
    expect([0, 1, 15].map((n) => tooMany({ ...good, B: { ...good.B, xi: xi(n) } }, names))).toEqual(['', '', '']);
  });
  it('refuses a toss that is not complete', () => {
    expect([why('toss', { toss: '' }), why('toss', { decision: '' })]).toEqual(Array(2).fill('Choose who won the toss and what they chose.'));
  });
});

it('a stored match comes back as the same draft', () => {
  const d: Draft = { ...good, ground: 'Main Park', startsAt: '2026-12-27T09:30', ballType: 'leather', overs: '12' };
  const setup = toSetup(d);
  expect(setup).toMatchObject({ tossWinner: id(2), tossDecision: 'bowl', overs: 12, startsAt: new Date('2026-12-27T09:30').toISOString() });
  expect(toDraft(setup as Parameters<typeof toDraft>[0])).toEqual(d);
  const empty: Draft = { ...toDraft(), A: newSide(id(1)), B: newSide(id(2)) };
  expect(toSetup(empty)).toMatchObject({ ground: null, startsAt: null, captainA: null, tossWinner: null, tossDecision: null });
  expect(toDraft(toSetup(empty) as Parameters<typeof toDraft>[0])).toEqual(empty);
});
