// SR-20 / AC-62: fail if any repo text file (tracked, or new and not ignored)
// holds a key-shaped string. Plain mentions of key names in docs are fine.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';

const PATTERNS = [
  { name: 'JWT', re: /eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}/ },
  { name: 'Stripe-style secret key', re: /\bsk_(live|test)_[A-Za-z0-9]{10,}/ },
  { name: 'SUPABASE_SERVICE_ROLE_KEY with a value', re: /SUPABASE_SERVICE_ROLE_KEY\s*=\s*["']?[A-Za-z0-9._-]{8,}/ },
  { name: 'Supabase secret key', re: /\bsb_secret_[A-Za-z0-9_-]{10,}/ },
  { name: 'Postgres address with a password', re: /postgres(ql)?:\/\/[^\s:@/]+:(?!password@)[^\s@[<]+@/ },
];
const MAX_BYTES = 5 * 1024 * 1024;

const out = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], {
  encoding: 'utf8',
  maxBuffer: 64 * 1024 * 1024,
});
const files = [...new Set(out.split('\0').filter(Boolean))];

const findings = [];
let scanned = 0;
for (const file of files) {
  if (!existsSync(file)) continue; // deleted in the working tree
  const st = statSync(file);
  if (!st.isFile() || st.size > MAX_BYTES) continue;
  const buf = readFileSync(file);
  if (buf.includes(0)) continue; // binary
  scanned++;
  const lines = buf.toString('utf8').split(/\r?\n/);
  lines.forEach((line, i) => {
    for (const { name, re } of PATTERNS) {
      // Never print the matched value itself.
      if (re.test(line)) findings.push(`${file}:${i + 1}: ${name}`);
    }
  });
}

if (findings.length > 0) {
  console.error('check-secrets: FAILED. Key-shaped strings found:');
  for (const f of findings) console.error(`  - ${f}`);
  console.error('Remove the value and keep real keys only in git-ignored .env files or Vercel env vars.');
  process.exit(1);
}
console.log(`check-secrets: OK (${scanned} text files scanned, no key-shaped strings).`);
