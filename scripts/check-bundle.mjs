// SR-5 / AC-47: fail if the client bundle holds a service-role key or its env name.
// Run after `npm run build`. Exit 1 on any finding.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = process.cwd();
const STATIC_DIR = join(ROOT, '.next', 'static');
const TEXT_EXT = /\.(js|mjs|cjs|css|json|html|txt|map)$/i;
const JWT = /eyJ[A-Za-z0-9_-]{10,}\.(eyJ[A-Za-z0-9_-]{10,})\.[A-Za-z0-9_-]*/g;
const NAMES = ['service_role', 'SUPABASE_SERVICE_ROLE', 'sb_secret_', 'postgres://', 'postgresql://'];

if (!existsSync(STATIC_DIR)) {
  console.error('check-bundle: .next/static not found. Run `npm run build` first.');
  process.exit(1);
}

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* walk(p);
    else if (TEXT_EXT.test(name)) yield p;
  }
}

function jwtRole(payloadPart) {
  try {
    const json = JSON.parse(Buffer.from(payloadPart, 'base64url').toString('utf8'));
    return typeof json === 'object' && json !== null ? json.role : undefined;
  } catch {
    return undefined;
  }
}

const findings = [];
let scanned = 0;
for (const file of walk(STATIC_DIR)) {
  scanned++;
  const text = readFileSync(file, 'utf8');
  const rel = relative(ROOT, file);
  for (const name of NAMES) {
    if (text.includes(name)) findings.push(`${rel}: contains "${name}"`);
  }
  for (const m of text.matchAll(JWT)) {
    if (jwtRole(m[1]) === 'service_role') findings.push(`${rel}: contains a JWT with role service_role`);
  }
}

if (findings.length > 0) {
  console.error('check-bundle: FAILED. Secret material found in the client bundle:');
  for (const f of findings) console.error(`  - ${f}`);
  console.error('Read the service-role key only in server-only modules, never with NEXT_PUBLIC_.');
  process.exit(1);
}
console.log(`check-bundle: OK (${scanned} files in .next/static, no secret key or name).`);
