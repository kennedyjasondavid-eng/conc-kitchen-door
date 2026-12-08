// tests/browser/two_lists_n.mjs — 2026-12-08. The meal editor as two lists, slice n: an old unanswered dish is one line
// (docs/DOOR_MEAL_PANEL_TWO_LISTS_PLAN_2026-12-07.md, T1, T2, rule 11 and §5 n; Jason, 2026-12-07: "Follow leans").
// On the frozen publication, at 2000, 820, 390 and 320 px:
//   1 every published meal opens with nothing changed; each box whose only warning is the quiet typed one (a dish that was
//     already unanswered when the meal opened) is one line, its controls kept hidden in the page, with Answer (no ticks),
//     Confirm (ticks) or Sort first (Sort the allergens lists the box); no other box is a typed line; every typed warning
//     the collector holds is drawn once; the footer counts the dishes to answer; nothing past the screen edge;
//   2 Answer opens the box (Nothing to declare and the allergen buttons) with Done; Done folds it again; nothing changed;
//   3 Confirm on a shared side whose ticks were moved here: "Is this everything it contains?" names each tick and where it
//     came from, with the cursor on the question; Not sure yet writes nothing; Yes, that is all records declared and keeps
//     the ticks; Save writes the box as it was plus declared and nothing else; the vegan and halal CONTAINS gain nothing
//     and the vegan plate keeps Egg and Mustard (A3b);
//   4 Sort first: a box Sort the allergens lists offers no Confirm; Sort first closes the meal and opens the sort list;
//   5 a dish typed over since the meal opened keeps its question open;
//   6 rule 11: with an anaphylactic resident who eats from the meal (peanuts), an unanswered dish is red, open and counted,
//     never one line; on a meal with no peanuts and an answered dish, the same resident list leaves the old dish one line;
//   (review fold P2) with no resident list on the computer each line says the anaphylactic check did not run;
//   7 no uncaught browser errors.
// Made-up residents only. Nothing sent; no network.
import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
import { published } from '../helpers/published.mjs';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire(path.resolve('../conc-kitchen-expo/package.json'))('playwright'); }
const { chromium } = pw;
const source = path.resolve(process.env.DOOR_GATE_HTML || 'index.html');
const results = [], errors = [];
const check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (!pass && detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 900) : '')); };
const menu = published('menu_current.json').menu, overlay = published('menu_overlay.json');
const RES = [
  { room: '960a', tags: ['No Peanuts'], rawRestriction: 'No Peanuts', isAnaph: true, anaphTags: ['noPeanuts'] },
  { room: '961', tags: ['Regular'], rawRestriction: 'Regular' },
];
const browser = await chromium.launch();
async function boot(width) {
  const p = await browser.newPage({ viewport: { width, height: 900 }, hasTouch: width < 900 });
  p.on('pageerror', (e) => errors.push(width + ': ' + e.message));
  p.on('dialog', async (x) => { await x.accept(); });
  await p.route(/^https?:/, (r) => r.abort());
  await p.addInitScript(({ m, o }) => {
    localStorage.setItem('concUploadedMenu', JSON.stringify(m)); localStorage.setItem('concMenuBase', JSON.stringify(o));
    localStorage.setItem('concAltFlagSweepV1', 'done'); localStorage.setItem('concOperatorName', 'QA');
    window.Chart = function () { return { destroy() {}, update() {} }; };
  }, { m: menu, o: overlay });
  await p.goto(pathToFileURL(source).href);
  await p.waitForFunction(() => typeof openMenuEdit === 'function');
  await p.evaluate(() => { window.publishAndSync = function () {}; REGISTRY_LIST.length = 0; anaphRooms = []; showScreen('menu-config'); });
  await p.waitForTimeout(300);
  return p;
}
const DAYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
try {
  for (const width of [2000, 820, 390, 320]) {
    const p = await boot(width);
    // 1 the census.
    const c = await p.evaluate((DAYS) => {
      const bad = [], over = [], dirty = [];
      let lines = 0, answer = 0, confirm = 0, sortFirst = 0;
      const shown = (e) => !!(e && e.getClientRects().length);
      for (const w of ['1', '2', '3', '4']) for (const d of DAYS) for (const per of ['breakfast', 'lunch', 'dinner']) {
        openMenuEdit(w, d, per);
        const key = w + d + per;
        if (doorMenuDraftIsDirty()) dirty.push(key);
        let typed = 0;
        document.querySelectorAll('#mc-menu-edit-panel [data-slot]').forEach((box) => {
          const id = box.getAttribute('data-slot');
          if (!MEAL_SLOT_STATE[id] || !box.closest('#mc-menu-edit-panel')) return;
          const ws = doorSlotWarnings(id);
          typed += ws.filter((x) => x.kind === 'typed').length;
          // Words held back, a plate-item question or a split offer keep a box open whatever it holds (slices i, l).
          const old = ws.length === 1 && ws[0].kind === 'typed' && ws[0].quiet === true && !SLOT_HELD[id] && !(DOOR_PLATE_ITEM_ASKS || {})[id] && !doorSplitOffer(id);
          const line = box.querySelector(':scope > .slot-dish-unanswered');
          const body = box.querySelector(':scope > .slot-dish-body');
          if (old !== !!line) bad.push(key + ' ' + id + (old ? ' not one line' : ' one line'));
          if (!line) return;
          lines++;
          if (!body || !body.hidden || !body.querySelector('input[type="text"]')) bad.push(key + ' ' + id + ' controls not kept hidden');
          if (line.getAttribute('data-door-warn') !== 'typed' || line.getAttribute('data-quiet') !== '1') bad.push(key + ' ' + id + ' line untagged');
          const t = line.textContent;
          if (!/Anaphylactic check not run: no resident list on this computer/.test(t)) bad.push(key + ' ' + id + ' does not say the anaphylactic check did not run');   // review fold P2
          const ticks = doorDishHeldTicks(id).length;
          const sorts = doorDishSortHolds(id);
          if (!ticks) { answer++; if (!/Allergens not answered yet/.test(t) || !/Answer/.test(t)) bad.push(key + ' ' + id + ' no Answer'); }
          else if (sorts) { sortFirst++; if (!/Sort first/.test(t) || /Confirm/.test(t)) bad.push(key + ' ' + id + ' no Sort first'); }
          else { confirm++; if (!/not confirmed yet/.test(t) || !/Confirm/.test(t)) bad.push(key + ' ' + id + ' no Confirm'); }
        });
        const drawn = [...document.querySelectorAll('#mc-menu-edit-panel [data-door-warn="typed"]')].filter(shown).length;
        // A plate card closed by its head counts its warnings on the head (slice c), so only an open card is compared.
        const closedTyped = DOOR_PLATE_CARD_KEYS.filter((k) => { const b = document.getElementById('door-plate-body-' + k); return b && !shown(b); })
          .reduce((n, k) => n + (doorPlateWarnings()[k] || []).filter((x) => x.kind === 'typed').length, 0);
        if (drawn + closedTyped !== typed) bad.push(key + ' typed drawn ' + drawn + '+' + closedTyped + ' of ' + typed);
        const foot = document.getElementById('mc-footer-summary').textContent;
        const want = typed ? (typed === 1 ? '1 dish to answer' : typed + ' dishes to answer') : '';
        if (want ? foot.indexOf(want) < 0 : /to answer/.test(foot)) bad.push(key + ' footer "' + foot + '" wants ' + typed);
        const panel = document.getElementById('mc-menu-edit-panel');
        if (panel.scrollWidth > panel.clientWidth + 1 || document.documentElement.scrollWidth > innerWidth + 1) over.push(key);
        closeMenuEdit(true);
      }
      return { bad, over, dirty, lines, answer, confirm, sortFirst };
    }, DAYS);
    check(width + ': 1 every meal opens unchanged', c.dirty.length === 0, c.dirty);
    check(width + ': 1 an old unanswered dish is one line exactly when it is the only thing asked (' + c.lines + ': ' + c.answer + ' Answer, ' + c.confirm + ' Confirm, ' + c.sortFirst + ' Sort first)', c.bad.length === 0 && c.lines > 40, c.bad.slice(0, 12));
    check(width + ': 1 nothing past the screen edge', c.over.length === 0, c.over);

    // 2 Answer and Done.
    const a = await p.evaluate(() => {
      let at = null;
      for (const w of ['1', '2', '3', '4']) { for (const d of ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY']) { for (const per of ['lunch', 'dinner']) {
        openMenuEdit(w, d, per);
        const b = [...document.querySelectorAll('#mc-menu-edit-panel .slot-dish-answer')].find((x) => x.textContent === 'Answer');
        if (b) { at = { w, d, per, id: b.closest('[data-slot]').getAttribute('data-slot') }; break; }
        closeMenuEdit(true);
      } if (at) break; } if (at) break; }
      if (!at) return { at };
      const box = () => document.querySelector('#mc-menu-edit-panel [data-slot="' + at.id + '"]');
      box().querySelector('.slot-dish-answer').click();
      const open = !box().querySelector(':scope > .slot-dish-unanswered') && !box().querySelector(':scope > .slot-dish-body').hidden;
      const nothing = [...box().querySelectorAll('button')].some((x) => x.textContent === 'Nothing to declare');
      const pills = box().querySelectorAll('.slot-pill').length;
      const focusIn = box().contains(document.activeElement);
      box().querySelector('.slot-dish-done').click();
      const folded = !!box().querySelector(':scope > .slot-dish-unanswered');
      const dirty = doorMenuDraftIsDirty();
      closeMenuEdit(true);
      return { at, open, nothing, pills, focusIn, folded, dirty };
    });
    check(width + ': 2 Answer opens the box with Nothing to declare and the allergens; Done folds it; nothing changed', a.at && a.open && a.nothing && a.pills > 10 && a.focusIn && a.folded && !a.dirty, a);

    // 3 Confirm on a shared side whose ticks were moved here (A2) and kept there in the sort (A4).
    const r3 = await p.evaluate(() => {
      const w = '2', d = 'MONDAY', per = 'lunch';
      const ov = loadMenuBaseOverlay();
      ov[w] = ov[w] || {}; ov[w][d] = ov[w][d] || {};
      const day = getMenuData()[w][d];
      // The boxes as the editor reads them from the meal words (the stale-slots guard), the side holding moved ticks.
      openMenuEdit(w, d, per);
      const slots = JSON.parse(JSON.stringify(_buildSlotSnapshot()));
      const words = String(MEAL_SLOT_STATE.starch.manual);
      closeMenuEdit(true);
      slots.starch = { manual: words, flags: { hasEgg: true, hasMustard: true }, moved: ['hasEgg', 'hasMustard'], confirmed: ['hasEgg', 'hasMustard'] };
      ov[w][d][per + '_slots'] = slots;
      ov[w][d][per + '_flags'] = Object.assign({}, day[per + '_flags'], { hasEgg: true, hasMustard: true });
      saveMenuBaseOverlay(ov);
      const facts = () => { const f = doorPlateFactsFor(w, d, per, { noDated: true }) || {}; return { veg: String(f.vegAllergenStr || f.vegAltAllergenStr || ''), halal: String(f.halalAllergenStr || '') }; };
      const before = facts();
      const storedBox = () => JSON.parse(JSON.stringify(((doorSlotsFlat(getMenuData()[w][d][per + '_slots'])) || {}).starch || null));
      const box0 = storedBox();
      openMenuEdit(w, d, per);
      const box = () => document.querySelector('#mc-menu-edit-panel [data-slot="starch"]');
      const line = box().querySelector(':scope > .slot-dish-unanswered');
      const hasConfirm = !!line && /Confirm/.test(line.textContent) && /Eggs?/.test(line.textContent);
      [...line.querySelectorAll('button')].find((x) => x.textContent === 'Confirm').click();
      const q = box().querySelector('.slot-dish-confirm');
      const qText = q ? q.textContent : '';
      const focusQ = document.activeElement && document.activeElement.classList.contains('slot-confirm-head');
      [...q.querySelectorAll('button')].find((x) => x.textContent === 'Not sure yet').click();
      const notSure = { dirty: doorMenuDraftIsDirty(), declared: MEAL_SLOT_STATE.starch.declared === true, back: !!box().querySelector(':scope > .slot-dish-unanswered'), focus: document.activeElement && document.activeElement.textContent };
      [...box().querySelectorAll('button')].find((x) => x.textContent === 'Confirm').click();
      [...box().querySelectorAll('button')].find((x) => x.textContent === 'Yes, that is all').click();
      const yes = { declared: MEAL_SLOT_STATE.starch.declared === true, flags: Object.keys(MEAL_SLOT_STATE.starch.flags).filter((k) => MEAL_SLOT_STATE.starch.flags[k]).sort(), dirty: doorMenuDraftIsDirty(),
        folded: box().getAttribute('data-dish-folded') === '1' && !box().querySelector('.slot-dish-unanswered'), focus: document.activeElement && document.activeElement.textContent };
      const otherBefore = JSON.stringify(Object.assign({}, getMenuData()[w][d], { [per + '_slots']: null, [per + '_original']: null }));
      saveMenuEdit();
      return new Promise((res) => setTimeout(() => {
        const box1 = storedBox();
        const want = Object.assign({}, box0, { declared: true });
        const otherAfter = JSON.stringify(Object.assign({}, getMenuData()[w][d], { [per + '_slots']: null, [per + '_original']: null }));
        const after = facts();
        res({ words, hasConfirm, qText, focusQ, notSure, yes, sameBox: JSON.stringify(box1) === JSON.stringify(want), box1, otherSame: otherBefore === otherAfter, before, after });
      }, 400));
    });
    const words = (s) => s.toUpperCase().split(/[^A-Z]+/).filter(Boolean);
    const gain = (b, a) => words(a).filter((x) => words(b).indexOf(x) < 0);
    check(width + ': 3 Confirm asks "Is this everything" with each tick and where it came from, the cursor on the question',
      r3.hasConfirm && r3.qText.indexOf('Is this everything “' + r3.words + '” contains?') >= 0 && /moved here from the meal/.test(r3.qText) && /Mustard/.test(r3.qText) && r3.focusQ, r3);
    check(width + ': 3 Not sure yet writes nothing and goes back to Confirm', !r3.notSure.dirty && !r3.notSure.declared && r3.notSure.back && r3.notSure.focus === 'Confirm', r3.notSure);
    check(width + ': 3 Yes records declared, keeps the ticks and folds the dish; Save writes only declared', r3.yes.declared && r3.yes.flags.join() === 'hasEgg,hasMustard' && r3.yes.dirty && r3.yes.folded && r3.yes.focus === 'Change' && r3.sameBox && r3.otherSame, r3);
    check(width + ': 3 the vegan and halal CONTAINS gain nothing; the vegan plate keeps Egg and Mustard (A3b)',
      gain(r3.before.veg, r3.after.veg).length === 0 && gain(r3.before.halal, r3.after.halal).length === 0 && /EGG/.test(r3.after.veg.toUpperCase()) && /MUSTARD/.test(r3.after.veg.toUpperCase()), { before: r3.before, after: r3.after });

    // 4 Sort first.
    const r4 = await p.evaluate(() => {
      for (const w of ['1', '2', '3', '4']) for (const d of ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY']) for (const per of ['lunch', 'dinner']) {
        openMenuEdit(w, d, per);
        const b = [...document.querySelectorAll('#mc-menu-edit-panel .slot-dish-answer')].find((x) => x.textContent === 'Sort first');
        if (!b) { closeMenuEdit(true); continue; }
        const box = b.closest('[data-slot]');
        const id = box.getAttribute('data-slot');
        const noConfirm = ![...box.querySelectorAll('button')].some((x) => x.textContent === 'Confirm');
        doorDishConfirm(id);
        const stillNo = !box.ownerDocument.querySelector('[data-slot="' + id + '"] .slot-dish-confirm');
        b.click();
        const closed = !mcMenuEditKey;
        const sd = document.querySelector('#mc-sort-allergens details');
        return { at: w + d + per + ' ' + id, noConfirm, stillNo, closed, sortOpen: !!(sd && sd.open) };
      }
      return { at: null };
    });
    check(width + ': 4 a box Sort lists offers Sort first, never Confirm; Sort first closes the meal and opens the sort list', r4.at && r4.noConfirm && r4.stillNo && r4.closed && r4.sortOpen, r4);

    // 5 a dish typed over since open stays open.
    const r5 = await p.evaluate(() => {
      for (const w of ['1', '2', '3', '4']) for (const d of ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY']) for (const per of ['lunch', 'dinner']) {
        openMenuEdit(w, d, per);
        const line = document.querySelector('#mc-menu-edit-panel .slot-dish-unanswered');
        if (!line) { closeMenuEdit(true); continue; }
        const id = line.closest('[data-slot]').getAttribute('data-slot');
        if (id === 'main') { closeMenuEdit(true); continue; }
        slotAutoSave(id, 'Gate Typed Dish Now');
        const box = document.querySelector('#mc-menu-edit-panel [data-slot="' + id + '"]');
        const r = { at: w + d + per + ' ' + id, line: !!box.querySelector('.slot-dish-unanswered'), open: !box.querySelector(':scope > .slot-dish-body').hidden, newNote: !!box.querySelector('.slot-typed-new') };
        closeMenuEdit(true);
        return r;
      }
      return { at: null };
    });
    check(width + ': 5 a dish typed now keeps its question open', r5.at && !r5.line && r5.open && r5.newNote, r5);

    // 6 rule 11.
    const r6 = await p.evaluate((res) => {
      REGISTRY_LIST.length = 0; res.forEach((r) => REGISTRY_LIST.push(r)); anaphRooms = res.filter((r) => r.isAnaph).map((r) => r.room);
      const out = { peanut: null, quiet: null };
      for (const w of ['1', '2', '3', '4']) for (const d of ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY']) for (const per of ['lunch', 'dinner']) {
        const f = getMenuData()[w][d][per + '_flags'] || {};
        openMenuEdit(w, d, per);
        const typedIds = Object.keys(MEAL_SLOT_STATE).filter((id) => doorSlotWarnings(id).some((x) => x.kind === 'typed'));
        if (!out.peanut && f.hasPeanuts && typedIds.length) {
          const ws = typedIds.map((id) => doorSlotWarnings(id).find((x) => x.kind === 'typed'));
          out.peanut = { at: w + d + per, n: typedIds.length, allDanger: ws.every((x) => x.level === 'danger' && !x.quiet), lines: document.querySelectorAll('#mc-menu-edit-panel .slot-dish-unanswered').length,
            red: [...document.querySelectorAll('#mc-menu-edit-panel .slot-typed-anaph')].filter((e) => e.getClientRects().length).length,
            foot: document.getElementById('mc-footer-summary').textContent, regularOpen: doorPlateCardIsOpen('regular') };
        }
        if (!out.quiet && !f.hasPeanuts && document.querySelector('#mc-menu-edit-panel .slot-dish-unanswered')) out.quiet = { at: w + d + per, red: document.querySelectorAll('#mc-menu-edit-panel .slot-typed-anaph').length, notRun: /check not run/.test(document.querySelector('#mc-menu-edit-panel .slot-dish-unanswered').textContent) };
        closeMenuEdit(true);
        if (out.peanut && out.quiet) break;
      }
      REGISTRY_LIST.length = 0; anaphRooms = [];
      return out;
    }, RES);
    const pn = r6.peanut || {};
    check(width + ': 6 rule 11: on a peanut meal with an anaphylactic resident every unanswered dish is red, open and counted', pn.at && pn.allDanger && pn.lines === 0 && pn.red === pn.n && pn.foot.indexOf(pn.n === 1 ? '1 dish to answer' : pn.n + ' dishes to answer') >= 0, r6.peanut);
    check(width + ': 6 rule 11: a meal without peanuts and with an answered dish keeps the old dish one line', r6.quiet && r6.quiet.red === 0 && !r6.quiet.notRun, r6.quiet);
    await p.close();
  }
} finally {
  check('7 no uncaught browser errors', errors.length === 0, errors);
  await browser.close();
}
const failed = results.filter((r) => !r.pass);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
