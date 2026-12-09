// tests/browser/plate_rows_b1a.mjs — 2026-12-09. Breakfast rows, slice b1a: breakfast safety
// (docs/DOOR_MEAL_PANEL_BREAKFAST_ROWS_PLAN_2026-12-09.md section 5; Jason, 2026-12-09: "Follow leans on all nine").
// On the frozen publication with its residents plus one made-up resident anaphylactic to eggs, on every breakfast:
//   1 a contained anaphylactic resident with no separate meal named shows the anaphylactic row, red, with its warning
//     drawn (B8);
//   2 no gluten-free "Use the house default" at breakfast, and pressing it would do nothing (B2);
//   3 no chip is green unless the breakfast sheet prints a CONTAINS line for that plate (B6);
//   4 the soft chip follows the sheet: red where the sheet prints the supervisor prompt, grey "Halal plate, noted soft" on a
//     pork breakfast with no soft plate (B3);
//   5 the halal card says what the sheet prints, and a halal plate whose words name pork is a red warning (B7);
//   6 opening a breakfast changes nothing;
// review fold (2026-12-09): on a pork meal Save does not ask for a soft plate, and the soft question's outcome line says
// the halal plate; at breakfast with no resident list an empty gluten-free box asks for a look;
// then: a breakfast with gluten-free residents and its box emptied is red, "Not named: sheet not ready" (B2); at lunch a
// pork meal with no soft plate does not ask for one (B3), and the gluten-free house default is still offered; no
// uncaught browser errors. Nothing sent; no network.
import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
import { published } from '../helpers/published.mjs';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire(path.resolve('../conc-kitchen-expo/package.json'))('playwright'); }
const { chromium } = pw;
const source = path.resolve(process.env.DOOR_GATE_HTML || 'index.html');
const results = [], errors = [];
const check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (!pass && detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 1500) : '')); };
const menu = published('menu_current.json').menu, overlay = published('menu_overlay.json'), state = published('door_state.json');
const browser = await chromium.launch();
async function boot(width) {
  const p = await browser.newPage({ viewport: { width, height: 900 } });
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
  await p.evaluate(({ res, rooms }) => {
    window.publishAndSync = function () {}; window.doorAsk = async () => true;
    REGISTRY_LIST.length = 0; res.forEach((r) => REGISTRY_LIST.push(r));
    REGISTRY_LIST.push({ room: 'B900', tags: ['No Eggs'], rawRestriction: 'No Eggs', section: '', isAnaph: true, anaphTags: ['noEggs'] });
    anaphRooms = (rooms || []).concat(['B900']);
    showScreen('menu-config');
  }, { res: state.residents, rooms: state.anaphRooms });
  await p.waitForTimeout(300);
  return p;
}
const DAYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
try {
  const q = await boot(1280);
  const r = await q.evaluate((DAYS) => {
    const out = { bad: [], anaph: 0, pork: 0, porkWords: 0, softRed: 0, meals: 0 };
    const vis = (e) => !!(e && e.getClientRects().length);
    const PLATE_SECTION = { gfAlt: 'gf', soft: 'soft', diabeticAlt: 'diabetic', noDairyAlt: 'no_dairy', noEggAlt: 'no_egg', blandAlt: 'bland', noProcessedAlt: 'no_processed' };
    for (const w of ['1', '2', '3', '4']) for (const d of DAYS) {
      const key = w + d.slice(0, 3);
      openMenuEdit(w, d, 'breakfast'); updateSlotSummary();
      out.meals++;
      if (typeof doorMenuDraftIsDirty === 'function' && doorMenuDraftIsDirty()) out.bad.push(key + ' dirty on open');
      const pd = computePlatingData('breakfast', w, d);
      const secs = {}; pd.sections.forEach((s) => { if (s.residents.length) secs[s.rule.key] = s; });
      const pwn = doorPlateWarnings();
      // 1 the anaphylactic row (B8)
      const m = DOOR_LAST_WGW, anRow = document.querySelector('.mc-kalt-row[data-kalt="anaphAlt"]');
      const named = String((document.getElementById('mc-kalt-anaphAlt') || {}).value || '').trim();
      if (m && m.rows.anaphAlt && m.rows.anaphAlt.count > 0 && !named) {
        out.anaph++;
        const st = doorProwStatus('anaphAlt', pwn);
        if (!anRow || anRow.style.display === 'none') out.bad.push(key + ' anaph row hidden');
        if (st.level !== 'red') out.bad.push(key + ' anaph chip ' + st.text);
        if (!vis(document.querySelector('#door-alt-feedback-anaphAlt [data-door-warn="anaph-missing"]'))) out.bad.push(key + ' anaph warning not drawn');
        if (!pwn.other.some((x) => x.kind === 'anaph-missing' && x.level === 'danger')) out.bad.push(key + ' anaph not collected');
      }
      // 2 no gluten-free house default at breakfast (B2)
      if (document.querySelector('.door-wgw-stop[data-kalt="gfAlt"]')) out.bad.push(key + ' gf default offered');
      const gfBox = document.getElementById('mc-kalt-gfAlt'), gfWas = gfBox && gfBox.value;
      doorStopPlate('gfAlt');
      if (gfBox && gfBox.value !== gfWas) { out.bad.push(key + ' gf default emptied the box'); gfBox.value = gfWas; updateSlotSummary(); }
      // 3 no false green (B6)
      Object.keys(PLATE_SECTION).forEach((k) => {
        const st = doorProwStatus(k, pwn);
        if (st.level !== 'green') return;
        const s = secs[PLATE_SECTION[k]];
        if (!s || !doorSectionAllergenStr(s, pd)) out.bad.push(key + ' ' + k + ' green with no CONTAINS');
      });
      // 4 soft from the sheet (B3)
      const softSt = doorProwStatus('soft', pwn);
      const prompt = secs.soft && /Supervisor/.test(getAltMeal('soft', pd.ctx));
      const anyText = ALT_MEALS.some((a) => a && String(a.text || '').trim());
      if (prompt && softSt.level !== 'red') out.bad.push(key + ' soft prompt but chip ' + softSt.text);
      if (pd.mealFlags.hasPork) {
        out.pork++;
        if (softSt.level === 'red') out.bad.push(key + ' pork breakfast soft red');
        if (!anyText && !ALT_MEALS_NONE && softSt.text !== 'Halal plate, noted soft') out.bad.push(key + ' pork soft chip ' + softSt.text);
      }
      if (softSt.level === 'red') out.softRed++;
      // 5 the halal card (B7)
      if (secs.halal) {
        const words = getAltMeal('halal_alt', pd.ctx);
        const card = doorWgwCardWords('halal');
        if (card.indexOf(words) < 0) out.bad.push(key + ' halal card "' + card + '" not "' + words + '"');
        const pork = /\b(pork|ham|bacon|pepperoni|prosciutto|chorizo|pancetta)\b/i.test(words.replace(/^halal\s+/i, '').replace(/turkey bacon/ig, ''));
        if (pork) {
          out.porkWords++;
          if (!vis(document.querySelector('[data-door-warn="halal-pork"]'))) out.bad.push(key + ' halal pork words not red');
          if (!pwn.halal.some((x) => x.kind === 'halal-pork' && x.level === 'danger')) out.bad.push(key + ' halal pork not collected');
        }
      }
      closeMenuEdit();
    }
    // GF emptied at a breakfast with gluten-free residents (B2)
    openMenuEdit('1', 'MONDAY', 'breakfast'); updateSlotSummary();
    const box = document.getElementById('mc-kalt-gfAlt'); box.value = ''; doorAltPlateTyped('gfAlt'); updateSlotSummary();
    const gst = doorProwStatus('gfAlt');
    out.gfEmpty = { chip: gst.text + '/' + gst.level, row: document.querySelector('.mc-kalt-row[data-kalt="gfAlt"]').style.display,
      drawn: vis(document.querySelector('#door-alt-feedback-gfAlt [data-door-warn="gf-missing"]')), words: doorProwGetsWords('gfAlt') };
    out.gfEmptyDirty = doorMenuDraftIsDirty();
    closeMenuEdit();
    return out;
  }, DAYS);
  check('1-6 on every breakfast: anaphylactic row red, no gluten-free default, no false green, soft and halal from the sheet, nothing changed on open', !r.bad.length, r.bad);
  check('1 the anaphylactic case occurs (an egg-anaphylactic resident is contained on some breakfasts)', r.anaph >= 10, r.anaph);
  check('4 pork breakfasts are covered', r.pork >= 8, r.pork);
  check('4 a breakfast with no soft plate on a non-pork day still asks for one', r.softRed >= 10, r.softRed);
  check('5 a halal plate whose words name pork is found (Friday ham)', r.porkWords >= 1, r.porkWords);
  check('2 a breakfast gluten-free box emptied with residents reads red, not ready, with no house plate', r.gfEmpty.chip === 'Not named: sheet not ready/red' && r.gfEmpty.row !== 'none' && r.gfEmpty.drawn && /no breakfast house plate/.test(r.gfEmpty.words), r.gfEmpty);
  // Lunch and dinner: a pork meal with no soft plate seats soft residents on the halal plate (computeSections), so its
  // soft row asks for nothing; the gluten-free house default is still offered where a gluten-free plate is named.
  const L = await q.evaluate((DAYS) => {
    const bad = []; let porkNoSoft = 0, gfDefault = 0;
    for (const w of ['1', '2', '3', '4']) for (const d of DAYS) for (const per of ['lunch', 'dinner']) {
      openMenuEdit(w, d, per); updateSlotSummary();
      const pd = computePlatingData(per, w, d);
      const anyText = ALT_MEALS.some((a) => a && String(a.text || '').trim());
      if (pd.mealFlags.hasPork && !anyText && !ALT_MEALS_NONE) { porkNoSoft++; if (DOOR_ALT_REQUIRED || doorProwStatus('soft').level === 'red') bad.push(w + d + per + ' pork soft red'); }
      if (String(document.getElementById('mc-kalt-gfAlt').value || '').trim() && document.querySelector('.door-wgw-stop[data-kalt="gfAlt"]')) gfDefault++;
      closeMenuEdit();
    }
    return { bad, porkNoSoft, gfDefault };
  }, DAYS);
  check('lunch and dinner: a pork meal with no soft plate does not ask for one', !L.bad.length, L);
  check('lunch and dinner: the gluten-free house default is still offered', L.gfDefault > 0, L);
  // Review fold P2-1, P2-2: on a pork meal with no soft plate Save asks no soft question (its quick answer would seat soft
  // residents on the pork plate) and the soft outcome line names the halal plate; a non-pork meal still asks.
  const F = await q.evaluate(async () => {
    const asked = [];
    window.doorAsk = async (o) => { asked.push(String((o && o.title) || '')); return false; };
    const saved = REGISTRY_LIST.slice(); REGISTRY_LIST.length = 0;   // with no list the soft question is always asked
    const ask = async (w, d, per) => { asked.length = 0; openMenuEdit(w, d, per); updateSlotSummary(); const outcome = doorProwOutcome('soft', null);
      const g = document.getElementById('mc-kalt-gfAlt'); g.value = (g.value || 'Plain rice') + ' (test)'; doorAltPlateTyped('gfAlt'); updateSlotSummary();   // a real change, so Save asks its questions
      await saveMenuEdit(); const soft = asked.filter((t) => /soft/i.test(t)); closeMenuEdit(); return { soft, outcome }; };
    const pork = await ask('1', 'TUESDAY', 'dinner'), plain = await ask('1', 'MONDAY', 'breakfast');
    // P3-1: a breakfast with no list and its gluten-free box emptied: shown, with an amber look line.
    openMenuEdit('1', 'MONDAY', 'breakfast'); updateSlotSummary();
    const box = document.getElementById('mc-kalt-gfAlt'); box.value = ''; doorAltPlateTyped('gfAlt'); updateSlotSummary();
    const nl = { row: document.querySelector('.mc-kalt-row[data-kalt="gfAlt"]').style.display, line: !!document.querySelector('#door-alt-feedback-gfAlt [data-door-warn="nolist-gf"]'),
      collected: doorPlateWarnings().other.some((x) => x.kind === 'nolist-gf') };
    closeMenuEdit();
    saved.forEach((r) => REGISTRY_LIST.push(r)); window.doorAsk = async () => true;
    return { pork, plain, nl };
  });
  check('review fold P2-1: Save asks no soft question on a pork meal with no soft plate, and still asks on a non-pork one', F.pork.soft.length === 0 && F.plain.soft.length > 0, F);
  check('review fold P2-2: the soft outcome line on a pork meal names the halal plate', /halal plate/.test(F.pork.outcome) && !/halal plate/.test(F.plain.outcome), F);
  check('review fold P3-1: at breakfast with no list an empty gluten-free box is shown with an amber look line', F.nl.row !== 'none' && F.nl.line && F.nl.collected, F.nl);
  check('no uncaught browser errors', errors.length === 0, errors);
} finally { await browser.close(); }
const failed = results.filter((x) => !x.pass).length;
console.log(`\nplate_rows_b1a: ${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
