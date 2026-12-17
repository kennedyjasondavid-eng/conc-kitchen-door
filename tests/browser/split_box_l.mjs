// tests/browser/split_box_l.mjs — 2026-12-06. Rise to meet, slice l (plan docs/DOOR_MEAL_PANEL_RISE_PLAN_2026-12-06.md,
// "Slice l, rewritten" and its food-safety review): a typed main or vegan main box holding several dishes is offered Split /
// Keep as one, only when the split can be done and leaves the published words as they are.
// Checks, at 2000 px (side panel) and 390 px (phone):
//   1 on every published meal: nothing changed on open; the offer shows only on a typed main or vegan main box (never a
//     side, a linked box, the halal main) and keeps its box open; Split on every offered box leaves the six published
//     word fields as stored or as before, every plate keeps every allergen (regular, vegan, halal CONTAINS), the meal
//     ticks and the main meat are kept, each moved part is a typed dish not answered yet, and nothing lands in Also on
//     the plate or reaches the vegan or halal plate unless that plate line names it;
//   2 Wk3 SUN lunch, saved: the sandwich stays the main, Fruit and Chips goes to Also served (vegan plate gets it, its
//     line names it; halal plate does not), the vegan main keeps the roasted vegetable sandwich and nothing is added to
//     Only on the vegan plate; every stored word and tick as it was;
//   3 Keep as one: the offer goes, Save does not ask about it, and it is back when the meal opens again; no change;
//   4 review P1-1: a main whose first part names no meat ("Fried Rice & Pork Belly", made-up): after Split, Save asks
//     nothing about the old dish warnings, and Pork and Processed Meat stay on the meal;
//   5 the moved part asks what it contains, naming the box it came from;
//   6 no uncaught browser errors.
// Made-up meals and answers only; no network, nothing sent.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
import { published } from '../helpers/published.mjs';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire(path.resolve('../conc-kitchen-expo/package.json'))('playwright'); }
const { chromium } = pw;
const source = path.resolve(process.env.DOOR_GATE_HTML || 'index.html');
const results = [], errors = [];
const check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (!pass && detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 900) : '')); };
const menu = published('menu_current.json').menu;
// 4: a made-up dinner on Wk1 MON whose main box holds a generic first part and the meat only in its second part.
const madeUp = JSON.parse(JSON.stringify(menu));
const md = madeUp['1'].MONDAY;
md.dinner = 'Fried Rice, Pork Belly';
md.dinner_mainItem = 'Fried Rice';   // as the published Wk3 SUN lunch stores its glued main
md.dinner_sides = 'Pork Belly';
md.dinner_veg = 'Vegan Fried Rice';
md.dinner_flags = Object.assign({}, md.dinner_flags || {}, { hasPork: true, hasProcessedMeat: true, hasSoy: true, halalCertifiedMeat: false });
md.dinner_slots = { main: { manual: 'Fried Rice & Pork Belly', flags: { hasSoy: true } }, veganalt: { manual: 'Vegan Fried Rice', flags: { hasSoy: true } } };
const browser = await chromium.launch();
async function boot(width, data) {
  const p = await browser.newPage({ viewport: { width, height: 900 } });
  p.on('pageerror', (e) => errors.push(width + ': ' + e.message));
  p.on('dialog', async (x) => { await x.accept(); });
  await p.route(/^https?:/, (r) => r.abort());
  await p.addInitScript((m) => { localStorage.removeItem('concMenuShowEveryBox'); localStorage.setItem('concUploadedMenu', JSON.stringify(m)); localStorage.setItem('concMenuBase', '{}'); localStorage.setItem('concAltFlagSweepV1', 'done'); window.Chart = function () { return { destroy() {}, update() {} }; }; }, data || menu);
  await p.goto(pathToFileURL(source).href);
  await p.waitForFunction(() => typeof openMenuEdit === 'function');
  await p.waitForFunction(() => typeof DOOR_RECIPE_DATA !== 'undefined' && Array.isArray(DOOR_RECIPE_DATA) && DOOR_RECIPE_DATA.length > 0);   // review note: the known dishes read the recipe list
  await p.evaluate(() => showScreen('menu-config'));
  await p.waitForTimeout(400);
  return p;
}
const DAYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
// Save answers every question with its main (safe) button and records the titles.
const ANSWER = () => {
  window._asked = [];
  window.doorAsk = async (o) => { window._asked.push(o.title + (o.goLabel ? ' [' + o.goLabel + ']' : '')); return true; };
  new MutationObserver(() => { const y = document.getElementById('_halal-yes'); if (y) y.click(); }).observe(document.body, { childList: true, subtree: true });
};

