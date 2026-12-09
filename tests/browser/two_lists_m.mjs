// tests/browser/two_lists_m.mjs — 2026-12-07. The meal editor as two lists, slice m: words and duplicates
// (docs/DOOR_MEAL_PANEL_TWO_LISTS_PLAN_2026-12-07.md §5 m; Jason, 2026-12-07: "Follow leans, put a plan together").
// No behaviour change. Checks, at 2000 px (side panel), 820 px (tablet), 390 px and 320 px (phones), on the frozen
// publication with made-up residents:
//   1 on every published meal, the panel (hidden parts included) holds none of the old words and the new ones are drawn:
//     Show all details, Meal marks, Who gets what, Side, Vegetable, + Part of the dish (not on the menu); "Regular plate
//     contains" is written once (the footer); each plate in Who gets which plate shows one count; opening changes nothing;
//   2 a linked dish reads "Name on the menu (recipe: …)"; the soft and plain row reads Needs a plate, and
//     They can eat the regular plate turns it into They eat the regular plate;
//   3 the soft question at Save answers "They can eat the regular plate", never "None needed" (source);
//   4 no uncaught browser errors.
// Nothing sent; no network.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
import { published } from '../helpers/published.mjs';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire(path.resolve('../conc-kitchen-expo/package.json'))('playwright'); }
const { chromium } = pw;
const source = path.resolve(process.env.DOOR_GATE_HTML || 'index.html');
const results = [], errors = [];
const check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (!pass && detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 900) : '')); };
const menu = published('menu_current.json').menu;
const TAGS = [['Halal'], ['Vegan'], ['Soft Meals'], ['GF'], ['Diabetic'], ['No Dairy'], ['Halal', 'Soft Meals'], ['No Eggs'], []];
const RES = TAGS.map((tags, i) => ({ room: 'R' + String(500 + i), tags, rawRestriction: tags.join(', ') }));
const OLD = ['Show every box', 'Every box', 'Side (starch)', 'Vegetable side', 'Shown on menu as', 'On the plate, not in the name',
  'The whole meal', 'Other plates the kitchen makes', 'None needed', 'No soft or plain plate needed', 'Also on the plate',
  'Soft / plain alternatives', 'no soft plate needed'];
const hasOld = (text) => OLD.filter((o) => text.toLowerCase().includes(o.toLowerCase()));
const browser = await chromium.launch();
async function boot(width) {
  const p = await browser.newPage({ viewport: { width, height: 900 } });
  p.on('pageerror', (e) => errors.push(width + ': ' + e.message));
  p.on('dialog', async (x) => { await x.accept(); });
  await p.route(/^https?:/, (r) => r.abort());
  await p.addInitScript((m) => { localStorage.setItem('concUploadedMenu', JSON.stringify(m)); localStorage.setItem('concMenuBase', '{}'); localStorage.setItem('concAltFlagSweepV1', 'done'); window.Chart = function () { return { destroy() {}, update() {} }; }; }, menu);
  await p.goto(pathToFileURL(source).href);
  await p.waitForFunction(() => typeof openMenuEdit === 'function');
  await p.evaluate((res) => { REGISTRY_LIST.length = 0; res.forEach((x) => REGISTRY_LIST.push(x)); showScreen('menu-config'); }, RES);
  await p.waitForTimeout(400);
  return p;
}
const DAYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];

