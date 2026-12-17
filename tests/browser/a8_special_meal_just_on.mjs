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
// Independent review (SHIP WITH FIXES), folded 2026-11-29: 2b also checks the every-week meal is unchanged; 7 (P2-1,
// P2-2) a date on another slot carries the draft and the event name; 8 (P2-3) Undo Last records the removal; 9 the
// banner names the event; 10 a taken or cleared date clears the pick.
// Real page, the published menu, network blocked; today pinned to Sat Nov 28 2026. Authored to fail on main 64fd66d
// (no Another date, no Event name, Special meal still under More).
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
import { published } from '../helpers/published.mjs';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire(path.resolve('../conc-kitchen-expo/package.json'))('playwright'); }
const { chromium } = pw;
const source = path.resolve(process.env.DOOR_GATE_HTML || 'index.html');
const results = [], errors = [];
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (!pass ? ' ' + String(JSON.stringify(detail)).slice(0, 800) : '')); };
const menu = published('menu_current.json').menu;
const overlay = published('menu_overlay.json');
// EXPO's reader, copied from conc-kitchen-expo index.html _datedMealFor (2026-11-29): a special beats a swap, and the
// entry's own parts are read only while _meal[''] is the entry's exact name.
function expoDatedMealFor(stores, key) {
  const sm = stores.specials[key], sw = stores.swaps[key];
  const entry = sm || sw;
  if (!entry) return null;
  const whole = entry._meal && typeof entry._meal === 'object' && !Array.isArray(entry._meal) && entry._meal[''] === entry.specialName ? entry._meal : null;
  return { kind: sm ? 'special' : 'swap', name: String(entry.specialName).trim(), veg: String((whole ? whole._veg : entry.veg) || '').trim(),
    flags: whole ? Object.assign({}, whole._flags || {}) : expoDatedFlags(entry), meal: whole };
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
// EXPO's _doorDatedFlags (review P3: with no whole meal the copy reads the entry flags, as EXPO does, not null).
function expoDatedFlags(entry) {
  if (entry._flagsRaw && typeof entry._flagsRaw === 'object') return Object.assign({}, entry._flagsRaw);
  const f = {}; (entry.allergens || []).forEach((k) => { f[k] = true; }); return f;
}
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
  const weekBefore = JSON.stringify((getMenuData()['1'] || {}).FRIDAY.dinner);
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
    slot: doorSlotOfDate('2026-12-25'), weekSame: weekBefore === JSON.stringify((getMenuData()['1'] || {}).FRIDAY.dinner) };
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
  check('2b2 the every-week meal (Wk1 FRI dinner) is unchanged after the dated save', a.weekSame === true, a.weekSame);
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
  // 7 (review fold). P2-1: dishes written in Every week mode, then a date on another slot picked: no question, the dishes
  // go to the picked date, and the old slot every week is unchanged. P2-2: an event name typed in date mode, then a date
  // on another slot picked: the name goes with it, and nothing is written for the old date.
  await p.close();
  p = await boot();
  const r1 = await p.evaluate(async () => {
    const before = JSON.stringify((getMenuData()['3'] || {}).TUESDAY.dinner);
    openMenuEdit(3, 'TUESDAY', 'dinner');
    window.__asks = []; window.doorAsk = async (q) => { window.__asks.push(q.title || ''); return true; };
    MEAL_SLOT_STATE.main = { manual: 'QA Xmas Ham', flags: { hasPork: true }, declared: true };
    renderSlots(); updateSlotSummary();
    const dirty = doorMenuDraftIsDirty();
    doorJustOnPickDate('2026-12-25');
    await new Promise((r) => setTimeout(r, 50));
    const picked = { key: mcMenuEditKey, when: _doorSaveWhen, main: MEAL_SLOT_STATE.main && MEAL_SLOT_STATE.main.manual,
      note: (document.querySelector('#mc-when-choice .door-when-carried') || {}).textContent || '', asks: window.__asks.slice() };
    new MutationObserver(() => { const y = document.getElementById('_halal-yes'); if (y) y.click(); }).observe(document.body, { childList: true, subtree: true });
    const ok = await Promise.race([saveMenuEdit(), new Promise((r) => setTimeout(() => r('timeout'), 6000))]);
    const after = JSON.stringify((getMenuData()['3'] || {}).TUESDAY.dinner);
    const fri = JSON.stringify((getMenuData()['1'] || {}).FRIDAY.dinner);
    return { dirty, picked, ok, sameOld: before === after, swaps: loadMealSwaps(), fri };
  });
  const sw25 = (r1.swaps || {})['2026-12-25-dinner'];
  check('7a P2-1 dishes written every week, then Dec 25 picked: no question, Wk1 FRI dinner opens in date mode with the dishes carried, and says so',
    r1.dirty && r1.picked.key === '1-FRIDAY-dinner' && r1.picked.when === 'date' && r1.picked.main === 'QA Xmas Ham'
      && !r1.picked.asks.some((t) => /Save menu changes/.test(t)) && /carried to/.test(r1.picked.note) && /Wk3/.test(r1.picked.note), r1.picked);
  check('7b P2-1 Save writes the carried dishes for Dec 25 only; Wk3 TUE dinner every week is unchanged',
    !!sw25 && /QA Xmas Ham/.test(sw25.specialName) && r1.sameOld && !/QA Xmas Ham/.test(r1.fri), { sw: sw25 && sw25.specialName, sameOld: r1.sameOld });
  await p.close();
  p = await boot();
  const r2 = await p.evaluate(async () => {
    openMenuEdit(2, 'WEDNESDAY', 'dinner');
    window.__asks = []; window.doorAsk = async (q) => { window.__asks.push(q.title || ''); return true; };
    doorSetSaveWhen('date');
    const ev = document.getElementById('mc-event-name'); ev.value = 'Christmas dinner'; ev.dispatchEvent(new Event('input', { bubbles: true }));
    doorJustOnPickDate('2026-12-25');
    await new Promise((r) => setTimeout(r, 50));
    const picked = { key: mcMenuEditKey, when: _doorSaveWhen, name: _doorEventName, box: (document.getElementById('mc-event-name') || {}).value, asks: window.__asks.slice() };
    MEAL_SLOT_STATE.main = { manual: 'QA Roast Turkey', flags: { hasTurkey: true }, declared: true };
    renderSlots(); updateSlotSummary();
    new MutationObserver(() => { const y = document.getElementById('_halal-yes'); if (y) y.click(); }).observe(document.body, { childList: true, subtree: true });
    const ok = await Promise.race([saveMenuEdit(), new Promise((r) => setTimeout(() => r('timeout'), 6000))]);
    return { picked, ok, specials: loadSpecialMeals(), swaps: loadMealSwaps() };
  });
  check('7c P2-2 an event name typed, then Dec 25 picked: no question, the name goes with it',
    r2.picked.key === '1-FRIDAY-dinner' && r2.picked.when === 'date' && r2.picked.name === 'Christmas dinner' && r2.picked.box === 'Christmas dinner'
      && !r2.picked.asks.some((t) => /Save menu changes/.test(t)), r2.picked);
  check('7d P2-2 the special meal is written for Dec 25, and nothing for the old date (Dec 2)',
    !!(r2.specials || {})['2026-12-25-dinner'] && r2.specials['2026-12-25-dinner'].eventName === 'Christmas dinner'
      && !(r2.specials || {})['2026-12-02-dinner'] && !(r2.swaps || {})['2026-12-02-dinner'], { specials: Object.keys(r2.specials || {}), swaps: Object.keys(r2.swaps || {}) });
  // 8 (review fold P2-3): Undo Last on a special meal records the removal, so the kitchen copy cannot bring it back
  const r3 = await p.evaluate(async () => {
    const key = '2026-12-25-dinner';
    const entry = loadSpecialMeals()[key];
    window.doorAsk = async () => true; window.alert = () => {};
    await revertLastChange();
    const local = loadSpecialMeals();
    const merged = doorMergeSwapStores(local, { [key]: entry }, REMOVED_SPECIAL_KEYS.toPublished(), '');
    return { had: !!entry, gone: !local[key], recorded: REMOVED_SPECIAL_KEYS.has(key), back: !!merged[key], made: entry && entry.createdAt, at: REMOVED_SPECIAL_KEYS.toPublished()[key], last: (loadChangeLog()[0] || {}).undid };
  });
  check('8 P2-3 Undo Last on a special meal records its removal; the next sync does not bring it back', r3.had && r3.gone && r3.recorded && !r3.back, r3);
  // 8b (found in CI, 2026-11-29): a special saved by a computer whose clock runs ahead (createdAt an hour from now) is
  // still removed for good: the removal is stamped after the entry, never before.
  const r3b = await p.evaluate(async () => {
    const key = '2026-12-31-dinner';
    const ahead = new Date(Date.now() + 3600 * 1000).toISOString();
    const entry = { specialName: 'QA New Year', veg: '', _flagsRaw: {}, createdAt: ahead, eventName: 'New Year' };
    const meals = loadSpecialMeals(); meals[key] = entry; saveSpecialMeals(meals, true);
    window.doorAsk = async () => true;
    await removeSpecialMeal(key);
    const merged = doorMergeSwapStores(loadSpecialMeals(), { [key]: entry }, REMOVED_SPECIAL_KEYS.toPublished(), '');
    return { gone: !loadSpecialMeals()[key], at: REMOVED_SPECIAL_KEYS.toPublished()[key], made: ahead, back: !!merged[key] };
  });
  check('8b a removal is stamped after the entry it removes, even when that entry clock ran ahead', r3b.gone && !r3b.back && r3b.at > r3b.made, r3b);
  // 9 (review fold P3): the banner names the event, and a meal from Edit Menu is not "allergens unverified"
  // 2026-12-16 (D30c): the warning reads the saved dishes, so the meal copy carries an answered dish for this check.
  const r4 = await p.evaluate(() => {
    const k = doorDateKey(nextDateForSlot(1, 'FRIDAY')) === '2026-12-25' ? '2026-12-25-dinner' : '2026-12-25-dinner';
    const m = loadSpecialMeals(); m[k] = { specialName: 'QA Roast Turkey', eventName: 'QA <b>Party</b>', veg: '', allergens: ['hasTurkey'], verified: true, _meal: { '': 'QA Roast Turkey', _slots: { main: { manual: 'QA Roast Turkey', flags: { hasTurkey: true }, declared: true } } }, createdAt: new Date().toISOString() };
    saveSpecialMeals(m); renderSpecialsBanner();
    const el = document.getElementById('mc-specials-list');
    return { text: el ? el.textContent : '', html: el ? el.innerHTML : '' };
  });
  check('9 the banner names the event (escaped), with no "allergens unverified" or "(overwrite)"',
    /QA <b>Party<\/b>:/.test(r4.text) && !/<b>Party/.test(r4.html) && !/not verified|unverified/.test(r4.text) && !/overwrite/.test(r4.text), r4);
  // 10 (review fold): a picked date that already holds a swap or a special meal is refused, and the pick is cleared
  const r5 = await p.evaluate(async () => {
    closeMenuEdit(true); openMenuEdit(2, 'WEDNESDAY', 'dinner');
    window.showToast = (m) => { window.__toast = m; };
    doorJustOnPickDate('2026-12-25');   // holds the special meal from 9
    const special = { key: mcMenuEditKey, when: _doorSaveWhen, date: _doorJustOnDate, toast: window.__toast || '', dated: _doorDatedOpen && _doorDatedOpen.key };
    const sw = loadMealSwaps(); sw['2026-12-22-dinner'] = { specialName: 'QA Swap', veg: '', allergens: [], createdAt: new Date().toISOString(), _oneDate: true };
    saveMealSwaps(sw);
    window.__toast = '';
    doorJustOnPickDate('2026-12-22');
    const swap = { key: mcMenuEditKey, when: _doorSaveWhen, date: _doorJustOnDate, toast: window.__toast || '', dated: _doorDatedOpen && _doorDatedOpen.key };
    doorJustOnPickDate('');
    const cleared = { date: _doorJustOnDate };
    return { special, swap, cleared };
  });
  // D30c 2b (Jason, 2026-12-17, rulings index): a date that holds another dated meal opens that meal as itself (never
  // written over), and clearing the date field of a saved dated meal keeps its own date. Was: refused, the pick cleared.
  check('10a a date holding a special meal opens it, on its own date',
    r5.special.key === '1-FRIDAY-dinner' && r5.special.when === 'date' && r5.special.date === '2026-12-25' && r5.special.dated === '2026-12-25-dinner', r5.special);
  check('10b a date holding a one-date change opens it the same way', r5.swap.key === '1-TUESDAY-dinner' && r5.swap.when === 'date' && r5.swap.date === '2026-12-22' && r5.swap.dated === '2026-12-22-dinner', r5.swap);
  check('10c clearing the date field of a saved dated meal keeps its date', r5.cleared.date === '2026-12-22', r5.cleared);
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
