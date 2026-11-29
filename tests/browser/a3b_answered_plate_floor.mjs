// A3b (HOUSE walkthrough fix plan §3 A3b, ruling W1; 2026-11-29), in the real page, network blocked. The copied floor (the
// regular meal's allergens copied onto the vegan and halal plates) comes off a plate only when every dish on it is
// answered, strictly (doorPlateAnswered): linked to one recipe whose label is checked, or typed and marked declared; the
// plate box empty; every dish the line words name held by a box. Even then only what a regular dish plainly owns comes off
// (doorAnsweredPlateFloor): an allergen a regular box names by its recipe or words and no box holds beyond what it names.
// Spicy stays (a meal mark), and the plate also reads its own dishes by their words.
//   1-9   made-up meals: what counts as answered, and what stays;
//   10    census on the published menu: every allergen a plate loses is on an answered plate, owned by a regular dish and
//         named by none of the plate's own dishes; a _vegAltSafe flip only on an answered plate; a resident moves only on
//         a meal whose _vegAltSafe flipped.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire(path.resolve('../conc-kitchen-expo/package.json'))('playwright'); }
const { chromium } = pw;
const source = path.resolve(process.env.DOOR_GATE_HTML || 'index.html');
const results = [], errors = [];
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (!pass ? ' ' + String(JSON.stringify(detail)).slice(0, 900) : '')); };
const menu = JSON.parse(fs.readFileSync('menu_current.json', 'utf8')).menu;
const overlay = JSON.parse(fs.readFileSync('menu_overlay.json', 'utf8'));
const state = JSON.parse(fs.readFileSync('door_state.json', 'utf8'));
const browser = await chromium.launch();
try {
  const p = await browser.newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  await p.route(/^https?:/, (r) => r.abort());
  await p.addInitScript(({ m, o, st }) => {
    if (sessionStorage.getItem('_s')) return; sessionStorage.setItem('_s', '1');
    localStorage.setItem('concUploadedMenu', JSON.stringify(m)); localStorage.setItem('concMenuBase', JSON.stringify(o));
    localStorage.setItem('concRegistryState', JSON.stringify({ _meta: { saved: new Date().toISOString() }, residents: st.residents, anaphRooms: st.anaphRooms || [] }));
    localStorage.setItem('conc-door-anaph', JSON.stringify(st.anaphRooms || []));
    localStorage.setItem('concAltFlagSweepV1', 'done'); localStorage.setItem('concMealSwaps', '{}'); localStorage.setItem('concSpecialMeals', '{}');
    window.Chart = function () { return { destroy() {}, update() {} }; };
  }, { m: menu, o: overlay, st: state });
  await p.goto(pathToFileURL(source).href);
  await p.waitForFunction(() => typeof doorPlateFacts === 'function' && typeof computePlatingData === 'function' && REGISTRY_LIST.length > 0);

  const r = await p.evaluate(() => {
    // Made-up recipes, labels checked unless said.
    const R = (n, a, extra) => Object.assign({ recipeName: n, recipeId: 'qa-' + n.toLowerCase().replace(/[^a-z]+/g, '-'), allergens: a, category: 'protein', stream: 'regular' }, extra || {});
    DOOR_RECIPE_DATA.push(R('QA Breaded Chicken', ['Gluten (Panko)', 'Eggs (Egg Wash)']), R('QA Bean Patty', ['Beans (Black Beans)'], { stream: 'vegan' }),
      R('QA Rice', []), R('QA Unread Patty', null, { stream: 'vegan' }), R('QA Al Pastor', ['Sulphites (Vinegar)']), R('QA Vegan Al Pastor', ['Mushroom (Portobello)'], { stream: 'vegan' }),
      R('QA Halal Chicken', ['Sulphites (Vinegar)']));
    const F = (o) => Object.assign({}, o);
    const meal = (over) => {
      const d = {
        lunch: 'QA Breaded Chicken, QA Rice', lunch_veg: 'QA Bean Patty, QA Rice', lunch_halal: '', lunch_mainItem: 'QA Breaded Chicken', lunch_sides: 'QA Rice',
        lunch_flags: { hasGluten: true, hasEgg: true, hasChicken: true, hasBeans: true },
        lunch_slots: {
          main: { recipeName: 'QA Breaded Chicken', recipeId: 'qa-qa-breaded-chicken', flags: { hasGluten: true, hasEgg: true, hasChicken: true } },
          veganalt: { recipeName: 'QA Bean Patty', recipeId: 'qa-qa-bean-patty', flags: { hasBeans: true } },
          starch: { recipeName: 'QA Rice', recipeId: 'qa-qa-rice', flags: {} } } };
      return over ? over(d) || d : d;
    };
    const facts = (d, opts) => { const f = doorPlateFacts(d, 'lunch', opts || {}); return { veg: f.vegAllergenStr || '', halal: f.halalAllergenStr || '', safe: f.mealFlags._vegAltSafe }; };
    const has = (s, t) => String(s).toUpperCase().split(',').map((x) => x.trim()).indexOf(t) >= 0;
    const out = {};
    // 1 answered: every vegan dish linked and checked; the egg and gluten are the breaded chicken own (its recipe names them)
    out.a1 = facts(meal());
    // 2 a typed vegan side with a tick, not declared: not answered
    out.a2 = facts(meal((d) => { d.lunch_slots.starch = { manual: 'QA Slaw', flags: { hasMustard: true } }; d.lunch_veg = 'QA Bean Patty, QA Slaw'; d.lunch = 'QA Breaded Chicken, QA Slaw'; }));
    // 3 the same side declared: answered
    out.a3 = facts(meal((d) => { d.lunch_slots.starch = { manual: 'QA Slaw', flags: { hasMustard: true }, declared: true }; d.lunch_veg = 'QA Bean Patty, QA Slaw'; d.lunch = 'QA Breaded Chicken, QA Slaw'; }));
    // 4 the plate box holds a tick no dish names: not answered
    out.a4 = facts(meal((d) => { d.lunch_slots.plate = { flags: { hasSesame: true } }; d.lunch_flags.hasSesame = true; }));
    // 5 the vegan line names a dish no box holds: not answered
    out.a5 = facts(meal((d) => { d.lunch_veg = 'QA Bean Patty, QA Rice, Coleslaw'; }));
    // 6 a linked vegan recipe whose label is not checked: not answered
    out.a6 = facts(meal((d) => { d.lunch_slots.veganalt = { recipeName: 'QA Unread Patty', recipeId: 'qa-qa-unread-patty', flags: {} }; d.lunch_veg = 'QA Unread Patty, QA Rice'; }));
    // 7 the tortilla: a regular box holds Gluten its recipe does not name (sorted Yes, they are its): Gluten stays
    const tacos = (d) => {
      d.lunch = 'Pork Tacos Al Pastor, QA Rice'; d.lunch_veg = 'Vegetarian Tacos, QA Rice'; d.lunch_mainItem = 'Pork Tacos Al Pastor';
      d.lunch_flags = { hasGluten: true, hasSulphites: true, hasPork: true, isSpicy: true };
      d.lunch_slots.main = { recipeName: 'QA Al Pastor', recipeId: 'qa-qa-al-pastor', displayText: 'Pork Al Pastor', flags: { hasGluten: true, hasSulphites: true, hasPork: true, isSpicy: true }, confirmed: ['hasGluten'] };
      d.lunch_slots.veganalt = { recipeName: 'QA Vegan Al Pastor', recipeId: 'qa-qa-vegan-al-pastor', displayText: 'Vegetarian Tacos', flags: { hasMushroom: true } };
    };
    out.a7plain = facts(meal((d) => { tacos(d); d.lunch_slots.veganalt.displayText = 'Vegetarian Al Pastor'; d.lunch_veg = 'Vegetarian Al Pastor, QA Rice'; }));
    // the main words name the tortilla ("Pork Tacos"), so its Gluten is the main own; the vegan words name it too
    const tacosWords = (d) => { tacos(d); d.lunch_slots.main.displayText = 'Pork Tacos Al Pastor'; delete d.lunch_slots.main.confirmed; };
    out.a7 = facts(meal(tacosWords));
    out.a7none = facts(meal((d) => { tacosWords(d); d.lunch_slots.veganalt.displayText = 'Vegetarian Al Pastor'; d.lunch_veg = 'Vegetarian Al Pastor, QA Rice'; }));
    // 8 the halal plate: answered, it loses the regular chicken egg; pork never; Spicy stays
    out.a8 = facts(meal((d) => {
      d.lunch_flags.isSpicy = true; d.lunch_halal = 'QA Halal Chicken';
      d.lunch_slots.mainalt = { recipeName: 'QA Halal Chicken', recipeId: 'qa-qa-halal-chicken', flags: { hasSulphites: true, hasChicken: true } };
    }));
    // 9 a swap or special meal on the date: the floor stays
    out.a9 = facts(meal(), { dated: { kind: 'swap' } });
    out.answered = { a1: doorPlateAnswered(meal(), 'lunch', 'vegan'), a2: false };
    return { out, has: null };
  });
  const T = (s) => String(s || '').toUpperCase().split(',').map((x) => x.trim()).filter(Boolean);
  const has = (s, t) => T(s).indexOf(t) >= 0;
  const o = r.out;
  check('1 an answered vegan plate loses the egg and gluten the breaded chicken recipe names, and becomes safe for No Egg', !has(o.a1.veg, 'EGGS') && !has(o.a1.veg, 'WHEAT') && has(o.a1.veg, 'BEANS') && o.a1.safe === true, o.a1);
  check('2 a typed vegan side with a tick but not declared keeps the floor', has(o.a2.veg, 'EGGS') && o.a2.safe === false, o.a2);
  check('3 the same side declared answers the plate (its own Mustard stays, the copied Egg goes)', !has(o.a3.veg, 'EGGS') && has(o.a3.veg, 'MUSTARD'), o.a3);
  check('4 a tick in the plate box keeps the floor', has(o.a4.veg, 'EGGS') && has(o.a4.veg, 'SESAME'), o.a4);
  check('5 a dish only in the vegan line words keeps the floor', has(o.a5.veg, 'EGGS'), o.a5);
  check('6 a linked vegan recipe whose label is not checked keeps the floor', has(o.a6.veg, 'EGGS'), o.a6);
  check('7a a Gluten a regular box holds beyond its recipe stays on the vegan plate, and so does Spicy', has(o.a7plain.veg, 'WHEAT') && has(o.a7plain.veg, 'SPICY') && !has(o.a7plain.veg, 'PORK'), o.a7plain);
  check('7b the vegan dish words are read too: "Vegetarian Tacos" keeps Wheat, "Vegetarian Al Pastor" does not', has(o.a7.veg, 'WHEAT') && !has(o.a7none.veg, 'WHEAT'), { a7: o.a7, a7none: o.a7none });
  check('8 an answered halal plate loses the copied egg and gluten, keeps Spicy, never reads pork', !has(o.a8.halal, 'EGGS') && !has(o.a8.halal, 'WHEAT') && has(o.a8.halal, 'SPICY') && has(o.a8.halal, 'SULPHITES') && !has(o.a8.halal, 'PORK'), o.a8);
  check('9 a dated meal keeps the floor', has(o.a9.veg, 'EGGS'), o.a9);

  // 10 census on the published menu: this build against the same page with no plate answered
  const c = await p.evaluate(() => {
    const real = doorPlateAnswered;
    const seats = (pd) => { const s = {}; if (!pd) return s; (pd.anaphSect || []).forEach((x) => { s[x.room] = 'A'; }); (pd.sections || []).forEach((sec) => sec.residents.forEach((x) => { s[x.room] = sec.rule.label; })); return s; };
    const T = (s) => String(s || '').toUpperCase().split(',').map((x) => x.trim()).filter(Boolean);
    const CANON = { WHEAT: 'hasGluten', GLUTEN: 'hasGluten', EGGS: 'hasEgg', EGG: 'hasEgg', DAIRY: 'hasDairy', MILK: 'hasDairy' };
    const keyOf = (t) => CANON[t] || ('has' + t.charAt(0) + t.slice(1).toLowerCase().replace(/ (.)/g, (m, x) => x.toUpperCase()));
    const out = { meals: 0, answered: 0, bad: [], flips: [], moves: [] };
    for (const wk of ['1', '2', '3', '4']) for (const day of ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY']) for (const per of ['breakfast', 'lunch', 'dinner']) {
      const d = (getMenuData()[wk] || {})[day]; if (!d || !d[per]) continue;
      out.meals++;
      window.doorPlateAnswered = () => false;
      const b0 = doorPlateFacts(d, per, {}); const s0 = seats(computePlatingData(per, Number(wk), day, REGISTRY_LIST));
      window.doorPlateAnswered = real;
      const b1 = doorPlateFacts(d, per, {}); const s1 = seats(computePlatingData(per, Number(wk), day, REGISTRY_LIST));
      const k = wk + ' ' + day.slice(0, 3) + ' ' + per;
      const ans = { vegan: real(d, per, 'vegan'), halal: real(d, per, 'halal') };
      if (ans.vegan || ans.halal) out.answered++;
      const sl = d[per + '_slots'] || {};
      const regular = DOOR_SORT_BOX_IDS.map((id) => sl[id]).filter((x) => x && (x.recipeName || x.manual));
      [['vegan', 'vegAllergenStr'], ['halal', 'halalAllergenStr']].forEach(([line, f]) => {
        const lost = T(b0[f]).filter((t) => T(b1[f]).indexOf(t) < 0);
        if (T(b1[f]).some((t) => T(b0[f]).indexOf(t) < 0)) out.bad.push(k + ' ' + line + ' gained');
        lost.forEach((t) => {
          const fk = keyOf(t);
          const owned = regular.some((x) => doorSortBoxNames(x)[fk] === true) && !regular.some((x) => (x.flags || {})[fk] === true && doorSortBoxNames(x)[fk] !== true);
          const ownDish = doorLinePieces(sl, line, line === 'halal' ? ['mainalt'].concat(DOOR_LINE_SIDE_IDS) : ['veganalt'].concat(DOOR_LINE_SIDE_IDS)).some((x) => doorSortBoxNames(x)[fk] === true || (x.flags || {})[fk] === true);
          if (!ans[line] || !owned || ownDish || t === 'SPICY') out.bad.push(k + ' ' + line + ' lost ' + t + ' answered=' + ans[line] + ' owned=' + owned + ' ownDish=' + ownDish);
          else out.lostOk = (out.lostOk || []).concat(k + ' ' + line + ' ' + t);
        });
      });
      const flipped = b0.mealFlags._vegAltSafe !== b1.mealFlags._vegAltSafe;
      if (flipped) { out.flips.push(k); if (!ans.vegan) out.bad.push(k + ' flip without an answered vegan plate'); }
      const moved = Object.keys(Object.assign({}, s0, s1)).filter((x) => s0[x] !== s1[x]).length;
      if (moved) { out.moves.push(k + ' ' + moved); if (!flipped) out.bad.push(k + ' residents moved without a _vegAltSafe flip'); }
    }
    return out;
  });
  console.log('census: ' + c.meals + ' meals, ' + c.answered + ' with an answered plate; lost ' + JSON.stringify(c.lostOk || []) + '; flips ' + JSON.stringify(c.flips) + '; moves ' + JSON.stringify(c.moves));
  check('10 census: every allergen a plate loses is explained (answered plate, a regular dish own, none of the plate dishes names it); flips and moves only there', c.meals >= 80 && c.bad.length === 0, c.bad);
  check('no uncaught browser errors', errors.length === 0, errors);
} finally { await browser.close(); }
const failed = results.filter((x) => !x.pass).length;
console.log((results.length - failed) + '/' + results.length + ' passed');
if (failed) process.exit(1);
