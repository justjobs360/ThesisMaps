// Human-paced interaction helpers. Every wait has a timeout; failures warn and
// return false/null instead of throwing, so one missing element never kills a take.
const pos = new WeakMap();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

export const pause = sleep;
export const warn = (m) => console.warn(`    ! ${m}`);

/** Run one choreography step; log its duration and carry on if it fails. */
export async function step(name, fn) {
  const t0 = Date.now();
  try {
    return await fn();
  } catch (e) {
    warn(`${name}: ${String(e.message || e).split(/\r?\n/)[0]}`);
    return null;
  } finally {
    console.log(`    - ${name} (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
  }
}

/** Glide the pointer to (x, y) along an eased, wall-clock-timed path. */
export async function glide(page, x, y, ms = 700) {
  const from = pos.get(page) ?? { x: 640, y: 360 };
  const t0 = Date.now();
  for (;;) {
    const p = Math.min(1, (Date.now() - t0) / ms);
    const t = ease(p);
    await page.mouse.move(from.x + (x - from.x) * t, from.y + (y - from.y) * t);
    if (p >= 1) break;
    await sleep(8);
  }
  pos.set(page, { x, y });
}

/** Centre of a locator's first match once visible, or null after `timeout` ms. */
export async function centerOf(loc, timeout = 8000) {
  const l = loc.first();
  try {
    await l.waitFor({ state: 'visible', timeout });
    await l.scrollIntoViewIfNeeded({ timeout: 2000 }).catch(() => {});
    const b = await l.boundingBox();
    return b ? { x: b.x + b.width / 2, y: b.y + b.height / 2, box: b } : null;
  } catch {
    return null;
  }
}

export async function hoverOver(page, loc, { hold = 1200, ms = 700, timeout = 8000 } = {}) {
  const c = await centerOf(loc, timeout);
  if (!c) return false;
  await glide(page, c.x, c.y, ms);
  await sleep(hold);
  return true;
}

export async function clickOn(page, loc, { hold = 900, ms = 700, timeout = 8000 } = {}) {
  const c = await centerOf(loc, timeout);
  if (!c) return false;
  await glide(page, c.x, c.y, ms);
  await sleep(150);
  await page.mouse.down();
  await sleep(80);
  await page.mouse.up();
  await sleep(hold);
  return true;
}

/** Smooth wheel scroll with the pointer parked at (x, y). */
export async function scrollBy(page, dy, { x = 640, y = 400, ms = 1200 } = {}) {
  await glide(page, x, y, 400);
  const n = Math.max(6, Math.round(ms / 40));
  for (let i = 0; i < n; i++) {
    await page.mouse.wheel(0, dy / n);
    await sleep(ms / n);
  }
}

/** Type like a person: per-key delay. */
export async function typeSlowly(page, text, delay = 85) {
  await page.keyboard.type(text, { delay });
}

/** Goto tolerant of a slow first compile (dev server). */
export async function open(page, url) {
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 });
}
