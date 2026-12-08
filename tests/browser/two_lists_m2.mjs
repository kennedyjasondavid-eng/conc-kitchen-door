// tests/browser/two_lists_m2.mjs — 2026-12-08. The meal editor as two lists, slice m2: answer the menu typed dishes one at a
// time (docs/DOOR_MEAL_PANEL_TWO_LISTS_PLAN_2026-12-07.md, T10 and §5 m2; Jason, 2026-12-07: "Follow leans on 1").
// On the frozen publication, at 2000, 820, 390 and 320 px:
//   1 Menu Config offers "Answer the dishes, one at a time"; it opens on dish 1 of the askable dishes with the cursor on its
//     name; nothing past the screen edge; on a phone or touch screen every button is 44 px high;
//   2 (2000) Skip through all: every unanswered lunch and dinner dish name is offered once (from the older
//     doorMealsTypedUnanswered list, read separately), none that Sort the allergens lists first; Skip writes nothing;
//   3 Leave and come back: the count and the dish carry on; nothing written;
//   4 Nothing to declare: only the answered box gains declared; the menu words, the meal ticks and every other meal
//     and field are as before; the meal then opens with nothing changed;
//   5 a dish on several meals: the other meals start ticked only where the words match and the box holds no ticks; an
//     unticked meal is not written; Tick what it contains writes the tick and the answer on each ticked meal, and the
//     meal gains the allergen (never loses one);
//   6 Use the recipe: the box links the recipe and keeps its words on the menu; the menu words are as before; the meal
//     ticks only gain;
//   3b (820, review fold P1-2) a made-up dish on two meals, the first holding Soy: "Yes, that is all it contains" gives
//     the second meal Soy too, never a bare Nothing to declare;
//   4b (390, review fold P1-1) a vegan or halal box answered with a tick leaves the meal ticks, its allergen line and its
//     halal-certified mark as they were; the walk offers no meat tick;
//   6b (320, review fold P2-1) a recipe name two records hold is not offered;
//   7 no uncaught browser errors.
// Nothing sent; no network.
import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
import { published } from '../helpers/published.mjs';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire(path.resolve('../conc-kitchen-expo/package.json'))('playwright'); }
const { chromium } = pw;
const source = path.resolve(process.env.DOOR_GATE_HTML || 'index.html');
const results = [], errors = [];
const check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (!pass && detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 900) : '')); };
const menu = published('menu_current.json').menu;
const browser = await chromium.launch();
async function boot(width) {
  const p = await browser.newPage({ viewport: { width, height: 900 }, hasTouch: width < 900 });
  p.on('pageerror', (e) => errors.push(width + ': ' + e.message));
  p.on('dialog', async (x) => { await x.accept(); });
  await p.route(/^https?:/, (r) => r.abort());
  await p.addInitScript((m) => { localStorage.setItem('concUploadedMenu', JSON.stringify(m)); localStorage.setItem('concMenuBase', '{}'); localStorage.setItem('concAltFlagSweepV1', 'done'); window.Chart = function () { return { destroy() {}, update() {} }; }; }, menu);
  await p.goto(pathToFileURL(source).href);
  await p.waitForFunction(() => typeof openMenuEdit === 'function');
  await p.evaluate(() => { window.publishAndSync = function () {}; showScreen('menu-config'); });
  await p.waitForTimeout(400);
  return p;
}
// Helpers that run in the page.
const PAGE_HELPERS = () => {
  window.__snap = () => JSON.parse(JSON.stringify(getMenuData()));
  window.__store = () => [localStorage.getItem('concMenuBase'), localStorage.getItem('concMenuChangeLog')].join('\n');
  // Every field of every meal, the given slot boxes and the kept original copies aside.
  window.__diff = (a, b, skip) => {
    const out = [];
    Object.keys(Object.assign({}, a, b)).forEach(w => Object.keys(Object.assign({}, a[w], b[w])).forEach(d => {
      const A = (a[w] || {})[d] || {}, B = (b[w] || {})[d] || {};
      Object.keys(Object.assign({}, A, B)).forEach(k => {
        if (/_original$/.test(k)) return;
        if (/_slots$/.test(k)) {
          const sa = typeof doorSlotsFlat === 'function' ? doorSlotsFlat(A[k]) : A[k], sb = typeof doorSlotsFlat === 'function' ? doorSlotsFlat(B[k]) : B[k];
          Object.keys(Object.assign({}, sa, sb)).forEach(id => { if ((skip || []).indexOf(w + '|' + d + '|' + k.replace('_slots', '') + '|' + id) >= 0) return;
            if (JSON.stringify((sa || {})[id]) !== JSON.stringify((sb || {})[id])) out.push(w + d + k + '.' + id); });
          return;
        }
        if (JSON.stringify(A[k]) !== JSON.stringify(B[k])) out.push(w + d + '.' + k);
      });
    }));
    return out;
  };
  window.__slot = (snap, pk) => { const [w, d, per, id] = pk.split('|'); const s = ((snap[w] || {})[d] || {})[per + '_slots']; return (typeof doorSlotsFlat === 'function' ? doorSlotsFlat(s) : s)[id]; };
};