try {
  for (const width of [2000, 390]) {
    const p = await boot(width);
    const census = await p.evaluate((DAYS) => {
      const bad = []; let meals = 0, offers = 0;
      const t = (v) => (v == null ? '' : String(v).trim());
      const fields = () => [doorEditedMealName(), doorEditedVegLine(), doorEditedHalalLine(), doorEditedSides(), doorEditedMainItem(), doorEditedMainAlt()].map(t);
      const facts = () => { const f = doorDraftPlateFacts(doorEditorDraftFlags(doorEditorTickUnion())) || {}; return { reg: f.allergenStr || '', veg: f.vegAllergenStr || '', halal: f.halalAllergenStr || '', flags: Object.keys(f.mealFlags || {}).filter((k) => f.mealFlags[k] === true) }; };
      const has = (big, small) => String(small).split(/\s*,\s*/).filter(Boolean).every((x) => String(big).split(/\s*,\s*/).indexOf(x) >= 0);
      for (const w of [1, 2, 3, 4]) for (const d of DAYS) for (const per of ['breakfast', 'lunch', 'dinner']) {
        const key = w + '-' + d + '-' + per;
        if (mcMenuEditKey) { _doorMenuDraftBaseline = null; closeMenuEdit(true); }
        openMenuEdit(w, d, per); meals++;
        if (doorMenuDraftIsDirty()) bad.push([key, 'dirty on open']);
        document.querySelectorAll('#mc-menu-edit-panel .slot-split-offer').forEach((el) => {
          const card = el.closest('[data-slot]'); const id = card && card.getAttribute('data-slot');
          const st = MEAL_SLOT_STATE[id] || {};
          if (['main', 'veganalt'].indexOf(id) < 0 || st.recipeName) bad.push([key, id, 'offer on a box the rule leaves out']);
          if (card.hasAttribute('data-dish-folded')) bad.push([key, id, 'offer inside a folded box']);
        });
        const day = getMenuData()[w][d];
        const stored = ['', '_veg', '_halal', '_sides', '_mainItem', '_mainAlt'].map((f) => t(day[per + f]));
        for (const id of ['main', 'veganalt']) {
          if (!document.querySelector('[data-slot="' + id + '"] .slot-split-go')) continue;
          offers++;
          const before = fields(), fb = facts(), meatBefore = doorEditorDetectMeat('main').map((m) => m.flag).sort().join(',');
          doorSplitBox(id);
          const after = fields(), fa = facts();
          after.forEach((v, i) => { if (v !== before[i] && v !== stored[i]) bad.push([key, id, 'word field ' + i, before[i], v]); });
          if (!has(fa.reg, fb.reg) || !has(fa.veg, fb.veg) || !has(fa.halal, fb.halal)) bad.push([key, id, 'a plate lost an allergen', fb, fa]);
          if (fb.flags.some((k) => fa.flags.indexOf(k) < 0)) bad.push([key, id, 'a meal tick lost', fb.flags, fa.flags]);
          if (doorEditorDetectMeat('main').map((m) => m.flag).sort().join(',') !== meatBefore) bad.push([key, id, 'main meat changed']);
          Object.keys(MEAL_SLOT_STATE).forEach((k) => { const x = MEAL_SLOT_STATE[k];
            if (!x || x._splitFrom !== id) return;
            if (/^platextras/.test(k)) bad.push([key, k, 'moved into Also on the plate']);
            if (!doorTypedDishUnanswered(x, k)) bad.push([key, k, 'moved part answered']);
            // Re-pinned 2026-12-16 (D30c 2c, review fold P1-3): a meal that makes no halal plate and has no halal words has
            // no halal line to keep a part off; marking it "not on the halal plate" there would make a halal plate of its own.
            const noHalalLine = !doorHalalPlateMade(day[per + '_flags'] || {}) && !String(day[per + '_halal'] || '').trim();
            if (id === 'main') [['vegan', '_veg'], ['halal', '_halal']].filter(([line]) => !(line === 'halal' && noHalalLine)).forEach(([line, f]) => {
              const gets = !(x.lines && x.lines[line] && x.lines[line].mode === 'none');
              if (gets && !doorNameHoldsWhole(day[per + f] || '', x.manual)) bad.push([key, k, line + ' plate gets a part its line does not name']);
            });
          });
        }
      }
      return { bad, meals, offers };
    }, DAYS);
    check(width + ' 1 every published meal: the offer only on typed main and vegan main boxes; Split keeps the words, every plate allergen, the ticks and the main meat; moved parts typed and unanswered (' + census.meals + ' meals, ' + census.offers + ' splits)',
      census.bad.length === 0 && census.meals === 84 && census.offers > 20, census.bad.slice(0, 6));

    // 2 Wk3 SUN lunch, saved
    const cor = await p.evaluate(async (ANSWER) => {
      eval('(' + ANSWER + ')')();
      if (mcMenuEditKey) { _doorMenuDraftBaseline = null; closeMenuEdit(true); }
      openMenuEdit(3, 'SUNDAY', 'lunch');
      const stored = JSON.parse(JSON.stringify(getMenuData()['3'].SUNDAY));
      document.querySelector('[data-slot="main"] .slot-split-go').click();
      const vegOffer = document.querySelector('[data-slot="veganalt"] .slot-split-offer');
      const vegSays = vegOffer ? vegOffer.textContent : '';
      if (vegOffer) document.querySelector('[data-slot="veganalt"] .slot-split-go').click();
      const r = await Promise.race([saveMenuEdit(), new Promise((res) => setTimeout(() => res('timeout'), 5000))]);
      const now = getMenuData()['3'].SUNDAY;
      const slots = now.lunch_slots || {};
      const words = ['lunch', 'lunch_veg', 'lunch_halal', 'lunch_sides', 'lunch_mainItem', 'lunch_mainAlt'].every((f) => String(now[f] || '') === String(stored[f] || ''));
      const ticks = Object.keys(stored.lunch_flags).every((k) => !!now.lunch_flags[k] === !!stored.lunch_flags[k]);
      return { r, asked: window._asked, words, ticks, vegSays, main: (slots.main || {}).manual, xtra: slots.xtra, veganalt: (slots.veganalt || {}).manual, vegextras: slots.vegextras || null };
    }, ANSWER.toString());
    // Re-pinned 2026-12-16 (D30c 2c, review fold P1-3): Coronation Chicken is halal-certified with no halal words, so halal
    // residents eat the regular plate, Fruit and Chips included; the split marks nothing for the halal plate.
    check(width + ' 2 Wk3 SUN lunch: the sandwich stays, Fruit and Chips to Also served (vegan plate yes; a certified meal with no halal line marks nothing for halal), nothing added to the vegan extras; words and ticks as stored',
      cor.r === true && cor.words && cor.ticks && cor.main === 'Coronation Chicken Salad Sandwich' && cor.xtra && cor.xtra.manual === 'Fruit and Chips'
      && !(cor.xtra.lines && cor.xtra.lines.halal) && !(cor.xtra.lines && cor.xtra.lines.vegan) && cor.veganalt === 'Roasted Vegetable Sandwich' && !cor.vegextras
      && /already a side the vegan plate gets/.test(cor.vegSays), cor);

    // 3 Keep as one
    const keep = await p.evaluate(() => {
      if (mcMenuEditKey) { _doorMenuDraftBaseline = null; closeMenuEdit(true); }
      openMenuEdit(1, 'WEDNESDAY', 'breakfast');
      const had = !!document.querySelector('[data-slot="main"] .slot-split-offer');
      document.querySelector('[data-slot="main"] .slot-split-keep').click();
      const gone = !document.querySelector('[data-slot="main"] .slot-split-offer');
      const runOn = doorRunOnSlots(MEAL_SLOT_STATE, doorEditorDefs()).map((x) => x.id);
      const dirty = doorMenuDraftIsDirty();
      _doorMenuDraftBaseline = null; closeMenuEdit(true);
      openMenuEdit(1, 'WEDNESDAY', 'breakfast');
      return { had, gone, runOn, dirty, back: !!document.querySelector('[data-slot="main"] .slot-split-offer') };
    });
    check(width + ' 3 Keep as one takes the offer and the Save question away while the meal is open; no change; back on the next open', keep.had && keep.gone && keep.runOn.indexOf('main') < 0 && !keep.dirty && keep.back, keep);
    await p.evaluate(() => { _doorMenuDraftBaseline = null; if (mcMenuEditKey) closeMenuEdit(true); });
    await p.close();
  }

  // 4 and 5 on the made-up dinner
  const p = await boot(1280, madeUp);
  const gen = await p.evaluate(async (ANSWER) => {
    eval('(' + ANSWER + ')')();
    openMenuEdit(1, 'MONDAY', 'dinner');
    const offer = document.querySelector('[data-slot="main"] .slot-split-go');
    if (!offer) return { offer: false, says: (document.querySelector('[data-slot="main"]') || {}).textContent };
    offer.click();
    const note = (document.querySelector('[data-slot="xtra"] .slot-typed-note') || {}).textContent || '';
    const carried = doorCarriedTicks(mcMenuEditKey, doorEditorDraftFlags(doorEditorTickUnion()), {}, []);
    const r = await Promise.race([saveMenuEdit(), new Promise((res) => setTimeout(() => res('timeout'), 5000))]);
    const f = getMenuData()['1'].MONDAY.dinner_flags;
    return { offer: true, note, carried: carried.list, r, asked: window._asked, pork: f.hasPork, processed: f.hasProcessedMeat, slots: getMenuData()['1'].MONDAY.dinner_slots };
  }, ANSWER.toString());
  check('4 review P1-1: a split main whose first part names no meat: Save asks nothing about the old dish, and Pork and Processed Meat stay', gen.offer && gen.r === true && gen.pork === true && gen.processed === true && !(gen.asked || []).some((x) => /warnings/i.test(x)), gen);
  // Review fold (P1, P2): retyping the moved part keeps it off the plates it was not on; a label not checked follows
  // every part.
  const fold = await p.evaluate(() => {
    _doorMenuDraftBaseline = null; closeMenuEdit(true);
    openMenuEdit(1, 'MONDAY', 'dinner');
    const before = getMenuData()['1'].MONDAY.dinner_slots;   // as saved by check 4
    // start again from the glued box, label not checked
    slotSaveManual('xtra', ''); slotClear('xtra');
    MEAL_SLOT_STATE.main = { manual: 'Fried Rice & Pork Belly', flags: { hasSoy: true }, labelUnchecked: true };
    _doorSplitOfferMemo = {};
    renderSlots(); updateSlotSummary();
    const offered = !!document.querySelector('[data-slot="main"] .slot-split-go');
    if (offered) doorSplitBox('main');
    const label = !!(MEAL_SLOT_STATE.xtra && MEAL_SLOT_STATE.xtra.labelUnchecked) && !!MEAL_SLOT_STATE.main.labelUnchecked;
    slotAutoSave('xtra', 'Lechon Kawali');
    const x = MEAL_SLOT_STATE.xtra || {};
    const veg = doorLinePieces(MEAL_SLOT_STATE, 'vegan').map(_slotText), hal = doorLinePieces(MEAL_SLOT_STATE, 'halal').map(_slotText);
    return { saved: !!before, offered, label, lines: x.lines, veg, hal };
  });
  check('4b review fold: after a split, retyping the moved part keeps it off the vegan and halal plates; a label not checked follows every part',
    fold.offered && fold.label && fold.lines && fold.lines.vegan && fold.lines.vegan.mode === 'none' && fold.lines.halal && fold.lines.halal.mode === 'none'
    && fold.veg.indexOf('Lechon Kawali') < 0 && fold.hal.indexOf('Lechon Kawali') < 0, fold);
  check('5 the moved part asks what it contains and names the box it came from', /What does “Pork Belly” contain\? It was part of “Fried Rice & Pork Belly”/.test(gen.note || ''), gen.note);
  await p.close();
} finally {
  await browser.close();
}
check('6 no uncaught browser errors', errors.length === 0, errors.slice(0, 5));
const failed = results.filter((r) => !r.pass);
console.log(results.length - failed.length + '/' + results.length + ' passed');
process.exit(failed.length ? 1 : 0);
