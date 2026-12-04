// tests/helpers/menu_churn.mjs — 2026-12-04 (the rehearsal behind tests/menu_churn_gate.mjs) (docs/DOOR_LIVE_MENU_TESTS_PLAN_2026-12-04.md M5; Jason: "Follow lean").
// Staff change the menu through Edit Menu, Rex's week sheet, swaps and special meals, and each change publishes to main.
// A check that pins a dish to a day turned the DOOR tests check red on the next such change, though nothing was broken.
// This rehearses an ordinary menu change on a copy of today's files and runs every check that reads the published
// files. They must all stay green, so a check that pins a meal to its day fails here, on its own pull request.
//
// The change it rehearses (on a temporary copy; the repository is never written):
//   - every meal of the cycle moves one day later within its week (Saturday's goes to Sunday), breakfast, lunch and
//     dinner, as Swap Slots and Rex's week sheet move whole meals: its menu record, its overlay record (kept original
//     included) and its routing entry move together (the residents are the same, so a meal's routing is the same
//     wherever it is served);
//   - one meal holding a confirmed dish (Wk2's Vegetarian Chili lunch) is replaced by another meal of its week, so that
//     dish leaves the menu (Jason's ruling C1b: noted, not a failure);
//   - a one-date change and a special meal are saved for dates ahead.
// The publication stays one publication, as DOOR's publisher leaves it: builtFromMenu is restamped with DOOR's own
// content hash (as C2a's probe does), and the flow receipt's menu and dated digests, and its input revision, are worked
// out again with DOOR's own flow core (the HOUSE flow-validity block); its publication number is kept.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import vm from 'node:vm';
import { webcrypto } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { liftCornDoor } from './corn_gate_runtime.mjs';

const repo = fileURLToPath(new URL('../../', import.meta.url));
const SELF = 'menu_churn_gate.mjs';   // the gate itself is not rehearsed
const LIVE = ['menu_current.json', 'menu_overlay.json', 'meal_swaps.json', 'special_meals.json', 'routing_by_meal.json',
  'door_state.json', 'registry_summary.json'];
const readerPattern = new RegExp('[\'"/](' + LIVE.map((f) => f.replace('.', '\\.')).join('|') + ')');
const DAYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
const PERIODS = ['breakfast', 'lunch', 'dinner'];

export function readersIn(dir) {
  return fs.readdirSync(path.join(dir, 'tests')).filter((f) => f.endsWith('.mjs') && f !== SELF && f !== 'resident_churn_gate.mjs')
    .filter((f) => readerPattern.test(fs.readFileSync(path.join(dir, 'tests', f), 'utf8'))).sort();
}

export function copyRepo() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'door-menu-churn-'));
  for (const e of fs.readdirSync(repo, { withFileTypes: true })) {
    if (['.git', 'node_modules', 'snapshots'].includes(e.name)) continue;
    fs.cpSync(path.join(repo, e.name), path.join(dir, e.name), { recursive: true });
  }
  return dir;
}

// A meal's own fields on a day record: <period>, <period>_*, allergens_<period>.
const mealKeys = (day, period) => Object.keys(day || {}).filter((k) => k === period || k.startsWith(period + '_') || k === 'allergens_' + period);
const takeMeal = (day, period) => Object.fromEntries(mealKeys(day, period).map((k) => [k, structuredClone(day[k])]));
function putMeal(day, period, meal) { mealKeys(day, period).forEach((k) => { delete day[k]; }); Object.assign(day, structuredClone(meal)); }

const nextDay = (d) => DAYS[(DAYS.indexOf(d) + 1) % 7];
const later = (iso, days) => { const t = new Date(iso + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + days); return t.toISOString().slice(0, 10); };

