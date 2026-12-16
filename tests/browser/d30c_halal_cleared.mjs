// D30c slice 2a (HOUSE register D30c; Jason, 2026-12-16, rulings index: decisions A and B approved, with Session F's B4
// findings): the halal words follow the saved dish boxes, a cleared halal dish stays cleared, and DOOR tells apart a halal
// dish someone chose, a dish only read in from older words, and a halal dish that is needed and not named.
//   1. Clearing the halal main (every week) clears its saved representation: the halal words, the halal main and its box.
//      The plating sheet then says the halal dish is not named (pork meal); it invents none.
//   2. Clearing the halal main keeps a halal side someone chose (a "gets instead" swap): only the main goes.
//   3. A new main that shares a word with the old one (Pork Adobo to Pork Curry) asks about the dishes the other plates
//      still get; each plate is answered on its own: vegan kept, halal taken off.
//   4. Every dish kept is the default (an answer of true keeps both), and a respelling asks nothing.
//   5. Editing only a side asks nothing and leaves the halal words as written, the supervisor's own wording included.
//   6. An older meal held only as words ("Gate Halal Beef, Gate Plain Rice, Gate Flatbread"), reopened and saved after an
//      unrelated edit: nothing read in from the words is saved as a choice, and the words stay.
//   7. The same meal with its halal main changed: one question names what the older words still say, and each is kept as
//      a choice or taken off; the words are then written from the boxes.
//   8. A certified regular main and the halal main linked to the same recipe: one preparation, no halal box, no halal
//      words. A separate halal dish typed under the same name is kept.
//   9. A one-date change (Fri Dec 25) to a new main, halal taken off: the date meal carries no halal words, halal main or
//      box; the every-week meal keeps its halal dish.
//  10. The certified regular main, halal plate deliberately given a separate halal side: the side stays a saved choice.
//  11. The main's shown name changed, still the same linked recipe: the same dish, nothing asked.
//  12-15 (review fold): an older halal main held only in the halal main field survives an unrelated save; a certified
//      duplicate with a halal extra keeps its full line; a new meal named only in the Event Name box still asks; the
//      real dialog starts ticked and answers with every box unticked.
// Invented menu only; nothing is sent; no resident list. Authored to fail on main 020550b.
import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
const req = createRequire(import.meta.url);
let pw; try { pw = req('playwright'); } catch { pw = createRequire(path.resolve('../conc-kitchen-expo/package.json'))('playwright'); }
const { chromium } = pw;
const source = path.resolve(process.env.DOOR_GATE_HTML || 'index.html');
const results = [], errors = [];
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (!pass ? ' ' + String(JSON.stringify(detail === undefined ? null : detail)).slice(0, 900) : '')); };

// ── the invented menu ──────────────────────────────────────────────────────────────────────────────────────────────
const menu = {};
for (const w of [1, 2, 3, 4]) { menu[w] = {}; for (const d of ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY']) {
  const day = menu[w][d] = {}; for (const p of ['breakfast', 'lunch', 'dinner']) Object.assign(day, { [p]: 'Plain Rice', [p + '_mainItem']: 'Plain Rice', [p + '_sides']: '', [p + '_veg']: 'Plain Rice', [p + '_flags']: {}, [p + '_altMealsNone']: true });
} }
const D = (w, day, o) => Object.assign(menu[w][day], { dinner_anaphAlt: 'Gate Plain Chicken and Rice', dinner_altMealsNone: true }, o);
const adobo = () => ({ dinner: 'Gate Pork Adobo, Gate Rice', dinner_mainItem: 'Gate Pork Adobo', dinner_sides: 'Gate Rice', dinner_veg: 'Gate Tofu Adobo, Gate Rice',
  dinner_halal: 'Gate Halal Chicken Adobo', dinner_mainAlt: 'Gate Halal Chicken Adobo', dinner_flags: { hasPork: true, hasSoy: true },
  dinner_slots: { main: { manual: 'Gate Pork Adobo', flags: { hasPork: true, hasSoy: true }, declared: true }, starch: { manual: 'Gate Rice', flags: {}, declared: true },
    mainalt: { manual: 'Gate Halal Chicken Adobo', flags: { hasChicken: true, hasSoy: true }, declared: true },
    veganalt: { manual: 'Gate Tofu Adobo', flags: { hasSoy: true }, declared: true } } });
