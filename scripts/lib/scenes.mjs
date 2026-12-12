// One short choreography per demo. Each takes (page, { base, fixture }) and runs
// ~12-25 s. Selectors prefer data-tour anchors, roles and visible text. Everything
// is best effort: a missing element logs a warning and the take carries on.
import { centerOf, clickOn, glide, hoverOver, open, pause, scrollBy, step, typeSlowly, warn } from './human.mjs';

/** Papers on the graph canvas, biggest (= most cited) first, as screen points. */
async function graphNodes(page) {
  return page.evaluate(() => {
    const all = [...document.querySelectorAll('[data-tour="graph-node"]')];
    const demo = all.filter((n) => n.hasAttribute('data-tour-demo'));
    const pool = demo.length ? demo : all;
    return pool
      .map((n) => n.getBoundingClientRect())
      .filter((r) => r.width > 4 && r.left > 0 && r.right < innerWidth - 330 && r.top > 110 && r.bottom < innerHeight - 140)
      .map((r) => ({ x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width }))
      .sort((a, b) => b.w - a.w);
  });
}

async function graph(page, { base, fixture, mark }) {
  await open(page, base + (fixture ? '/graph-fixture' : '/graph'));
  const ready = await centerOf(page.locator('[data-tour="graph-node"]'), 90000);
  if (!ready) return warn('graph never rendered any papers (is the library populated?)');
  mark(); // everything before this is page load; the encoder trims it
  await pause(1200); // let the force layout settle

  let nodes = await graphNodes(page);
  if (!nodes.length) {
    warn('no papers inside the visible canvas');
    return;
  }
  const top = nodes[0];
  const other = nodes.find((n) => Math.hypot(n.x - top.x, n.y - top.y) > 160) ?? nodes[nodes.length - 1];

  await step('hover biggest paper', async () => {
    await glide(page, top.x, top.y, 1100);
    await pause(2000); // hover card + story strip appear
  });
  await step('hover a second paper', async () => {
    await glide(page, other.x, other.y, 900);
    await pause(1000);
  });
  await step('pin the biggest paper', async () => {
    await glide(page, top.x, top.y, 900);
    await pause(150);
    await page.mouse.down();
    await pause(80);
    await page.mouse.up();
    await pause(1300); // side panel slides in
  });
  await step('relation chips', async () => {
    const chips = page.locator('[data-tour="graph-relations"] button');
    const n = Math.min(await chips.count(), 2);
    for (let i = 0; i < n; i++) {
      await hoverOver(page, chips.nth(i), { hold: 450, ms: 500, timeout: 3000 });
    }
    if (n > 1) await clickOn(page, chips.nth(1), { hold: 1200, timeout: 3000 });
    if (n > 0) await clickOn(page, chips.nth(0), { hold: 600, timeout: 3000 }); // back to "all"
  });
  await step('story strip', async () => {
    const story = page.locator('[data-tour="graph-story"]');
    const c = await centerOf(story, 4000);
    if (!c) return;
    // Drift along the strip so name highlights show up.
    await glide(page, c.box.x + c.box.width * 0.25, c.y, 700);
    await pause(700);
    await glide(page, c.box.x + c.box.width * 0.55, c.y, 700);
    await pause(900);
  });
  await step('timeline then cluster', async () => {
    await page.keyboard.press('Escape').catch(() => {});
    await clickOn(page, page.getByRole('button', { name: 'Timeline view' }), { hold: 2400, timeout: 4000 });
    await clickOn(page, page.getByRole('button', { name: 'Cluster view' }), { hold: 1500, timeout: 4000 });
  });
}

async function search(page, { base, mark }) {
  await open(page, base + '/search');
  const box = page.locator('#paper-search');
  await centerOf(box, 90000);
  mark();
  if (!(await clickOn(page, box, { hold: 500, timeout: 5000 }))) return warn('search box not found');
  await pause(500);
  await step('type query', () => typeSlowly(page, 'attention mechanisms in transformers'));
  await pause(600);
  await step('submit', () => clickOn(page, page.getByRole('button', { name: 'Search', exact: true }), { hold: 500 }));
  const save = page.getByRole('button', { name: 'Save to project' });
  await step('wait for results', () => save.first().waitFor({ state: 'visible', timeout: 40000 }));
  await pause(1500);
  await step('skim results', () => scrollBy(page, 260, { x: 640, y: 450, ms: 1400 }));
  await step('save a paper', async () => {
    await scrollBy(page, -260, { x: 640, y: 450, ms: 900 });
    await clickOn(page, save, { hold: 2200, timeout: 5000 });
  });
  await pause(1500);
}

