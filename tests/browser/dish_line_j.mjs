// tests/browser/dish_line_j.mjs — 2026-12-06. Rise to meet, slice j (plan docs/DOOR_MEAL_PANEL_RISE_PLAN_2026-12-06.md):
// a settled dish reads as one line with Change; Change opens every control of its box, with Done.
// Checks, at 2000 px (side panel), 820 px (tablet), 390 px and 320 px (phones):
//   1 on every published meal: a box holding a dish is one line exactly when nothing in it asks for a look (no tagged
//     warning anywhere in a folded box, no words held back, no plate-item question), with its words and a Change button,
//     its controls still in the page (rule R1); the Save snapshot, the draft signature and the warnings equal those with
//     Show every box on; nothing changed on open;
//   2 Change opens the box with its allergen buttons and the cursor on Done; Done (Enter) folds it with the cursor on
//     Change; Change then Done is no change;
//   3 a dish picked since the meal opened stays open until Done, then reads as one line;
//   4 a tick added here is marked on the line ("added here");
//   5 nothing runs past the screen edge;
//   6 no uncaught browser errors.
// Made-up changes only; no network, nothing sent or saved.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
import { published } from '../helpers/published.mjs';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire(path.resolve('../conc-kitchen-expo/package.json'))('playwright'); }
const { chromium } = pw;
const source = path.resolve(process.env.DOOR_GATE_HTML || 'index.html');
const results = [], errors = [];
const check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (!pass && detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 900) : '')); };
const menu = published('menu_current.json').menu;
const browser = await chromium.launch();
async function boot(width) {
  const p = await browser.newPage({ viewport: { width, height: 900 } });
  p.on('pageerror', (e) => errors.push(width + ': ' + e.message));
  p.on('dialog', async (x) => { await x.accept(); });
  await p.route(/^https?:/, (r) => r.abort());
  await p.addInitScript((m) => { localStorage.removeItem('concMenuShowEveryBox'); localStorage.setItem('concUploadedMenu', JSON.stringify(m)); localStorage.setItem('concMenuBase', '{}'); localStorage.setItem('concAltFlagSweepV1', 'done'); window.Chart = function () { return { destroy() {}, update() {} }; }; }, menu);
  await p.goto(pathToFileURL(source).href);
  await p.waitForFunction(() => typeof openMenuEdit === 'function');
  await p.evaluate(() => showScreen('menu-config'));
  await p.waitForTimeout(400);
  return p;
}
const DAYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];