try {
  for (const width of [2000, 820, 390, 320]) {
    const p = await boot(width);
    const census = await p.evaluate(({ DAYS, OLD }) => {
      const bad = []; let meals = 0;
      const panel = () => document.getElementById('mc-menu-edit-panel');
      for (const w of [1, 2, 3, 4]) for (const d of DAYS) for (const per of ['breakfast', 'lunch', 'dinner']) {
        if (mcMenuEditKey) { _doorMenuDraftBaseline = null; closeMenuEdit(true); }
        openMenuEdit(w, d, per); meals++;
        const key = w + '-' + d + '-' + per;
        if (doorMenuDraftIsDirty()) bad.push([key, 'dirty on open']);
        const sw = document.getElementById('mc-show-every-box');
        if (!sw || !/Show all details/.test(sw.textContent) || !/All details/.test(sw.textContent)) bad.push([key, 'switch words', sw && sw.textContent]);
        const all = panel().textContent;
        OLD.forEach((o) => { if (all.toLowerCase().includes(o.toLowerCase())) bad.push([key, 'old words', o]); });
        if (!/Meal marks/.test(document.getElementById('mc-whole-meal-line').textContent)) bad.push([key, 'Meal marks']);
        const kt = document.getElementById('mc-kitchen-alts-title') || [...panel().querySelectorAll('*')].find((e) => e.children.length === 0 && e.textContent.trim() === 'Who gets what');
        if (per !== 'breakfast' && !kt) bad.push([key, 'Who gets what']);
        const regular = (panel().innerText.match(/Regular plate contains/g) || []).length;   // what shows, hidden lines aside
        const footerHas = /^Regular plate contains: /.test(document.getElementById('mc-footer-summary').textContent);
        if (regular !== (footerHas ? 1 : 0)) bad.push([key, 'Regular plate contains', regular]);
        const prev = document.getElementById('mc-menu-edit-preview');
        [...prev.children].filter((r) => r.style && r.style.display === 'flex').forEach((r) => {
          const nums = (r.textContent.match(/\d+|—/g) || []);
          if (nums.length !== 1) bad.push([key, 'counts in a preview row', r.textContent]);
        });
        if (MEAL_SLOT_STATE.starch || MEAL_SLOT_STATE.vegside) {
          const labels = [...panel().querySelectorAll('[data-slot]')].map((c) => c.getAttribute('data-slot') + ':' + c.textContent.slice(0, 60));
          if (MEAL_SLOT_STATE.starch && !labels.some((l) => /^starch:\s*Side/.test(l))) bad.push([key, 'Side label']);
          if (MEAL_SLOT_STATE.vegside && !labels.some((l) => /^vegside:\s*Vegetable/.test(l))) bad.push([key, 'Vegetable label']);
        }
      }
      return { bad, meals };
    }, { DAYS, OLD });
    check(width + ' 1 every published meal: no old words, the new words, one "Regular plate contains", one count per plate, nothing changed (' + census.meals + ' meals)',
      census.bad.length === 0 && census.meals === 84, census.bad.slice(0, 8));

    if (width === 2000 || width === 390) {
      const two = await p.evaluate((DAYS) => {
        const out = {};
        const reopen = (w, d, per) => { if (mcMenuEditKey) { _doorMenuDraftBaseline = null; closeMenuEdit(true); } openMenuEdit(w, d, per); };
        // a linked dish shows Name on the menu with no recipe bracket
        for (const w of [1, 2, 3, 4]) for (const d of DAYS) for (const per of ['lunch', 'dinner']) {
          if (out.name) break;
          reopen(w, d, per);
          const id = Object.keys(MEAL_SLOT_STATE).find((k) => MEAL_SLOT_STATE[k] && MEAL_SLOT_STATE[k].recipeName && document.getElementById('slot-showas-' + k));
          if (!id) continue;
          const lab = document.querySelector('label[for="slot-showas-' + id + '"]');
          out.name = lab ? lab.textContent.trim() : null;
        }
        // the soft and plain row: Needs a plate, then They can eat the regular plate. Re-pinned 2026-12-09 (plate rows u1):
        // the Needs a plate badge is the row chip ("Needs a plate: the sheet asks the supervisor").
        for (const w of [1, 2, 3, 4]) for (const d of DAYS) for (const per of ['lunch', 'dinner']) {
          if (out.soft) break;
          reopen(w, d, per);
          const req = document.querySelector('#mc-alt-meals [data-door-warn="alt-required"]');
          if (!req) continue;
          const btn = [...document.querySelectorAll('#mc-alt-meals button')].find((b) => b.textContent.trim() === 'They can eat the regular plate');
          out.soft = { req: req.textContent.trim(), button: !!btn };
          if (btn) { btn.click(); out.soft.after = document.getElementById('mc-alt-meals').textContent; out.soft.dirty = doorMenuDraftIsDirty(); }
        }
        // review fold P2-2, P2-3: a change to the vegan main only; What changes in the new words, and the regular plate
        // contents still in sight once the footer turns into gains and losses
        for (const w of [1, 2, 3, 4]) for (const d of DAYS) for (const per of ['lunch', 'dinner']) {
          if (out.vegan) break;
          reopen(w, d, per);
          const st = MEAL_SLOT_STATE.veganalt;
          if (!st || !(st.recipeName || st.manual) || (st.flags || {}).hasSesame) continue;
          slotToggleFlag('veganalt', 'hasSesame'); updateSlotSummary();
          const foot = document.getElementById('mc-footer-summary').textContent;
          const reg = document.querySelector('#mc-menu-edit-panel .door-sum-regular');
          out.vegan = { key: w + d + per, foot, regShown: !!reg && !reg.hidden && /Regular plate contains/.test(reg.textContent),
            regCount: (document.getElementById('mc-menu-edit-panel').innerText.match(/Regular plate contains/g) || []).length,
            changes: (document.getElementById('mc-what-changes') || {}).textContent || '' };
        }
        if (mcMenuEditKey) { _doorMenuDraftBaseline = null; closeMenuEdit(true); }
        return out;
      }, DAYS);
      check(width + ' 2a a linked dish reads "Name on the menu" and names its recipe', /^Name on the menu \(recipe: “.+”\)$/.test(two.name || ''), two.name);
      check(width + ' 2b the soft and plain row reads Needs a plate; They can eat the regular plate turns it into They eat the regular plate',
        two.soft && /^Needs a plate/.test(two.soft.req) && !hasOld(two.soft.after).length && two.soft.button && /They eat the regular plate/.test(two.soft.after) && /Add a plate instead/.test(two.soft.after) && two.soft.dirty === true, two.soft);
      check(width + ' 2c a vegan-only change: the footer names the vegan plate, the regular plate line shows once, What changes has no old words',
        two.vegan && /Vegan plate gains/.test(two.vegan.foot) && !/Regular plate contains/.test(two.vegan.foot) && two.vegan.regShown && two.vegan.regCount === 1 && !hasOld(two.vegan.changes).length && two.vegan.changes.length > 0, two.vegan);
    }
    await p.close();
  }
  const html = fs.readFileSync(source, 'utf8');
  const ask = html.slice(html.indexOf('function doorPlateItemSaveQuestion'), html.indexOf('function doorPlateItemSaveQuestion') + 2500);
  const changes = html.slice(html.indexOf('if (m.softNone)'), html.indexOf('if (m.softNone)') + 300);
  check('3b the plate-item question at Save and the soft line in What changes use the new words',
    ask.length > 100 && !hasOld(ask).length && /Part of the dish \(not on the menu\)/.test(ask) && changes.length > 100 && !hasOld(changes).length, [hasOld(ask), hasOld(changes)]);
  const fn = html.slice(html.indexOf('_alts = buildAltMeals();'), html.indexOf('_alts = buildAltMeals();') + 2200);
  check('3 the soft question at Save answers "They can eat the regular plate", never "None needed"',
    (fn.match(/goLabel: 'They can eat the regular plate'/g) || []).length === 2 && !/None needed/.test(fn), fn.slice(0, 300));
} catch (e) {
  check('the gate ran', false, String(e && e.stack || e));
} finally {
  await browser.close();
}
check('4 no uncaught browser errors', errors.length === 0, errors.slice(0, 5));
const failed = results.filter((r) => !r.pass);
console.log((results.length - failed.length) + '/' + results.length + ' passed');
process.exit(failed.length ? 1 : 0);
