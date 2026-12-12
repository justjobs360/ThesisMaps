#!/usr/bin/env node
// Record the product demo videos with Playwright, then encode them with ffmpeg.
//   node scripts/record-demos.mjs [--only graph,search] [--base http://localhost:3000]
//        [--fixture] [--headed] [--out public/demos] [--fps 30]
// See scripts/README.md. Credentials come from DEMO_EMAIL / DEMO_PASSWORD only.
import { existsSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { addCursor, findChromium } from './lib/browser.mjs';
import { assertFfmpeg, durationOf, encode, sizeOf } from './lib/encode.mjs';
import { loadDemoEnv } from './lib/env.mjs';
import { glide, open, pause, warn } from './lib/human.mjs';
import { SCENES } from './lib/scenes.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const TMP = join(ROOT, 'scripts', '.tmp');
const STATE = join(ROOT, '.auth', 'state.json');
const VIEWPORT = { width: 1280, height: 720 };
const ALL = Object.keys(SCENES);

function parseArgs(argv) {
  const a = { only: ALL, base: 'http://localhost:3000', fixture: false, headed: false, out: join(ROOT, 'public', 'demos'), fps: 30 };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    if (k === '--fixture') a.fixture = true;
    else if (k === '--headed') a.headed = true;
    else if (k === '--only') a.only = String(argv[++i] ?? '').split(',').map((s) => s.trim()).filter(Boolean);
    else if (k === '--base') a.base = String(argv[++i] ?? '').replace(/\/$/, '');
    else if (k === '--out') a.out = resolve(String(argv[++i] ?? ''));
    else if (k === '--fps') a.fps = Math.max(10, parseInt(argv[++i], 10) || 30);
    else if (k === '--help' || k === '-h') { console.log('Usage: node scripts/record-demos.mjs [--only a,b] [--base url] [--fixture] [--headed] [--out dir] [--fps n]\nDemos: ' + ALL.join(', ')); process.exit(0); }
    else { console.error(`Unknown option ${k}`); process.exit(2); }
  }
  const bad = a.only.filter((id) => !SCENES[id]);
  if (bad.length) { console.error(`Unknown demo id(s): ${bad.join(', ')}. Valid: ${ALL.join(', ')}`); process.exit(2); }
  if (a.fixture) a.only = a.only.filter((id) => id === 'graph');
  if (!a.only.length) { console.error('--fixture only records the graph demo.'); process.exit(2); }
  return a;
}

const MISSING_CREDS = `
Real-app recording needs a demo account, which this script never creates.

  1. Create (by hand) an account in the running app and fill its workspace:
     one project with a thesis title and ~12 saved papers (see scripts/README.md).
  2. Put its credentials in .env.local (gitignored) or your shell:
       DEMO_EMAIL=demo@example.com
       DEMO_PASSWORD=...
  3. Re-run:  npm run demos:record

To test the pipeline without an account:  node scripts/record-demos.mjs --fixture
(needs 'next dev' running; records the graph demo on /graph-fixture).
`;

/** Close a first-run tour welcome card if one is showing (Esc skips it). */
async function dismissTour(page) {
  try {
    await page.locator('#tour-welcome-title').waitFor({ state: 'visible', timeout: 2500 });
    await page.keyboard.press('Escape');
    await pause(500);
  } catch { /* none showing */ }
}

