// SR-16 / AC-58: fail if any app source file uses dangerouslySetInnerHTML.
// User text (team and player names, commentary) must go through React escaping.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const findings = [];
let scanned = 0;
for (const dir of ['app', 'components', 'lib']) {
  if (!existsSync(dir)) throw new Error(`check-html: folder "${dir}" is missing. Run this from the project root.`);
  for (const name of readdirSync(dir, { recursive: true })) {
    if (!/\.(tsx?|jsx?|mjs)$/.test(name)) continue;
    const file = join(dir, name);
    scanned++;
    readFileSync(file, 'utf8').split(/\r?\n/).forEach((line, i) => {
      if (line.includes('dangerouslySetInnerHTML')) findings.push(`${file}:${i + 1}`);
    });
  }
}

if (findings.length > 0) {
  console.error('check-html: FAILED. dangerouslySetInnerHTML is not allowed:');
  for (const f of findings) console.error(`  - ${f}`);
  process.exit(1);
}
console.log(`check-html: OK (${scanned} source files scanned, no dangerouslySetInnerHTML).`);