// The ordinary menu change, applied to the copy in dir. Returns what it did, for the receipt.
export function churnMenu(dir) {
  const p = (f) => path.join(dir, f);
  const read = (f) => JSON.parse(fs.readFileSync(p(f), 'utf8'));
  const write = (f, v) => fs.writeFileSync(p(f), JSON.stringify(v, null, 2) + '\n');
  const menu = read('menu_current.json'), overlay = read('menu_overlay.json'), routing = read('routing_by_meal.json');
  let moved = 0;
  for (const wk of ['1', '2', '3', '4']) for (const period of PERIODS) {
    const was = { menu: {}, overlay: {}, routing: {} };
    for (const d of DAYS) {
      was.menu[d] = takeMeal(menu.menu[wk][d], period);
      was.overlay[d] = takeMeal(overlay[wk] && overlay[wk][d], period);
      was.routing[d] = routing.routing && routing.routing[wk] && routing.routing[wk][d] ? structuredClone(routing.routing[wk][d][period]) : undefined;
      was.rotation = was.rotation || {};
      was.rotation[d] = routing.flow && routing.flow.rotation && routing.flow.rotation[wk] && routing.flow.rotation[wk][d] ? structuredClone(routing.flow.rotation[wk][d][period]) : undefined;
    }
    for (const d of DAYS) {
      const to = nextDay(d);
      if (!Object.keys(was.menu[d]).length) continue;
      putMeal(menu.menu[wk][to], period, was.menu[d]);
      overlay[wk] = overlay[wk] || {};
      overlay[wk][to] = overlay[wk][to] || {};
      putMeal(overlay[wk][to], period, was.overlay[d]);
      if (was.routing[d] !== undefined) routing.routing[wk][to][period] = was.routing[d];
      else if (routing.routing[wk] && routing.routing[wk][to]) delete routing.routing[wk][to][period];
      if (was.rotation[d] !== undefined) routing.flow.rotation[wk][to][period] = was.rotation[d];
      moved++;
    }
  }
  // One meal holding a confirmed dish is replaced: the dish leaves the menu.
  let replaced = null;
  for (const d of DAYS) {
    const day = menu.menu['2'][d];
    if (day && /vegetarian chili/i.test(String(day.lunch_veg || ''))) {
      const from = DAYS.find((x) => x !== d && menu.menu['2'][x] && menu.menu['2'][x].lunch && !/chili/i.test(String(menu.menu['2'][x].lunch_veg || '')));
      putMeal(day, 'lunch', takeMeal(menu.menu['2'][from], 'lunch'));
      overlay['2'][d] = overlay['2'][d] || {};
      putMeal(overlay['2'][d], 'lunch', takeMeal(overlay['2'][from] || {}, 'lunch'));
      if (routing.routing['2'][from]) routing.routing['2'][d].lunch = structuredClone(routing.routing['2'][from].lunch);
      if (routing.flow && routing.flow.rotation) routing.flow.rotation['2'][d].lunch = structuredClone(routing.flow.rotation['2'][from].lunch);
      replaced = 'Wk2 ' + d + ' lunch (now ' + from + "'s meal)";
      break;
    }
  }
  const now = Date.now();
  for (const wk of ['1', '2', '3', '4']) for (const d of DAYS) if (overlay[wk] && overlay[wk][d] && Object.keys(overlay[wk][d]).length) {
    overlay._meta = overlay._meta || {}; overlay._meta.dayEditedAt = overlay._meta.dayEditedAt || {};
    overlay._meta.dayEditedAt[wk + '|' + d] = now;
  }
  // A one-date change and a special meal ahead (shapes as DOOR writes them: tests/fixtures/meal_swap_2026-11-03_recorded.json).
  const today = new Date().toISOString().slice(0, 10);
  const swapKey = later(today, 9) + '-lunch', specialKey = later(today, 16) + '-dinner';
  const recorded = JSON.parse(fs.readFileSync(p('tests/fixtures/meal_swap_2026-11-03_recorded.json'), 'utf8'))['2026-11-03-lunch'];
  const swaps = read('meal_swaps.json'); swaps[swapKey] = { ...structuredClone(recorded), createdAt: new Date(now).toISOString(), _oneDate: true };
  const specials = read('special_meals.json');
  specials[specialKey] = { ...structuredClone(recorded), eventName: 'Rehearsal dinner', createdAt: new Date(now).toISOString() };
  delete specials[specialKey]._oneDate;
  write('meal_swaps.json', swaps); write('special_meals.json', specials);

  // One publication: builtFromMenu follows the new menu content (DOOR's own hash), on every file that carries it.
  const html = fs.readFileSync(p('index.html'), 'utf8').replace(/\r\n?/g, '\n');
  const runtime = liftCornDoor(html);
  const stamp = { exported: menu._meta.exported, hash: runtime.core.doorContentHash(menu.menu) };
  routing._meta.builtFromMenu = stamp;
  // Each dated meal ahead gets its routing entry, as the publisher writes it: the counts of the slot it replaces.
  const slotOf = (iso) => { const off = ((Math.round((Date.parse(iso + 'T12:00:00Z') - Date.parse('2026-06-07T12:00:00Z')) / 86400000) % 28) + 28) % 28;
    return { week: String(Math.floor(off / 7) + 1), day: DAYS[off % 7] }; };
  if (routing.flow && routing.flow.dated) for (const [key, kind] of [[swapKey, 'swap'], [specialKey, 'special']]) {
    const date = key.slice(0, 10), meal = key.slice(11), s0 = slotOf(date);
    routing.flow.dated[date] = routing.flow.dated[date] || {};
    routing.flow.dated[date][meal] = { status: 'valid', kind, week: s0.week, day: s0.day, counts: structuredClone(routing.flow.rotation[s0.week][s0.day][meal].counts) };
  }
  write('menu_current.json', menu); write('menu_overlay.json', overlay); write('routing_by_meal.json', routing);
  for (const f of ['door_state.json', 'registry_summary.json']) { const v = read(f); if (v._meta) { v._meta.builtFromMenu = stamp; write(f, v); } }
  return { moved, replaced, swapKey, specialKey };
}