try {
  for (const width of [2000, 820, 390, 320]) {
    const p = await boot(width);
    const census = await p.evaluate((DAYS) => {
      const bad = []; let meals = 0, folded = 0, open = 0;
      const reopen = (w, d, per) => { if (mcMenuEditKey) { _doorMenuDraftBaseline = null; closeMenuEdit(true); } openMenuEdit(w, d, per); };
      const warn = () => JSON.stringify(Object.fromEntries(Object.entries(doorPlateWarnings()).map(([k, v]) => [k, v.length])));
      for (const w of [1, 2, 3, 4]) for (const d of DAYS) for (const per of ['breakfast', 'lunch', 'dinner']) {
        const key = w + '-' + d + '-' + per;
        if (doorEveryBoxOn()) doorToggleEveryBox();
        reopen(w, d, per); meals++;
        if (doorMenuDraftIsDirty()) bad.push([key, 'dirty on open']);
        document.querySelectorAll('#mc-menu-edit-panel [data-slot]').forEach((card) => {
          const id = card.getAttribute('data-slot');
          const st = MEAL_SLOT_STATE[id];
          if (!st || !_slotText(st) || card.querySelector('input[id^="slot-manual-"]')) return;
          const isFolded = card.hasAttribute('data-dish-folded');
          const body = card.querySelector('.slot-dish-body');
          // Re-pinned 2026-12-06 (rise to meet slice l): a box offered a split stays open too (rule R3).
          // Re-pinned 2026-12-08 (two lists slice n, T1): a dish whose only warning is the quiet typed one (unanswered when
          // the meal opened) is one line too, with Answer, Confirm or Sort first; its line carries that warning.
          const ws = doorSlotWarnings(id) || [];
          const oldUnanswered = ws.length === 1 && ws[0].kind === 'typed' && ws[0].quiet === true;
          const quiet = !SLOT_HELD[id] && (!ws.length || oldUnanswered) && !(DOOR_PLATE_ITEM_ASKS || {})[id] && !(typeof doorSplitOffer === 'function' && doorSplitOffer(id));
          if (isFolded !== quiet) bad.push([key, id, isFolded ? 'folded with something to look at' : 'open with nothing to look at']);
          if (isFolded) {
            folded++;
            if (!body || !body.hidden) bad.push([key, id, 'body not hidden']);
            if (oldUnanswered && !card.querySelector(':scope > .slot-dish-unanswered[data-door-warn="typed"][data-quiet="1"]')) bad.push([key, id, 'old unanswered line untagged']);
            if (body && body.querySelector('[data-door-warn]') && !(oldUnanswered && [...body.querySelectorAll('[data-door-warn]')].every((e) => e.getAttribute('data-door-warn') === 'typed'))) bad.push([key, id, 'a warning inside a folded box', body.querySelector('[data-door-warn]').getAttribute('data-door-warn')]);
            if (!body || !body.querySelector('input')) bad.push([key, id, 'controls not kept']);
            const words = card.querySelector('.slot-dish-words');
            if (!words || words.textContent !== _slotText(st)) bad.push([key, id, 'words', words && words.textContent]);
            if (!card.querySelector('.slot-dish-change') && !(oldUnanswered && card.querySelector('.slot-dish-answer'))) bad.push([key, id, 'no Change']);
          } else { open++; if (body && body.hidden) bad.push([key, id, 'open but hidden']); }
        });
        const snap = JSON.stringify(_buildSlotSnapshot()), sig = doorMenuDraftSignature(), wr = warn();
        doorToggleEveryBox();
        if (document.querySelector('[data-dish-folded]')) bad.push([key, 'folded under every box']);
        if (JSON.stringify(_buildSlotSnapshot()) !== snap) bad.push([key, 'Save snapshot differs from every box']);
        if (doorMenuDraftSignature() !== sig) bad.push([key, 'signature differs from every box']);
        if (warn() !== wr) bad.push([key, 'warnings differ from every box']);
        doorToggleEveryBox();
      }
      return { bad, meals, folded, open };
    }, DAYS);
    check(width + ' 1 every published meal: a dish is one line exactly when nothing in it asks for a look; same Save, signature and warnings as every box (' + census.meals + ' meals, ' + census.folded + ' folded, ' + census.open + ' open)',
      census.bad.length === 0 && census.meals === 84 && census.folded > 50 && census.open > 20, census.bad.slice(0, 6));

    // 2 Change and Done
    const pick = await p.evaluate((DAYS) => {
      for (const w of [1, 2, 3, 4]) for (const d of DAYS) for (const per of ['lunch', 'dinner']) {
        if (mcMenuEditKey) { _doorMenuDraftBaseline = null; closeMenuEdit(true); }
        openMenuEdit(w, d, per);
        DOOR_PLATE_CARDS.forEach((pc) => doorSetPlateCardOpen(pc.key, true));
        const c = document.querySelector('#mc-menu-edit-panel [data-dish-folded]');
        if (c) return { id: c.getAttribute('data-slot') };
      }
      return null;
    }, DAYS);
    let two = null;
    if (pick) {
      const sel = '#mc-menu-edit-panel [data-slot="' + pick.id + '"]';
      await p.click(sel + ' .slot-dish-change');
      const opened = await p.evaluate((s) => { const c = document.querySelector(s); return { body: !c.querySelector('.slot-dish-body').hidden, pills: c.querySelectorAll('.slot-pill').length, focus: document.activeElement && document.activeElement.className, dirty: doorMenuDraftIsDirty() }; }, sel);
      await p.keyboard.press('Enter');
      const back = await p.evaluate((s) => { const c = document.querySelector(s); return { folded: c.hasAttribute('data-dish-folded'), focus: document.activeElement && document.activeElement.className, dirty: doorMenuDraftIsDirty() }; }, sel);
      two = { opened, back };
    }
    check(width + ' 2 Change opens the box with its allergens and the cursor on Done; Done folds it with the cursor on Change; no change', two && two.opened.body && two.opened.pills > 5 && /slot-dish-done/.test(two.opened.focus || '') && !two.opened.dirty && two.back.folded && /slot-dish-change/.test(two.back.focus || '') && !two.back.dirty, { pick, two });

    // 3 a dish picked since the meal opened stays open until Done; 4 a tick added here is marked. Review fold (P2): the
    // dish goes in the vegan main box (not a shared side, which draws its own line notes) and must be quiet after the pick.
    const later = await p.evaluate((DAYS) => {
      for (const w of [1, 2, 3, 4]) for (const d of DAYS) for (const per of ['lunch', 'dinner']) {
        if (mcMenuEditKey) { _doorMenuDraftBaseline = null; closeMenuEdit(true); }
        openMenuEdit(w, d, per);
        DOOR_PLATE_CARDS.forEach((pc) => doorSetPlateCardOpen(pc.key, true));   // the cook works in an open card
        const def = MEAL_SLOT_DEFS.find((x) => x.id === 'veganalt');
        const now = _slotText(MEAL_SLOT_STATE.veganalt);
        const cands = (DOOR_RECIPE_DATA || []).filter((r) => r.recipeName && r.recipeName !== now && recipeMatchesSlotDef(r, def) && (typeof doorLineRefusal !== 'function' || !doorLineRefusal('vegan', r)) && Array.isArray(r.allergens) && (typeof doorRecipeLabelUnchecked !== 'function' || !doorRecipeLabelUnchecked(r)) && !(hubAllergenToFlags(r.allergens) || {}).hasSesame && DOOR_RECIPE_DATA.filter((y) => y.recipeName === r.recipeName).length === 1).slice(0, 15);
        let recipe = null;
        for (const r of cands) {
          slotClear('veganalt');   // a fresh dish, not a replacement (a replaced dish rightly stays open on its Replaces offer)
          slotSelect('veganalt', r.recipeName);
          if (!(doorSlotWarnings('veganalt') || []).length && !SLOT_HELD.veganalt) { recipe = r; break; }
        }
        if (!recipe) continue;
        const c = () => document.querySelector('[data-slot="veganalt"]');
        const openAfterPick = !c().hasAttribute('data-dish-folded') && !!c().querySelector('.slot-dish-done');
        slotToggleFlag('veganalt', 'hasSesame');
        const openAfterTick = !c().hasAttribute('data-dish-folded');
        doorDishToggle('veganalt');   // Done
        const facts = c().querySelector('.slot-dish-facts');
        return { meal: w + d + per, recipe: recipe.recipeName, openAfterPick, openAfterTick, afterDone: c().hasAttribute('data-dish-folded'), facts: facts && facts.textContent, focus: document.activeElement && document.activeElement.className, dirty: doorMenuDraftIsDirty() };
      }
      return null;
    }, DAYS);
    check(width + ' 3 a dish picked since the meal opened stays open with Done (and after a tick), and reads as one line after Done', later && later.openAfterPick && later.openAfterTick && later.afterDone && /slot-dish-change/.test(later.focus || '') && later.dirty, later);
    check(width + ' 4 a tick added here is marked on the line', later && /added here: Sesame/.test(later.facts || '') && /^Recipe book/.test(later.facts || ''), later);

    const edge = await p.evaluate(() => { const pnl = document.getElementById('mc-menu-edit-panel'); const vw = document.documentElement.clientWidth; const over = Array.from(pnl.querySelectorAll('.slot-dish-change')).filter((b) => b.getBoundingClientRect().right > vw + 1).length; return { over, scroll: pnl.scrollWidth - pnl.clientWidth }; });
    check(width + ' 5 the dish lines and their Change stay on screen', edge.over === 0 && edge.scroll <= 1, edge);
    await p.evaluate(() => { _doorMenuDraftBaseline = null; if (mcMenuEditKey) closeMenuEdit(true); });
    await p.close();
  }
} finally {
  await browser.close();
}
check('6 no uncaught browser errors', errors.length === 0, errors.slice(0, 5));
const failed = results.filter((r) => !r.pass);
console.log(results.length - failed.length + '/' + results.length + ' passed');
process.exit(failed.length ? 1 : 0);
