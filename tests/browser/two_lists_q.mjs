// tests/browser/two_lists_q.mjs — 2026-12-08. The meal editor as two lists, slice q: Who gets what
// (docs/DOOR_MEAL_PANEL_TWO_LISTS_PLAN_2026-12-07.md §5 q, §7 q, T4, T5, rules 7 and 8; Jason, 2026-12-07: "Follow leans").
// On the frozen publication with made-up residents:
//   1 at 2000, 820, 390 and 320 px, every published meal opens with nothing changed and reads "Who gets what" with a
//     Regular row; the other plates are rows, never a folded card; the Regular, Vegan, Halal and anaphylactic rows offer
//     no stop; every made kitchen plate offers exactly T4's action (Stop making this plate, or Use the house default for
//     gluten free, no egg / mustard and no processed food); one add button per plate not made; nothing past the edge;
//   2 (2000 px) the Regular, Vegan and Halal counts and every made plate's count equal the plating sheet's seats
//     (computePlatingData); each add button's count equals the plating sheet's seats once that plate is added with a dish;
//   3 (2000 px) on every made plate of every meal, the sentence beside its action names exactly where its residents are
//     seated by the plating sheet after it is pressed (rule 8); the house default keeps the plate's section;
//   4 (2000 px) on every pork meal, both soft answers: with no soft plate named, its residents are where "Until it is
//     named" says, and after They can eat the regular plate they are where its sentence says;
//   5 the cursor: after Stop it is on that plate's add button; after an add it is in the new plate's box;
//   6 with no resident list, the rows say counts are not available and the add buttons carry no number;
//   7 no uncaught browser errors;
//   8 review fold: a meat meal with no halal-certified mark reads as the plating engine reads it (certified, no halal
//     plate); the stop note names the dish words cleared, and goes when the plate is added back.
// Nothing sent; no network.
import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
import { published } from '../helpers/published.mjs';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire(path.resolve('../conc-kitchen-expo/package.json'))('playwright'); }
const { chromium } = pw;
const source = path.resolve(process.env.DOOR_GATE_HTML || 'index.html');
const results = [], errors = [];
const check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (!pass && detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 1200) : '')); };
const menu = published('menu_current.json').menu, overlay = published('menu_overlay.json');
const TAGS = [['Regular'], ['Regular'], ['Vegan'], ['Vegetarian'], ['Halal'], ['Halal'], ['No Pork'], ['GF'], ['No Dairy'], ['Lactose Intolerant'], ['No Eggs'],
  ['No Mustard'], ['No Fish'], ['No Beef'], ['No Spicy'], ['Bland Diet'], ['Soft Meals'], ['Diabetic'], ['Low Carb'], ['No Processed Food'],
  ['Halal', 'No Eggs'], ['GF', 'No Dairy'], ['Vegan', 'GF'], ['Halal', 'Soft Meals'], ['No Pork', 'GF'], ['Diabetic', 'No Spicy'], ['Soft Meals', 'GF']];