// The flow receipt, worked out again with DOOR's own flow core over the changed menu and dated files.
export async function restampFlow(dir) {
  const p = (f) => path.join(dir, f);
  const read = (f) => JSON.parse(fs.readFileSync(p(f), 'utf8'));
  const write = (f, v) => fs.writeFileSync(p(f), JSON.stringify(v, null, 2) + '\n');
  const menu = read('menu_current.json');
  const old = menu._meta && menu._meta.flow;
  if (!old) return false;   // a publication from before F4 carries no receipt
  const html = fs.readFileSync(p('index.html'), 'utf8').replace(/\r\n?/g, '\n');
  const a = html.indexOf('/* HOUSE_TESTABLE_CORE_START flow-validity */'), b = html.indexOf('/* HOUSE_TESTABLE_CORE_END flow-validity */');
  const core = vm.createContext({ crypto: webcrypto, TextEncoder, TextDecoder, URL, Date, console });
  vm.runInContext(html.slice(a, b), core, { filename: 'index.html#flow-validity' });
  const dated = { swaps: read('meal_swaps.json'), reverted: read('meal_swaps_reverted.json'), specials: read('special_meals.json'), removed: read('special_meals_removed.json') };
  const components = { ...old.components,
    menu: await core.houseFlowDigest(core.houseFlowProjection(menu, 'menu')),
    dated: await core.houseFlowDigest(core.houseFlowProjection(dated, 'dated')) };
  const flow = { ...JSON.parse(JSON.stringify(old)), components, inputRevision: await core.houseFlowDigest({ schema: 1, site: menu._meta.site, components }) };
  for (const f of ['menu_current.json', 'menu_overlay.json', 'registry_summary.json', 'routing_by_meal.json', 'door_state.json']) {
    const v = f === 'menu_current.json' ? menu : read(f);
    v._meta.flow = flow;
    if (f === 'routing_by_meal.json' && v.flow) v.flow.inputRevision = flow.inputRevision;
    write(f, v);
  }
  if (fs.existsSync(p('door_flow_publication.json'))) { const c = read('door_flow_publication.json'); c.flow = flow; write('door_flow_publication.json', c); }
  return true;
}

export function rehearse(dir) {
  const files = readersIn(dir);
  const res = spawnSync(process.execPath, ['--test', ...files.map((f) => path.join('tests', f))], {
    cwd: dir, encoding: 'utf8', env: (() => { const e = { ...process.env, CODEX_NODE_ONLY: '1' }; delete e.NODE_TEST_CONTEXT; return e; })(), timeout: 280000, maxBuffer: 64 * 1024 * 1024,
  });
  const failed = (res.stdout || '').split('\n').filter((l) => /^not ok \d+ - /.test(l)).map((l) => l.replace(/^not ok \d+ - /, ''));
  return { files, status: res.status, failed, stdout: res.stdout || '', tail: (res.stdout || '').split('\n').filter((l) => /^# (pass|fail|tests)/.test(l)).join(' ') };
}