async function outline(page, { base, mark }) {
  await open(page, base + '/outline');
  if (!(await centerOf(page.getByRole('heading', { name: /outline/i }), 90000))) return warn('outline page did not load');
  mark();
  await pause(2000);
  await step('hover chapters', async () => {
    const heads = page.locator('main h3, main h2');
    const n = Math.min(await heads.count(), 3);
    for (let i = 0; i < n; i++) await hoverOver(page, heads.nth(i), { hold: 900, timeout: 2000 });
  });
  await step('add a suggested section', () => clickOn(page, page.locator('button[aria-label^="Add section "]'), { hold: 2200, timeout: 4000 }));
  await step('scroll through', async () => {
    await scrollBy(page, 320, { ms: 1500 });
    await pause(1200);
    await scrollBy(page, -320, { ms: 1200 });
  });
  await pause(1500);
}

async function gaps(page, { base, mark }) {
  await open(page, base + '/gaps');
  await centerOf(page.getByRole('heading', { name: /research gaps/i }), 90000);
  mark();
  const run = page.getByRole('button', { name: /analy[sz]e my library|initialise library scan/i });
  await pause(2500); // the page may auto-run an analysis on load
  await step('analyse', () => clickOn(page, run, { hold: 800, timeout: 20000 }));
  await step('wait for clusters', () => page.locator('[role="button"][aria-label^="View detailed analysis"]').first().waitFor({ state: 'visible', timeout: 60000 }));
  await pause(1500);
  await step('hover clusters', async () => {
    const cards = page.locator('[role="button"][aria-label^="View detailed analysis"]');
    const n = Math.min(await cards.count(), 3);
    for (let i = 0; i < n; i++) await hoverOver(page, cards.nth(i), { hold: 1300, timeout: 3000 });
  });
  await step('scroll', () => scrollBy(page, 360, { ms: 1600 }));
  await pause(1800);
}

async function defence(page, { base, mark }) {
  await open(page, base + '/defence');
  await centerOf(page.getByRole('heading', { name: /defence readiness/i }), 90000);
  mark();
  if (!(await centerOf(page.locator('#questions-heading'), 8000))) warn('defence questions not shown (generated from your library)');
  await pause(2200);
  await step('read questions', () => scrollBy(page, 300, { ms: 1600 }));
  await pause(1500);
  await step('checklist', async () => {
    const boxes = page.locator('section[aria-labelledby="checklist-heading"] [aria-label]');
    await scrollBy(page, 500, { ms: 1600 });
    const n = Math.min(await boxes.count(), 2);
    for (let i = 0; i < n; i++) await clickOn(page, boxes.nth(i), { hold: 900, timeout: 3000 });
  });
  await pause(1500);
}

async function collaborate(page, { base, mark }) {
  await open(page, base + '/collaborate');
  if (!(await centerOf(page.locator('#members-heading'), 90000))) return warn('collaborate page did not load');
  mark();
  await pause(2000);
  await step('members and activity', async () => {
    await hoverOver(page, page.locator('#members-heading'), { hold: 1200 });
    await hoverOver(page, page.locator('#activity-heading'), { hold: 1500, timeout: 3000 });
  });
  await step('open invite dialog', async () => {
    await clickOn(page, page.getByRole('button', { name: /invite member/i }), { hold: 1200 });
    const email = page.getByPlaceholder('collaborator@university.edu');
    if (await clickOn(page, email, { hold: 400, timeout: 3000 })) {
      await typeSlowly(page, 'supervisor@university.edu'); // illustrative; never submitted
      await pause(1800);
    }
    await page.keyboard.press('Escape');
  });
  await pause(1500);
}

export const SCENES = { search, graph, outline, gaps, defence, collaborate };
