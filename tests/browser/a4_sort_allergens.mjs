// A4 (HOUSE walkthrough fix plan §3 A4, ruling W1; 2026-11-29), in the real page on the published menu and overlay,
// network blocked. Until A3a the main box held the whole meal ticks, so a regular-plate box can hold an allergen its own
// recipe or words do not name. Menu Config lists each one once (Sort the allergens), with the dish DOOR can read as its
// owner; Jason or a named lead sorts it.
//   1  the list follows the rule on every published lunch and dinner: each listed tick is one its box does not name (or a
//      meal tick no box holds), never a meal mark (Spicy, Carb-swap, Halal-certified meat, Processed Meat);
//   2  without a lead the list is read-only, and a write is refused;
//   3  Leave them on their dish takes an already-owned tick off the main; the plate, its CONTAINS and its seats stay;
//   4  Move to: the tick moves to the dish that names it; the plate stays;
//   5  Yes, they are its: the ticks stay on the dish, it leaves the list, Yes, that is all marks it answered, and an Edit
//      Menu save keeps the answer;
//   6  Not on this plate asks first (Go back changes nothing); taken off, it leaves the meal when no other dish holds it;
//   6b (review fold P1) Not on this plate on a tick another dish names moves it there; the meal keeps the allergen;
//   7  a plate tick no dish holds moves to a dish;
//   8  after a sort the meal opens and an unchanged Save writes nothing (the sort is what Edit Menu would save).
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
import { published, live } from '../helpers/published.mjs';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire(path.resolve('../conc-kitchen-expo/package.json'))('playwright'); }
const { chromium } = pw;
const source = path.resolve(process.env.DOOR_GATE_HTML || 'index.html');
const results = [], errors = [];
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (!pass ? ' ' + String(JSON.stringify(detail)).slice(0, 900) : '')); };
// 2026-12-07 (docs/DOOR_LIVE_MENU_TESTS_PLAN_2026-12-04.md §7): 1 is a rule over every published meal, so it reads the
// live files (live()); 2 to 8 act on named meals, so they start from the frozen publication (published()).
const page = async ({ m, o }) => {
  const pg = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  pg.on('pageerror', (e) => errors.push(e.message));
  pg.on('dialog', async (d) => { await d.accept(); });
  await pg.route(/^https?:/, (r) => r.abort());
  await pg.addInitScript(({ m, o }) => {
    if (sessionStorage.getItem('_s')) return; sessionStorage.setItem('_s', '1');
    localStorage.setItem('concUploadedMenu', JSON.stringify(m)); localStorage.setItem('concMenuBase', JSON.stringify(o));
    localStorage.setItem('concOperatorName', 'QA');
    window.Chart = function () { return { destroy() {}, update() {} }; };
  }, { m, o });
  await pg.goto(pathToFileURL(source).href);
  await pg.waitForFunction(() => typeof getMenuData === 'function' && typeof openMenuEdit === 'function');
  return pg;
};
const browser = await chromium.launch();
const today = await page({ m: live('menu_current.json').menu, o: live('menu_overlay.json') });
const p = await page({ m: published('menu_current.json').menu, o: published('menu_overlay.json') });
try {
  const r1 = await today.evaluate(() => {
    if (typeof doorSortList !== 'function') return { missing: true };
    const marks = new Set(FLAG_DEFS.filter((d) => d.mealLevel).map((d) => d.key));
    const list = doorSortList();
    const bad = [];
    list.forEach((x) => {
      // Re-pinned 2026-11-30 (F4 data, publication 78): Wk1 THU lunch stores Also on the plate as a list; the sort list
      // names each item by its key (platextras, platextras_2), so read the boxes flat.
      const raw = getMenuData()[x.week][x.day][x.period + '_slots'];
      const sl = typeof doorSlotsFlat === 'function' ? doorSlotsFlat(raw) : raw;
      x.held.forEach((h) => { if (marks.has(h.key) || doorSortBoxNames(sl[h.id])[h.key] || sl[h.id].flags[h.key] !== true) bad.push(x.week + x.day + h.id + h.key); });
      x.plate.forEach((pl) => { if (marks.has(pl.key)) bad.push('plate ' + pl.key); });
    });
    const n = list.reduce((t, x) => t + x.held.length + x.plate.length, 0);
    return { meals: list.length, n, bad, kinds: list.reduce((o, x) => { x.held.forEach((h) => { o[h.kind] = (o[h.kind] || 0) + 1; }); o.plate = (o.plate || 0) + x.plate.length; return o; }, {}) };
  });
  // 2026-12-04 (docs/DOOR_LIVE_MENU_TESTS_PLAN_2026-12-04.md M4; Jason: "Follow lean"): this check required more than 50
  // allergens to sort on more than 20 meals, so it would go red as leads sort them. The list is whatever the rule gives,
  // any size (0 included). Recorded 2026-12-04 from publication 2026-12-04T14:18:08.992Z (menu_current.json
  // _meta.exported): 208 to sort on 52 meals (plate 16, none 154, already 22, owner 16; 205 at A4, 2026-11-29).
  check('1 the list follows the rule and names no meal mark (' + r1.n + ': ' + JSON.stringify(r1.kinds) + ' on ' + r1.meals + ' meals)', !r1.missing && r1.bad.length === 0, r1);
  // 2. read-only without a lead
  const r2 = await p.evaluate(async () => {
    window.publishAndSync = () => {}; window.showToast = () => {};
    renderMenuConfig(); renderSortAllergens();
    const el = document.getElementById('mc-sort-allergens');
    const buttons = el.querySelectorAll('button').length;
    const before = localStorage.getItem('concMenuBase');
    const wrote = doorSortTidy('1', 'MONDAY', 'dinner');
    return { shown: el.style.display !== 'none', buttons, wrote, same: localStorage.getItem('concMenuBase') === before, why: /lead|Read-only/.test(el.textContent) };
  });
  check('2 without a lead the list shows with no buttons, says why, and a write is refused', r2.shown && r2.buttons === 0 && r2.wrote === false && r2.same && r2.why, r2);
  // 3 to 8, as a lead
  const r3 = await p.evaluate(async () => {
    doorRulesWhoHere = () => ({ canEdit: true, why: '' });
    const asked = []; let answer = true;
    window.doorAsk = async (q) => { asked.push(q); return typeof answer === 'function' ? answer(q) : answer; };
    const meal = (w, d, per) => { const x = getMenuData()[w][d]; return { flags: JSON.parse(JSON.stringify(x[per + '_flags'] || {})), slots: JSON.parse(JSON.stringify(x[per + '_slots'] || {})) }; };
    // each plate's allergens as a set (a move to a shared side can change the order a line lists them in)
    const facts = (w, d, per) => { const f = doorPlateFactsFor(w, d, per, { noDated: true }); const set = (x) => String(x || '').split(',').map((t) => t.trim()).filter(Boolean).sort().join(','); return f ? [set(f.allergenStr), set(f.vegAllergenStr), set(f.halalAllergenStr)] : null; };
    const seats = (w, d, per) => JSON.stringify((computePlatingData(per, Number(w), d) || { sections: [] }).sections.map((s) => [s.rule.key, s.residents.length]));
    const list = doorSortList();
    const out = {};
    // 3. tidy: the first meal with an already-owned tick
    const t = list.find((x) => x.held.some((h) => h.kind === 'already'));
    const tw = [t.week, t.day, t.period], th = t.held.find((h) => h.kind === 'already');
    const b3 = meal(...tw), f3 = facts(...tw), s3 = seats(...tw);
    doorSortTidy(...tw);
    const a3 = meal(...tw);
    out.tidy = { off: a3.slots[th.id].flags[th.key] !== true, owner: a3.slots[th.to].flags[th.key] === true, flags: JSON.stringify(a3.flags) === JSON.stringify(b3.flags),
      facts: JSON.stringify(facts(...tw)) === JSON.stringify(f3), seats: seats(...tw) === s3, gone: !doorSortList().some((x) => x.week === t.week && x.day === t.day && x.period === t.period && x.held.some((h) => h.kind === 'already')) };
    // 4. move to the owner
    const m = doorSortList().find((x) => x.held.some((h) => h.kind === 'owner'));
    const mw = [m.week, m.day, m.period], mh = m.held.find((h) => h.kind === 'owner');
    const b4 = meal(...mw), f4 = facts(...mw);
    doorSortMove(...mw, mh.id, mh.key, mh.to);
    const a4 = meal(...mw);
    out.move = { off: a4.slots[mh.id].flags[mh.key] !== true, on: a4.slots[mh.to].flags[mh.key] === true, flags: JSON.stringify(a4.flags) === JSON.stringify(b4.flags), facts: JSON.stringify(facts(...mw)) === JSON.stringify(f4) };
    // 5. yes, they are its, then yes, that is all (a typed box)
    // a typed dish with nothing else waiting in the sort (review fold P2: only then is Is that everything asked)
    const k = doorSortList().find((x) => x.held.some((h) => h.kind === 'none' && !h.linked && !x.held.some((y) => y.id === h.id && y.kind !== 'none')));
    const kw = [k.week, k.day, k.period], kh = k.held.find((h) => h.kind === 'none' && !h.linked && !k.held.some((y) => y.id === h.id && y.kind !== 'none'));
    answer = true;
    await doorSortKeepAll(...kw, kh.id);
    const a5 = meal(...kw);
    out.keepAll = { confirmed: (a5.slots[kh.id].confirmed || []).indexOf(kh.key) >= 0, declared: a5.slots[kh.id].declared === true, flag: a5.flags[kh.key] === true,
      asked: /Is that everything/.test((asked[asked.length - 1] || {}).title || ''),
      gone: !doorSortList().some((x) => x.week === k.week && x.day === k.day && x.period === k.period && x.held.some((h) => h.id === kh.id && h.kind === 'none')) };
    openMenuEdit(Number(k.week), k.day, k.period); out.keepAll.snapKeeps = ((_buildSlotSnapshot()[kh.id] || {}).confirmed || []).indexOf(kh.key) >= 0; closeMenuEdit(true);
    // 6. not on this plate: Go back changes nothing; taken off, it leaves the meal
    const o = doorSortList().find((x) => x.held.some((h) => h.kind === 'none' && !x.held.some((y) => y !== h && y.key === h.key)));
    const ow = [o.week, o.day, o.period];
    const oh = o.held.find((h) => h.kind === 'none' && !o.held.some((y) => y !== h && y.key === h.key));
    const b6 = localStorage.getItem('concMenuBase');
    answer = false; await doorSortOff(...ow, oh.id, oh.key);
    const back = localStorage.getItem('concMenuBase') === b6;
    answer = true; await doorSortOff(...ow, oh.id, oh.key);
    const a6 = meal(...ow);
    const otherHolds = ['main', 'starch', 'vegside', 'xtra', 'extras'].some((id) => a6.slots[id] && (a6.slots[id].flags || {})[oh.key] === true);
    // review fold (P1): an owner row, then Not on this plate: the dish that names it takes it; the meal keeps the allergen
    const w6 = doorSortList().find((x) => x.held.some((h) => h.kind === 'owner'));
    if (w6) { const h6 = w6.held.find((h) => h.kind === 'owner'); const ww = [w6.week, w6.day, w6.period];
      answer = true; await doorSortOff(...ww, h6.id, h6.key); const a6b = meal(...ww);
      out.ownerOff = { kept: a6b.flags[h6.key] === true, moved: (a6b.slots[h6.to].flags || {})[h6.key] === true, off: (a6b.slots[h6.id].flags || {})[h6.key] !== true,
        said: /has it, so the plate keeps/.test(((asked[asked.length - 1] || {}).lines || [''])[0]) }; } else out.ownerOff = { none: true };
    out.off = { back, danger: asked.some((q) => q.danger && /Take .* off/.test(q.title || '')), offBox: a6.slots[oh.id].flags[oh.key] !== true, mealOff: otherHolds ? true : a6.flags[oh.key] !== true };
    // 7. a plate tick moves to a dish
    const pl = doorSortList().find((x) => x.plate.length && x.boxes.length);
    if (pl) {
      const pw7 = [pl.week, pl.day, pl.period], pk = pl.plate[0].key, to = pl.plate[0].to || pl.boxes[0].id;
      const b7 = meal(...pw7);
      doorSortMove(...pw7, 'plate', pk, to);
      const a7 = meal(...pw7);
      out.plate = { on: a7.slots[to].flags[pk] === true, flag: a7.flags[pk] === b7.flags[pk], gone: !doorSortMeal(getMenuData()[pl.week][pl.day], pl.period).plate.some((q) => q.key === pk) };
    } else out.plate = { none: true };
    // 8. the sorted meal opens, and an unchanged Save writes nothing
    const before8 = localStorage.getItem('concMenuBase');
    openMenuEdit(Number(t.week), t.day, t.period);
    const dirty = doorMenuDraftIsDirty();
    const would = doorEditorDraftFlags(doorEditorTickUnion());
    const stored = getMenuData()[t.week][t.day][t.period + '_flags'];
    const lost = Object.keys(stored).filter((x) => stored[x] === true && would[x] !== true);
    await Promise.race([saveMenuEdit(), new Promise((res) => setTimeout(res, 3000))]);
    if (mcMenuEditKey) closeMenuEdit(true);
    out.reopen = { dirty, lost, same: localStorage.getItem('concMenuBase') === before8 };
    return out;
  });
  check('3 Leave them on their dish: off the main, on its owner; the meal ticks, plates and seats stay', Object.values(r3.tidy).every(Boolean), r3.tidy);
  check('4 Move to: the tick moves to the dish that names it; the plate stays', Object.values(r3.move).every(Boolean), r3.move);
  check('5 Yes, they are its: kept on the dish, off the list; Yes, that is all marks it answered', Object.values(r3.keepAll).every(Boolean), r3.keepAll);
  check('6 Not on this plate asks first in red; Go back changes nothing; taken off, it leaves the meal', Object.values(r3.off).every(Boolean), r3.off);
  check('6b Not on this plate on a tick another dish names: that dish takes it, and the plate keeps the allergen', r3.ownerOff.none || Object.values(r3.ownerOff).every(Boolean), r3.ownerOff);
  check('7 a plate tick no dish holds moves to a dish; the plate keeps it', r3.plate.none || Object.values(r3.plate).every(Boolean), r3.plate);
  check('8 a sorted meal opens unchanged and loses no tick; an unchanged Save writes nothing', r3.reopen.dirty === false && r3.reopen.lost.length === 0 && r3.reopen.same, r3.reopen);
  check('no uncaught browser errors', errors.length === 0, errors);
} finally { await browser.close(); }
const failed = results.filter((x) => !x.pass).length;
console.log((results.length - failed) + '/' + results.length + ' passed');
if (failed) process.exit(1);