/** Sign in through /login (once) and cache the session in .auth/state.json. */
async function ensureAuth(browser, base) {
  const email = process.env.DEMO_EMAIL;
  const password = process.env.DEMO_PASSWORD;
  if (!email || !password) { console.error(MISSING_CREDS); process.exit(1); }

  const check = async (ctx) => {
    const page = await ctx.newPage();
    try {
      await open(page, base + '/dashboard');
      await page.waitForURL((u) => !/\/(login|signup)/.test(u.pathname) && u.pathname !== '/', { timeout: 20000 });
      return page;
    } catch {
      await page.close();
      return null;
    }
  };

  if (existsSync(STATE)) {
    const ctx = await browser.newContext({ viewport: VIEWPORT, storageState: STATE });
    const page = await check(ctx);
    if (page) { console.log('Reusing saved session (.auth/state.json).'); await dismissTour(page); await ctx.close(); return; }
    console.log('Saved session expired; signing in again.');
    await ctx.close();
  }

  const ctx = await browser.newContext({ viewport: VIEWPORT });
  const page = await ctx.newPage();
  await open(page, base + '/login');
  await page.getByLabel('Email').fill(email);
  await page.locator('input[type="password"]').fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  try {
    await page.waitForURL((u) => !/\/(login|signup)/.test(u.pathname), { timeout: 60000 });
  } catch {
    const msg = await page.getByRole('alert').first().textContent({ timeout: 1000 }).catch(() => null);
    await ctx.close();
    console.error(`Sign-in did not complete${msg ? `: ${msg.trim()}` : ''}. Check DEMO_EMAIL / DEMO_PASSWORD.`);
    process.exit(1);
  }
  await pause(3000); // let the app finish its first load (project, tour flag)
  await dismissTour(page);
  mkdirSync(dirname(STATE), { recursive: true });
  await ctx.storageState({ path: STATE, indexedDB: true }); // Firebase keeps its session in IndexedDB
  console.log('Signed in; session saved to .auth/state.json.');
  await ctx.close();
}

async function recordOne(browser, id, args) {
  const dir = join(TMP, id);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const ctx = await browser.newContext({
    viewport: VIEWPORT,
    deviceScaleFactor: 1,
    recordVideo: { dir, size: VIEWPORT },
    ...(args.fixture ? {} : { storageState: STATE }),
  });
  await addCursor(ctx);
  const page = await ctx.newPage();
  const video = page.video();
  console.log(`Recording "${id}"...`);
  const t0 = Date.now();
  let readyAt = null;
  const mark = () => { readyAt ??= (Date.now() - t0) / 1000; };
  await page.mouse.move(640, 360);
  try {
    await SCENES[id](page, { base: args.base, fixture: args.fixture, mark });
  } catch (e) {
    warn(`scene "${id}" aborted: ${e.message}`);
  }
  await glide(page, 640, 360, 500).catch(() => {});
  await pause(600);
  await ctx.close(); // flushes the video
  console.log(`  captured ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  // Trim to just before the page was ready (never less than 0.4 s: the blank first frames).
  return { raw: await video.path(), trim: Math.max(0.4, (readyAt ?? 0) - 0.4) };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  loadDemoEnv(ROOT);
  assertFfmpeg();
  mkdirSync(args.out, { recursive: true });
  mkdirSync(TMP, { recursive: true });

  const executablePath = findChromium({ headed: args.headed });
  const browser = await chromium.launch({ headless: !args.headed, executablePath });
  const rows = [];
  try {
    if (!args.fixture) await ensureAuth(browser, args.base);
    for (const id of args.only) {
      const { raw, trim } = await recordOne(browser, id, args);
      const files = encode(raw, args.out, id, { fps: args.fps, trim });
      for (const [kind, f] of Object.entries(files)) {
        rows.push({ file: f, kind, bytes: sizeOf(f), secs: kind === 'jpg' ? null : durationOf(f) });
      }
    }
  } finally {
    await browser.close();
  }

  console.log('\nFile'.padEnd(52) + 'Size'.padStart(10) + 'Duration'.padStart(10));
  for (const r of rows) {
    console.log(r.file.padEnd(51) + `${(r.bytes / 1024).toFixed(0)} KB`.padStart(10) + (r.secs == null ? '' : `${r.secs.toFixed(1)} s`).padStart(10));
    if (r.kind === 'mp4' && r.bytes > 4 * 1024 * 1024) console.warn(`  ! ${r.file} is over 4 MB; shorten the scene or raise -crf.`);
  }
  rmSync(TMP, { recursive: true, force: true });
}

main().catch((e) => { console.error(e); process.exit(1); });
