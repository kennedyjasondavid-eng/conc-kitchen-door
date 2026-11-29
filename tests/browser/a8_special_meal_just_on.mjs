// A8 (HOUSE walkthrough fix plan §3 A8; 2026-11-29): the Special Meal editor folds into Edit Menu's "Just on <date>".
// A special meal is a meal for one date: Edit Menu builds it with the same boxes, recipe links and questions as every
// other meal, and an optional Event name decides the store: with one it is written to special_meals.json (read by the
// plating sheet, EXPO and HUB as "Special meal for <date>"), without one to meal_swaps.json (a one-date change, as S6a).
//   1  Another date: Fri Dec 25 opens its own rotation slot (Wk1 FRI dinner) from another meal, in date mode;
//   2  with an Event name, Save writes special_meals.json: the whole meal (_meal, its name the entry name), every flag
//      (allergens and _flagsRaw), the event name; EXPO's _datedMealFor rule reads it as a special with its parts;
//   3  without an Event name, the same Save writes meal_swaps.json (a one-date change), not special_meals.json;
//   4  the More menu has no Special meal, and the old editor is gone;
//   5  a special meal already saved (an older record) still plates: the plating sheet serves it on its date, and the
//      Upcoming Special Meals banner still lists it;
//   6  a past date is refused; breakfast offers no other date.
//   (1c) the date picker is not a change to the meal; an event name in date mode is.
// Real page, the published menu, network blocked; today pinned to Sat Nov 28 2026. Authored to fail on main 64fd66d
// (no Another date, no Event name, Special meal still under More).
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire(path.resolve('../conc-kitchen-expo/package.json'))('playwright'); }
const { chromium } = pw;
const source = path.resolve(process.env.DOOR_GATE_HTML || 'index.html');
const results = [], errors = [];
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (!pass ? ' ' + String(JSON.stringify(detail)).slice(0, 800) : '')); };
const menu = JSON.parse(fs.readFileSync('menu_current.json', 'utf8')).menu;
const overlay = JSON.parse(fs.readFileSync('menu_overlay.json', 'utf8'));
// EXPO's reader, copied from conc-kitchen-expo index.html _datedMealFor (2026-11-29): a special beats a swap, and the
// entry's own parts are read only while _meal[''] is the entry's exact name.
function expoDatedMealFor(stores, key) {
  const sm = stores.specials[key], sw = stores.swaps[key];
  const entry = sm || sw;
  if (!entry) return null;
  const whole = entry._meal && typeof entry._meal === 'object' && !Array.isArray(entry._meal) && entry._meal[''] === entry.specialName ? entry._meal : null;
  return { kind: sm ? 'special' : 'swap', name: String(entry.specialName).trim(), veg: String((whole ? whole._veg : entry.veg) || '').trim(),
    flags: whole ? Object.assign({}, whole._flags || {}) : null, meal: whole };
}
// EXPO's real reader, when conc-kitchen-expo sits beside DOOR (as on Jason's computer and in a HOUSE session): its
// _datedMealFor, run as written with the slot date pinned to the key's date. CI has only DOOR, so it uses the copy above.
let expoReal = null;
try {
  const ex = fs.readFileSync(path.resolve('../conc-kitchen-expo/index.html'), 'utf8');
  const i = ex.indexOf('function _datedMealFor(week, day, period) {'), j = ex.indexOf('\n}\n', i);
  if (i >= 0 && j > i) {
    const vm = await import('node:vm');
    const c = { _doorDatedMeals: null, _doorDatedFlags: (e) => ({ ...(e._flagsRaw || {}) }), __date: '', formatLocalISODate: (d) => d,
      serviceDateForSlot: () => c.__date };
    vm.createContext(c); vm.runInContext(ex.slice(i, j + 3), c);
    expoReal = (stores, key) => { c._doorDatedMeals = stores; c.__date = key.slice(0, 10); return JSON.parse(JSON.stringify(c._datedMealFor(1, 'FRIDAY', key.slice(11)))); };
  }
} catch (e) { expoReal = null; }
console.log('EXPO reader: ' + (expoReal ? 'conc-kitchen-expo index.html _datedMealFor' : 'the copy in this gate'));
const browser = await chromium.launch();
async function boot(seed) {
  const p = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('dialog', async (d) => { await d.accept(); });
  await p.clock.install({ time: new Date('2026-11-28T15:00:00') });
  await p.route(/^https?:/, (r) => r.abort());
  await p.addInitScript(({ m, o, s }) => {
    if (sessionStorage.getItem('_s')) return; sessionStorage.setItem('_s', '1');
    localStorage.setItem('concUploadedMenu', JSON.stringify(m)); localStorage.setItem('concMenuBase', JSON.stringify(o));
    localStorage.setItem('concAltFlagSweepV1', 'done'); localStorage.setItem('concOperatorName', 'QA');
    localStorage.setItem('concMealSwaps', '{}'); localStorage.setItem('concSpecialMeals', JSON.stringify(s || {}));
    window.Chart = function () { return { destroy() {}, update() {} }; };
  }, { m: menu, o: overlay, s: seed || null });
  await p.goto(pathToFileURL(source).href);
  await p.waitForFunction(() => typeof openMenuEdit === 'function' && typeof doorJustOnTarget === 'function');
  await p.evaluate(() => { window.publishAndSync = () => {}; window.showToast = () => {}; showScreen('menu-config'); });
  return p;
}
// From Wk2 WED dinner, pick Fri Dec 25 in Another date, put a new main in, set (or not) an event name, then Save.
const PICK_AND_SAVE = async (p, eventName) => p.evaluate(async (eventName) => {
  openMenuEdit(2, 'WEDNESDAY', 'dinner');
  const before = mcMenuEditKey;
  const field = document.getElementById('mc-when-date');
  if (!field || typeof doorJustOnPickDate !== 'function') return { before, field: !!field };
  field.value = '2026-12-25'; field.dispatchEvent(new Event('change', { bubbles: true }));
  await new Promise((r) => setTimeout(r, 50));
  const after = mcMenuEditKey, when = _doorSaveWhen, target = doorJustOnTarget(mcMenuEditKey);
  const ev = document.getElementById('mc-event-name');
  if (ev && eventName) { ev.value = eventName; ev.dispatchEvent(new Event('input', { bubbles: true })); }
  MEAL_SLOT_STATE.main = { manual: 'QA Roast Turkey', flags: { hasTurkey: true, hasGluten: true, hasCoconut: true, isSpicy: true }, declared: true };
  if (typeof renderSlots === 'function') renderSlots();
  updateSlotSummary();
  window.doorAsk = async () => true;
  new MutationObserver(() => { const y = document.getElementById('_halal-yes'); if (y) y.click(); }).observe(document.body, { childList: true, subtree: true });
  const ok = await Promise.race([saveMenuEdit(), new Promise((r) => setTimeout(() => r('timeout'), 6000))]);
  return { before, field: true, event: !!ev, after, when, target, ok, specials: loadSpecialMeals(), swaps: loadMealSwaps(),
    slot: doorSlotOfDate('2026-12-25') };
}, eventName);
try {
  // 1-2. with an event name
  let p = await boot();
  const a = await PICK_AND_SAVE(p, 'Christmas dinner');
  check('0 Fri Dec 25 2026 is Wk1 FRI on the rotation', a.slot && a.slot.week === 1 && a.slot.day === 'FRIDAY', a.slot);
  check('1a the meal view offers Another date and an Event name box', a.field && a.event, a);
  check('1b picking Dec 25 from Wk2 WED dinner opens Wk1 FRI dinner, in date mode, for Dec 25',
    a.before === '2-WEDNESDAY-dinner' && a.after === '1-FRIDAY-dinner' && a.when === 'date' && a.target && a.target.key === '2026-12-25-dinner', a);
  const sp = (a.specials || {})['2026-12-25-dinner'];
  check('2a with an Event name Save writes special_meals.json, not meal_swaps.json',
    !!sp && !Object.keys(a.swaps || {}).length, { specials: Object.keys(a.specials || {}), swaps: Object.keys(a.swaps || {}) });
  check('2b the entry is the whole meal, its name the entry name, with the event name',
    !!sp && sp.eventName === 'Christmas dinner' && sp._meal && sp._meal[''] === sp.specialName && /QA Roast Turkey/.test(sp.specialName) && sp._rotationSlot === '1-FRIDAY-dinner', sp);
  check('2c every flag travels: Turkey, Coconut and Spicy in allergens and _flagsRaw, pork never halal',
    !!sp && ['hasTurkey', 'hasCoconut', 'isSpicy', 'hasGluten'].every((k) => sp.allergens.includes(k) && sp._flagsRaw[k] === true)
      && !(sp._flagsRaw.hasPork && sp._flagsRaw.halalCertifiedMeat), sp && { allergens: sp.allergens, raw: sp._flagsRaw });
  const ex = sp ? (expoReal || expoDatedMealFor)({ specials: a.specials, swaps: a.swaps }, '2026-12-25-dinner') : null;
  check('2d EXPO reads it as a special meal with its own parts and flags', !!ex && ex.kind === 'special' && !!ex.meal && ex.flags.hasTurkey === true && ex.flags.hasCoconut === true, ex);
  await p.close();
  // 3. without an event name
  p = await boot();
  const b = await PICK_AND_SAVE(p, '');
  check('3 without an Event name the same Save writes meal_swaps.json as a one-date change, not special_meals.json',
    !!(b.swaps || {})['2026-12-25-dinner'] && b.swaps['2026-12-25-dinner']._oneDate === true && !Object.keys(b.specials || {}).length,
    { specials: Object.keys(b.specials || {}), swaps: Object.keys(b.swaps || {}) });
  // 4. More has no Special meal
  const more = await p.evaluate(() => ({
    items: [...document.querySelectorAll('details.mc-more .mc-more-item')].map((x) => x.textContent.trim()),
    panel: !!document.getElementById('mc-special-panel'), fn: typeof openSpecialMealPanel, save: typeof saveSpecialMeal }));
  check('4 the More menu has no Special meal, and the old editor is gone',
    more.items.length >= 3 && !more.items.some((t) => /Special meal/i.test(t)) && !more.panel && more.fn === 'undefined' && more.save === 'undefined', more);
  // 1c. the date picker is not a change to the meal; an event name in date mode is (Save writes it)
  const dirt = await p.evaluate(() => {
    closeMenuEdit(true); openMenuEdit(3, 'TUESDAY', 'dinner');
    doorSetSaveWhen('date');
    const f = document.getElementById('mc-when-date'); f.value = '2026-12-22'; f.dispatchEvent(new Event('change', { bubbles: true }));
    const afterDate = { key: mcMenuEditKey, dirty: doorMenuDraftIsDirty() };
    const ev = document.getElementById('mc-event-name'); ev.value = 'QA Party'; ev.dispatchEvent(new Event('input', { bubbles: true }));
    const afterName = doorMenuDraftIsDirty();
    doorSetSaveWhen('week');
    const r = { afterDate, afterName, backToWeek: doorMenuDraftIsDirty(), slot: doorSlotOfDate('2026-12-22') };
    closeMenuEdit(true); return r;
  });
  check('1c a date is not a change to the meal; an event name in date mode is; back to every week it is not',
    dirt.afterDate.dirty === false && dirt.afterName === true && dirt.backToWeek === false, dirt);
  // 6. a past date, breakfast
  const c = await p.evaluate(() => {
    openMenuEdit(2, 'WEDNESDAY', 'dinner');
    doorJustOnPickDate('2026-11-25');
    const past = { key: mcMenuEditKey, when: _doorSaveWhen };
    closeMenuEdit(true); openMenuEdit(2, 'WEDNESDAY', 'breakfast');
    return { past, bf: !!document.getElementById('mc-when-date') };
  });
  check('6a a past date is refused: nothing opens, the meal stays every week', c.past.key === '2-WEDNESDAY-dinner' && c.past.when === 'week', c);
  check('6b breakfast offers no other date', c.bf === false, c);
  await p.close();
  // 5. an older special meal record still plates and is listed
  const next = await (async () => { const q = await boot(); const d = await q.evaluate(() => doorDateKey(nextDateForSlot(3, 'THURSDAY'))); await q.close(); return d; })();
  const seed = { [next + '-lunch']: { specialName: 'QA Holiday Lunch', veg: 'QA Vegan Holiday Plate', allergens: ['hasDairy'], verified: true,
    notes: '', createdAt: '2026-11-01T12:00:00Z', site: 'rexdale' } };
  p = await boot(seed);
  const d = await p.evaluate(() => {
    const dated = doorDatedMealFor(3, 'THURSDAY', 'lunch');
    const pd = computePlatingData('lunch', 3, 'THURSDAY');
    renderSpecialsBanner();
    return { dated: dated && { kind: dated.kind, name: dated.name }, plate: JSON.stringify(pd).includes('QA Holiday Lunch'),
      banner: (document.getElementById('mc-specials-banner') || {}).textContent || '' };
  });
  check('5a an older special meal record is served on its date: the plating sheet plates it', !!d.dated && d.dated.kind === 'special' && d.plate, d);
  check('5b the Upcoming Special Meals banner still lists it', /QA Holiday Lunch/.test(d.banner), d.banner);
  await p.close();
  check('no uncaught browser errors', errors.length === 0, errors);
} finally { await browser.close(); }
const passed = results.filter((r) => r.pass).length;
console.log(passed + '/' + results.length + ' passed');
if (passed !== results.length) process.exit(1);
