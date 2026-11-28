// A6 (HOUSE walkthrough fix plan §3 A6, friction log 16 to 18 and 55; 2026-11-28), in the real page. Picking Garlic Green
// Beans to replace Steamed Broccoli linked the recipe but kept "Steamed Broccoli" as what the menu shows, so the menu, EXPO
// and HUB still said broccoli (and EXPO's van row named the wrong dish). Now a recipe that shares no real word with the
// box replaces its words, the box says so, and Keep the old words puts them back. Same-dish words stay (W3c), and a
// recipe name's bracketed note stays off the menu. Frozen fixtures: one made-up Wk1 MON dinner, network blocked.
import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire(path.resolve('../conc-kitchen-expo/package.json'))('playwright'); }
const { chromium } = pw;
const source = path.resolve(process.env.DOOR_GATE_HTML || 'index.html');
const results = [], errors = [];
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (!pass ? ' ' + JSON.stringify(detail).slice(0, 900) : '')); };
const DAY = {
  dinner: 'Beef Stew, Rice, Steamed Broccoli', dinner_sides: 'Rice, Steamed Broccoli', dinner_mainItem: 'Beef Stew',
  dinner_veg: 'Vegan Stew, Rice, Steamed Broccoli', dinner_flags: { hasBeef: true, hasBrassicas: true, halalCertifiedMeat: true },
  dinner_slots: { main: { manual: 'Beef Stew', flags: { hasBeef: true }, declared: true }, starch: { manual: 'Rice', flags: {}, declared: true },
    vegside: { manual: 'Steamed Broccoli', flags: { hasBrassicas: true }, declared: true }, veganalt: { manual: 'Vegan Stew', flags: {}, declared: true } },
};
const browser = await chromium.launch();
const p = await browser.newPage({ viewport: { width: 1280, height: 900 } });
p.on('pageerror', (e) => errors.push(e.message));
p.on('dialog', async (d) => { await d.accept(); });
await p.route(/^https?:/, (r) => r.abort());
await p.addInitScript((day) => {
  if (sessionStorage.getItem('_s')) return; sessionStorage.setItem('_s', '1');
  localStorage.setItem('concAltFlagSweepV1', 'done'); localStorage.setItem('concOperatorName', 'QA');
  localStorage.setItem('concMenuBase', JSON.stringify({ _meta: { standardCutover: 1783971058450 }, '1': { MONDAY: day } }));
  window.Chart = function () { return { destroy() {}, update() {} }; };
}, DAY);
await p.goto(pathToFileURL(source).href);
await p.waitForFunction(() => typeof openMenuEdit === 'function' && typeof isHubLoaded === 'function');
try {
  const r = await p.evaluate(async (day) => {
    window.doorAsk = async () => true; window.publishAndSync = () => {}; window.showToast = () => {};
    new MutationObserver(() => { const y = document.getElementById('_halal-yes'); if (y) y.click(); }).observe(document.body, { childList: true, subtree: true });
    DOOR_RECIPE_DATA.push({ recipeName: 'Garlic Green Beans', recipeId: 'garlic-green-beans-a6', category: 'Side', stream: 'regular', allergens: ['Beans'] },
      { recipeName: 'Bolognese Sauce', recipeId: 'bolognese-sauce-a6', category: 'Main', stream: 'regular', allergens: ['Beef'] });
    const reset = () => { const o = loadMenuBaseOverlay(); o['1'] = { MONDAY: JSON.parse(JSON.stringify(day)) }; localStorage.setItem('concMenuBase', JSON.stringify(o)); };
    const meal = () => { const d = getMenuData()['1'].MONDAY; return { text: d.dinner, sides: d.dinner_sides, veg: d.dinner_veg, slot: (d.dinner_slots || {}).vegside, main: (d.dinner_slots || {}).main }; };
    const save = () => Promise.race([saveMenuEdit(), new Promise((res) => setTimeout(() => res('timeout'), 4000))]);
    const out = {};
    // 1. a different dish replaces the words
    reset(); openMenuEdit(1, 'MONDAY', 'dinner');
    slotSelect('vegside', 'Garlic Green Beans');
    out.card = (document.querySelector('.slot-replaced') || {}).textContent || '';
    out.saved1 = await save(); out.m1 = meal(); if (mcMenuEditKey) closeMenuEdit(true);
    // 2. Keep the old words puts them back
    reset(); openMenuEdit(1, 'MONDAY', 'dinner');
    slotSelect('vegside', 'Garlic Green Beans');
    const keep = [...document.querySelectorAll('.slot-replaced button')].find((b) => /Keep the old words/.test(b.textContent));
    if (keep) keep.click();
    out.saved2 = await save(); out.m2 = meal(); if (mcMenuEditKey) closeMenuEdit(true);
    // 3. same-dish words stay (W3c): "Beef Stew" typed, linked to Bolognese Sauce? no shared word; use a main the menu calls "Bolognese Pasta"
    const d3 = JSON.parse(JSON.stringify(day));
    d3.dinner = 'Bolognese Pasta, Rice, Steamed Broccoli'; d3.dinner_mainItem = 'Bolognese Pasta'; d3.dinner_slots.main = { manual: 'Bolognese Pasta', flags: { hasBeef: true }, declared: true };
    { const o = loadMenuBaseOverlay(); o['1'] = { MONDAY: d3 }; localStorage.setItem('concMenuBase', JSON.stringify(o)); }
    openMenuEdit(1, 'MONDAY', 'dinner');
    slotSelect('main', 'Bolognese Sauce');
    out.card3 = !!document.querySelector('.slot-replaced');
    out.saved3 = await save(); out.m3 = meal(); if (mcMenuEditKey) closeMenuEdit(true);
    // 4. a bracketed note in the recipe name stays off the menu
    reset(); openMenuEdit(1, 'MONDAY', 'dinner');
    slotSelect('vegside', 'Potato Salad (for Honey BBQ Drums)');
    out.saved4 = await save(); out.m4 = meal(); if (mcMenuEditKey) closeMenuEdit(true);
    return out;
  }, DAY);
  check('1a the box says what the pick replaces, with Keep the old words', /Replaces “Steamed Broccoli” on the menu/.test(r.card) && /Keep the old words/.test(r.card), r.card);
  check('1b the menu, the sides and the vegan line say Garlic Green Beans', r.saved1 === true && r.m1.text === 'Beef Stew, Rice, Garlic Green Beans'
    && r.m1.sides === 'Rice, Garlic Green Beans' && r.m1.veg === 'Vegan Stew, Rice, Garlic Green Beans', r.m1);
  check('1c the box links the recipe and shows its own name', r.m1.slot && r.m1.slot.recipeName === 'Garlic Green Beans' && !r.m1.slot.displayText && !('_replaced' in r.m1.slot), r.m1.slot);
  check('2 Keep the old words: the menu still says Steamed Broccoli, linked to Garlic Green Beans', r.saved2 === true && r.m2.text === 'Beef Stew, Rice, Steamed Broccoli'
    && r.m2.slot && r.m2.slot.recipeName === 'Garlic Green Beans' && r.m2.slot.displayText === 'Steamed Broccoli', r.m2);
  check('3 "Bolognese Pasta" linked to Bolognese Sauce keeps its words (the same dish)', r.saved3 === true && r.m3.text === 'Bolognese Pasta, Rice, Steamed Broccoli'
    && r.m3.main && r.m3.main.recipeName === 'Bolognese Sauce' && r.m3.main.displayText === 'Bolognese Pasta' && !r.card3, r.m3);
  check('4 a bracketed recipe note stays off the menu', r.saved4 === true && r.m4.text === 'Beef Stew, Rice, Potato Salad' && r.m4.slot && r.m4.slot.displayText === 'Potato Salad', r.m4);
  check('no uncaught browser errors', errors.length === 0, errors);
} finally { await browser.close(); }
const failed = results.filter((x) => !x.pass).length;
console.log((results.length - failed) + '/' + results.length + ' passed');
if (failed) process.exit(1);