// 1 (Wk2) and 9 (Fri Dec 25, Wk1): the Adobo, every Friday
for (const w of [1, 2, 3, 4]) D(w, 'FRIDAY', adobo());
// 2: a halal plate with its own side
D(1, 'SATURDAY', { dinner: 'Gate Pork Chop, Gate Pork Fried Rice', dinner_mainItem: 'Gate Pork Chop', dinner_sides: 'Gate Pork Fried Rice', dinner_veg: 'Gate Bean Stew',
  dinner_halal: 'Gate Halal Chicken Skewers, Gate Plain Rice', dinner_mainAlt: 'Gate Halal Chicken Skewers', dinner_flags: { hasPork: true },
  dinner_slots: { main: { manual: 'Gate Pork Chop', flags: { hasPork: true }, declared: true },
    starch: { manual: 'Gate Pork Fried Rice', flags: { hasPork: true }, declared: true, lines: { halal: { mode: 'swap', manual: 'Gate Plain Rice', flags: {} } } },
    mainalt: { manual: 'Gate Halal Chicken Skewers', flags: { hasChicken: true }, declared: true },
    veganalt: { manual: 'Gate Bean Stew', flags: { hasBeans: true }, declared: true } } });
// 3, 4 and 5: real words (no "Gate" prefix, which every gate dish would share)
D(1, 'TUESDAY', { dinner: 'Pork Adobo, Steamed Rice', dinner_mainItem: 'Pork Adobo', dinner_sides: 'Steamed Rice', dinner_veg: 'Tofu Stew, Steamed Rice',
  dinner_halal: 'Halal Chicken Stew', dinner_mainAlt: 'Halal Chicken Stew', dinner_flags: { hasPork: true },
  dinner_slots: { main: { manual: 'Pork Adobo', flags: { hasPork: true }, declared: true }, starch: { manual: 'Steamed Rice', flags: {}, declared: true },
    mainalt: { manual: 'Halal Chicken Stew', flags: { hasChicken: true }, declared: true }, veganalt: { manual: 'Tofu Stew', flags: { hasSoy: true }, declared: true } } });
// 5b: the supervisor's own halal wording, wider than the halal main's
D(1, 'SUNDAY', { dinner: 'Gate Pork Ribs, Gate Corn', dinner_mainItem: 'Gate Pork Ribs', dinner_sides: 'Gate Corn', dinner_veg: 'Gate Tofu Ribs',
  dinner_halal: 'Gate Halal Beef Ribs (Rex batch)', dinner_mainAlt: 'Gate Halal Beef Ribs', dinner_flags: { hasPork: true },
  dinner_slots: { main: { manual: 'Gate Pork Ribs', flags: { hasPork: true }, declared: true }, starch: { manual: 'Gate Corn', flags: {}, declared: true },
    mainalt: { manual: 'Gate Halal Beef Ribs', flags: { hasBeef: true }, declared: true }, veganalt: { manual: 'Gate Tofu Ribs', flags: { hasSoy: true }, declared: true } } });
// 12: an older meal whose halal dish is held only in the halal main field (review fold P1-1)
D(2, 'MONDAY', { dinner: 'Gate Pork Stew, Gate Rice', dinner_mainItem: 'Gate Pork Stew', dinner_sides: 'Gate Rice', dinner_veg: 'Gate Bean Stew',
  dinner_mainAlt: 'Gate Halal Chicken Stew', dinner_flags: { hasPork: true },
  dinner_slots: { main: { manual: 'Gate Pork Stew', flags: { hasPork: true }, declared: true }, starch: { manual: 'Gate Rice', flags: {}, declared: true },
    veganalt: { manual: 'Gate Bean Stew', flags: { hasBeans: true }, declared: true } } });
