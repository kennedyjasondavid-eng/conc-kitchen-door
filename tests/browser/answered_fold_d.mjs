// tests/browser/answered_fold_d.mjs — 2026-12-06. Calmer meal panel, slice d (Jason: "Follow leans on all four ... Review
// at each slice. Let's just ensure we aren't losing any important functionality"): a dish whose allergens are answered
// shows "Contains: ..." with Change; its allergen buttons open on Change and fold on Done.
// Checks, at 2000 px (side panel) and 390 px (phone):
//   1 on every published meal each drawn dish box is folded exactly when it is answered (a recipe that resolves with its
//     label checked, or a typed dish someone answered), its words name the ticks it holds, and a box not answered keeps
//     every allergen button; opening a meal changes nothing;
//   2 Change opens the buttons (focus on Done), a tick keeps them open, Done folds with the new words (focus on Change);
//     Change then Done with no tick leaves the meal unchanged; the choice resets when another meal opens;
//   3 a typed dish not answered keeps its buttons open, and a first tick does not fold them; Nothing to declare folds;
//   4 a link that does not resolve, a label not checked, a link whose CODEX list names allergens the box has not ticked,
//     and words held in the box keep the buttons open (review fold P1, P3-1); Nothing to declare moves the cursor to
//     Change, and Change names its dish (P3-2, P3-3);
//   5 no uncaught browser errors.
// Made-up dishes only; no network, nothing sent.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
import { published } from '../helpers/published.mjs';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire(path.resolve('../conc-kitchen-expo/package.json'))('playwright'); }
const { chromium } = pw;
const source = path.resolve(process.env.DOOR_GATE_HTML || 'index.html');
const results = [], errors = [];
const check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (!pass && detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 900) : '')); };
const menu = published('menu_current.json').menu;
const browser = await chromium.launch();
const pause = (p, ms = 150) => p.waitForTimeout(ms);
async function boot(width) {
  const p = await browser.newPage({ viewport: { width, height: 900 } });
  p.on('pageerror', (e) => errors.push(width + ': ' + e.message));
  p.on('dialog', async (x) => { await x.accept(); });
  await p.route(/^https?:/, (r) => r.abort());
  await p.addInitScript((m) => { localStorage.setItem('concUploadedMenu', JSON.stringify(m)); localStorage.setItem('concMenuBase', '{}'); localStorage.setItem('concAltFlagSweepV1', 'done'); window.Chart = function () { return { destroy() {}, update() {} }; }; }, menu);
  await p.goto(pathToFileURL(source).href);
  await p.waitForFunction(() => typeof openMenuEdit === 'function');
  await p.evaluate(() => showScreen('menu-config'));
  await pause(p, 400);
  return p;
}
// What a box should show, worked out here from the state (not from the app's own helper).
const EXPECT = () => {
  const out = [];
  document.querySelectorAll('#mc-menu-edit-panel [data-slot]').forEach((card) => {
    const id = card.getAttribute('data-slot');
    const st = MEAL_SLOT_STATE[id];
    if (!st || !(st.recipeName || st.manual)) return;
    if (card.querySelector('input[id^="slot-manual-"]')) return;   // the Event Name box has no allergens
    const unchecked = st.labelUnchecked === true || (typeof doorSlotLabelUnchecked === 'function' && doorSlotLabelUnchecked(st));
    const b = doorSlotBinding(st);
    const held = typeof SLOT_HELD !== 'undefined' && !!SLOT_HELD[id];
    const answered = !unchecked && !held && (st.recipeName ? !!(b && b.ok && !b.changed) : !doorTypedDishUnanswered(st, id));
    const on = FLAG_DEFS.filter((fd) => !fd.mealLevel && st.flags && st.flags[fd.key] === true).map((fd) => fd.label);
    const pills = card.querySelectorAll('.slot-pill').length;
    const words = card.querySelector('.slot-contains-words');
    out.push({ id, answered, on, pills, folded: !!card.querySelector('.slot-contains'), words: words ? words.textContent : null,
      change: !!card.querySelector('.slot-flags-change'), all: FLAG_DEFS.filter((fd) => !fd.mealLevel).length });
  });
  return out;
};
const firstAnswered = () => EXPECT().find((x) => x.answered);

