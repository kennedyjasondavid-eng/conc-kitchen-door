// tests/browser/two_lists_t.mjs — 2026-12-08. The vegan and halal plates in the plate editor, slice t of the two-lists
// line (docs/DOOR_MEAL_PANEL_TWO_LISTS_PLAN_2026-12-07.md T3; Jason, 2026-12-07: "Follow leans"). On screen only: each
// control writes the boxes and line versions the old controls write, so Save stores exactly the same fields.
// On the frozen publication, made-up data only:
//   1 at 2000, 820, 390 and 320 px every published meal opens with nothing changed, the vegan and halal cards each hold
//     the editor folded with how many dishes differ, and opening both editors changes nothing;
//   2 every published meal with a shared side, saved once through the old controls (Show all details) and once through
//     the new editor, stores the same fields: the vegan line leaving the side off, and the halal line swapping it;
//   3 a recipe the vegan line refuses is refused through the editor as through the old box (the line keeps what it had);
//   4 Name it opens the vegan main box with the cursor in it; + Add an item opens the vegan-only box; on the halal plate
//     + A plate for No Pork residents who are not halal opens the no-pork main;
//   5 the open editor says what the sheet prints for the plate;
//   6 nothing past the screen edge with the editors open; no uncaught browser errors;
//   7 review fold (SHIP WITH FIXES): the stored day holds the vegan line left off and the halal swap; words typed in the
//     editor swap box count as a change before they are committed, and one real click on Save saves them; the Contains
//     line follows a change made in another box; a halal plate not made says so.
// Nothing sent; no network.
import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
import { published } from '../helpers/published.mjs';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire(path.resolve('../conc-kitchen-expo/package.json'))('playwright'); }
const { chromium } = pw;
const source = path.resolve(process.env.DOOR_GATE_HTML || 'index.html');
const results = [], errors = [];
const check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (!pass && detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 1200) : '')); };
const menu = published('menu_current.json').menu, overlay = published('menu_overlay.json');
const browser = await chromium.launch();
async function boot(width) {
  const p = await browser.newPage({ viewport: { width, height: 900 }, hasTouch: width < 900 });
  p.on('pageerror', (e) => errors.push(width + ': ' + e.message));
  p.on('dialog', async (x) => { await x.accept(); });
  await p.route(/^https?:/, (r) => r.abort());
  await p.addInitScript(({ m, o }) => {
    localStorage.setItem('concUploadedMenu', JSON.stringify(m)); localStorage.setItem('concMenuBase', JSON.stringify(o));
    localStorage.setItem('concAltFlagSweepV1', 'done'); localStorage.setItem('concOperatorName', 'QA');
    localStorage.removeItem('concMenuShowEveryBox'); localStorage.removeItem('concMealSwaps');
    window.Chart = function () { return { destroy() {}, update() {} }; };
  }, { m: menu, o: overlay });
  await p.goto(pathToFileURL(source).href);
  await p.waitForFunction(() => typeof openMenuEdit === 'function');
  await p.evaluate(() => { window.publishAndSync = function () {}; window.doorAsk = async () => true; REGISTRY_LIST.length = 0; anaphRooms = []; showScreen('menu-config'); });
  await p.waitForTimeout(300);
  return p;
}
const DAYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
const MEALS = []; for (const w of ['1', '2', '3', '4']) for (const d of DAYS) for (const per of ['breakfast', 'lunch', 'dinner']) MEALS.push([w, d, per]);
try {
  // ── 1 ──
  for (const width of [2000, 820, 390, 320]) {
    const q = await boot(width);
    const r = await q.evaluate((MEALS) => {
      const dirty = [], noEd = [], dirtyOpen = [], wide = [];
      for (const [w, d, per] of MEALS) {
        openMenuEdit(w, d, per); updateSlotSummary();
        if (doorMenuDraftIsDirty()) dirty.push(w + d + per);
        const eds = ['vegan', 'halal'].map((l) => document.querySelector('#door-plate-body-' + l + ' .door-line-ed-folded[data-line-ed="' + l + '"] .door-line-ed-changes'));
        if (eds.some((e) => !e)) noEd.push(w + d + per);
        doorLineEdToggle('vegan'); doorLineEdToggle('halal');
        if (doorMenuDraftIsDirty()) dirtyOpen.push(w + d + per);
        const vw = document.documentElement.clientWidth;
        document.querySelectorAll('.door-line-ed').forEach((e) => { e.querySelectorAll('select,input,button').forEach((c) => { const b = c.getBoundingClientRect(); if (b.width && b.right > vw + 1) wide.push(w + d + per + ':' + (c.className || c.tagName)); }); });
        closeMenuEdit();
      }
      return { dirty, noEd, dirtyOpen, wide: wide.slice(0, 5), nWide: wide.length };
    }, MEALS);
    check('1a at ' + width + ' px every published meal opens with nothing changed', r.dirty.length === 0, r.dirty);
    check('1b at ' + width + ' px the vegan and halal cards each hold the editor, folded, with its count', r.noEd.length === 0, r.noEd);
    check('1c at ' + width + ' px opening both editors changes nothing', r.dirtyOpen.length === 0, r.dirtyOpen);
    check('1d at ' + width + ' px nothing in the editors runs past the screen edge', r.nWide === 0, r);
    await q.close();
  }
  // ── 2: old controls and the new editor store the same fields ──
  const p = await boot(2000);
  const t2 = await p.evaluate(async (MEALS) => {
    const base = localStorage.getItem('concMenuBase');
    // Only the kept original's time and author differ between two saves (doorNoteMealChange).
    const strip = (v) => { const o = JSON.parse(JSON.stringify(v)); Object.keys(o).forEach((k) => { if (/_original$/.test(k) && o[k]) { delete o[k].at; delete o[k].by; } }); return o; };
    const stored = (w, d) => strip(doorStoredMenuDay(JSON.parse(localStorage.getItem('concMenuBase') || '{}'), w, d) || {});
    const fire = (el, v) => { el.value = v; el.dispatchEvent(new Event('change', { bubbles: true })); };
    const out = { tried: 0, same: 0, diff: [], skipped: [] };
    for (const [w, d, per] of MEALS) {
      if (per === 'breakfast') continue;
      openMenuEdit(w, d, per); updateSlotSummary();
      const side = doorLineEdSides()[0];
      closeMenuEdit();
      if (!side) { out.skipped.push(w + d + per); continue; }
      const run = async (how) => {
        localStorage.setItem('concMenuBase', base);
        openMenuEdit(w, d, per); updateSlotSummary();
        if (how === 'old') {
          fire(document.querySelector('[data-slot-line="' + side + '-vegan"]'), 'none');
          fire(document.querySelector('[data-slot-line="' + side + '-halal"]'), 'swap');
          fire(document.querySelector('[data-slot-line-text="' + side + '-halal"]'), 'Plain Rice (No Added Salt)');
        } else {
          doorLineEdToggle('vegan'); doorLineEdToggle('halal');
          fire(document.querySelector('[data-line-ed-side="' + side + '-vegan"]'), 'none');
          fire(document.querySelector('[data-line-ed-side="' + side + '-halal"]'), 'swap');
          fire(document.querySelector('[data-line-ed-text="' + side + '-halal"]'), 'Plain Rice (No Added Salt)');
        }
        await saveMenuEdit();
        closeMenuEdit();
        const day = stored(w, d);
        const sl = (day[per + '_slots'] || {});
        const box = side.replace(/_\d+$/, ''), n = /_(\d+)$/.exec(side);
        const rec = Array.isArray(sl[box]) ? sl[box][n ? Number(n[1]) - 1 : 0] : (sl[box] && Array.isArray(sl[box].items) ? sl[box].items[n ? Number(n[1]) - 1 : 0] : sl[box]);
        return { day, lines: JSON.stringify((rec && rec.lines) || null) };
      };
      const a = await run('old'), b = await run('new');
      out.tried++;
      const held = (x) => { const l = JSON.parse(x) || {}; return l.vegan && l.vegan.mode === 'none' && l.halal && l.halal.mode === 'swap' && /Plain Rice/.test(JSON.stringify(l.halal)); };
      if (JSON.stringify(a.day) === JSON.stringify(b.day) && held(a.lines) && held(b.lines)) out.same++; else out.diff.push({ meal: w + d + per, side, a: a.lines, b: b.lines });
    }
    localStorage.setItem('concMenuBase', base);
    return out;
  }, MEALS);
  check('2 every published lunch and dinner with a shared side stores the same fields through the old controls and the new editor, and the stored day holds both line versions', t2.tried > 20 && t2.same === t2.tried, { tried: t2.tried, same: t2.same, diff: t2.diff.slice(0, 3) });
  // ── 3: a refused recipe ──
  const t3 = await p.evaluate(() => {
    for (const [w, d, per] of [['1', 'MONDAY', 'lunch'], ['2', 'TUESDAY', 'dinner'], ['3', 'FRIDAY', 'dinner'], ['4', 'SUNDAY', 'lunch']]) {
      openMenuEdit(w, d, per); updateSlotSummary();
      const side = doorLineEdSides()[0];
      if (!side) { closeMenuEdit(); continue; }
      const meat = DOOR_RECIPE_DATA.find((r) => doorLineRefusal('vegan', r) && /chicken|beef|pork/i.test(r.recipeName));
      doorLineEdToggle('vegan');
      doorLineEdMode(side, 'vegan', 'swap');
      const before = JSON.stringify(MEAL_SLOT_STATE[side].lines);
      doorLineEdText(side, 'vegan', meat.recipeName);
      const after = JSON.stringify(MEAL_SLOT_STATE[side].lines);
      closeMenuEdit();
      return { meat: meat.recipeName, before, after };
    }
    return null;
  });
  check('3 a recipe the vegan line refuses is refused through the editor; the line keeps what it had', t3 && t3.before === t3.after && !t3.after.includes(t3.meat), t3);
  // ── 4 and 5 ──
  const t4 = await p.evaluate(() => {
    let M = null;
    for (const w of ['1', '2', '3', '4']) for (const d of ['MONDAY', 'TUESDAY', 'WEDNESDAY']) { if (M) break; openMenuEdit(w, d, 'dinner'); if (!_slotText(MEAL_SLOT_STATE.noporkalt) && doorLineEdSides().length) M = [w, d, 'dinner']; closeMenuEdit(); }
    openMenuEdit(...M); updateSlotSummary();
    doorLineEdToggle('vegan');
    const contains = (document.querySelector('[data-line-ed="vegan"] .door-line-ed-contains') || {}).textContent || '';
    doorLineEdMain('vegan');
    const a1 = document.activeElement; const mainFocus = !!(a1 && a1.closest && a1.closest('[data-slot="veganalt"]'));
    doorLineEdAddItem('vegan');
    const a2 = document.activeElement; const itemFocus = !!(a2 && a2.closest && a2.closest('[data-slot^="vegextras"]'));
    doorLineEdToggle('halal');
    const npBtn = !!document.querySelector('[data-line-ed="halal"] .door-line-ed-nopork');
    doorLineEdNoPork();
    const a3 = document.activeElement; const npFocus = !!(a3 && a3.closest && a3.closest('[data-slot="noporkalt"]'));
    const dirty = doorMenuDraftIsDirty();
    closeMenuEdit();
    return { M, contains, mainFocus, itemFocus, npBtn, npFocus, dirty };
  });
  check('4a Name it / Change it opens the vegan main box with the cursor in it', t4.mainFocus, t4);
  check('4b + Add an item opens the vegan-only box', t4.itemFocus, t4);
  check('4c the halal plate offers a no-pork main and opens its box', t4.npBtn && t4.npFocus, t4);
  check('4d opening boxes from the editor writes nothing', t4.dirty === false, t4);
  check('5 the open editor says what the plate contains', /^The plate contains: /.test(t4.contains), t4.contains);
  // ── 7 (review fold) ──
  const t7 = await p.evaluate(async () => {
    let M = null;
    for (const w of ['1', '2', '3', '4']) for (const d of ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY']) { if (M) break; openMenuEdit(w, d, 'dinner'); if (doorLineEdSides().length) M = [w, d, 'dinner']; closeMenuEdit(); }
    openMenuEdit(...M); updateSlotSummary();
    const side = doorLineEdSides()[0];
    doorLineEdToggle('halal');
    doorLineEdMode(side, 'halal', 'swap');
    doorLineEdText(side, 'halal', 'Plain Rice (No Added Salt)');
    await saveMenuEdit();   // the meal stays open after Save, with nothing unsaved
    if (!DOOR_LINE_ED_OPEN.has('halal')) doorLineEdToggle('halal');
    return { M, side, cleanAfterSave: !doorMenuDraftIsDirty() };
  });
  // Real keys, as a cook types (a script-set value never fires change on leaving the box).
  await p.click('[data-line-ed-text="' + t7.side + '-halal"]', { clickCount: 3 });
  await p.keyboard.type('Plain Roasted Yams');
  t7.typedDirty = await p.evaluate(() => doorMenuDraftIsDirty());
  check('7a words typed in the editor swap box count as a change before they are committed', t7.cleanAfterSave === true && t7.typedDirty === true, t7);
  await p.click('#mc-menu-save-btn').catch(() => {});
  await p.waitForTimeout(800);
  const t7b = await p.evaluate(([w, d, per, side]) => {
    const day = doorStoredMenuDay(JSON.parse(localStorage.getItem('concMenuBase') || '{}'), w, d) || {};
    const rec = (day[per + '_slots'] || {})[side.replace(/_\d+$/, '')];
    const r = Array.isArray(rec) ? rec[0] : rec;
    return JSON.stringify((r && r.lines) || null);
  }, [...t7.M, t7.side]);
  check('7b one real click on Save saves the typed words', /Plain Roasted Yams/.test(t7b), t7b);
  const t7c = await p.evaluate(([w, d, per]) => {
    closeMenuEdit(); openMenuEdit(w, d, per); updateSlotSummary();
    doorLineEdToggle('vegan');
    const before = (document.querySelector('[data-line-ed-contains="vegan"]') || {}).textContent || '';
    const sesame = DOOR_RECIPE_DATA.find((r) => !doorLineRefusal('vegan', r) && Array.isArray(r.allergens) && r.allergens.some((a) => /^Sesame/.test(a)) && !/Sesame/i.test(before));
    slotSelect('veganalt', sesame.recipeName);
    const after = (document.querySelector('[data-line-ed-contains="vegan"]') || {}).textContent || '';
    closeMenuEdit();
    return { before, after, recipe: sesame.recipeName };
  }, t7.M);
  check('7c the Contains line follows a change made in another box (a vegan main with Sesame)', !/Sesame/.test(t7c.before) && /Sesame/.test(t7c.after), t7c);
  const t7d = await p.evaluate((MEALS) => {
    for (const [w, d, per] of MEALS) {
      if (per === 'breakfast') continue;
      openMenuEdit(w, d, per); updateSlotSummary();
      if (DOOR_LAST_WGW && !DOOR_LAST_WGW.halalMade) {
        const head = (document.querySelector('[data-line-ed="halal"] .door-line-ed-changes') || {}).textContent || '';
        doorLineEdToggle('halal');
        const c = (document.querySelector('[data-line-ed-contains="halal"]') || {}).textContent || '';
        closeMenuEdit();
        return { meal: w + d + per, head, c };
      }
      closeMenuEdit();
    }
    return null;
  }, MEALS);
  check('7d a halal plate not made says so on its editor', t7d && /not made on this meal/.test(t7d.head) && /^Not made on this meal/.test(t7d.c), t7d);
  await p.close();
} finally {
  await browser.close();
}
check('6 no uncaught browser errors', errors.length === 0, errors.slice(0, 5));
const failed = results.filter((r) => !r.pass);
console.log('two_lists_t: ' + (results.length - failed.length) + '/' + results.length + ' passed');
process.exit(failed.length ? 1 : 0);
