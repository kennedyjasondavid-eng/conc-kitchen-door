// tests/browser/two_lists_r.mjs — 2026-12-08. The meal editor as two lists, slice r: soft and plain in the plate editor
// (docs/DOOR_MEAL_PANEL_TWO_LISTS_PLAN_2026-12-07.md §5 r, T13, rule 9; Jason, 2026-12-07: "Follow leans").
// On the frozen publication:
//   1 at 2000, 820, 390 and 320 px, every published meal opens with nothing changed; a lunch or dinner that makes a
//     soft or plain plate offers Start from: The regular plate, A ready plate, Type the plate; the old type, words and
//     What it contains controls are out of sight exactly when the item editor covers the plate (one soft plate with
//     words, or none named yet), and stay in the page; every plate count and warning stays in sight; with Show all details
//     they are all in sight; breakfast keeps today's controls;
//   2 Type the plate: one box; its words become the plate items; the row asks once ("3 to answer") and until it is
//     answered the sheet reads the plate as it does today (doorAltPlateAnswers has no soft plate); Nothing to declare
//     answers it; what Save writes is the same shape (_altMeals, _slots.alts.soft);
//   3 Tick per item opens the items; a tick reaches what the sheet prints;
//   4 The regular plate starts the plate as the regular plate, with nothing to answer;
//   5 A ready plate from the recipe book (frozen Library) sets the plate and is checked by the save gate;
//   6 with no recipe book (the Library unreachable) a plate is typed, answered and read by the sheet;
//   7 the cursor: Type the plate to its box, Use these words to Nothing to declare;
//   8 no uncaught browser errors;
//   9 review fold: a soft plate that records an allergen (Wk3 WED lunch, Fish) keeps its old controls in sight, is never
//     offered Nothing to declare, and answering its items keeps Fish on what the sheet prints; on a meal with one plain
//     plate (Wk3 SUN dinner) Start from replaces that plate (one plate, nobody moves) and says what it replaced.
// Nothing sent; no network.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
import { published } from '../helpers/published.mjs';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire(path.resolve('../conc-kitchen-expo/package.json'))('playwright'); }
const { chromium } = pw;
const source = path.resolve(process.env.DOOR_GATE_HTML || 'index.html');
const results = [], errors = [];
const check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (!pass && detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 1200) : '')); };
const menu = published('menu_current.json').menu, overlay = published('menu_overlay.json');
const roster = JSON.parse(fs.readFileSync('tests/fixtures/plain_plate_roster_2026-11-17.json','utf8'));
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
  await p.evaluate(() => { window.publishAndSync = function () {}; REGISTRY_LIST.length = 0; anaphRooms = []; showScreen('menu-config'); });
  await p.waitForTimeout(300);
  return p;
}
const DAYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
const MEALS = []; for (const w of ['1', '2', '3', '4']) for (const d of DAYS) for (const per of ['breakfast', 'lunch', 'dinner']) MEALS.push([w, d, per]);
try {
  for (const width of [2000, 820, 390, 320]) {
    const p = await boot(width);
    const c = await p.evaluate((MEALS) => {
      const bad = [], dirty = []; let starts = 0, hiddenRows = 0, shownRows = 0;
      const gone = (el) => !el || !el.getClientRects().length;
      for (const [w, d, per] of MEALS) {
        openMenuEdit(w, d, per);
        const key = w + d + per;
        if (doorMenuDraftIsDirty()) dirty.push(key);
        const start = document.querySelector('#mc-alt-meals .door-soft-start');
        const classic = [...document.querySelectorAll('#mc-alt-meals .door-soft-classic')];
        if (per === 'breakfast' || ALT_MEALS_NONE) {
          if (start) bad.push([key, 'Start from where it does not belong']);
          classic.forEach((x) => { if (x.hidden) bad.push([key, 'breakfast or none hides the old controls']); });
        } else {
          if (ALT_MEALS.length > 1) { if (start) bad.push([key, 'Start from with two plates']); }   // review fold P2
          else if (!start) { bad.push([key, 'no Start from']); }
          else {
            starts++;
            const words = start.textContent;
            if (!/The regular plate/.test(words) || !/A ready plate/.test(words) || !/Type the plate/.test(words)) bad.push([key, 'Start from choices', words]);
          }
          const withText = ALT_MEALS.filter((a) => a && String(a.text || '').trim());
          const recorded = ALT_MEALS.some((a) => a && a.type === 'soft' && a.flags && Object.keys(a.flags).some((k) => a.flags[k] === true));   // review fold P1
          const want = ALT_MEALS.length > 1 || recorded ? false : (!withText.length || (withText.length === 1 && withText[0].type === 'soft'));
          classic.forEach((x) => {
            if (x.hidden !== want) bad.push([key, 'old controls hidden', x.hidden, 'want', want]);
            if (x.hidden) hiddenRows++; else shownRows++;
            if (!x.querySelector('input') || !x.querySelector('select')) bad.push([key, 'old controls not in the page']);
          });
          // Re-pinned 2026-12-09 (plate rows u1): the soft row body folds, so its count and warnings are in sight through
          // the row head (count) and chip (what it holds), checked by tests/browser/plate_rows_u1.mjs; that replaces this
          // in-sight guarantee for a folded row. Open the row before reading what is in sight in it.
          if (typeof doorSetPlateCardOpen === 'function') doorSetPlateCardOpen('other', true);
          ALT_MEALS.forEach((a, i) => { const fb = document.getElementById('door-alt-feedback-' + i); if (fb && fb.closest('[hidden]')) bad.push([key, 'a plate count or warning out of sight', i]); });
          if (want && withText.length === 1 && gone(document.querySelector('#door-alt-plate-soft .door-alt-plate'))) bad.push([key, 'no item editor for the soft plate']);
          if (!doorEveryBoxOn()) doorToggleEveryBox();
          [...document.querySelectorAll('#mc-alt-meals .door-soft-classic')].forEach((x) => { if (x.hidden) bad.push([key, 'Show all details leaves the old controls hidden']); });
          doorToggleEveryBox();
        }
        closeMenuEdit(true);
      }
      return { bad, dirty, starts, hiddenRows, shownRows };
    }, MEALS);
    check(width + ': 1 Start from on every soft or plain row; the old controls out of sight exactly when the item editor covers the plate; counts and warnings in sight; Show all details shows all',
      c.bad.length === 0 && c.starts > 20 && c.hiddenRows > 10 && c.shownRows > 3, { bad: c.bad.slice(0, 10), starts: c.starts, hiddenRows: c.hiddenRows, shownRows: c.shownRows });
    check(width + ': 1 opening a meal changes nothing', c.dirty.length === 0, c.dirty);

    if (width === 2000 || width === 390) {
      // 2 and 7 Type the plate on a meal that needs one.
      const t2 = await p.evaluate(() => {
        let meal = null;
        outer: for (const w of ['1', '2', '3', '4']) for (const d of ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY']) for (const per of ['lunch', 'dinner']) {
          openMenuEdit(w, d, per);
          if (!ALT_MEALS_NONE && !ALT_MEALS.some((a) => a && a.text)) { meal = [w, d, per]; break outer; }
          closeMenuEdit(true);
        }
        if (!meal) return { err: 'no meal needs a plate' };
        const o = { meal: meal.join('') };
        document.querySelector('.door-soft-from-type').click();
        o.focusBox = document.activeElement === document.getElementById('door-soft-type-input');
        o.dirtyTyping = doorMenuDraftIsDirty();
        document.getElementById('door-soft-type-input').value = 'Plain chicken,  plain rice, Steamed carrots';
        document.querySelector('.door-soft-type-use').click();
        o.focusNone = !!(document.activeElement && document.activeElement.classList.contains('door-soft-none'));
        o.entries = buildAltMeals().map((a) => a.type + ':' + a.text);
        o.ask = (document.querySelector('.door-soft-ask') || {}).textContent || '';
        o.unansweredSheet = Object.keys(doorAltPlateAnswers(DOOR_LAST_DRAFT_DAY.dayData, DOOR_LAST_DRAFT_DAY.period));
        o.dirty = doorMenuDraftIsDirty();
        document.querySelector('.door-soft-none').click();
        const dd = DOOR_LAST_DRAFT_DAY, per = dd.period;
        o.answered = doorAltPlateAnswers(dd.dayData, per).soft || null;
        o.ask2 = !!document.querySelector('.door-soft-ask');
        o.saved = { altMeals: dd.dayData[per + '_altMeals'], alts: dd.dayData[per + '_slots'] && dd.dayData[per + '_slots'].alts && dd.dayData[per + '_slots'].alts.soft };
        closeMenuEdit(true);
        return o;
      });
      check(width + ': 2 Type the plate: its words become the items, the row asks once, the sheet waits for the answer, Nothing to declare answers it, Save writes the same shape',
        t2.entries && t2.entries.length === 1 && t2.entries[0] === 'soft:Plain chicken, plain rice, Steamed carrots' && /: 3 to answer, what does this plate contain/.test(t2.ask) && t2.unansweredSheet.indexOf('soft') < 0 && t2.dirty && !t2.dirtyTyping
        && t2.answered && !t2.ask2 && Array.isArray(t2.saved.altMeals) && t2.saved.altMeals[0].type === 'soft' && t2.saved.alts && t2.saved.alts.items.filter((x) => x.declared).length === 3, t2);
      check(width + ': 7 the cursor: Type the plate goes to its box, Use these words to Nothing to declare', t2.focusBox && t2.focusNone, t2);

      // 3 Tick per item; 4 The regular plate.
      const t3 = await p.evaluate((meal) => {
        openMenuEdit(meal[0], meal.slice(1, -1).join(''), meal[meal.length - 1]);
        doorSoftStart('type'); document.getElementById('door-soft-type-input').value = 'Plain chicken, yogurt'; doorSoftStart('typed');
        document.querySelector('.door-soft-tick').click();
        const open = !!document.querySelector('#door-alt-plate-soft details.door-alt-answer[open]');
        const yi = ALT_PLATE_ITEMS.soft.items.findIndex((x) => x.manual === 'yogurt');
        const ci = ALT_PLATE_ITEMS.soft.items.findIndex((x) => x.manual === 'Plain chicken');
        doorAltPlateAct('soft', 'flag', yi, 'hasDairy'); doorAltPlateAct('soft', 'none', ci);
        const a = doorAltPlateAnswers(DOOR_LAST_DRAFT_DAY.dayData, DOOR_LAST_DRAFT_DAY.period).soft || {};
        closeMenuEdit(true);
        openMenuEdit(meal[0], meal.slice(1, -1).join(''), meal[meal.length - 1]);
        document.querySelector('.door-soft-from-regular').click();
        const reg = doorAltRegularItems(MEAL_SLOT_STATE).map((r) => r.text).join(', ');
        const r = { text: buildAltMeals().map((x) => x.text), reg, ask: !!document.querySelector('.door-soft-ask'), open: DOOR_ALT_CARD_OPEN.has('soft') };
        closeMenuEdit(true);
        return { open, dairy: a.hasDairy === true, r };
      }, [t2.meal.slice(0, 1)].concat(t2.meal.match(/[A-Z]+/) ? [t2.meal.match(/[A-Z]+/)[0]] : []).concat([t2.meal.match(/(lunch|dinner)$/)[0]]));
      check(width + ': 3 Tick per item opens the items and a tick reaches what the sheet prints', t3.open && t3.dairy, t3);
      check(width + ': 4 The regular plate starts as the regular plate, its items open, nothing to answer', t3.r.text.length === 1 && t3.r.text[0] === t3.r.reg && !t3.r.ask && t3.r.open, t3.r);
    }
    await p.close();
  }
  // 5 a ready plate from the recipe book; 6 no recipe book.
  const p = await boot(2000);
  const t5 = await p.evaluate((fx) => {
    _doorSharedLibrary = { _meta: { version: 1 }, recipes: fx.recipes }; _doorSharedLibrarySource = 'test-fixture'; _doorApplySharedRecipes();
    openMenuEdit('3', 'THURSDAY', 'dinner');
    const plate = doorPlainPlateRoster().find((x) => x.id === 'chicken-rice');
    const ok = doorSoftStart('ready', 'chicken-rice');
    const o = { ok, available: plate && plate.available, text: buildAltMeals().map((a) => a.type + ':' + a.text), want: plate && plate.text, gated: _doorPlainChoiceTargets.size };
    closeMenuEdit(true);
    DOOR_RECIPE_DATA = [];
    openMenuEdit('3', 'THURSDAY', 'dinner');
    doorSoftStart('type'); document.getElementById('door-soft-type-input').value = 'Plain chicken, mashed squash'; doorSoftStart('typed'); doorSoftStart('none');   // words no regular dish holds (a kept regular dish answers on the regular plate)
    o.noBook = doorAltPlateAnswers(DOOR_LAST_DRAFT_DAY.dayData, DOOR_LAST_DRAFT_DAY.period).soft ? 'answered' : 'not';
    o.noBookReady = doorSoftStart('ready', 'chicken-rice');
    closeMenuEdit(true);
    return o;
  }, roster);
  check('5 a ready plate from the recipe book sets the soft plate and the save gate sees it', t5.ok && t5.available && t5.text.length === 1 && t5.text[0] === 'soft:' + t5.want && t5.gated > 0, t5);
  check('6 with no recipe book a typed plate is answered and read by the sheet; a ready plate changes nothing', t5.noBook === 'answered' && t5.noBookReady === false, t5);
  await p.close();
  const p9 = await boot(2000);
  const t9 = await p9.evaluate(() => {
    REGISTRY_LIST.push({ room: 'R9001', tags: ['Soft Meals'], rawRestriction: 'Soft Meals', section: '' });
    openMenuEdit('3', 'WEDNESDAY', 'lunch');
    const o = { classic: [...document.querySelectorAll('#mc-alt-meals .door-soft-classic')].map((x) => x.hidden), none: !!document.querySelector('.door-soft-none'),
      recorded: (document.querySelector('.door-soft-recorded') || {}).textContent || '', bulk: doorSoftStart('none') };
    (ALT_PLATE_ITEMS.soft.items || []).forEach((it, i) => { if (it && it.mode === 'own') doorAltPlateAct('soft', 'none', i); });
    o.sheet = doorAltPlateAnswers(DOOR_LAST_DRAFT_DAY.dayData, DOOR_LAST_DRAFT_DAY.period).soft || null;
    closeMenuEdit(true);
    openMenuEdit('3', 'SUNDAY', 'dinner');
    o.before = ALT_MEALS.map((a) => a.type + ':' + a.text);
    doorSoftStart('type'); document.getElementById('door-soft-type-input').value = 'Minced chicken, mashed squash'; doorSoftStart('typed');
    o.after = ALT_MEALS.map((a) => a.type + ':' + a.text);
    o.replaced = (document.querySelector('.door-soft-replaced') || {}).textContent || '';
    closeMenuEdit(true);
    REGISTRY_LIST.length = 0;
    return o;
  });
  await p9.close();
  check('9 review fold: a plate recording Fish keeps its controls, gets no Nothing to declare, and the sheet keeps Fish; Start from replaces a lone plain plate and says so',
    t9.classic.length && t9.classic.every((h) => !h) && !t9.none && /Fish/.test(t9.recorded) && t9.bulk === false && t9.sheet && t9.sheet.hasFish === true
    && t9.before.length === 1 && t9.after.length === 1 && /^soft:Minced chicken, mashed squash$/.test(t9.after[0]) && /Replaces/.test(t9.replaced), t9);
  check('8 no uncaught browser errors', errors.length === 0, errors.slice(0, 5));
} catch (e) {
  check('gate ran', false, String(e && e.stack || e));
} finally {
  await browser.close();
}
const failed = results.filter((r) => !r.pass);
console.log((results.length - failed.length) + '/' + results.length + ' passed');
process.exit(failed.length ? 1 : 0);