try {
  for (const width of [2000, 390]) {
    const p = await boot(width);
    const census = await p.evaluate((src) => {
      const EXPECT = eval('(' + src + ')');
      const bad = [], DAYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
      let boxes = 0, folded = 0, open = 0;
      for (const w of [1, 2, 3, 4]) for (const d of DAYS) for (const per of ['breakfast', 'lunch', 'dinner']) {
        if (mcMenuEditKey) { _doorMenuDraftBaseline = null; closeMenuEdit(true); }
        openMenuEdit(w, d, per);
        DOOR_PLATE_CARDS.forEach((pc) => doorSetPlateCardOpen(pc.key, true));
        const key = w + '-' + d + '-' + per;
        EXPECT().forEach((x) => {
          boxes++;
          if (x.answered) {
            folded++;
            if (!x.folded || x.pills || !x.change) bad.push([key, x.id, 'not folded', x]);
            const want = x.on.length ? 'Contains: ' + doorEditorAllergenWords(x.on) : null;
            if (want && x.words !== want) bad.push([key, x.id, 'words', x.words, want]);
            if (!want && !/^(Nothing to declare|No allergens ticked)$/.test(x.words || '')) bad.push([key, x.id, 'none words', x.words]);
          } else {
            open++;
            if (x.folded || x.pills !== x.all) bad.push([key, x.id, 'not open', x]);
          }
        });
        if (doorMenuDraftIsDirty()) bad.push([key, 'dirty on open']);
      }
      return { bad, boxes, folded, open };
    }, EXPECT.toString());
    check(width + ' 1 every published meal: answered dishes folded with their words, the rest open, nothing changed (' + census.boxes + ' boxes, ' + census.folded + ' folded, ' + census.open + ' open)',
      census.bad.length === 0 && census.folded > 0 && census.open > 0, census.bad.slice(0, 6));

    // 2 Change, a tick, Done; focus; nothing changed by Change then Done; reset for the next meal
    const two = await p.evaluate((src) => {
      const EXPECT = eval('(' + src + ')');
      const DAYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
      for (const w of [1, 2, 3, 4]) for (const d of DAYS) for (const per of ['lunch', 'dinner']) {
        if (mcMenuEditKey) { _doorMenuDraftBaseline = null; closeMenuEdit(true); }
        openMenuEdit(w, d, per);
        DOOR_PLATE_CARDS.forEach((pc) => doorSetPlateCardOpen(pc.key, true));
        // Re-pinned 2026-12-06 (rise to meet, slice j): an answered dish with nothing to look at is one line; its Change
        // and Done are the box ones (slotExpandFlags folds only inside a box opened for a warning).
        const a = EXPECT().find((x) => x.answered && x.id !== 'main' && document.querySelector('[data-slot="' + x.id + '"][data-dish-folded]'));
        if (a) return { w, d, per, id: a.id };
      }
      return null;
    }, EXPECT.toString());
    check(width + ' 2 a meal with an answered side box to try', !!two, two);
    if (two) {
      const sel = '#mc-menu-edit-panel [data-slot="' + two.id + '"]';
      await p.click(sel + ' .slot-dish-change');
      const opened = await p.evaluate((s) => { const c = document.querySelector(s); return { pills: c.querySelectorAll('.slot-pill').length, done: !!c.querySelector('.slot-dish-done'), focus: document.activeElement && document.activeElement.className, dirty: doorMenuDraftIsDirty() }; }, sel);
      check(width + ' 2 Change opens the buttons with Done, focus on Done, nothing changed', opened.pills > 5 && opened.done && /slot-dish-done/.test(opened.focus || '') && !opened.dirty, opened);
      await p.keyboard.press('Enter');
      const back = await p.evaluate((s) => { const c = document.querySelector(s); return { folded: c.hasAttribute('data-dish-folded'), focus: document.activeElement && document.activeElement.className, dirty: doorMenuDraftIsDirty() }; }, sel);
      check(width + ' 2 Done (Enter) folds again, focus on Change, nothing changed', back.folded && /slot-dish-change/.test(back.focus || '') && !back.dirty, back);
      // a tick keeps the buttons open, and Done shows the new words
      const tick = await p.evaluate((id) => {
        doorDishToggle(id);
        const key = FLAG_DEFS.find((fd) => !fd.mealLevel && !(MEAL_SLOT_STATE[id].flags || {})[fd.key]).key;
        slotToggleFlag(id, key);
        const c = () => document.querySelector('#mc-menu-edit-panel [data-slot="' + id + '"]');
        const stillOpen = c().querySelectorAll('.slot-pill').length > 5 && !c().hasAttribute('data-dish-folded');
        doorDishToggle(id);
        const label = FLAG_DEFS.find((fd) => fd.key === key).label;
        const words = c().querySelector('.slot-dish-facts');
        return { stillOpen, words: words && words.textContent, label, dirty: doorMenuDraftIsDirty() };
      }, two.id);
      check(width + ' 2 a tick keeps the buttons open; Done names the new allergen; the meal now differs', tick.stillOpen && tick.words && tick.words.indexOf(tick.label === 'Wheat' ? 'Gluten' : tick.label) >= 0 && tick.dirty, tick);
      const reset = await p.evaluate(({ two }) => {
        _doorMenuDraftBaseline = null; closeMenuEdit(true);
        openMenuEdit(two.w, two.d, two.per);
        DOOR_PLATE_CARDS.forEach((pc) => doorSetPlateCardOpen(pc.key, true));
        const c = document.querySelector('#mc-menu-edit-panel [data-slot="' + two.id + '"]');
        return { folded: c.hasAttribute('data-dish-folded'), size: SLOT_FLAGS_EXPANDED.size + DOOR_DISH_OPEN.size };
      }, { two });
      check(width + ' 2 the meal opens again with the box folded', reset.folded && reset.size === 0, reset);
    }

    // 3 a typed dish: open until answered, a first tick does not fold, Nothing to declare folds
    const three = await p.evaluate(() => {
      if (mcMenuEditKey) { _doorMenuDraftBaseline = null; closeMenuEdit(true); }
      openMenuEdit(1, 'MONDAY', 'dinner');
      DOOR_PLATE_CARDS.forEach((pc) => doorSetPlateCardOpen(pc.key, true));
      MEAL_SLOT_STATE.xtra = { manual: 'Made-up Relish' };
      renderSlots(); updateSlotSummary();
      const c = () => document.querySelector('#mc-menu-edit-panel [data-slot="xtra"]');
      const open0 = c().querySelectorAll('.slot-pill').length > 5 && !c().querySelector('.slot-contains') && !!c().querySelector('.slot-typed-note');
      slotToggleFlag('xtra', 'hasMustard');
      // Re-pinned 2026-12-06 (rise to meet, slice j): the box is the fold; its Done folds it to one line.
      const open1 = c().querySelectorAll('.slot-pill').length > 5 && !c().querySelector('.slot-contains') && !!c().querySelector('.slot-dish-done');
      doorDishToggle('xtra');
      const w1 = c().querySelector('.slot-dish-facts');
      MEAL_SLOT_STATE.xtra = { manual: 'Made-up Pickles' };
      SLOT_FLAGS_EXPANDED.clear();
      renderSlots(); updateSlotSummary();
      slotDeclareNothing('xtra');
      const w2 = c().querySelector('.slot-dish-facts');
      return { open0, open1, w1: w1 && w1.textContent, w2: w2 && w2.textContent };
    });
    check(width + ' 3 a typed dish stays open until answered, a first tick keeps it open, Done and Nothing to declare fold',
      three.open0 && three.open1 && /Contains: Mustard$/.test(three.w1 || '') && /Nothing to declare$/.test(three.w2 || ''), three);

    // 4 a link that does not resolve, and a label not checked, stay open
    const four = await p.evaluate(() => {
      MEAL_SLOT_STATE.xtra = { recipeName: 'Made-up Recipe Not In The Book', recipeId: 'made-up-none', flags: { hasDairy: true } };
      MEAL_SLOT_STATE.vegside = { manual: 'Made-up Crackers', declared: true, labelUnchecked: true, flags: {} };
      SLOT_FLAGS_EXPANDED.clear();
      renderSlots(); updateSlotSummary();
      const c = (id) => document.querySelector('#mc-menu-edit-panel [data-slot="' + id + '"]');
      return ['xtra', 'vegside'].map((id) => ({ id, pills: c(id).querySelectorAll('.slot-pill').length, folded: !!c(id).querySelector('.slot-contains') }));
    });
    check(width + ' 4 a link that does not resolve and a label not checked keep every allergen button', four.every((x) => x.pills > 5 && !x.folded), four);
    // review fold: a resolved link missing CODEX allergens, and held words, stay open; focus and names
    const fold = await p.evaluate(() => {
      const r = DOOR_RECIPE_DATA.find((x) => x.recipeId && hubAllergenToFlags(x.allergens) && Object.keys(hubAllergenToFlags(x.allergens)).some((k) => hubAllergenToFlags(x.allergens)[k] === true && DOOR_RECIPE_CHANGE_SKIP.indexOf(k) < 0) && !doorRecipeLabelUnchecked(x)
        && DOOR_RECIPE_DATA.filter((y) => String(y.recipeName).toLowerCase() === String(x.recipeName).toLowerCase()).length === 1
        && DOOR_RECIPE_DATA.filter((y) => y.recipeId === x.recipeId).length === 1);
      MEAL_SLOT_STATE.xtra = { recipeName: r.recipeName, recipeId: r.recipeId, flags: {} };
      MEAL_SLOT_STATE.vegside = { recipeName: r.recipeName, recipeId: r.recipeId, flags: hubAllergenToFlags(r.allergens) };
      SLOT_HELD.vegside = { typed: 'Made-up Held Words', kind: 'partial', recipe: r.recipeName };
      MEAL_SLOT_STATE.starch = { manual: 'Made-up Flatbread' };
      SLOT_FLAGS_EXPANDED.clear();
      renderSlots(); updateSlotSummary();
      const c = (id) => document.querySelector('#mc-menu-edit-panel [data-slot="' + id + '"]');
      const changed = { binding: doorSlotBinding(MEAL_SLOT_STATE.xtra), pills: c('xtra').querySelectorAll('.slot-pill').length, folded: !!c('xtra').querySelector('.slot-contains'), calm: /No allergens/.test(c('xtra').textContent) };
      const held = { pills: c('vegside').querySelectorAll('.slot-pill').length, folded: !!c('vegside').querySelector('.slot-contains') };
      delete SLOT_HELD.vegside;
      slotDeclareNothing('starch');
      const ae = document.activeElement;
      return { name: r.recipeName, changed, held, focus: ae && ae.className, aria: ae && ae.getAttribute('aria-label') };
    });
    check(width + ' 4 a link whose CODEX list names allergens not ticked keeps its buttons and never reads as none (' + fold.name + ')',
      fold.changed.binding && fold.changed.binding.ok && fold.changed.binding.changed && fold.changed.pills > 5 && !fold.changed.folded && !fold.changed.calm, fold.changed);
    check(width + ' 4 words held in the box keep the buttons open', fold.held.pills > 5 && !fold.held.folded, fold.held);
    check(width + ' 4 Nothing to declare moves the cursor to Change, which names its dish', /slot-dish-change/.test(fold.focus || '') && fold.aria === 'Change Made-up Flatbread', fold);
    await p.evaluate(() => { _doorMenuDraftBaseline = null; closeMenuEdit(true); });
    await p.close();
  }
} finally {
  await browser.close();
}
check('5 no uncaught browser errors', errors.length === 0, errors.slice(0, 5));
const failed = results.filter((r) => !r.pass);
console.log(results.length - failed.length + '/' + results.length + ' passed');
process.exit(failed.length ? 1 : 0);
