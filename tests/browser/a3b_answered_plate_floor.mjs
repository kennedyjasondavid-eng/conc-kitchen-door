// A3b (HOUSE walkthrough fix plan §3 A3b, ruling W1; 2026-11-29), in the real page, network blocked but for a frozen copy of
// the CODEX feed (tests/fixtures/codex_door_recipe_data_2026-11-29_184c0a6.json, the adobo split edition). The copied floor
// (the regular meal's allergens copied onto the vegan and halal plates) comes off a plate only when every dish on it is
// answered, strictly (doorPlateAnswered): linked to one recipe whose label is checked, or typed and marked declared; each box
// one dish by its words; the plate box empty; every dish the line words name held by a box; never from the built-in list.
// Even then only what a regular dish plainly owns comes off (doorAnsweredPlateFloor). Kept: the meal marks (Spicy,
// Processed Meat); Egg and Mustard on the vegan plate (they route No Egg / Mustard residents; review fold P1-2); a part the
// plates may share by its recipe detail ("Gluten (Bun)"); anything a box holds beyond what it names; and what the plate own
// dishes name or carry. Independent review folded (FIX FIRST): P1-1 a box naming two dishes, P1-2 shared parts and the
// routing families, P1-3 the halal plate reading its own side versions and extras, P2-1 meal marks, P2-2 this gate.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire(path.resolve('../conc-kitchen-expo/package.json'))('playwright'); }
const { chromium } = pw;
const source = path.resolve(process.env.DOOR_GATE_HTML || 'index.html');
const results = [], errors = [];
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (!pass ? ' ' + String(JSON.stringify(detail)).slice(0, 900) : '')); };
const menu = JSON.parse(fs.readFileSync('menu_current.json', 'utf8')).menu;
const overlay = JSON.parse(fs.readFileSync('menu_overlay.json', 'utf8'));
const state = JSON.parse(fs.readFileSync('door_state.json', 'utf8'));
const feed = fs.readFileSync('tests/fixtures/codex_door_recipe_data_2026-11-29_184c0a6.json', 'utf8');
const browser = await chromium.launch();
try {
  const p = await browser.newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  await p.route(/^https?:/, (r) => /DOOR_RECIPE_DATA\.json/.test(r.request().url()) ? r.fulfill({ status: 200, contentType: 'application/json', body: feed }) : r.abort());
  await p.addInitScript(({ m, o, st }) => {
    if (sessionStorage.getItem('_s')) return; sessionStorage.setItem('_s', '1');
    localStorage.setItem('concUploadedMenu', JSON.stringify(m)); localStorage.setItem('concMenuBase', JSON.stringify(o));
    localStorage.setItem('concRegistryState', JSON.stringify({ _meta: { saved: new Date().toISOString() }, residents: st.residents, anaphRooms: st.anaphRooms || [] }));
    localStorage.setItem('conc-door-anaph', JSON.stringify(st.anaphRooms || []));
    localStorage.setItem('concAltFlagSweepV1', 'done'); localStorage.setItem('concMealSwaps', '{}'); localStorage.setItem('concSpecialMeals', '{}');
    window.Chart = function () { return { destroy() {}, update() {} }; };
  }, { m: menu, o: overlay, st: state });
  await p.goto(pathToFileURL(source).href);
  await p.waitForFunction(() => typeof doorPlateFacts === 'function' && typeof computePlatingData === 'function' && REGISTRY_LIST.length > 0
    && typeof _recipeDataSource !== 'undefined' && _recipeDataSource === 'live', null, { timeout: 30000 });

  const o = await p.evaluate(() => {
    const R = (n, a, extra) => Object.assign({ recipeName: n, recipeId: 'qa-' + n.toLowerCase().replace(/[^a-z]+/g, '-'), allergens: a, category: 'protein', stream: 'regular' }, extra || {});
    DOOR_RECIPE_DATA.push(R('QA Breaded Chicken', ['Gluten (Wheat Flour)', 'Eggs (Egg Wash)', 'Sesame (Seeds)']), R('QA Bean Patty', ['Beans (Black Beans)'], { stream: 'vegan' }),
      R('QA Rice', []), R('QA Unread Patty', null, { stream: 'vegan' }), R('QA Al Pastor', ['Sulphites (Vinegar)']), R('QA Vegan Al Pastor', ['Mushroom (Portobello)'], { stream: 'vegan' }),
      R('QA Halal Chicken', ['Sulphites (Vinegar)']), R('QA Hotdog', ['Gluten (Bun)', 'Mustard (Mustard)', 'Sesame (Seeds)']), R('QA Vegan Dog', ['Soy (Soy Protein)'], { stream: 'vegan' }));
    const id = (n) => 'qa-' + n.toLowerCase().replace(/[^a-z]+/g, '-');
    const L = (n, flags, extra) => Object.assign({ recipeName: n, recipeId: id(n), flags: flags || {} }, extra || {});
    const meal = (over) => {
      const d = {
        lunch: 'QA Breaded Chicken, QA Rice', lunch_veg: 'QA Bean Patty, QA Rice', lunch_halal: '', lunch_mainItem: 'QA Breaded Chicken', lunch_sides: 'QA Rice',
        lunch_flags: { hasGluten: true, hasEgg: true, hasSesame: true, hasChicken: true, hasBeans: true },
        lunch_slots: { main: L('QA Breaded Chicken', { hasGluten: true, hasEgg: true, hasSesame: true, hasChicken: true }), veganalt: L('QA Bean Patty', { hasBeans: true }), starch: L('QA Rice') } };
      if (over) over(d);
      return d;
    };
    const facts = (d, opts) => { const f = doorPlateFacts(d, 'lunch', opts || {}); return { veg: f.vegAllergenStr || '', halal: f.halalAllergenStr || '', safe: f.mealFlags._vegAltSafe }; };
    const halal = (d) => { d.lunch_flags.isSpicy = true; d.lunch_halal = 'QA Halal Chicken'; d.lunch_slots.mainalt = L('QA Halal Chicken', { hasSulphites: true, hasChicken: true }); };
    const out = {};
    out.a1 = facts(meal());
    out.a2 = facts(meal((d) => { d.lunch_slots.starch = { manual: 'QA Slaw', flags: { hasMustard: true } }; d.lunch_veg = 'QA Bean Patty, QA Slaw'; d.lunch = 'QA Breaded Chicken, QA Slaw'; }));
    out.a3 = facts(meal((d) => { d.lunch_slots.starch = { manual: 'QA Slaw', flags: { hasMustard: true }, declared: true }; d.lunch_veg = 'QA Bean Patty, QA Slaw'; d.lunch = 'QA Breaded Chicken, QA Slaw'; }));
    out.a4 = facts(meal((d) => { d.lunch_slots.plate = { flags: { hasCorn: true } }; d.lunch_flags.hasCorn = true; }));
    out.a5 = facts(meal((d) => { d.lunch_veg = 'QA Bean Patty, QA Rice, Coleslaw'; }));
    out.a6 = facts(meal((d) => { d.lunch_slots.veganalt = L('QA Unread Patty'); d.lunch_veg = 'QA Unread Patty, QA Rice'; }));
    // the tortilla: the main words name Gluten ("Pork Tacos"), but the rice box also holds Gluten it does not name
    const tacos = (d, vegWords) => {
      d.lunch = 'Pork Tacos Al Pastor, QA Rice'; d.lunch_veg = vegWords + ', QA Rice'; d.lunch_mainItem = 'Pork Tacos Al Pastor';
      d.lunch_flags = { hasGluten: true, hasSulphites: true, hasPork: true };
      d.lunch_slots.main = L('QA Al Pastor', { hasGluten: true, hasSulphites: true, hasPork: true }, { displayText: 'Pork Tacos Al Pastor' });
      d.lunch_slots.veganalt = L('QA Vegan Al Pastor', { hasMushroom: true }, { displayText: vegWords });
    };
    out.a7beyond = facts(meal((d) => { tacos(d, 'Vegetarian Al Pastor'); d.lunch_slots.xtra = { manual: 'Salsa Bar', flags: { hasGluten: true }, declared: true, lines: { vegan: { mode: 'none' } } }; d.lunch = 'Pork Tacos Al Pastor, QA Rice, Salsa Bar'; }));
    out.a7words = facts(meal((d) => tacos(d, 'Vegetarian Tacos')));
    out.a7none = facts(meal((d) => tacos(d, 'Vegetarian Al Pastor')));
    out.a8 = facts(meal(halal));
    out.a8dated = facts(meal(halal), { dated: { kind: 'swap' } });
    out.a9 = facts(meal(), { dated: { kind: 'swap' } });
    // P1-1 a box whose words name two dishes
    out.b1 = facts(meal((d) => { d.lunch_slots.veganalt.displayText = 'QA Bean Patty & Chipotle Sauce'; d.lunch_veg = 'QA Bean Patty & Chipotle Sauce, QA Rice'; }));
    out.b1answered = doorPlateAnswered(meal((d) => { d.lunch_slots.veganalt.displayText = 'QA Bean Patty & Chipotle Sauce'; d.lunch_veg = 'QA Bean Patty & Chipotle Sauce, QA Rice'; }), 'lunch', 'vegan');
    // P1-2 the hotdog: a bun the regular recipe names, and its mustard
    out.b2 = facts(meal((d) => {
      d.lunch = 'QA Hotdog, QA Rice'; d.lunch_veg = 'QA Vegan Dog, QA Rice'; d.lunch_mainItem = 'QA Hotdog';
      d.lunch_flags = { hasGluten: true, hasMustard: true, hasSesame: true, hasProcessedMeat: true, hasBeef: true, hasSoy: true };
      d.lunch_slots.main = L('QA Hotdog', { hasGluten: true, hasMustard: true, hasSesame: true, hasProcessedMeat: true, hasBeef: true });
      d.lunch_slots.veganalt = L('QA Vegan Dog', { hasSoy: true });
    }));
    // P1-3 the halal plate reads its own extras and side versions
    out.b3 = facts(meal((d) => { halal(d); d.lunch_slots.halalextras = { manual: 'Cucumber Salad', flags: { hasDairy: true }, declared: true }; d.lunch_halal = 'QA Halal Chicken, QA Rice, Cucumber Salad'; }));
    out.b3side = facts(meal((d) => { halal(d); d.lunch_slots.starch.lines = { halal: { mode: 'swap', manual: 'Halal Pilaf', flags: { hasTreeNuts: true }, declared: true } }; d.lunch_halal = 'QA Halal Chicken, Halal Pilaf'; }));
    // P1-3 the halal plate never reads the vegan extras
    out.b3veg = facts(meal((d) => { halal(d); d.lunch_slots.vegextras = { manual: 'Peanut Sauce', flags: { hasPeanuts: true }, declared: true }; d.lunch_veg = 'QA Bean Patty, QA Rice, Peanut Sauce'; d.lunch_halal = 'QA Halal Chicken, QA Rice'; }));
    // P3 the built-in list never answers a plate
    const src = _recipeDataSource; _recipeDataSource = 'fallback'; out.c1 = doorPlateAnswered(meal(), 'lunch', 'vegan'); _recipeDataSource = src;
    out.c1live = doorPlateAnswered(meal(), 'lunch', 'vegan');
    return out;
  });
  const T = (s) => String(s || '').toUpperCase().split(',').map((x) => x.trim()).filter(Boolean);
  const has = (s, t) => T(s).indexOf(t) >= 0;
  check('1 an answered vegan plate loses the Wheat and Sesame the breaded chicken recipe names, keeps its own Beans', !has(o.a1.veg, 'WHEAT') && !has(o.a1.veg, 'SESAME') && has(o.a1.veg, 'BEANS') && o.c1live === true, o.a1);
  check('1b Egg stays on the vegan plate (it routes No Egg residents), so the routing does not move', has(o.a1.veg, 'EGGS') && o.a1.safe === false, o.a1);
  check('2 a typed vegan side with a tick but not declared keeps the floor', has(o.a2.veg, 'SESAME'), o.a2);
  check('3 the same side declared answers the plate (its own Mustard stays, the copied Sesame goes)', !has(o.a3.veg, 'SESAME') && has(o.a3.veg, 'MUSTARD'), o.a3);
  check('4 a tick in the plate box keeps the floor', has(o.a4.veg, 'SESAME') && has(o.a4.veg, 'CORN'), o.a4);
  check('5 a dish only in the vegan line words keeps the floor', has(o.a5.veg, 'SESAME'), o.a5);
  check('6 a linked vegan recipe whose label is not checked keeps the floor', has(o.a6.veg, 'SESAME'), o.a6);
  check('7a a Gluten a regular box holds beyond what it names stays, though another box names it', has(o.a7beyond.veg, 'WHEAT') && !has(o.a7beyond.veg, 'PORK'), o.a7beyond);
  check('7b the vegan dish words are read: "Vegetarian Tacos" keeps Wheat, "Vegetarian Al Pastor" does not', has(o.a7words.veg, 'WHEAT') && !has(o.a7none.veg, 'WHEAT'), { w: o.a7words, n: o.a7none });
  check('8 an answered halal plate loses the copied Egg, Wheat and Sesame, keeps Spicy, never reads pork', !has(o.a8.halal, 'EGGS') && !has(o.a8.halal, 'WHEAT') && !has(o.a8.halal, 'SESAME') && has(o.a8.halal, 'SPICY') && has(o.a8.halal, 'SULPHITES') && !has(o.a8.halal, 'PORK'), o.a8);
  check('9 a dated meal keeps the floor on both plates', has(o.a9.veg, 'SESAME') && has(o.a8dated.halal, 'EGGS') && has(o.a8dated.halal, 'SESAME'), { v: o.a9, h: o.a8dated });
  check('11 a box whose words name two dishes is not answered (review P1-1)', o.b1answered === false && has(o.b1.veg, 'SESAME'), o.b1);
  check('12 the hotdog: the bun Gluten (by its recipe detail), Mustard and Processed Meat stay; the hotdog Sesame goes (review P1-2, P2-1)',
    has(o.b2.veg, 'WHEAT') && has(o.b2.veg, 'MUSTARD') && has(o.b2.veg, 'PROCESSED MEAT') && !has(o.b2.veg, 'SESAME') && has(o.b2.veg, 'SOY') && !has(o.b2.veg, 'BEEF') && o.b2.safe === false, o.b2);
  check('13 the halal plate reads its own declared extra and side version (review P1-3)', has(o.b3.halal, 'DAIRY') && has(o.b3side.halal, 'TREE NUTS'), { e: o.b3, s: o.b3side });
  check('13b the halal plate never reads the vegan extras (review P1-3)', !has(o.b3veg.halal, 'PEANUTS') && has(o.b3veg.veg, 'PEANUTS'), o.b3veg);
  check('14 the built-in recipe list never answers a plate', o.c1 === false, o.c1);

  // 10 census on the published menu with the frozen feed: this build against the same page with no plate answered
  const c = await p.evaluate(() => {
    const real = doorPlateAnswered;
    const seats = (pd) => { const s = {}; if (!pd) return s; (pd.anaphSect || []).forEach((x) => { s[x.room] = 'A'; }); (pd.sections || []).forEach((sec) => sec.residents.forEach((x) => { s[x.room] = sec.rule.label; })); return s; };
    const T = (s) => String(s || '').toUpperCase().split(',').map((x) => x.trim()).filter(Boolean);
    const out = { meals: 0, answered: [], lost: [], gained: [], flips: [], moves: [] };
    for (const wk of ['1', '2', '3', '4']) for (const day of ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY']) for (const per of ['breakfast', 'lunch', 'dinner']) {
      const d = (getMenuData()[wk] || {})[day]; if (!d || !d[per]) continue;
      out.meals++;
      const k = wk + ' ' + day.slice(0, 3) + ' ' + per;
      window.doorPlateAnswered = () => false;
      const b0 = doorPlateFacts(d, per, {}); const s0 = seats(computePlatingData(per, Number(wk), day, REGISTRY_LIST));
      window.doorPlateAnswered = real;
      const b1 = doorPlateFacts(d, per, {}); const s1 = seats(computePlatingData(per, Number(wk), day, REGISTRY_LIST));
      ['vegan', 'halal'].forEach((line) => { if (real(d, per, line)) out.answered.push(k + ' ' + line); });
      [['vegan', 'vegAllergenStr'], ['halal', 'halalAllergenStr']].forEach(([line, f]) => {
        T(b0[f]).filter((t) => T(b1[f]).indexOf(t) < 0).forEach((t) => out.lost.push(k + ' ' + line + ' ' + t));
        T(b1[f]).filter((t) => T(b0[f]).indexOf(t) < 0).forEach((t) => out.gained.push(k + ' ' + line + ' ' + t));
      });
      if (b0.mealFlags._vegAltSafe !== b1.mealFlags._vegAltSafe) out.flips.push(k);
      const moved = Object.keys(Object.assign({}, s0, s1)).filter((x) => s0[x] !== s1[x]).length;
      if (moved) out.moves.push(k + ' ' + moved);
    }
    return out;
  });
  console.log('census: ' + c.meals + ' meals; answered ' + JSON.stringify(c.answered) + '; lost ' + JSON.stringify(c.lost));
  check('10a census: plates are answered on the published menu with the frozen feed', c.meals >= 80 && c.answered.length >= 3, c.answered);
  check('10b census: no plate gains an allergen, no _vegAltSafe flips and no resident moves (Egg and Mustard stay)', c.gained.length === 0 && c.flips.length === 0 && c.moves.length === 0, c);
  check('10c census: no Egg, Mustard, Spicy or Processed Meat leaves a vegan plate', !c.lost.some((x) => / vegan (EGGS|MUSTARD|SPICY|PROCESSED MEAT)$/.test(x)), c.lost);
  check('no uncaught browser errors', errors.length === 0, errors);
} finally { await browser.close(); }
const failed = results.filter((x) => !x.pass).length;
console.log((results.length - failed) + '/' + results.length + ' passed');
if (failed) process.exit(1);
