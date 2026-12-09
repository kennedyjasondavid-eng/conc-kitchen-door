// tests/browser/words_type_f.mjs — 2026-12-06. Calmer meal panel, slice f (Jason: "Follow leans on all four ... Review at
// each slice. Let's just ensure we aren't losing any important functionality"): words and type size in the open meal.
// Checks, at 2000 px (side panel), 820 px (tablet), 390 px and 320 px (phones):
//   1 on every published meal, with every plate card and every alternative plate open and every allergen row shown:
//     no text in capitals, nothing under 13 px, every box and list a cook types in or picks from at 14 px or more, and
//     nothing runs past the right edge of the screen (review fold P1); opening changes nothing;
//   2 a typed dish carries no badge; a good recipe link reads "From the recipe book" in grey, never amber; a link that
//     does not resolve keeps its amber warning, tagged for the warning collector, and so do a label not checked and
//     CODEX listing allergens not ticked (review fold P2); the shown-on-menu label still names the recipe;
//   3 the soft and plain words: "No soft or plain plate needed", then "None needed" and "Add a plate instead"; the meal box is no
//     amber panel and says what it is for;
//   4 no uncaught browser errors.
// Made-up changes only; no network, nothing sent.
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
  await p.addInitScript((m) => { localStorage.setItem('concUploadedMenu', JSON.stringify(m)); localStorage.setItem('concMenuBase', '{}'); localStorage.setItem('concAltFlagSweepV1', 'done'); window.Chart = function () { return { destroy() {}, update() {} }; }; }, menu);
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
      const bad = []; let meals = 0, texts = 0;
      for (const w of [1, 2, 3, 4]) for (const d of DAYS) for (const per of ['breakfast', 'lunch', 'dinner']) {
        if (mcMenuEditKey) { _doorMenuDraftBaseline = null; closeMenuEdit(true); }
        openMenuEdit(w, d, per); meals++;
        const key = w + '-' + d + '-' + per;
        const dirty0 = doorMenuDraftIsDirty();
        ['regular', 'vegan', 'halal', 'other'].forEach((c) => doorSetPlateCardOpen(c, true));
        if (typeof DOOR_ALT_CARD_OPEN !== 'undefined') document.querySelectorAll('[id^="door-alt-plate-"]').forEach((e) => DOOR_ALT_CARD_OPEN.add(e.id.replace('door-alt-plate-', '')));
        if (typeof SLOT_FLAGS_EXPANDED !== 'undefined') Object.keys(MEAL_SLOT_STATE).forEach((id) => SLOT_FLAGS_EXPANDED.add('slot:' + id));
        renderSlots(); updateSlotSummary();
        document.querySelectorAll('[id^="door-alt-plate-"]').forEach((e) => doorRenderAltPlate(e.id.replace('door-alt-plate-', '')));
        const root = document.getElementById('mc-menu-edit-panel');
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        let n;
        while ((n = walker.nextNode())) {
          const t = n.textContent.trim(); const el = n.parentElement;
          if (!t || !el || !el.getClientRects().length) continue;
          const cs = getComputedStyle(el); texts++;
          if (cs.textTransform === 'uppercase') bad.push([key, 'capitals', t.slice(0, 50)]);
          if (parseFloat(cs.fontSize) < 13) bad.push([key, cs.fontSize, t.slice(0, 50)]);
        }
        root.querySelectorAll('input[type="text"], input[type="date"], input:not([type]), textarea, select').forEach((i) => {
          if (i.getClientRects().length && parseFloat(getComputedStyle(i).fontSize) < 14) bad.push([key, 'box', i.id, getComputedStyle(i).fontSize]);
        });
        const edge = document.documentElement.clientWidth + 1;
        const past = [...root.querySelectorAll('*')].filter((e) => e.getClientRects().length && e.getBoundingClientRect().right > edge && getComputedStyle(e).position !== 'fixed');
        if (past.length) bad.push([key, 'past the edge', past.length, (past[0].className || past[0].tagName) + ' ' + Math.round(past[0].getBoundingClientRect().right)]);
        if (root.scrollWidth > root.clientWidth + 1) bad.push([key, 'scrolls sideways', root.scrollWidth, root.clientWidth]);
        if (dirty0) bad.push([key, 'dirty on open']);
      }
      return { bad, meals, texts };
    }, DAYS);
    check(width + ' 1 every published meal: no capitals, nothing under 13 px, boxes 14 px, nothing past the screen edge, nothing changed (' + census.meals + ' meals, ' + census.texts + ' texts)',
      census.bad.length === 0 && census.meals === 84, census.bad.slice(0, 6));

    const badges = await p.evaluate(() => {
      if (mcMenuEditKey) { _doorMenuDraftBaseline = null; closeMenuEdit(true); }
      openMenuEdit(1, 'MONDAY', 'lunch');
      const r = DOOR_RECIPE_DATA.find((x) => x.recipeId && !doorRecipeLabelUnchecked(x)
        && DOOR_RECIPE_DATA.filter((y) => String(y.recipeName).toLowerCase() === String(x.recipeName).toLowerCase()).length === 1
        && DOOR_RECIPE_DATA.filter((y) => y.recipeId === x.recipeId).length === 1);
      MEAL_SLOT_STATE.xtra = { manual: 'Made-up Flatbread', declared: true, flags: {} };
      MEAL_SLOT_STATE.vegside = { recipeName: r.recipeName, recipeId: r.recipeId, flags: hubAllergenToFlags(r.allergens) };
      MEAL_SLOT_STATE.starch = { recipeName: 'Made-up Recipe Not In The Book', recipeId: 'made-up-none', flags: {} };
      MEAL_SLOT_STATE.main = { manual: 'Made-up Crackers', declared: true, labelUnchecked: true, flags: {} };
      const rc = DOOR_RECIPE_DATA.find((x) => x.recipeId && !doorRecipeLabelUnchecked(x) && Object.values(hubAllergenToFlags(x.allergens) || {}).some(Boolean)
        && DOOR_RECIPE_DATA.filter((y) => String(y.recipeName).toLowerCase() === String(x.recipeName).toLowerCase()).length === 1
        && DOOR_RECIPE_DATA.filter((y) => y.recipeId === x.recipeId).length === 1 && doorSlotRecipeChanged({ recipeName: x.recipeName, recipeId: x.recipeId, flags: {} }, x).length);
      MEAL_SLOT_STATE.mainalt = { recipeName: rc.recipeName, recipeId: rc.recipeId, flags: {} };
      renderSlots(); updateSlotSummary();
      const c = (id) => document.querySelector('#mc-menu-edit-panel [data-slot="' + id + '"]');
      const warnInk = (() => { const x = document.createElement('span'); x.style.color = 'var(--warn-ink, #92400e)'; document.body.appendChild(x); const v = getComputedStyle(x).color; x.remove(); return v; })();
      const book = c('vegside').querySelector('.slot-from-book');
      const amberOf = (el) => !!el && getComputedStyle(el).color === warnInk;
      const tag = c('main').querySelector('[data-door-warn="label"]');
      const lists = c('mainalt') && c('mainalt').querySelector('[data-door-warn="codex-lists"]');
      const lbl = c('vegside').querySelector('label[for="slot-showas-vegside"]');
      return {
        typedText: c('xtra').textContent, typedWarn: !!c('xtra').querySelector('[data-door-warn="binding"]'),
        book: book && book.textContent, bookAmber: book ? getComputedStyle(book).color === warnInk : null,
        bookWarn: !!c('vegside').querySelector('[data-door-warn="binding"]'),
        label: lbl && lbl.textContent, recipe: r.recipeName,
        bad: (c('starch').querySelector('[data-door-warn="binding"]') || {}).textContent || '',
        labelTag: tag && tag.textContent, labelAmber: amberOf(tag),
        lists: lists && lists.textContent, listsAmber: amberOf(lists),
        badAmber: c('starch').querySelector('[data-door-warn="binding"]') ? getComputedStyle(c('starch').querySelector('[data-door-warn="binding"]')).color === warnInk : false,
      };
    });
    check(width + ' 2 a typed dish carries no badge', !/Unlinked|manual\)/.test(badges.typedText) && !badges.typedWarn, badges);
    check(width + ' 2 a good link reads "From the recipe book" in grey, and the shown-on-menu label names its recipe',
      badges.book === 'From the recipe book' && badges.bookAmber === false && !badges.bookWarn && badges.label && badges.label.includes(badges.recipe) && !/captured/.test(badges.label), badges);
    check(width + ' 2 a link that does not resolve keeps its amber, tagged warning', /review link/.test(badges.bad) && badges.badAmber, badges);
    check(width + ' 2 a label not checked and CODEX listing allergens not ticked stay amber', !!badges.labelTag && badges.labelAmber && /CODEX lists/.test(badges.lists || '') && badges.listsAmber, badges);

    const soft = await p.evaluate((DAYS) => {
      for (const w of [1, 2, 3, 4]) for (const d of DAYS) for (const per of ['lunch', 'dinner']) {
        if (mcMenuEditKey) { _doorMenuDraftBaseline = null; closeMenuEdit(true); }
        openMenuEdit(w, d, per);
        if (ALT_MEALS_NONE) continue;
        doorSetPlateCardOpen('other', true);
        const el = document.getElementById('mc-alt-meals');
        const none = [...el.querySelectorAll('button')].find((b) => b.textContent.trim() === 'They can eat the regular plate');   // re-pinned 2026-12-07 (two lists slice m)
        const add = [...el.querySelectorAll('button')].some((b) => b.textContent.trim() === '+ A second plain plate');   // re-pinned 2026-12-08 (two lists slice q)
        if (!none) return { key: w + d + per, none: false, add, text: el.textContent.slice(0, 200) };
        none.click();
        const after = document.getElementById('mc-alt-meals').textContent;
        const box = document.querySelector('#mc-menu-edit-panel .door-whole-meal');
        // Re-pinned 2026-12-09 (plate rows u1): the badge is the row head, which says where they eat ("They eat the regular
        // plate (n)", or with no resident list "They eat the plate their line gets"), noted soft.
        return { key: w + d + per, none: true, add, after: /They eat the (regular plate|plate their line gets)/.test(after) && /Add a plate instead/.test(after) && !/NONE REQUIRED/.test(after),
          amber: !!document.querySelector('#mc-menu-edit-panel .amber-panel'), box: box && box.textContent.slice(0, 160) };
      }
      return null;
    }, DAYS);
    check(width + ' 3 the soft and plain words; the meal box is no amber panel and says what it is for',
      soft && soft.none && soft.add && soft.after && !soft.amber && /Meal marks/.test(soft.box || '') && /no dish names/.test(soft.box || ''), soft);
    await p.evaluate(() => { _doorMenuDraftBaseline = null; if (mcMenuEditKey) closeMenuEdit(true); });
    await p.close();
  }
} finally {
  await browser.close();
}
check('4 no uncaught browser errors', errors.length === 0, errors.slice(0, 5));
const failed = results.filter((r) => !r.pass);
console.log(results.length - failed.length + '/' + results.length + ' passed');
process.exit(failed.length ? 1 : 0);