try {
  for (const width of [2000, 820, 390, 320]) {
    const p = await boot(width);
    await p.evaluate(PAGE_HELPERS);
    const one = await p.evaluate(() => {
      const btn = document.getElementById('mc-answer-walk-btn');
      const shown = !!btn && !btn.hidden && btn.offsetParent !== null;
      btn.click();
      const el = document.getElementById('mc-answer-walk');
      const head = el.querySelector('.door-walk-head');
      const sub = el.textContent;
      const askable = doorWalkAskable().length;
      const wide = document.documentElement.scrollWidth > document.documentElement.clientWidth + 1 || el.scrollWidth > el.clientWidth + 1;
      const small = [...el.querySelectorAll('button')].concat([btn]).filter(b => b.offsetParent !== null && b.getBoundingClientRect().height < 44).map(b => b.textContent.trim());
      const focus0 = document.activeElement === head;
      doorWalkMode('ticks');
      const caps = [...el.querySelectorAll('*')].filter(x => x.offsetParent !== null && getComputedStyle(x).textTransform === 'uppercase').map(x => x.textContent.trim().slice(0, 30));
      doorWalkMode('ticks');
      return { caps, shown, open: !el.hidden, focus: focus0, first: el.firstElementChild.textContent.trim() === 'Dish 1 of ' + askable, askable, wide, small };
    });
    check(width + ' 1 the button opens the walk on dish 1 of ' + one.askable + ', the cursor on its name, no capitals, nothing past the edge' + (width < 900 ? ', 44 px buttons' : ''),
      !one.caps.length && one.shown && one.open && one.focus && one.first && one.askable > 20 && !one.wide && (width >= 900 || !one.small.length), one);

    if (width === 2000) {
      const two = await p.evaluate(() => {
        const store0 = __store();
        // the older list, read separately: every unanswered lunch and dinner name
        const want = new Set();
        doorMealsTypedUnanswered().filter(x => x.period !== 'breakfast').forEach(x => x.dishes.forEach(n => want.add(doorNormDishName(n))));
        const held = new Set();
        doorWalkGroups().forEach(g => { if (!g.places.some(p => !p.why)) held.add(g.key); });
        const seen = [], sortOffered = [];
        let guard = 0;
        while (guard++ < 200) {
          const cur = doorWalkCurrent();
          if (!cur.g) break;
          seen.push(cur.g.key);
          const first = cur.g.places.find(p => !p.why);
          const s = doorSortMeal(getMenuData()[first.week][first.day], first.period);
          if (s && s.held.some(h => h.id === first.id)) sortOffered.push(cur.g.name);
          [...document.querySelectorAll('#mc-answer-walk button')].find(b => b.textContent.trim() === 'Skip').click();
        }
        const end = document.getElementById('mc-answer-walk').textContent;
        const missing = [...want].filter(k => !held.has(k) && seen.indexOf(k) < 0);
        const extra = seen.filter(k => !want.has(k));
        const twice = seen.filter((k, i) => seen.indexOf(k) !== i);
        return { n: seen.length, missing, extra, twice, sortOffered, heldN: held.size, end: /That is every dish for now/.test(end) && /not asked here: Sort the allergens/.test(end), same: __store() === store0 };
      });
      check('2000 2 Skip through all: every name offered once, none Sort lists first, Skip writes nothing (' + two.n + ' offered, ' + two.heldN + ' wait on the sort)',
        two.n > 20 && !two.missing.length && !two.extra.length && !two.twice.length && !two.sortOffered.length && two.end && two.same, two);
      await p.close();
      continue;
    }

    if (width === 820) {
      const three = await p.evaluate(() => {
        const store0 = __store();
        const skip = () => [...document.querySelectorAll('#mc-answer-walk button')].find(b => b.textContent.trim() === 'Skip').click();
        skip(); skip(); skip();
        const next = doorWalkCurrent().g.key;
        [...document.querySelectorAll('#mc-answer-walk button')].find(b => /^Leave/.test(b.textContent.trim())).click();
        const closed = document.getElementById('mc-answer-walk').hidden;
        document.getElementById('mc-answer-walk-btn').click();
        const t = document.getElementById('mc-answer-walk').textContent.trim();
        return { closed, four: /^Dish 4 of/.test(t), same: doorWalkCurrent().g.key === next, store: __store() === store0 };
      });
      check('820 3 Leave and come back: dish 4, the same dish, nothing written', three.closed && three.four && three.same && three.store, three);
      const threeB = await p.evaluate(() => {
        // two lunches or dinners with dish boxes, in menu order; their main box becomes a made-up typed dish (a main box
        // holding a tick still waits for an answer, as a carried main does); its words name Soy, so Sort lists nothing
        const m = getMenuData(), spots = [];
        ['1', '2', '3', '4'].forEach(w => DOOR_WALK_DAYS.forEach(d => ['lunch', 'dinner'].forEach(per => {
          const sl = ((m[w] || {})[d] || {})[per + '_slots'];
          if (spots.length < 2 && sl && typeof sl === 'object' && sl.main && !doorDayMealHasList(m[w][d], per)) spots.push([w, d, per]);
        })));
        const ov = loadMenuBaseOverlay();
        spots.forEach(([w, d, per], i) => {
          const sl = JSON.parse(JSON.stringify(m[w][d][per + '_slots']));
          sl.main = i === 0 ? { manual: 'Gate Soy Stew', flags: { hasSoy: true } } : { manual: 'Gate Soy Stew' };
          ov[w] = ov[w] || {}; ov[w][d] = ov[w][d] || {}; ov[w][d][per + '_slots'] = sl;
        });
        saveMenuBaseOverlay(ov);
        DOOR_WALK = null; document.getElementById('mc-answer-walk-btn').click();
        let gg, guard = 0;
        while (guard++ < 200) { gg = doorWalkCurrent().g; if (!gg || gg.key === 'gate soy stew') break; doorWalkSkip(); }
        if (!gg) return { none: true };
        const label = [...document.querySelectorAll('#mc-answer-walk .door-walk-answers button')].map(b => b.textContent.trim());
        const cb = document.querySelector('#mc-answer-walk input.door-walk-also');
        const defOn = !!(cb && cb.checked);
        const before = __snap();
        [...document.querySelectorAll('#mc-answer-walk .door-walk-answers button')].find(b => b.textContent.trim() === 'Yes, that is all it contains').click();
        const after = __snap();
        const [w2, d2, p2] = spots[1];
        const s2 = __slot(after, [w2, d2, p2, 'main'].join('|'));
        return { label, defOn, second: s2, meal2: (after[w2][d2][p2 + '_flags'] || {}).hasSoy === true, line2: /soy/i.test(after[w2][d2]['allergens_' + p2] || ''),
          halal: spots.every(([w, d, per]) => (before[w][d][per + '_flags'] || {}).halalCertifiedMeat === (after[w][d][per + '_flags'] || {}).halalCertifiedMeat) };
      });
      check('820 3b a dish on two meals whose first holds Soy: "Yes, that is all" gives the second Soy too, and its meal',
        !threeB.none && threeB.label.indexOf('Yes, that is all it contains') >= 0 && threeB.defOn && threeB.second && threeB.second.declared === true && (threeB.second.flags || {}).hasSoy === true && threeB.meal2 && threeB.line2 && threeB.halal, threeB);
    }

    if (width === 390) {
      // 4 Nothing to declare on a dish on one meal whose box holds no ticks
      const four = await p.evaluate(() => {
        DOOR_WALK = null; document.getElementById('mc-answer-walk-btn').click();
        let g, guard = 0;
        while (guard++ < 200) { g = doorWalkCurrent().g; if (!g) break; const a = g.places.filter(p => !p.why); if (a.length === 1 && g.places.length === 1 && !a[0].ticks.length && !doorWalkRecipeFor(a[0])) break; doorWalkSkip(); }
        if (!g) return { none: true };
        const pl = g.places[0], pk = doorWalkPlaceKey(pl);
        const before = __snap();
        const label = [...document.querySelectorAll('#mc-answer-walk .door-walk-answers button')].map(b => b.textContent.trim());
        [...document.querySelectorAll('#mc-answer-walk .door-walk-answers button')].find(b => b.textContent.trim() === 'Nothing to declare').click();
        const after = __snap();
        const diff = __diff(before, after, [pk]);
        const sa = __slot(before, pk), sb = __slot(after, pk);
        const exp = Object.assign({}, sa, { declared: true });
        openMenuEdit(pl.week, pl.day, pl.period);
        const dirty = doorMenuDraftIsDirty();
        _doorMenuDraftBaseline = null; closeMenuEdit(true);
        const st = document.getElementById('mc-answer-walk').textContent;
        return { name: g.name, label, diff, slotOk: JSON.stringify(sb) === JSON.stringify(exp), dirty, gone: !doorWalkAskable().some(x => x.key === g.key), status: /Saved: .* nothing to declare\. The menu words are unchanged\./.test(st) };
      });
      check('390 4 Nothing to declare (' + four.name + '): only the box gains declared; menu words, ticks, every other meal as before; the meal opens unchanged',
        !four.none && four.label[0] === 'Nothing to declare' && !four.diff.length && four.slotOk && !four.dirty && four.gone && four.status, four);
      const fourB = await p.evaluate(() => {
        const LINE = ['veganalt', 'vegextras', 'mainalt', 'halalextras', 'noporkalt'];
        DOOR_WALK = null; document.getElementById('mc-answer-walk-btn').click();
        let gg, guard = 0;
        while (guard++ < 200) { gg = doorWalkCurrent().g; if (!gg) break; const f = gg.places.find(p => !p.why); if (LINE.indexOf(doorBaseSlotId(f.id)) >= 0) break; doorWalkSkip(); }
        if (!gg) return { none: true };
        const first = gg.places.find(p => !p.why);
        [...document.querySelectorAll('#mc-answer-walk input.door-walk-also')].forEach(b => { if (b.checked) b.click(); });
        [...document.querySelectorAll('#mc-answer-walk .door-walk-answers button')].find(b => b.textContent.trim() === 'Tick what it contains').click();
        const meatBoxes = ['hasPork', 'hasBeef', 'hasChicken', 'hasTurkey'].filter(k => document.querySelector('#mc-answer-walk .door-walk-ticks input[value="' + k + '"]'));
        const key = ['hasSesame', 'hasSoy', 'hasMustard'].find(k => first.ticks.indexOf(k) < 0);
        const cb = document.querySelector('#mc-answer-walk .door-walk-ticks input[value="' + key + '"]');
        cb.checked = true; cb.dispatchEvent(new Event('change'));
        const before = __snap();
        document.querySelector('#mc-answer-walk .door-walk-ticks .btn-primary').click();
        const after = __snap();
        const B = before[first.week][first.day], A = after[first.week][first.day];
        const s = __slot(after, doorWalkPlaceKey(first));
        return { name: gg.name, box: first.id, meatBoxes, key, boxGot: (s.flags || {})[key] === true && s.declared === true,
          same: JSON.stringify(B[first.period + '_flags']) === JSON.stringify(A[first.period + '_flags']) && B['allergens_' + first.period] === A['allergens_' + first.period] };
      });
      check('390 4b a vegan or halal box (' + fourB.name + ', ' + fourB.box + ') answered with a tick: the box gets it; the meal ticks, allergen line and halal mark stay; no meat tick offered',
        !fourB.none && !fourB.meatBoxes.length && fourB.boxGot && fourB.same, fourB);
    }

    if (width === 320) {
      // 5 a dish on several meals; 6 Use the recipe
      const five = await p.evaluate(() => {
        DOOR_WALK = null; document.getElementById('mc-answer-walk-btn').click();
        let g, guard = 0;
        while (guard++ < 200) { g = doorWalkCurrent().g; if (!g) break; if (g.places.filter(p => !p.why).length >= 3) break; doorWalkSkip(); }
        if (!g) return { none: true };
        const ask = g.places.filter(p => !p.why), first = ask[0];
        const boxes = [...document.querySelectorAll('#mc-answer-walk input.door-walk-also')];
        const defaults = ask.slice(1).map(p => { const cb = boxes.find(b => b.dataset.place === doorWalkPlaceKey(p)); return { on: !!(cb && cb.checked), want: p.words === first.words && !p.own.length }; });
        const flag = FLAG_DEFS.find(d => !d.mealLevel && ask.every(p => p.ticks.indexOf(d.key) < 0) && d.key === 'hasSesame') || FLAG_DEFS.find(d => !d.mealLevel && ask.every(p => p.ticks.indexOf(d.key) < 0));
        // tick every other meal on, then untick the last (as a person does: a click each)
        const off = ask[ask.length - 1];
        boxes.forEach(b => { const want = b.dataset.place !== doorWalkPlaceKey(off); if (b.checked !== want) b.click(); });
        const chosen = ask.filter(p => p !== off);
        const before = __snap();
        [...document.querySelectorAll('#mc-answer-walk .door-walk-answers button')].find(b => b.textContent.trim() === 'Tick what it contains').click();
        // the panel redraws: the meal choices are kept
        const kept = [...document.querySelectorAll('#mc-answer-walk input.door-walk-also')].every(b => b.checked === (b.dataset.place !== doorWalkPlaceKey(off)));
        const go0 = document.querySelector('#mc-answer-walk .door-walk-ticks .btn-primary').disabled;
        const cb = document.querySelector('#mc-answer-walk .door-walk-ticks input[value="' + flag.key + '"]');
        cb.checked = true; cb.dispatchEvent(new Event('change'));
        document.querySelector('#mc-answer-walk .door-walk-ticks .btn-primary').click();
        const after = __snap();
        const keys = chosen.map(doorWalkPlaceKey);
        const diffOther = __diff(before, after, keys).filter(k => !chosen.some(p => k === p.week + p.day + '.' + p.period + '_flags' || k === p.week + p.day + '.allergens_' + p.period));
        const slotsOk = chosen.every(p => { const s = __slot(after, doorWalkPlaceKey(p)); return s.declared === true && s.flags[flag.key] === true && s.manual === __slot(before, doorWalkPlaceKey(p)).manual; });
        const offSame = JSON.stringify(__slot(after, doorWalkPlaceKey(off))) === JSON.stringify(__slot(before, doorWalkPlaceKey(off)));
        const mealGain = chosen.every(p => after[p.week][p.day][p.period + '_flags'][flag.key] === true
          && Object.keys(before[p.week][p.day][p.period + '_flags'] || {}).every(k => !before[p.week][p.day][p.period + '_flags'][k] || after[p.week][p.day][p.period + '_flags'][k]));
        const words = chosen.every(p => ['', '_veg', '_halal', '_sides', '_mainItem'].every(s => JSON.stringify(before[p.week][p.day][p.period + s]) === JSON.stringify(after[p.week][p.day][p.period + s])));
        const halal = chosen.every(p => (before[p.week][p.day][p.period + '_flags'] || {}).halalCertifiedMeat === (after[p.week][p.day][p.period + '_flags'] || {}).halalCertifiedMeat);
        return { halal, name: g.name, n: ask.length, defaults, kept, go0, flag: flag.key, diffOther, slotsOk, offSame, mealGain, words };
      });
      check('320 5 a dish on ' + five.n + ' meals (' + five.name + '): other meals start ticked only for the same words and no ticks; the choices survive Tick what it contains; an unticked meal is not written; the tick and answer reach each ticked meal; meal ticks only gain; words unchanged',
        !five.none && five.defaults.every(d => d.on === d.want) && five.kept && five.go0 === true && !five.diffOther.length && five.slotsOk && five.offSame && five.mealGain && five.words && five.halal, five);

      const six = await p.evaluate(() => {
        DOOR_WALK = null; document.getElementById('mc-answer-walk-btn').click();
        let g, guard = 0;
        while (guard++ < 200) { g = doorWalkCurrent().g; if (!g) break; if (doorWalkRecipeFor(g.places.find(p => !p.why))) break; doorWalkSkip(); }
        if (!g) return { none: true };
        const ask = g.places.filter(p => !p.why), first = ask[0];
        const recipe = doorWalkRecipeFor(first);
        [...document.querySelectorAll('#mc-answer-walk input.door-walk-also')].forEach(b => { b.checked = false; });
        const before = __snap();
        const label = [...document.querySelectorAll('#mc-answer-walk .door-walk-answers button')][0].textContent.trim();
        [...document.querySelectorAll('#mc-answer-walk .door-walk-answers button')][0].click();
        const after = __snap();
        const pk = doorWalkPlaceKey(first);
        const s = __slot(after, pk);
        const diffOther = __diff(before, after, [pk]).filter(k => k !== first.week + first.day + '.' + first.period + '_flags' && k !== first.week + first.day + '.allergens_' + first.period);
        const bf = before[first.week][first.day][first.period + '_flags'] || {}, af = after[first.week][first.day][first.period + '_flags'] || {};
        const words = ['', '_veg', '_halal', '_sides', '_mainItem'].every(x => JSON.stringify(before[first.week][first.day][first.period + x]) === JSON.stringify(after[first.week][first.day][first.period + x]));
        return { name: g.name, recipe: recipe.recipeName, label, linked: s.recipeName === recipe.recipeName && !s.manual && (s.displayText || s.recipeName) && String(s.recipeId || '') === String(recipe.recipeId || ''),
          shown: (s.displayText || s.recipeName).toLowerCase() === first.words.toLowerCase() || s.displayText === first.words,
          diffOther, gainOnly: Object.keys(bf).every(k => !bf[k] || af[k]), halal: bf.halalCertifiedMeat === af.halalCertifiedMeat, words };
      });
      const sixB = await p.evaluate(() => {
        let gg, guard = 0;
        DOOR_WALK = null; document.getElementById('mc-answer-walk-btn').click();
        while (guard++ < 200) { gg = doorWalkCurrent().g; if (!gg) break; if (doorWalkRecipeFor(gg.places.find(p => !p.why))) break; doorWalkSkip(); }
        if (!gg) return { none: true };
        const first = gg.places.find(p => !p.why), r = doorWalkRecipeFor(first);
        DOOR_RECIPE_DATA.push(Object.assign({}, r, { recipeId: 'gate-duplicate' }));
        const offered = !!doorWalkRecipeFor(first);
        DOOR_RECIPE_DATA.pop();
        return { name: gg.name, offered, back: !!doorWalkRecipeFor(first) };
      });
      check('320 6b a recipe name two records hold is not offered (' + sixB.name + ')', !sixB.none && !sixB.offered && sixB.back, sixB);
      check('320 6 Use the recipe (' + six.name + ' → ' + six.recipe + '): linked, its words kept on the menu; nothing else moves; the meal ticks only gain',
        !six.none && six.label === 'Use the recipe “' + six.recipe + '”' && six.linked && six.shown && !six.diffOther.length && six.gainOnly && six.halal && six.words, six);
    }
    await p.close();
  }
} catch (e) {
  check('the gate ran', false, String(e && e.stack || e));
} finally {
  await browser.close();
}
check('7 no uncaught browser errors', errors.length === 0, errors.slice(0, 5));
const failed = results.filter((r) => !r.pass);
console.log((results.length - failed.length) + '/' + results.length + ' passed');
process.exit(failed.length ? 1 : 0);