// 13: certified, the halal main the same recipe, and a halal extra of its own (review fold P2-2)
D(2, 'WEDNESDAY', { dinner: 'Gate Beef Meatballs, Gate Rice', dinner_mainItem: 'Gate Beef Meatballs', dinner_sides: 'Gate Rice', dinner_veg: 'Gate Bean Balls',
  dinner_halal: 'Gate Beef Meatballs, Gate Rice, Gate Halal Naan', dinner_mainAlt: 'Gate Beef Meatballs', dinner_flags: { hasBeef: true, halalCertifiedMeat: true },
  dinner_slots: { main: { recipeName: 'Gate Beef Meatballs', recipeId: 'gate-r1', flags: { hasBeef: true } }, starch: { manual: 'Gate Rice', flags: {}, declared: true },
    mainalt: { recipeName: 'Gate Beef Meatballs', recipeId: 'gate-r1', flags: { hasBeef: true } }, halalextras: { items: [{ manual: 'Gate Halal Naan', flags: { hasGluten: true }, declared: true }] },
    veganalt: { manual: 'Gate Bean Balls', flags: { hasBeans: true }, declared: true } } });
// 14: the Christmas shape through the Event Name box (review fold P2-3)
D(2, 'THURSDAY', adobo());
// 6 and 7: an older meal held only as words (no halal box; its halal line names its own sides)
D(1, 'MONDAY', { dinner: 'Gate Pork Roast, Gate Pork Rice', dinner_mainItem: 'Gate Pork Roast', dinner_sides: 'Gate Pork Rice', dinner_veg: 'Gate Lentils',
  dinner_halal: 'Gate Halal Beef, Gate Plain Rice, Gate Flatbread', dinner_flags: { hasPork: true },
  dinner_slots: { main: { manual: 'Gate Pork Roast', flags: { hasPork: true }, declared: true }, starch: { manual: 'Gate Pork Rice', flags: { hasPork: true }, declared: true },
    veganalt: { manual: 'Gate Lentils', flags: {}, declared: true } } });
// 8 and 10: a certified beef main
D(1, 'WEDNESDAY', { dinner: 'Gate Beef Meatballs, Gate Rice', dinner_mainItem: 'Gate Beef Meatballs', dinner_sides: 'Gate Rice', dinner_veg: 'Gate Bean Balls',
  dinner_flags: { hasBeef: true, halalCertifiedMeat: true },
  dinner_slots: { main: { recipeName: 'Gate Beef Meatballs', recipeId: 'gate-r1', flags: { hasBeef: true } }, starch: { manual: 'Gate Rice', flags: {}, declared: true },
    veganalt: { manual: 'Gate Bean Balls', flags: { hasBeans: true }, declared: true } } });
D(1, 'THURSDAY', JSON.parse(JSON.stringify(menu[1].WEDNESDAY)));

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
page.on('pageerror', (e) => errors.push(e.message));
page.on('dialog', async (d) => { await d.accept(); });
await page.clock.install({ time: new Date('2026-11-28T15:00:00') });
await page.route(/^https?:/, (r) => r.abort());
await page.addInitScript(({ m }) => {
  if (sessionStorage.getItem('_d30c2a')) return; sessionStorage.setItem('_d30c2a', '1');
  localStorage.clear(); localStorage.setItem('concUploadedMenu', JSON.stringify(m)); localStorage.setItem('concMenuBase', '{}');
  localStorage.setItem('concAltFlagSweepV1', 'done'); localStorage.setItem('concFirstRunDone', '1'); localStorage.setItem('concOperatorName', 'QA');
  localStorage.setItem('concMealSwaps', '{}'); localStorage.setItem('concSpecialMeals', '{}');
  window.Chart = function () { return { destroy() {}, update() {} }; };
}, { m: menu });
await page.goto(pathToFileURL(source).href);
await page.waitForFunction(() => typeof openMenuEdit === 'function' && typeof saveMenuEdit === 'function' && typeof doorJustOnTarget === 'function');
await page.evaluate(() => {
  window.publishAndSync = () => {}; window.showToast = () => {}; showScreen('menu-config');
  window.__asks = []; window.__answer = () => true; window.__realAsk = window.doorAsk;
  window.doorAsk = async (q) => { window.__asks.push(JSON.parse(JSON.stringify(q))); return window.__answer(q); };
  new MutationObserver(() => { const y = document.getElementById('_halal-yes'); if (y) y.click(); }).observe(document.body, { childList: true, subtree: true });
  window.__save = async () => { const ok = await Promise.race([saveMenuEdit(), new Promise((r) => setTimeout(() => r('timeout'), 6000))]); if (mcMenuEditKey) closeMenuEdit(true); return ok; };
  window.__meal = (w, d) => JSON.parse(JSON.stringify((getMenuData()[String(w)] || {})[d] || {}));
  window.__halalSheet = (w, d) => { const pd = computePlatingData('dinner', w, d); return getAltMeal('halal_alt', Object.assign({}, pd.ctx, { _period: 'dinner' })); };
});

