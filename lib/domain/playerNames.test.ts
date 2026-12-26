import { describe, expect, it } from 'vitest';
import { checkNames, MAX_NAMES, parseNames, PlayerNamesError } from './playerNames';

describe('AC-97: names from a pasted text', () => {
  it('cleans numbers, bullets, spaces and empty lines, and keeps the order', () => {
    expect(parseNames('1. Kamal  Perera\r\n\r\n 2) Nimal Silva \n- Ruwan\n• Saman\n5\tAjith de Silva\n')).toEqual([
      'Kamal Perera', 'Nimal Silva', 'Ruwan', 'Saman', 'Ajith de Silva',
    ]);
  });
  it('cleans other common list marks', () => {
    expect(parseNames('– Ruwan\n1 - Kamal\n(3) Saman\n- 2. Nimal\n-')).toEqual(['Ruwan', 'Kamal', 'Saman', 'Nimal']);
  });
  it('splits one line at commas, but keeps a comma inside a list of lines', () => {
    expect(parseNames('Kamal, Nimal ,, Ruwan')).toEqual(['Kamal', 'Nimal', 'Ruwan']);
    expect(parseNames('Perera, Kamal\nNimal')).toEqual(['Perera, Kamal', 'Nimal']);
  });
  it('keeps digits and hyphens that belong to the name', () => {
    expect(parseNames('7up Kid\nAnne-Marie\nPlayer 10')).toEqual(['7up Kid', 'Anne-Marie', 'Player 10']);
  });
  it('gives no names for an empty text', () => expect(parseNames(' \n \n')).toEqual([]));
});

describe('AC-98: refused lists', () => {
  const many = Array.from({ length: MAX_NAMES }, (_, i) => `Player ${i}`);
  it.each([
    ['an empty list', [], [], 'Type at least one name.'],
    ['a short name', ['Kamal', 'X'], [], '"X"'],
    ['a long name', ['a'.repeat(61)], [], `Check "${'a'.repeat(60)}…"`],
    ['a name twice', ['Kamal', 'KAMAL'], [], '"KAMAL" is more than once'],
    ['a name in the squad', ['kamal perera'], ['Kamal  Perera'], '"kamal perera" is already in this squad'],
    ['too many names', [...many, 'One More'], [], 'This list has 51'],
  ])('refuses %s', (_, names, taken, message) => {
    expect(() => checkNames(names, taken)).toThrow(PlayerNamesError);
    expect(() => checkNames(names, taken)).toThrow(message);
  });
  it('accepts names at the limits', () => {
    expect(() => checkNames(many, ['Someone Else'])).not.toThrow();
    expect(() => checkNames(['Al', 'a'.repeat(60)], [])).not.toThrow();
  });
});
