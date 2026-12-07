// A3a (HOUSE walkthrough fix plan §3 A3a, ruling W1; 2026-11-29), in the real page on the published menu, overlay and
// resident list, network blocked. Every dish owns its allergens: the meal line is worked out on Save from the regular
// plate dish boxes, the words DOOR reads, the box "On the plate but no dish names it" (the old meal grid, stored as
// _slots.plate) and the meal marks (Spicy, Carb-swap, Halal-certified meat, Processed Meat; Jason 2026-11-29: Spicy is
// meal-level). The main box no longer holds the whole meal ticks, and the one-shot alt-flag sweep is retired.
//   1  census: on every published lunch and dinner, what Save would write holds every allergen the meal holds today,
//      and adds none (the model change alone loses and adds no warning);
//   2  the plate box opens with exactly the meal ticks no box holds, and the main box keeps only its own ticks;
//   3  a tick put in the plate box is saved there (_slots.plate) and in the meal line; taken out, it leaves both;
//   4  a fresh computer (no sweep marker) boots the overlay and loses no meal tick.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
import { published, live } from '../helpers/published.mjs';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire(path.resolve('../conc-kitchen-expo/package.json'))('playwright'); }
const { chromium } = pw;
const source = path.resolve(process.env.DOOR_GATE_HTML || 'index.html');
const results = [], errors = [];
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (!pass ? ' ' + String(JSON.stringify(detail)).slice(0, 900) : '')); };
// 2026-12-07 (docs/DOOR_LIVE_MENU_TESTS_PLAN_2026-12-04.md §7): 1a, 2a and 2b are rules over every published meal, so
// the census runs on a page holding the live files (live()) for them; 1b names known older additions by day, so it reads
// the census on the frozen publication (published()), where 3 to 5 also run.
const FROZEN = { m: published('menu_current.json').menu, o: published('menu_overlay.json'), st: published('door_state.json') };
const TODAY = { m: live('menu_current.json').menu, o: live('menu_overlay.json'), st: live('door_state.json') };
const browser = await chromium.launch();
async function boot(fresh, data = FROZEN) {
  const p = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('dialog', async (d) => { await d.accept(); });
  await p.route(/^https?:/, (r) => r.abort());
  await p.addInitScript(({ m, o, st, fresh }) => {
    if (sessionStorage.getItem('_s')) return; sessionStorage.setItem('_s', '1');
    localStorage.setItem('concUploadedMenu', JSON.stringify(m)); localStorage.setItem('concMenuBase', JSON.stringify(o));
    localStorage.setItem('concRegistryState', JSON.stringify({ _meta: { saved: new Date().toISOString() }, residents: st.residents, anaphRooms: st.anaphRooms || [] }));
    localStorage.setItem('conc-door-anaph', JSON.stringify(st.anaphRooms || []));
    if (!fresh) localStorage.setItem('concAltFlagSweepV1', 'done');
    localStorage.setItem('concOperatorName', 'QA');
    window.Chart = function () { return { destroy() {}, update() {} }; };
  }, { ...data, fresh });
  await p.goto(pathToFileURL(source).href);
  await p.waitForFunction(() => typeof openMenuEdit === 'function' && typeof computePlatingData === 'function');
  return p;
}
try {
  const p = await boot(false);
  const takeCensus = () => {
    const out = { meals: 0, lost: [], added: [], plateMismatch: [], mainCarries: [] };
    const marks = new Set(FLAG_DEFS.filter((d) => d.mealLevel).map((d) => d.key));
    for (const wk of ['1', '2', '3', '4']) for (const day of ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY']) for (const per of ['breakfast', 'lunch', 'dinner']) {
      const d = (getMenuData()[wk] || {})[day]; if (!d || !d[per]) continue;
      out.meals++;
      const stored = d[per + '_flags'] || {};
      openMenuEdit(Number(wk), day, per);
      const would = doorEditorDraftFlags(doorEditorTickUnion());
      const k = wk + ' ' + day.slice(0, 3) + ' ' + per;
      FLAG_DEFS.forEach((f) => {
        if (stored[f.key] === true && would[f.key] !== true) out.lost.push(k + ' ' + f.key);
        if (stored[f.key] !== true && would[f.key] === true) out.added.push(k + ' ' + f.key);
      });
      // the plate box holds exactly the meal allergen ticks no box holds
      const plate = doorEditorPlateBoxFlags() || {};
      const want = doorPlateBoxFor(stored, MEAL_SLOT_STATE) || {};
      const saved = (d[per + '_slots'] || {}).plate;
      if (!saved && JSON.stringify(Object.keys(plate).sort()) !== JSON.stringify(Object.keys(want).sort())) out.plateMismatch.push({ k, plate, want });
      // the main holds no allergen the meal does not carry
      const mf = (MEAL_SLOT_STATE.main || {}).flags || {};
      Object.keys(mf).forEach((f) => { if (mf[f] === true && !marks.has(f) && stored[f] !== true) out.mainCarries.push(k + ' ' + f); });
      closeMenuEdit(true);
    }
    return out;
  };
  const today = await boot(false, TODAY);
  const census = await today.evaluate(takeCensus);
  await today.close();
  const frozenCensus = await p.evaluate(takeCensus);
  check('1a census: what Save would write loses no allergen on any published meal (' + census.meals + ' meals)', census.meals >= 50 && census.lost.length === 0, census.lost);
  // Additions that predate A3a, left for their own slices (review fold: checked on the base build): Wk2 SUN dinner gains
  // Turkey from its halal box (DOOR CLAUDE.md, 2026-11-20), and the Saturday breakfasts gain Carb-swap from their words.
  const KNOWN = ['2 SUN dinner hasTurkey', '1 SAT breakfast isCarb', '2 SAT breakfast isCarb', '3 SAT breakfast isCarb', '4 SAT breakfast isCarb'];
  check('1b census: and adds none but the known older ones (the frozen publication)', frozenCensus.added.every((x) => KNOWN.indexOf(x) >= 0), frozenCensus.added);
  check('2a the plate box opens with exactly the meal ticks no dish box holds', census.plateMismatch.length === 0, census.plateMismatch);
  check('2b no dish box holds an allergen the meal does not carry', census.mainCarries.length === 0, census.mainCarries);
  // 3. the plate box round trip, on a made-up meal
  const r3 = await p.evaluate(async () => {
    window.doorAsk = async () => true; window.publishAndSync = () => {}; window.showToast = () => {};
    new MutationObserver(() => { const y = document.getElementById('_halal-yes'); if (y) y.click(); }).observe(document.body, { childList: true, subtree: true });
    const o = loadMenuBaseOverlay();
    o['4'] = o['4'] || {}; o['4'].MONDAY = Object.assign({}, o['4'].MONDAY || {}, {
      dinner: 'Bean Stew, Rice', dinner_veg: 'Bean Stew, Rice', dinner_sides: 'Rice', dinner_mainItem: 'Bean Stew',
      dinner_flags: { hasBeans: true }, dinner_slots: { main: { manual: 'Bean Stew', flags: { hasBeans: true }, declared: true }, starch: { manual: 'Rice', flags: {}, declared: true } } });
    localStorage.setItem('concMenuBase', JSON.stringify(o));
    const read = () => { const d = getMenuData()['4'].MONDAY; return { flags: d.dinner_flags, plate: (d.dinner_slots || {}).plate || null, main: (d.dinner_slots || {}).main.flags }; };
    openMenuEdit(4, 'MONDAY', 'dinner');
    const cb = document.getElementById('mc-edit-flag-hasSesame'); cb.checked = true; updateSlotSummary();
    await Promise.race([saveMenuEdit(), new Promise((res) => setTimeout(res, 4000))]);
    if (mcMenuEditKey) closeMenuEdit(true);
    const after = read();
    openMenuEdit(4, 'MONDAY', 'dinner');
    const reopened = document.getElementById('mc-edit-flag-hasSesame').checked;
    document.getElementById('mc-edit-flag-hasSesame').checked = false; updateSlotSummary();
    window.doorAsk = async (q) => (q && q.altLabel === 'Take them off') ? 'alt' : true;
    await Promise.race([saveMenuEdit(), new Promise((res) => setTimeout(res, 4000))]);
    if (mcMenuEditKey) closeMenuEdit(true);
    return { after, reopened, off: read() };
  });
  check('3a a tick in the plate box is saved there and in the meal line, not on the main', r3.after.plate && r3.after.plate.flags.hasSesame === true && r3.after.flags.hasSesame === true && !r3.after.main.hasSesame, r3.after);
  check('3b the meal reopens with it in the plate box', r3.reopened === true, r3.reopened);
  check('3c taken out and answered Take them off, it leaves the plate box and the line', !r3.off.plate && r3.off.flags.hasSesame !== true && r3.off.flags.hasBeans === true, r3.off);
  // 5 (review fold P2-1, P2-2): a stale meal mark on a box stays off; a saved plate box out of step with the meal hides no tick
  const r5 = await p.evaluate(() => {
    const o = loadMenuBaseOverlay();
    o['4'].TUESDAY = Object.assign({}, o['4'].TUESDAY || {}, {
      dinner: 'Beef Stew, Rice', dinner_veg: 'Bean Stew, Rice', dinner_sides: 'Rice', dinner_mainItem: 'Beef Stew',
      dinner_flags: { hasBeef: true, hasDairy: true, hasPork: false, halalCertifiedMeat: false },
      dinner_slots: { main: { manual: 'Beef Stew', flags: { hasBeef: true, halalCertifiedMeat: true }, declared: true }, starch: { manual: 'Rice', flags: {}, declared: true },
        plate: { flags: { hasSesame: true } } } });
    localStorage.setItem('concMenuBase', JSON.stringify(o));
    openMenuEdit(4, 'TUESDAY', 'dinner');
    const out = { halal: document.getElementById('mc-edit-flag-halalCertifiedMeat').checked, dairy: document.getElementById('mc-edit-flag-hasDairy').checked,
      would: doorEditorDraftFlags(doorEditorTickUnion()) };
    closeMenuEdit(true);
    return out;
  });
  check('5a a stale Halal-certified mark on a box does not mark the meal halal-certified', r5.halal === false && r5.would.halalCertifiedMeat !== true, r5);
  check('5b a meal tick neither a box nor the saved plate box holds opens in the plate box (Save keeps it)', r5.dairy === true && r5.would.hasDairy === true, r5);
  // 4. a fresh computer
  const p4 = await boot(true);
  const lost4 = await p4.evaluate((m) => {
    const lost = [];
    for (const wk of Object.keys(m)) for (const day of Object.keys(m[wk])) for (const per of ['breakfast', 'lunch', 'dinner']) {
      const was = (m[wk][day] || {})[per + '_flags'] || {}; const now = ((getMenuData()[wk] || {})[day] || {})[per + '_flags'] || {};
      Object.keys(was).forEach((k) => { if (was[k] === true && now[k] !== true) lost.push(wk + ' ' + day + ' ' + per + ' ' + k); });
    }
    return { lost, marker: localStorage.getItem('concAltFlagSweepV1') };
  }, FROZEN.m);
  check('4 a fresh computer boots the overlay and loses no meal tick (no sweep runs)', lost4.lost.length === 0 && lost4.marker === null, lost4);
  check('no uncaught browser errors', errors.length === 0, errors);
} finally { await browser.close(); }
const failed = results.filter((x) => !x.pass).length;
console.log((results.length - failed) + '/' + results.length + ' passed');
if (failed) process.exit(1);
