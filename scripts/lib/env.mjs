// Tiny .env.local reader. Only picks the DEMO_* keys, never prints values and
// never overrides variables already set in the real environment.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export function loadDemoEnv(root) {
  const file = join(root, '.env.local');
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*(DEMO_[A-Z_]+)\s*=\s*(.*?)\s*$/);
    if (!m || process.env[m[1]] !== undefined) continue;
    process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
}
