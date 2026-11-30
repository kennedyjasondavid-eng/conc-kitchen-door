// Meal marks are kept (2026-11-30). Found linking Wk1 THU dinner's main to Roast Chicken Legs (#321): Save took the meal's
// Halal-certified meat mark off and asked nothing (the box took the recipe ticks, which hold no marks, and the editor grid
// unticked the mark with it). A halal-certified mark dropped on a meat meal opens a halal plate with no halal dish named.
// Now a meal mark (Halal-certified meat, Spicy, Carb-swap, Processed Meat) stays when a box is linked or relinked; one a
// person unticks is asked about at Save, keep being the default. In the real page; made-up meal, network blocked.
import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire(path.resolve('../conc-kitchen-expo/package.json'))('playwright'); }
const { chromium } = pw;
const source = path.resolve(process.env.DOOR_GATE_HTML || 'index.html');
const results = [], errors = [];
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (!pass ? ' ' + JSON.stringify(detail).slice(0, 900) : '')); };
const MARKS = { halalCertifiedMeat: true, isSpicy: true, isCarb: true, hasProcessedMeat: true };
const DAY = {
  dinner: 'Spiced Roast Chicken Legs, Couscous', dinner_sides: 'Couscous', dinner_mainItem: 'Spiced Roast Chicken Legs',
  dinner_veg: 'Vegan Stew, Couscous', dinner_flags: { hasChicken: true, hasGluten: true, ...MARKS },
  dinner_slots: { main: { manual: 'Spiced Roast Chicken Legs', flags: { hasChicken: true, ...MARKS }, declared: true },
    starch: { manual: 'Couscous', flags: { hasGluten: true }, declared: true }, veganalt: { manual: 'Vegan Stew', flags: {}, declared: true } },
};
const browser = await chromium.launch();
try {
  for (const width of [1280, 390]) {
    const p = await browser.newPage({ viewport: { width, height: 900 } });
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('dialog', async (d) => { await d.accept(); });
    await p.route(/^https?:/, (r) => r.abort());
    await p.addInitScript((day) => {
      if (sessionStorage.getItem('_s')) return; sessionStorage.setItem('_s', '1');
      localStorage.setItem('concOperatorName', 'QA');
      localStorage.setItem('concMenuBase', JSON.stringify({ _meta: { standardCutover: 1783971058450 }, '1': { THURSDAY: day } }));
      window.Chart = function () { return { destroy() {}, update() {} }; };
    }, DAY);
    await p.goto(pathToFileURL(source).href);
    await p.waitForFunction(() => typeof openMenuEdit === 'function' && typeof isHubLoaded === 'function');
    const r = await p.evaluate(async (day) => {
      const asked = []; let answer = true;
      window.doorAsk = async (q) => { asked.push(q); return typeof answer === 'function' ? answer(q) : answer; };
      window.publishAndSync = () => {}; window.showToast = () => {};
      window.__halal = 0; window.__halalAnswer = '_halal-yes';
      new MutationObserver(() => { const y = document.getElementById('_halal-yes'); if (y) { window.__halal++; document.getElementById(window.__halalAnswer).click(); } }).observe(document.body, { childList: true, subtree: true });
      DOOR_RECIPE_DATA.push({ recipeName: 'Roast Chicken Legs', recipeId: 'roast-chicken-legs-mk', category: 'Main', stream: 'regular', allergens: [] },
        { recipeName: 'Herb Chicken Thighs', recipeId: 'herb-chicken-thighs-mk', category: 'Main', stream: 'regular', allergens: [] },
        { recipeName: 'Chicken Curry', recipeId: 'chicken-curry-mk', category: 'Main', stream: 'regular', allergens: [] },
        { recipeName: 'Veggie Lentil Loaf', recipeId: 'veggie-lentil-loaf-mk', category: 'Main', stream: 'regular', allergens: ['Beans'] });
      const reset = (bare) => {
        const d = JSON.parse(JSON.stringify(day));
        if (bare) d.dinner_slots.main.flags = { hasChicken: true };   // the marks on the meal only, as a meal saved since A3a holds them
        const o = loadMenuBaseOverlay(); o['1'] = { THURSDAY: d }; localStorage.setItem('concMenuBase', JSON.stringify(o));
      };
      const flags = () => { const f = getMenuData()['1'].THURSDAY.dinner_flags || {}; return { halalCertifiedMeat: !!f.halalCertifiedMeat, isSpicy: !!f.isSpicy, isCarb: !!f.isCarb, hasProcessedMeat: !!f.hasProcessedMeat }; };
      const grid = k => !!(document.getElementById('mc-edit-flag-' + k) || {}).checked;
      const save = () => Promise.race([saveMenuEdit(), new Promise((res) => setTimeout(() => res('timeout'), 4000))]);
      const titles = () => asked.map(q => q.title);
      const out = {};
      // 1. link the main to a recipe with no marks: every mark stays on the grid and on the saved meal
      reset(); openMenuEdit(1, 'THURSDAY', 'dinner');
      slotSelect('main', 'Roast Chicken Legs');
      out.grid1 = ['halalCertifiedMeat', 'isSpicy', 'isCarb', 'hasProcessedMeat'].map(grid);
      asked.length = 0; answer = true;
      out.saved1 = await save(); out.f1 = flags(); out.asked1 = titles(); if (mcMenuEditKey) closeMenuEdit(true);
      // 2. relink to another recipe of the same dish: still kept
      reset(); openMenuEdit(1, 'THURSDAY', 'dinner');
      slotSelect('main', 'Roast Chicken Legs'); slotSelect('main', 'Herb Chicken Thighs');
      asked.length = 0; answer = true;
      out.saved2 = await save(); out.f2 = flags(); out.halal2 = window.__halal; if (mcMenuEditKey) closeMenuEdit(true);
      // 3. a person unticks the marks: Save asks, Keep them is the default, and keeping keeps them
      reset(true); openMenuEdit(1, 'THURSDAY', 'dinner');
      ['halalCertifiedMeat', 'isSpicy', 'isCarb', 'hasProcessedMeat'].forEach(k => { const cb = document.getElementById('mc-edit-flag-' + k); if (cb) { cb.checked = false; cb.dispatchEvent(new Event('change', { bubbles: true })); } });
      asked.length = 0; answer = true;
      out.saved3 = await save(); out.f3 = flags();
      out.q3 = asked.find(q => /marks off the meal/.test(q.title)) || null; if (mcMenuEditKey) closeMenuEdit(true);
      // 4. Processed Meat unticked, and the person answers Take them off (Spicy and Carb-swap are read from the dish words)
      reset(true); openMenuEdit(1, 'THURSDAY', 'dinner');
      ['hasProcessedMeat'].forEach(k => { const cb = document.getElementById('mc-edit-flag-' + k); if (cb) { cb.checked = false; cb.dispatchEvent(new Event('change', { bubbles: true })); } });
      asked.length = 0; answer = q => (/marks off the meal/.test(q.title) ? 'alt' : true);
      out.saved4 = await save(); out.f4 = flags(); if (mcMenuEditKey) closeMenuEdit(true);
      // 5. Review fold (P2): halal beef relinked to chicken asks the halal question though the mark is kept; No takes it off
      const beef = JSON.parse(JSON.stringify(day));
      beef.dinner = 'Halal Beef Stew, Couscous'; beef.dinner_mainItem = 'Halal Beef Stew';
      beef.dinner_flags = { hasBeef: true, hasGluten: true, halalCertifiedMeat: true };
      beef.dinner_slots.main = { manual: 'Halal Beef Stew', flags: { hasBeef: true, halalCertifiedMeat: true }, declared: true };
      { const o = loadMenuBaseOverlay(); o['1'] = { THURSDAY: beef }; localStorage.setItem('concMenuBase', JSON.stringify(o)); }
      openMenuEdit(1, 'THURSDAY', 'dinner');
      slotSelect('main', 'Chicken Curry');
      window.__halal = 0; window.__halalAnswer = '_halal-no'; asked.length = 0; answer = true;
      out.saved5 = await save(); out.halal5 = window.__halal; out.f5 = flags(); window.__halalAnswer = '_halal-yes'; if (mcMenuEditKey) closeMenuEdit(true);
      // 6. Review fold (P2): a different main asks about the old dish Carb-swap (W3a), Take them off the main answer
      reset(true); openMenuEdit(1, 'THURSDAY', 'dinner');
      slotSelect('main', 'Veggie Lentil Loaf');
      asked.length = 0; answer = true;
      out.saved6 = await save(); out.f6 = flags();
      out.q6 = asked.find(q => /meat marks/.test(q.title)) || null; if (mcMenuEditKey) closeMenuEdit(true);
      return out;
    }, DAY);
    const all = f => f && f.halalCertifiedMeat && f.isSpicy && f.isCarb && f.hasProcessedMeat;
    check(width + ' 1a linking the main leaves every meal mark ticked in the editor', r.grid1.every(Boolean), r.grid1);
    check(width + ' 1b the saved meal keeps Halal-certified meat, Spicy, Carb-swap and Processed Meat', r.saved1 === true && all(r.f1), r);
    check(width + ' 1c nothing to ask: no mark comes off', !r.asked1.some(t => /marks off the meal/.test(t)), r.asked1);
    check(width + ' 2 relinking to another recipe of the same meat keeps every mark, no halal question', r.saved2 === true && all(r.f2) && r.halal2 === 0, r);
    check(width + ' 5 halal beef relinked to chicken asks the halal question; No takes the mark off', r.halal5 >= 1 && r.f5.halalCertifiedMeat === false, r);
    check(width + ' 6 a different main asks about the old dish Carb-swap, Take them off the main answer (W3a)', r.q6 && r.q6.items.includes('Carb-swap')
      && r.q6.goLabel === 'Take them off' && r.saved6 === true && !r.f6.isCarb, { q6: r.q6, f6: r.f6, saved6: r.saved6 });
    check(width + ' 3a a mark a person unticks is asked about, Keep them the main answer', r.q3 && r.q3.goLabel === 'Keep them' && r.q3.altLabel === 'Take them off'
      && ['Halal-Certified Meat', 'Processed Meat'].every(l => r.q3.items.includes(l)), r.q3);
    check(width + ' 3b keeping keeps them', r.saved3 === true && all(r.f3), r.f3);
    check(width + ' 4 Take them off takes only the unticked marks off', r.saved4 === true && r.f4.halalCertifiedMeat && r.f4.isSpicy && !r.f4.hasProcessedMeat, r.f4);
    await p.close();
  }
  check('no uncaught browser errors', errors.length === 0, errors);
} finally { await browser.close(); }
const failed = results.filter((x) => !x.pass).length;
console.log((results.length - failed) + '/' + results.length + ' passed');
if (failed) process.exit(1);