const RES = TAGS.map((tags, i) => ({ room: 'Q' + String(100 + i), tags, rawRestriction: tags.join(', '), section: '' }));
RES.push({ room: 'Q900', tags: ['No Peanuts'], rawRestriction: 'No Peanuts', isAnaph: true, anaphTags: ['noPeanuts'] });
RES.push({ room: 'Q901', tags: ['No Eggs'], rawRestriction: 'No Eggs', isAnaph: true, anaphTags: ['noEggs'] });
const browser = await chromium.launch();
async function boot(width, withResidents) {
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
  await p.evaluate((res) => {
    window.publishAndSync = function () {};
    REGISTRY_LIST.length = 0; res.forEach((r) => REGISTRY_LIST.push(r));
    anaphRooms = res.filter((r) => r.isAnaph).map((r) => r.room);
    showScreen('menu-config');
    // The plating sheet seats of the meal as Save would write it now (the every-week meal; no dated meal).
    window.__draftSeats = () => {
      const [wk, day, per] = mcMenuEditKey.split('-');
      const ov = JSON.parse(JSON.stringify(loadMenuBaseOverlay() || {}));
      if (!ov[wk]) ov[wk] = {};
      if (!ov[wk][day]) ov[wk][day] = {};
      const flags = {};
      FLAG_DEFS.forEach((f) => { const cb = document.getElementById('mc-edit-flag-' + f.key); if (cb && cb.checked) flags[f.key] = true; });
      const df = doorEditorDraftFlags({ ...buildUnionFlags(), ...flags });
      if (typeof doorAllergenRemovals === 'function') doorAllergenRemovals(mcMenuEditKey, df).forEach((k) => { df[k] = true; });
      doorWriteEditorMeal(ov[wk][day], per, doorEditedMealName(), doorEditedVegLine(), df);
      const was = getDoorPublishMenuOverlayOverride();
      let pd;
      try { setDoorPublishMenuOverlayOverride(ov); pd = computePlatingData(per, wk, day, REGISTRY_LIST); } finally { setDoorPublishMenuOverlayOverride(was); }
      const s = {};
      (pd.anaphSect || []).forEach((r) => { s[r.room] = 'Anaphylactic Alternative'; });
      (pd.sections || []).forEach((sec) => sec.residents.forEach((r) => { s[r.room] = sec.rule.label; }));
      return s;
    };
    window.__on = (seats, label) => Object.keys(seats).filter((r) => seats[r] === label);
    window.__tally = (rooms, seats) => doorWgwWhere(doorWgwTally(rooms, seats));
  }, withResidents ? RES : []);
  await p.waitForTimeout(300);
  return p;
}
const DAYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
const MEALS = []; for (const w of ['1', '2', '3', '4']) for (const d of DAYS) for (const per of ['breakfast', 'lunch', 'dinner']) MEALS.push([w, d, per]);
try {
  for (const width of [2000, 820, 390, 320]) {
    const p = await boot(width, true);
    // 1 the census.
    const c = await p.evaluate((MEALS) => {
      const bad = [], dirty = [], over = [];
      let made = 0, adds = 0;
      const DEF = { gfAlt: 'Use the house default', noEggAlt: 'Use the house default', noProcessedAlt: 'Use the house default',
        diabeticAlt: 'Stop making this plate', noDairyAlt: 'Stop making this plate', blandAlt: 'Stop making this plate' };
      for (const [w, d, per] of MEALS) {
        openMenuEdit(w, d, per);
        const key = w + d + per;
        if (doorMenuDraftIsDirty()) dirty.push(key);
        const title = document.getElementById('door-wgw-title');
        if (!title || title.textContent.trim() !== 'Who gets what' || !title.getClientRects().length) bad.push([key, 'no Who gets what heading']);
        if (!/Regular plate/.test((document.getElementById('door-wgw-regular') || {}).textContent || '')) bad.push([key, 'no Regular row']);
        if (document.querySelector('[data-plate-card="other"]')) bad.push([key, 'Other plates is still a folded card']);
        const others = document.getElementById('door-plate-body-other');
        if (!others || others.hidden) bad.push([key, 'the other plates are hidden']);
        ['door-wgw-regular', 'door-wgw-line-anaphAlt'].forEach((id) => { const el = document.getElementById(id); if (el && el.querySelector('.door-wgw-stop')) bad.push([key, id, 'offers a stop']); });
        document.querySelectorAll('[data-plate-card="vegan"] .door-plate-head, [data-plate-card="halal"] .door-plate-head').forEach((h) => { if (h.querySelector('.door-wgw-stop')) bad.push([key, 'vegan or halal offers a stop']); });
        Object.keys(DEF).forEach((k) => {
          const row = document.querySelector('.mc-kalt-row[data-kalt="' + k + '"]');
          const inp = document.getElementById('mc-kalt-' + k);
          const btns = [...document.querySelectorAll('#door-wgw-line-' + k + ' .door-wgw-stop')];
          const isMade = row && row.style.display !== 'none' && inp && inp.value.trim();
          // Re-pinned 2026-12-09 (breakfast rows b1a, plan B2): breakfast has no house plate, so its gluten-free row offers no action.
          const bfGf = k === 'gfAlt' && /breakfast/.test(key);
          if (isMade && bfGf) { if (btns.length) bad.push([key, k, 'breakfast gluten-free offers an action']); }
          else if (isMade) { made++; if (btns.length !== 1 || btns[0].textContent.trim() !== DEF[k]) bad.push([key, k, 'action', btns.map((b) => b.textContent)]); }
          else if (btns.length) bad.push([key, k, 'a stop on a plate not made']);
          const hidden = row && row.style.display === 'none';
          const add = document.querySelector('.door-add-plate[data-kalt="' + k + '"]');
          if (hidden !== !!add) bad.push([key, k, 'add button', hidden, !!add]);
          if (add) adds++;
        });
        const panel = document.getElementById('mc-menu-edit-panel');
        if (panel && panel.scrollWidth > panel.clientWidth + 2) over.push(key);
        closeMenuEdit(true);
      }
      return { bad, dirty, over, made, adds };
    }, MEALS);
    check(width + ': 1 every meal reads Who gets what; T4 action on every made plate and none on Regular, Vegan, Halal or anaphylactic; one add per plate not made', c.bad.length === 0 && c.made > 20 && c.adds > 100, { bad: c.bad.slice(0, 10), made: c.made, adds: c.adds });
    check(width + ': 1 opening a meal changes nothing and nothing runs past the edge', c.dirty.length === 0 && c.over.length === 0, { dirty: c.dirty, over: c.over });

    if (width === 2000) {
      // 2 the counts against the plating sheet.
      const t2 = await p.evaluate((MEALS) => {
        const bad = []; let compared = 0, added = 0;
        const LBL = { gfAlt: 'Gluten Free', diabeticAlt: 'Diabetic', noDairyAlt: 'No Dairy', noEggAlt: 'No Egg / Mustard', blandAlt: 'Bland', noProcessedAlt: 'No Processed Food', anaphAlt: 'Anaphylactic Alternative' };
        for (const [w, d, per] of MEALS) {
          openMenuEdit(w, d, per);
          const key = w + d + per;
          const s = __draftSeats();
          const m = DOOR_LAST_WGW;
          [['Regular', 'Regular'], ['Vegan / Vegetarian', 'Vegan / Vegetarian'], ['Halal', 'Halal']].forEach(([l]) => { compared++; if (m.counts[l] !== __on(s, l).length) bad.push([key, l, m.counts[l], __on(s, l).length]); });
          Object.keys(LBL).forEach((k) => { const r = m.rows[k]; if (r && r.made) { compared++; if (r.count !== __on(s, LBL[k]).length) bad.push([key, k, r.count, __on(s, LBL[k]).length]); } });
          const addKeys = [...document.querySelectorAll('.door-add-plate')].map((b) => b.getAttribute('data-kalt'));
          closeMenuEdit(true);
          for (const k of addKeys) {
            openMenuEdit(w, d, per);
            const btn = document.querySelector('.door-add-plate[data-kalt="' + k + '"]');
            const n = Number(((btn.querySelector('.door-add-plate-n') || {}).textContent || '').replace(/[()]/g, ''));
            btn.click();
            const inp = document.getElementById('mc-kalt-' + k);
            inp.value = 'QA plate'; inp.dispatchEvent(new Event('input', { bubbles: true }));
            added++;
            const got = __on(__draftSeats(), LBL[k]).length;
            if (n !== got) bad.push([key, k, 'add button', n, 'sheet', got]);
            closeMenuEdit(true);
          }
        }
        return { bad, compared, added };
      }, MEALS);
      console.log('  counts compared ' + t2.compared + ', add buttons tried ' + t2.added);
      check('2 every row count and every add button count equal the plating sheet seats', t2.bad.length === 0 && t2.compared > 300 && t2.added > 100, t2);

      // 3 rule 8 on every made plate of every meal; 4 both soft answers on every pork meal; 5 the cursor after Stop.
      const t3 = await p.evaluate((MEALS) => {
        const bad = []; let pressed = 0, porkMeals = 0, focusBad = [];
        const LBL = { soft: 'Soft Meals', gfAlt: 'Gluten Free', diabeticAlt: 'Diabetic', noDairyAlt: 'No Dairy', noEggAlt: 'No Egg / Mustard', blandAlt: 'Bland', noProcessedAlt: 'No Processed Food' };
        for (const [w, d, per] of MEALS) {
          openMenuEdit(w, d, per);
          const key = w + d + per;
          const madeKeys = Object.keys(LBL).filter((k) => DOOR_LAST_WGW.rows[k] && DOOR_LAST_WGW.rows[k].made && !(k === 'gfAlt' && per === 'breakfast'));   // re-pinned 2026-12-09 (b1a, B2): no breakfast house default
          const pork = !!(window.__DOOR_PLATE_SUMMARY__ && window.__DOOR_PLATE_SUMMARY__.mealFlags.hasPork);
          closeMenuEdit(true);
          for (const k of madeKeys) {
            openMenuEdit(w, d, per);
            const coh = __on(__draftSeats(), LBL[k]);
            const line = document.getElementById('door-wgw-line-' + k).textContent;
            const btn = document.querySelector('#door-wgw-line-' + k + ' .door-wgw-stop');
            btn.click(); pressed++;
            const after = __draftSeats();
            const want = __tally(coh, after);
            const keeps = coh.length && coh.every((r) => after[r] === LBL[k]);
            const ok = !coh.length ? /No resident gets it/.test(line) : (keeps && /keeps? this plate, made the house way/.test(line)) || line.indexOf('would then get: ' + want + '.') >= 0;
            if (!ok) bad.push([key, k, line, want]);
            if (['gfAlt', 'noEggAlt', 'noProcessedAlt'].includes(k) && coh.length && !keeps && !/would then get/.test(line)) bad.push([key, k, 'house default moved them']);
            if (k !== 'soft') {
              // Re-pinned 2026-12-09 (plate rows u4): a plate residents still need is a not-made row, its add button kept in the
              // page out of sight, so the cursor goes to that row head; a plate nobody needs is on the Not needed line, so the
              // cursor goes to its Make one anyway.
              const _ab = document.querySelector('.door-add-plate[data-kalt="' + k + '"]');
              const add = document.getElementById('door-nm-toggle-' + k) || (_ab && _ab.getClientRects().length ? _ab : document.querySelector('#mc-kalt-add .door-make-anyway'));
              const row = document.querySelector('.mc-kalt-row[data-kalt="' + k + '"]');
              // Re-pinned 2026-12-09 (plate rows u1): a row that stays (the gluten-free house plate) is folded, so the cursor
              // goes to its row head, not its box.
              const inRow = row && row.style.display !== 'none' && [document.getElementById('mc-kalt-' + k), document.getElementById('door-prow-toggle-' + k)].includes(document.activeElement);
              if (!(add && document.activeElement === add) && !inRow) focusBad.push([key, k, document.activeElement && (document.activeElement.className || document.activeElement.id)]);
            }
            closeMenuEdit(true);
          }
          if (pork && per !== 'breakfast') {
            porkMeals++;
            openMenuEdit(w, d, per);
            if (ALT_MEALS_NONE) setAltMealsNone(false);
            ALT_MEALS.forEach((a, i) => { if (a.text) updateAltMealText(i, ''); });
            updateSlotSummary();
            const r = DOOR_LAST_WGW.rows.soft;
            const cohNow = Object.keys(DOOR_LAST_WGW.now).filter(() => true);
            const line = document.getElementById('door-wgw-line-soft').textContent;
            const nowSeats = __draftSeats();
            // the residents a soft plate would serve, from the model, are checked where the sheet seats them now
            const until = r.until || [], to = r.to || [];
            const sumUntil = until.reduce((n, x) => n + x.count, 0);
            const seatedUntil = {}; until.forEach((x) => { seatedUntil[x.label] = x.count; });
            const nowTally = {}; // residents the soft plate would serve: the Soft Meals residents of the made variant
            if (r.would) {
              if (line.indexOf('Until it is named they get: ' + doorWgwWhere(until) + '.') < 0) bad.push([key, 'soft until line', line]);
              // the sheet now: every resident counted in "until" sits on that plate
              const labels = Object.keys(seatedUntil);
              labels.forEach((l) => { if (__on(nowSeats, l).length < seatedUntil[l]) bad.push([key, 'soft until vs sheet', l, seatedUntil[l], __on(nowSeats, l).length]); });
              const btn = [...document.querySelectorAll('#mc-alt-meals button')].find((b) => b.textContent.trim() === 'They can eat the regular plate');
              const before = nowSeats;
              btn.click();
              const after = __draftSeats();
              const movedTo = {};
              Object.keys(before).forEach((room) => { if (before[room] !== after[room]) movedTo[after[room]] = (movedTo[after[room]] || 0) + 1; });
              const toWant = {}; to.forEach((x) => { toWant[x.label] = x.count; });
              // every resident who moves goes where the sentence said; residents the sentence names on a plate they already had stay
              Object.keys(movedTo).forEach((l) => { if (!(toWant[l] >= movedTo[l])) bad.push([key, 'soft regular answer', movedTo, toWant]); });
              if (sumUntil !== to.reduce((n, x) => n + x.count, 0)) bad.push([key, 'soft cohort sizes', until, to]);
            }
            closeMenuEdit(true);
          }
        }
        return { bad, pressed, porkMeals, focusBad };
      }, MEALS);
      console.log('  plates stopped ' + t3.pressed + ', pork meals ' + t3.porkMeals);
      check('3 on every made plate the sentence names where the plating sheet seats its residents after the press; the house default keeps them', t3.bad.filter((b) => !/^soft/.test(b[1])).length === 0 && t3.pressed > 20, { bad: t3.bad.slice(0, 8), pressed: t3.pressed });
      check('4 on every pork meal both soft answers are where their sentences say', t3.bad.filter((b) => /^soft/.test(b[1])).length === 0 && t3.porkMeals > 3, { bad: t3.bad.filter((b) => /^soft/.test(b[1])).slice(0, 8), porkMeals: t3.porkMeals });
      check('5 after Stop the cursor is on that plate add button (or its box when residents still need the house plate)', t3.focusBad.length === 0, t3.focusBad.slice(0, 8));
      // 5b after an add the cursor is in the new box.
      const t5 = await p.evaluate(() => {
        openMenuEdit('3', 'THURSDAY', 'dinner');
        const btn = document.querySelector('.door-add-plate[data-kalt="diabeticAlt"]');
        if (!btn) return { err: 'no add button' };
        btn.click();
        const ok = document.activeElement === document.getElementById('mc-kalt-diabeticAlt');
        closeMenuEdit(true);
        return { ok };
      });
      check('5 after an add the cursor is in the new plate box', t5.ok, t5);
    }
    await p.close();
  }
  // 6 no resident list.
  const p = await boot(2000, false);
  const t6 = await p.evaluate(() => {
    openMenuEdit('3', 'THURSDAY', 'dinner');
    const out = { reg: document.getElementById('door-wgw-regular').textContent, nums: document.querySelectorAll('.door-add-plate-n').length,
      veg: (document.getElementById('door-plate-sum-vegan') || {}).textContent, dirty: doorMenuDraftIsDirty() };
    closeMenuEdit(true);
    return out;
  });
  check('6 with no resident list: counts not available, no numbers on the add buttons', /counts not available/.test(t6.reg) && /counts not available/.test(t6.veg) && t6.nums === 0 && !t6.dirty, t6);
  await p.close();
  const p8 = await boot(2000, true);
  const t8 = await p8.evaluate(() => {
    const m = doorWhoGetsWhatModel({ dayData: { lunch: 'Roast Chicken', lunch_flags: { hasChicken: true } }, period: 'lunch', menuEdit: null }, REGISTRY_LIST, anaphRooms);
    let meal = null;
    outer: for (const w of ['1', '2', '3', '4']) for (const d of ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY']) for (const per of ['lunch', 'dinner']) {
      openMenuEdit(w, d, per);
      if (document.querySelector('#door-wgw-line-diabeticAlt .door-wgw-stop')) { meal = w + d + per; break outer; }
      closeMenuEdit(true);
    }
    if (!meal) return { m, err: 'no diabetic plate' };
    const words = document.getElementById('mc-kalt-diabeticAlt').value;
    document.querySelector('#door-wgw-line-diabeticAlt .door-wgw-stop').click();
    const note = document.getElementById('door-wgw-note').textContent;
    document.querySelector('.door-add-plate[data-kalt="diabeticAlt"]').click();
    const after = document.getElementById('door-wgw-note').textContent;
    closeMenuEdit(true);
    return { made: m.halalMade, cert: m.halalCertified, meal, words, note, after };
  });
  await p8.close();
  check('8 review fold: a meat meal with no mark reads certified; the stop note names the words cleared and goes on add', t8.made === false && t8.cert === true && t8.note.indexOf(t8.words) >= 0 && /cleared/.test(t8.note) && t8.after === '', t8);
  check('7 no uncaught browser errors', errors.length === 0, errors.slice(0, 5));
} catch (e) {
  check('gate ran', false, String(e && e.stack || e));
} finally {
  await browser.close();
}
const failed = results.filter((r) => !r.pass);
console.log((results.length - failed.length) + '/' + results.length + ' passed');
process.exit(failed.length ? 1 : 0);
