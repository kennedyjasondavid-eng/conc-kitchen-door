// F6 of the HOUSE plate final-state plan (conc-kitchen-house docs/HOUSE_PLATE_FINAL_STATE_PLAN_2026-11-30.md, §5 F6, call
// C4 ruled Yes), DOOR half, in the real page at 1280 and 390 px: linking a main whose CODEX record lists servedWith offers
// each companion under the box ("Bolognese Sauce usually comes with Pasta. Add it to the plate?"); Add (a real click, so
// the inline-handler allowlist is exercised) puts it in the box of its role, typed, or linked when its recipe ID is on the
// list; Not this time leaves nothing; a meal already holding Pasta is offered nothing; opening any of the 84 published
// meals offers nothing and changes nothing. The published menu and overlay, network blocked, the shared Library from this
// computer copy (two made-up records carrying servedWith), no resident data. Authored red on main 01f5ccd.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
import { published } from '../helpers/published.mjs';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire(path.resolve('../conc-kitchen-expo/package.json'))('playwright'); }
const { chromium } = pw;
const source = path.resolve(process.env.DOOR_GATE_HTML || 'index.html');
const results = [], errors = [];
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (!pass ? ' ' + String(JSON.stringify(detail)).slice(0, 500) : '')); };
const menu = published('menu_current.json').menu;
const overlay = published('menu_overlay.json');
const library = { _meta: { version: 1, generated: '2026-11-30T00:00:00Z' }, recipes: [
  { recipeName: 'Bolognese Sauce', door: { recipeName: 'Bolognese Sauce', allergens: ['Beef', 'Nightshades (Tomato)'], category: 'sauce', stream: 'regular', recipeId: 'bolognese-sauce',
    servedWith: [{ name: 'Pasta', role: 'starch' }] } },
  { recipeName: 'Audit Donburi', door: { recipeName: 'Audit Donburi', allergens: ['Soy (Soy Sauce)'], category: 'protein', stream: 'regular', recipeId: 'audit-donburi',
    servedWith: [{ name: 'Rice', role: 'starch', recipeId: 'plain-rice' }] } },
] };
const browser = await chromium.launch();
async function boot(width) {
  const p = await browser.newPage({ viewport: { width, height: 900 } });
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('dialog', async (d) => { await d.accept(); });
  await p.route(/^https?:/, (r) => r.abort());
  await p.addInitScript(({ m, o, lib }) => {
    if (sessionStorage.getItem('_s')) return; sessionStorage.setItem('_s', '1');
    localStorage.setItem('concUploadedMenu', JSON.stringify(m)); localStorage.setItem('concMenuBase', JSON.stringify(o));
    localStorage.setItem('door_shared_library_cache', JSON.stringify(lib));
    localStorage.setItem('concAltFlagSweepV1', 'done'); localStorage.setItem('concOperatorName', 'QA');
    window.Chart = function () { return { destroy() {}, update() {} }; };
  }, { m: menu, o: overlay, lib: library });
  await p.goto(pathToFileURL(source).href);
  await p.waitForFunction(() => typeof openMenuEdit === 'function' && Array.isArray(DOOR_RECIPE_DATA) && DOOR_RECIPE_DATA.some(r => r.recipeName === 'Bolognese Sauce'), null, { timeout: 20000 });
  await p.evaluate(() => { showScreen('menu-config'); window.doorAsk = async () => true; window.publishAndSync = () => {}; });
  return p;
}
const clickIn = (p, sel, attrPart) => p.evaluate(({ sel, attrPart }) => {
  const b = [...document.querySelectorAll(sel)].find(x => (x.getAttribute('onclick') || '').includes(attrPart));
  if (!b) return false; b.click(); return true;
}, { sel, attrPart });
const DAYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
try {
  for (const width of [1280, 390]) {
    const p = await boot(width);
    const carried = await p.evaluate(() => { const r = DOOR_RECIPE_DATA.find(x => x.recipeName === 'Bolognese Sauce'); return r && r.servedWith; });
    check(width + ' the shared reader carries servedWith onto the recipe', JSON.stringify(carried) === JSON.stringify([{ name: 'Pasta', role: 'starch' }]), carried);
    // every published meal opens with no suggestion and no change; pick a meal with no starch and no Pasta for the link
    const census = await p.evaluate((DAYS) => {
      const bad = [], before = JSON.stringify(getMenuData()); let target = null, n = 0;
      for (const w of [1, 2, 3, 4]) for (const d of DAYS) for (const per of ['breakfast', 'lunch', 'dinner']) {
        openMenuEdit(w, d, per); n++;
        const asks = document.querySelectorAll('.served-with-ask').length;
        if (asks || doorMenuDraftIsDirty()) bad.push(w + d + per + ':' + asks);
        if (!target && per === 'dinner' && MEAL_SLOT_STATE.main && !MEAL_SLOT_STATE.starch && doorServedWithMissing([{ name: 'Pasta' }], MEAL_SLOT_STATE).length === 1) target = [w, d, per];
        closeMenuEdit(true);
      }
      return { n, bad, same: JSON.stringify(getMenuData()) === before, target };
    }, DAYS);
    check(width + ' all 84 published meals open with no suggestion and nothing changed', census.n === 84 && !census.bad.length && census.same, census);
    const [w, d, per] = census.target || [];
    check(width + ' a meal with no starch and no Pasta is found for the link', !!census.target, census.target);
    // link Bolognese Sauce in the main box: the suggestion shows, nothing added
    await p.evaluate(({ w, d, per }) => { openMenuEdit(w, d, per); slotSelect('main', 'Bolognese Sauce'); }, { w, d, per });
    const shown = await p.evaluate(() => ({ lines: [...document.querySelectorAll('.served-with-ask')].map(x => x.getAttribute('data-served-with') + ':' + x.innerText.split('\n')[0]), starch: MEAL_SLOT_STATE.starch }));
    check(width + ' linking Bolognese Sauce offers Pasta under the main box, and adds nothing by itself',
      shown.lines.length === 1 && shown.lines[0] === 'main:Bolognese Sauce usually comes with Pasta. Add it to the plate?' && shown.starch === null, shown);
    // Not this time
    const sigBefore = await p.evaluate(() => doorMenuDraftSignature());
    const s1 = await clickIn(p, '.served-with-skip', 'doorServedWithSkip');
    const skipped = await p.evaluate(() => ({ lines: document.querySelectorAll('.served-with-ask').length, starch: MEAL_SLOT_STATE.starch, plate: doorIdsFor(MEAL_SLOT_STATE, ['platextras']).map(k => MEAL_SLOT_STATE[k] && _slotText(MEAL_SLOT_STATE[k])), sig: doorMenuDraftSignature() }));
    check(width + ' Not this time (a real click) leaves nothing on the plate', s1 && skipped.lines === 0 && skipped.starch === null && !skipped.plate.some(Boolean) && skipped.sig === sigBefore, skipped);
    // a fresh open, link again, Add
    await p.evaluate(({ w, d, per }) => { closeMenuEdit(true); openMenuEdit(w, d, per); slotSelect('main', 'Bolognese Sauce'); }, { w, d, per });
    const a1 = await clickIn(p, '.served-with-add', 'doorServedWithAdd');
    const added = await p.evaluate(() => ({ starch: MEAL_SLOT_STATE.starch, lines: document.querySelectorAll('.served-with-ask').length }));
    check(width + ' Add (a real click) puts Pasta in the starch box, typed (no recipe ID)', a1 && added.starch && added.starch.manual === 'Pasta' && !added.starch.recipeName && added.lines === 0, added);
    // linked by recipe ID
    await p.evaluate(({ w, d, per }) => { closeMenuEdit(true); openMenuEdit(w, d, per); slotSelect('main', 'Audit Donburi'); }, { w, d, per });
    const a2 = await clickIn(p, '.served-with-add', 'doorServedWithAdd');
    const linked = await p.evaluate(() => MEAL_SLOT_STATE.starch);
    check(width + ' Add links a companion whose recipe ID is on the list (Rice → Plain Rice)', a2 && linked && linked.recipeName === 'Plain Rice' && linked.recipeId === 'plain-rice', linked);
    // a meal already holding Pasta (Wk3 SUN dinner): nothing offered
    const pasta = await p.evaluate(() => { closeMenuEdit(true); openMenuEdit(3, 'SUNDAY', 'dinner'); const had = doorServedWithMissing([{ name: 'Pasta' }], MEAL_SLOT_STATE).length === 0; slotSelect('main', 'Bolognese Sauce');
      return { had, lines: document.querySelectorAll('.served-with-ask').length, linked: MEAL_SLOT_STATE.main && MEAL_SLOT_STATE.main.recipeName }; });
    check(width + ' a meal already holding Pasta is offered nothing', pasta.had && pasta.linked === 'Bolognese Sauce' && pasta.lines === 0, pasta);
    await p.evaluate(() => closeMenuEdit(true));
    await p.close();
  }
  check('no uncaught browser errors', errors.length === 0, errors);
} finally { await browser.close(); }
const failed = results.filter((r) => !r.pass).length;
console.log((results.length - failed) + '/' + results.length + ' passed');
if (failed) process.exit(1);