try {
  // 1 ── clear the halal main, every week
  const r1 = await page.evaluate(async () => {
    window.__asks = []; window.__answer = () => true;
    openMenuEdit(2, 'FRIDAY', 'dinner'); slotClear('mainalt');
    const ok = await window.__save();
    const m = window.__meal(2, 'FRIDAY');
    return { ok, halal: m.dinner_halal, mainAlt: m.dinner_mainAlt, box: (m.dinner_slots || {}).mainalt || null, sheet: window.__halalSheet(2, 'FRIDAY'), asks: window.__asks.map((q) => q.title) };
  });
  check('1a clearing the halal main clears the halal words and the halal main', r1.halal === '' && r1.mainAlt === '' && !r1.box, r1);
  check('1b the sheet says the halal dish is not named, and invents none', /not named/.test(r1.sheet) && !/Adobo/.test(r1.sheet), r1.sheet);

  // 2 ── clear the halal main, keep a chosen halal side
  const r2 = await page.evaluate(async () => {
    openMenuEdit(1, 'SATURDAY', 'dinner'); slotClear('mainalt');
    const ok = await window.__save();
    const m = window.__meal(1, 'SATURDAY');
    return { ok, halal: m.dinner_halal, box: (m.dinner_slots || {}).mainalt || null, side: ((m.dinner_slots || {}).starch || {}).lines || null };
  });
  check('2 the halal main goes, the chosen halal side stays a saved choice', !/Skewers/.test(r2.halal || '') && !r2.box && r2.side && r2.side.halal && r2.side.halal.manual === 'Gate Plain Rice' && !r2.side.halal._readIn, r2);

  // 3 ── a new main sharing a word asks; each plate answered on its own
  const r3 = await page.evaluate(async () => {
    window.__asks = [];
    window.__answer = (q) => /Keep the vegan and halal dishes/.test(q.title || '') ? { answer: true, checked: (q.checks || []).filter((c) => /Vegan plate/.test(c)) } : true;
    openMenuEdit(1, 'TUESDAY', 'dinner');
    MEAL_SLOT_STATE.main = { manual: 'Pork Curry', flags: { hasPork: true }, declared: true }; renderSlots(); updateSlotSummary();
    const ok = await window.__save();
    const m = window.__meal(1, 'TUESDAY');
    const q = window.__asks.find((x) => /Keep the vegan and halal dishes/.test(x.title || '')) || null;
    return { ok, q, halal: m.dinner_halal, mainAlt: m.dinner_mainAlt, halalBox: (m.dinner_slots || {}).mainalt || null, vegBox: (m.dinner_slots || {}).veganalt || null, veg: m.dinner_veg };
  });
  check('3a Pork Adobo to Pork Curry asks about the vegan and halal dishes, one tick each, ticked to start',
    r3.q && r3.q.checks && r3.q.checks.length === 2 && r3.q.checked === true && r3.q.allowNone === true && r3.q.items.some((i) => /^Halal plate: Halal Chicken Stew/.test(i)), r3.q);
  check('3b the vegan dish kept, the halal dish taken off with its words', r3.vegBox && r3.vegBox.manual === 'Tofu Stew' && /Tofu Stew/.test(r3.veg) && !r3.halalBox && r3.halal === '' && r3.mainAlt === '', r3);

  // 4 ── true keeps both; a respelling asks nothing
  const r4 = await page.evaluate(async () => {
    // put the halal dish back, then a different main with the plain true answer
    openMenuEdit(1, 'TUESDAY', 'dinner');
    MEAL_SLOT_STATE.mainalt = { manual: 'Halal Chicken Stew', flags: { hasChicken: true }, declared: true }; renderSlots(); updateSlotSummary();
    await window.__save();
    window.__asks = []; window.__answer = () => true;
    openMenuEdit(1, 'TUESDAY', 'dinner');
    MEAL_SLOT_STATE.main = { manual: 'Pork Dumpling', flags: { hasPork: true }, declared: true }; renderSlots(); updateSlotSummary();
    await window.__save();
    const kept = window.__meal(1, 'TUESDAY');
    const asked1 = window.__asks.map((q) => q.title);
    window.__asks = [];
    openMenuEdit(1, 'TUESDAY', 'dinner');
    MEAL_SLOT_STATE.main = { manual: 'pork  dumplings!', flags: { hasPork: true }, declared: true }; renderSlots(); updateSlotSummary();
    await window.__save();
    return { asked1, halal: kept.dinner_halal, box: ((kept.dinner_slots || {}).mainalt || {}).manual, asked2: window.__asks.map((q) => q.title) };
  });
  check('4a answering true keeps both dishes', r4.asked1.some((t) => /Keep the vegan and halal dishes/.test(t)) && r4.box === 'Halal Chicken Stew' && r4.halal === 'Halal Chicken Stew', r4);
  check('4b a respelling (Pork Dumpling to pork  dumplings!) asks nothing about the other plates', !r4.asked2.some((t) => /Keep the vegan and halal dishes/.test(t)), r4.asked2);

  // 5 ── editing only a side asks nothing and leaves the halal words
  const r5 = await page.evaluate(async () => {
    window.__asks = [];
    openMenuEdit(1, 'TUESDAY', 'dinner');
    MEAL_SLOT_STATE.starch = { manual: 'Coconut Rice', flags: {}, declared: true }; renderSlots(); updateSlotSummary();
    await window.__save();
    const m = window.__meal(1, 'TUESDAY');
    return { asks: window.__asks.map((q) => q.title), halal: m.dinner_halal };
  });
  check('5 a side edit asks nothing about the other plates and keeps the halal words', !r5.asks.some((t) => /Keep the vegan and halal|Keep these on the halal/.test(t)) && r5.halal === 'Halal Chicken Stew', r5);

  const r5b = await page.evaluate(async () => {
    window.__asks = []; window.__answer = () => true;
    openMenuEdit(1, 'SUNDAY', 'dinner');
    MEAL_SLOT_STATE.starch = { manual: 'Gate Corn Bread', flags: { hasGluten: true }, declared: true }; renderSlots(); updateSlotSummary();
    await window.__save();
    return window.__meal(1, 'SUNDAY').dinner_halal;
  });
  check('5b a shared side edit keeps the supervisor halal wording as written', r5b === 'Gate Halal Beef Ribs (Rex batch)', r5b);

  // 6 ── an older meal, reopened and saved after an unrelated edit
  const r6 = await page.evaluate(async () => {
    window.__asks = []; window.__answer = () => true;
    openMenuEdit(1, 'MONDAY', 'dinner');
    const readIn = { main: !!(MEAL_SLOT_STATE.mainalt && MEAL_SLOT_STATE.mainalt._readIn), left: typeof doorHalalReadInLeft === 'function' ? doorHalalReadInLeft().map((x) => x.text) : [] };   // main has no such reader
    MEAL_SLOT_STATE.veganalt = { manual: 'Gate Lentil Curry', flags: {}, declared: true }; renderSlots(); updateSlotSummary();
    await window.__save();
    const m = window.__meal(1, 'MONDAY');
    const s = m.dinner_slots || {};
    return { readIn, halal: m.dinner_halal, box: s.mainalt || null, sideLine: ((s.starch || {}).lines || {}).halal || null, extras: s.halalextras || null, asks: window.__asks.map((q) => q.title) };
  });
  check('6a the older words are read in to show (main, side version, extra)', r6.readIn.main && r6.readIn.left.length >= 2, r6.readIn);
  check('6b an unrelated save stores none of them as a choice and keeps the words',
    !r6.box && !r6.sideLine && !r6.extras && r6.halal === 'Gate Halal Beef, Gate Plain Rice, Gate Flatbread' && !r6.asks.some((t) => /Keep these on the halal/.test(t)), r6);

  // 7 ── the same meal, halal main changed: the older words are asked about, each answered
  const r7 = await page.evaluate(async () => {
    window.__asks = [];
    window.__answer = (q) => /Keep these on the halal plate/.test(q.title || '') ? { answer: true, checked: (q.checks || []).filter((c) => !/Flatbread/.test(c)) } : true;
    openMenuEdit(1, 'MONDAY', 'dinner');
    MEAL_SLOT_STATE.mainalt = { manual: 'Gate Halal Lamb', flags: {}, declared: true }; renderSlots(); updateSlotSummary();
    await window.__save();
    const m = window.__meal(1, 'MONDAY');
    const s = m.dinner_slots || {};
    return { q: window.__asks.find((x) => /Keep these on the halal plate/.test(x.title || '')) || null, halal: m.dinner_halal, box: (s.mainalt || {}).manual,
      sideLine: ((s.starch || {}).lines || {}).halal || null, extras: s.halalextras || null };
  });
  check('7a a changed halal plate asks about what the older words still name', r7.q && r7.q.items.some((i) => /Flatbread/.test(i)) && r7.q.items.some((i) => /Plain Rice/.test(i)), r7.q);
  check('7b the side kept is a saved choice, the extra taken off is gone, and the words follow the boxes',
    r7.box === 'Gate Halal Lamb' && r7.sideLine && r7.sideLine.manual === 'Gate Plain Rice' && !r7.sideLine._readIn && !r7.extras && /Gate Halal Lamb/.test(r7.halal) && /Plain Rice/.test(r7.halal) && !/Flatbread|Beef/.test(r7.halal), r7);

  // 8 ── certified main and the halal main the same recipe; a typed namesake kept
  const r8 = await page.evaluate(async () => {
    window.__asks = []; window.__answer = () => true;
    openMenuEdit(1, 'WEDNESDAY', 'dinner');
    MEAL_SLOT_STATE.mainalt = { recipeName: 'Gate Beef Meatballs', recipeId: 'gate-r1', flags: { hasBeef: true } }; renderSlots(); updateSlotSummary();
    await window.__save();
    const a = window.__meal(1, 'WEDNESDAY');
    openMenuEdit(1, 'THURSDAY', 'dinner');
    MEAL_SLOT_STATE.mainalt = { manual: 'Gate Beef Meatballs', flags: { hasBeef: true }, declared: true }; renderSlots(); updateSlotSummary();
    await window.__save();
    const b = window.__meal(1, 'THURSDAY');
    return { sameBox: (a.dinner_slots || {}).mainalt || null, sameHalal: a.dinner_halal || '', sameMainAlt: a.dinner_mainAlt || '', cert: (a.dinner_flags || {}).halalCertifiedMeat,
      typedBox: ((b.dinner_slots || {}).mainalt || {}).manual || null };
  });
  check('8a one recipe, certified: no halal box, words or halal main saved', !r8.sameBox && r8.sameHalal === '' && r8.sameMainAlt === '' && r8.cert === true, r8);
  check('8b a halal dish typed under the same name is kept (not proof of one preparation)', r8.typedBox === 'Gate Beef Meatballs', r8);

  // 9 ── a one-date change to a new main, halal taken off
  const r9 = await page.evaluate(async () => {
    window.__asks = [];
    window.__answer = (q) => /Keep the vegan and halal dishes/.test(q.title || '') ? { answer: true, checked: (q.checks || []).filter((c) => /Vegan plate/.test(c)) } : true;
    const slot = doorSlotOfDate('2026-12-25');
    const wk = String(slot && (slot.week || slot.wk || slot[0]) || '');
    openMenuEdit(Number(wk) || 1, 'FRIDAY', 'dinner');
    doorJustOnPickDate('2026-12-25');
    await new Promise((r) => setTimeout(r, 50));
    const key = mcMenuEditKey;
    const ev = document.getElementById('mc-event-name');
    if (ev) { ev.value = 'Gate Christmas'; ev.dispatchEvent(new Event('input', { bubbles: true })); }
    MEAL_SLOT_STATE.main = { manual: 'Gate Roast Beef', flags: { hasBeef: true }, declared: true }; renderSlots(); updateSlotSummary();
    const ok = await window.__save();
    const all = Object.assign({}, loadSpecialMeals(), loadMealSwaps());
    const entry = Object.keys(all).filter((k) => /^2026-12-25-dinner/.test(k)).map((k) => all[k])[0] || null;
    const meal = entry && entry._meal || {};
    const [w] = String(key).split('-');
    const rot = window.__meal(w, 'FRIDAY');
    return { ok, key, asked: window.__asks.map((q) => q.title), found: !!entry, halal: meal._halal, mainAlt: meal._mainAlt, box: (meal._slots || {}).mainalt || null,
      rotHalal: rot.dinner_halal, rotBox: ((rot.dinner_slots || {}).mainalt || {}).manual };
  });
  check('9a the date meal asks about the other plates (Adobo to Roast Beef)', r9.asked.some((t) => /Keep the vegan and halal dishes/.test(t)), r9);
  check('9b the date meal carries no halal words, halal main or halal box', r9.found && !r9.halal && !r9.mainAlt && !r9.box, r9);
  check('9c the every-week meal keeps its halal dish', /Adobo/.test(r9.rotHalal || '') && /Adobo/.test(r9.rotBox || ''), r9);

  // 10 ── certified main with a deliberately separate halal side
  const r10 = await page.evaluate(async () => {
    window.__asks = []; window.__answer = () => true;
    openMenuEdit(1, 'WEDNESDAY', 'dinner');
    const st = Object.assign({}, MEAL_SLOT_STATE.starch, { lines: { halal: { mode: 'swap', manual: 'Gate Halal Couscous', flags: { hasGluten: true } } } });
    MEAL_SLOT_STATE.starch = st; renderSlots(); updateSlotSummary();
    await window.__save();
    const m = window.__meal(1, 'WEDNESDAY');
    return { side: (((m.dinner_slots || {}).starch || {}).lines || {}).halal || null, box: (m.dinner_slots || {}).mainalt || null };
  });
  check('10 a separate halal side on a certified meal stays a saved choice, with no halal main', r10.side && r10.side.manual === 'Gate Halal Couscous' && !r10.side._readIn && !r10.box, r10);
  // 11 ── the same recipe shown under new words is the same dish: nothing asked
  const r11 = await page.evaluate(async () => {
    window.__asks = []; window.__answer = () => true;
    openMenuEdit(1, 'WEDNESDAY', 'dinner');
    MEAL_SLOT_STATE.main = Object.assign({}, MEAL_SLOT_STATE.main, { displayText: 'Gate House Meatballs' }); renderSlots(); updateSlotSummary();
    await window.__save();
    return { asks: window.__asks.map((q) => q.title), shown: ((window.__meal(1, 'WEDNESDAY').dinner_slots || {}).main || {}).displayText };
  });
  check('11 renaming a linked main (same recipe) asks nothing about the other plates', r11.shown === 'Gate House Meatballs' && !r11.asks.some((t) => /Keep the vegan and halal/.test(t)), r11);
  // 12 ── an older meal whose halal dish is only in the halal main field, saved after a side edit
  const r12 = await page.evaluate(async () => {
    window.__asks = []; window.__answer = () => true;
    openMenuEdit(2, 'MONDAY', 'dinner');
    const shown = MEAL_SLOT_STATE.mainalt ? { text: MEAL_SLOT_STATE.mainalt.manual || MEAL_SLOT_STATE.mainalt.recipeName, readIn: !!MEAL_SLOT_STATE.mainalt._readIn } : null;
    MEAL_SLOT_STATE.starch = { manual: 'Gate Coconut Rice', flags: {}, declared: true }; renderSlots(); updateSlotSummary();
    await window.__save();
    const m = window.__meal(2, 'MONDAY');
    return { shown, mainAlt: m.dinner_mainAlt, box: (m.dinner_slots || {}).mainalt || null, sheet: window.__halalSheet(2, 'MONDAY') };
  });
  check('12 a halal dish held only in the halal main field is shown, kept on an unrelated save, and still on the sheet',
    r12.shown && r12.shown.readIn && r12.mainAlt === 'Gate Halal Chicken Stew' && !r12.box && /Gate Halal Chicken Stew/.test(r12.sheet), r12);

  // 13 ── certified, same recipe, with a halal extra of its own: the halal plate keeps its main box and its full line
  const r13 = await page.evaluate(async () => {
    window.__asks = []; window.__answer = () => true;
    openMenuEdit(2, 'WEDNESDAY', 'dinner');
    MEAL_SLOT_STATE.starch = { manual: 'Gate Jasmine Rice', flags: {}, declared: true }; renderSlots(); updateSlotSummary();
    await window.__save();
    const m = window.__meal(2, 'WEDNESDAY'); const sl = m.dinner_slots || {};
    return { box: (sl.mainalt || {}).recipeName || null, extras: JSON.stringify(sl.halalextras || null), halal: m.dinner_halal };
  });
  check('13 with a halal extra of its own, the words name every chosen halal dish', r13.box === 'Gate Beef Meatballs' && /Gate Halal Naan/.test(r13.extras) && /Gate Halal Naan/.test(r13.halal || '') && /Gate Beef Meatballs/.test(r13.halal || ''), r13);

  // 14 ── main box emptied, the new meal named in the Event Name box: still asked
  const r14 = await page.evaluate(async () => {
    window.__asks = [];
    window.__answer = (q) => /Keep the vegan and halal dishes/.test(q.title || '') ? { answer: true, checked: [] } : true;
    openMenuEdit(2, 'THURSDAY', 'dinner');
    slotClear('main');
    MEAL_SLOT_STATE.extras = { manual: 'Gate Christmas Roast Beef', flags: { hasBeef: true }, declared: true }; renderSlots(); updateSlotSummary();
    await window.__save();
    const m = window.__meal(2, 'THURSDAY');
    return { asked: window.__asks.map((q) => q.title), halal: m.dinner_halal, mainAlt: m.dinner_mainAlt, box: (m.dinner_slots || {}).mainalt || null };
  });
  check('14 a new meal named only in the Event Name box asks about the vegan and halal dishes, and taking halal off clears it',
    r14.asked.some((t) => /Keep the vegan and halal dishes/.test(t)) && r14.halal === '' && r14.mainAlt === '' && !r14.box, r14);

  // 15 ── the real dialog: both ticked to start; with every box unticked Save still answers, keeping nothing
  const r15 = await page.evaluate(async () => {
    const real = window.__realAsk;
    const p = real({ title: 'Keep the vegan and halal dishes?', lines: ['x'], items: ['Vegan plate: A', 'Halal plate: B'], checks: ['Keep Vegan plate: A', 'Keep Halal plate: B'], checked: true, allowNone: true, goLabel: 'Save', cancelLabel: 'Go back and change them' });
    await new Promise((r) => setTimeout(r, 50));
    const boxes = [...document.querySelectorAll('.door-ask-checks input[type=checkbox]')];
    const start = boxes.map((b) => b.checked);
    boxes.forEach((b) => { b.checked = false; b.dispatchEvent(new Event('change')); });
    const go = document.querySelector('.door-ask-go'); const enabled = !go.disabled; (enabled ? go : document.querySelector('.door-ask-cancel')).click();   // a build without allowNone keeps Save shut
    return { start, enabled, ans: await p };
  });
  check('15 the real dialog starts ticked, lets every box be unticked, and answers with nothing kept',
    r15.start.join() === 'true,true' && r15.enabled && r15.ans && r15.ans.answer === true && r15.ans.checked.length === 0, r15);
} catch (e) {
  check('the gate ran', false, e && e.stack);
}
check('no page errors', !errors.length, errors);
await browser.close();
const failed = results.filter((r) => !r.pass).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
