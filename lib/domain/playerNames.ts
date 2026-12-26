// Many player names typed or pasted as one text.
import { playerSchema } from './schemas';

/** Most names added in one go. */
export const MAX_NAMES = 50;

/** The message is for the user. */
export class PlayerNamesError extends Error {
  override name = 'PlayerNamesError';
}

/** One name on each line, or on one line with commas. Numbers and bullets in front of a name are removed. */
export function parseNames(text: string): string[] {
  const all = text.trim();
  return all.split(all.includes('\n') ? '\n' : ',')
    .map((line) => line.trim().replace(/^(?:(?:\(?\d+[.)\s]|[-–—*•◦●])\s*)+/, '').replace(/\s+/g, ' ').trim())
    .filter((name) => name !== '');
}

const same = (name: string) => name.trim().replace(/\s+/g, ' ').toLowerCase();

/** Throws PlayerNamesError when these names cannot be added to a squad that has the players `taken`. */
export function checkNames(names: string[], taken: string[]): void {
  if (names.length === 0) throw new PlayerNamesError('Type at least one name.');
  if (names.length > MAX_NAMES) throw new PlayerNamesError(`Add at most ${MAX_NAMES} players at a time. This list has ${names.length}.`);
  const inSquad = new Set(taken.map(same)), seen = new Set<string>();
  for (const name of names) {
    const key = same(name);
    if (!playerSchema.shape.fullName.safeParse(name).success) throw new PlayerNamesError(`A name must be 2 to 60 characters. Check "${name.length > 60 ? `${name.slice(0, 60)}…` : name}".`);
    if (seen.has(key)) throw new PlayerNamesError(`"${name}" is more than once in the list.`);
    if (inSquad.has(key)) throw new PlayerNamesError(`"${name}" is already in this squad.`);
    seen.add(key);
  }
}
