// tests/browser/plate_warnings_b.mjs — 2026-12-06. The calmer meal panel, slice b (Jason: "Follow leans on all four,
// start with the small fixes. Review at each slice. Let's just ensure we aren't losing any important functionality.").
// doorPlateWarnings() lists what the meal panel shows that asks for attention, box by box and plate by plate, so slice c
// can close a plate card without hiding a problem. Every warning the panel draws carries data-door-warn="<kind>".
// Checks:
//   1  on every published meal (84), at 2000 px, the collector and the drawn warnings agree: each box, each plate card,
//      Other plates and the meal line, kind by kind; and every shown data-door-warn in the panel is counted once;
//   2  each kind of warning is made on a made-up meal and found by both: a typed dish, words not saved, a recipe link that
//      no longer resolves, CODEX listing an allergen not ticked, a label not checked, a link offer, words replaced, a
//      plate-item question, a usually-served-with offer, an anaphylactic meal not named, no resident list, an item card
//      not answered, and a recipe off the list;
//   3  a box changed after opening moves the count with it (answering a typed dish takes its warning away);
//   4  at 390 px the same agreement holds on a sample of meals;
//   5  doorRevealSlot brings a box into view and gives it the cursor, and says false for a box not on the meal;
//   6  no uncaught browser errors.
// Made-up residents only; no network, nothing sent.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
import { published } from '../helpers/published.mjs';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire(path.resolve('../conc-kitchen-expo/package.json'))('playwright'); }
const { chromium } = pw;
const source = path.resolve(process.env.DOOR_GATE_HTML || 'index.html');
const results = [], errors = [];
const check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (!pass && detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 900) : '')); };
const menu = published('menu_current.json').menu;
const DAYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
const meals = [];
for (const w of ['1', '2', '3', '4']) for (const d of DAYS) for (const p of ['breakfast', 'lunch', 'dinner']) if (menu[w] && menu[w][d] && menu[w][d][p]) meals.push([+w, d, p]);
const browser = await chromium.launch();
const pause = (p, ms = 150) => p.waitForTimeout(ms);
async function boot(width) {
  const p = await browser.newPage({ viewport: { width, height: 900 } });
  p.on('pageerror', (e) => errors.push(width + ': ' + e.message));
  p.on('dialog', async (x) => { await x.accept(); });
  await p.route(/^https?:/, (r) => r.abort());
  await p.addInitScript((m) => { localStorage.setItem('concUploadedMenu', JSON.stringify(m)); localStorage.setItem('concMenuBase', '{}'); localStorage.setItem('concAltFlagSweepV1', 'done'); window.Chart = function () { return { destroy() {}, update() {} }; }; }, menu);
  await p.goto(pathToFileURL(source).href);
  await p.waitForFunction(() => typeof openMenuEdit === 'function');
  await p.evaluate(() => { showScreen('menu-config'); });
  await pause(p, 400);
  return p;
}
// The comparison, run in the page: collector vs drawn markers, container by container.
const compare = () => {
  if (typeof doorPlateWarnings !== 'function') return { ok: false, why: 'no doorPlateWarnings' };
  // Re-pinned 2026-12-06 (calmer meal panel, slice c): the plate cards open and close, and a closed card hides its boxes.
  // This check compares the drawn warnings with the list, so it opens every card first; the closed cards' counts are
  // checked by tests/browser/plate_cards_c.mjs.
  if (typeof doorSetPlateCardOpen === 'function') ['regular', 'vegan', 'halal', 'other'].forEach((k) => doorSetPlateCardOpen(k, true));
  // Re-pinned 2026-12-09 (plate rows u1): each other plate is a row whose body folds; open every row before comparing.
  // A folded row chip is checked against the collector by tests/browser/plate_rows_u1.mjs.
  if (typeof DOOR_PROW_OPEN !== 'undefined') { doorProwKeys().forEach((k) => DOOR_PROW_OPEN.add(k)); doorProwRefresh(); }
  // Review fold (P3): a warning inside a closed <details> is hidden unless it sits in that details' own <summary>.
  const shown = (el) => { for (let e = el; e && e.nodeType === 1; e = e.parentElement) { if (getComputedStyle(e).display === 'none') return false; if (e.tagName === 'DETAILS' && e !== el && !e.open) { const sm = el.closest('summary'); if (!sm || sm.parentElement !== e) return false; } } return true; };
  const kinds = (root) => [...root.querySelectorAll('[data-door-warn]')].filter(shown).map((e) => e.getAttribute('data-door-warn') + (e.getAttribute('data-quiet') ? ':quiet' : '')).sort();
  const res = doorPlateWarnings();
  const bad = [];
  const panel = document.getElementById('mc-slot-panel');
  panel.querySelectorAll('[data-slot]').forEach((card) => {
    const id = card.getAttribute('data-slot');
    const want = doorSlotWarnings(id).map((w) => w.kind + (w.quiet ? ':quiet' : '')).sort();
    const got = kinds(card);
    if (JSON.stringify(want) !== JSON.stringify(got)) bad.push({ box: id, want, got });
  });
  panel.querySelectorAll('section.door-plate-card[data-plate]').forEach((sec) => {
    const key = sec.getAttribute('data-plate');
    const want = (res[key] || []).filter((w) => w.where !== 'summary').map((w) => w.kind + (w.quiet ? ':quiet' : '')).sort();
    const got = kinds(sec);
    if (JSON.stringify(want) !== JSON.stringify(got)) bad.push({ plate: key, want, got });
  });
  // Re-pinned 2026-12-06 (calmer meal panel, slice e): the soft and plain panel (mc-alt-meals) now sits inside the list of
  // other plates (mc-kitchen-alts), so a root held by another root is read once, through it.
  const otherRoots = ['mc-kitchen-alts', 'mc-alt-meals'].map((id) => document.getElementById(id)).filter(Boolean)
    .filter((r, i, all) => !all.some((o) => o !== r && o.contains(r)));
  const otherGot = otherRoots.flatMap((r) => kinds(r)).sort();
  const otherWant = res.other.map((w) => w.kind).sort();
  if (JSON.stringify(otherWant) !== JSON.stringify(otherGot)) bad.push({ plate: 'other', want: otherWant, got: otherGot });
  const mealGot = [...document.querySelectorAll('#mc-menu-edit-panel [data-door-warn="off-list"]')].filter(shown).length;
  if (mealGot !== res.meal.filter((w) => w.kind === 'off-list').length) bad.push({ plate: 'meal', want: res.meal, got: mealGot });
  // The summary under the plates: each line it draws is counted for the plate it names (where: 'summary').
  const sumEl = document.getElementById('mc-slot-name-preview');
  const sumGot = sumEl ? kinds(sumEl) : [];
  const sumWant = ['meal', 'regular', 'vegan', 'halal'].flatMap((k) => res[k].filter((w) => w.where === 'summary' || (k === 'meal' && w.kind !== 'off-list')).map((w) => w.kind)).sort();
  if (JSON.stringify(sumWant) !== JSON.stringify(sumGot)) bad.push({ plate: 'summary', want: sumWant, got: sumGot });
  // Review fold (P3): any amber or red text the panel shows must be a tagged warning, or on the list below.
  const probe = (c) => { const x = document.createElement('span'); x.style.color = c; document.body.appendChild(x); const v = getComputedStyle(x).color; x.remove(); return v; };
  const warnRgb = new Set(['var(--warn-ink, #92400e)', 'var(--danger-ink, #991b1b)', 'var(--danger-ink, #b91c1c)', 'var(--red-text, #b91c1c)', 'var(--amber-text, #92400e)', '#92400e', '#991b1b', '#b91c1c', '#dc2626', '#d97706', '#b45309'].map(probe));
  const allowed = (e) => {
    if (e.closest('[data-door-warn]') || e.querySelector('[data-door-warn]')) return true;   // a warning, or the lead-in to its tagged parts
    // Re-pinned 2026-12-06 (calmer meal panel, slice f): the meal box is no amber panel any more and a typed box carries
    // no "Unlinked (manual)" badge, so neither is allowed here now; the soft plate allergen button reads "Contains (n)".
    if (/^Contains \(\d+\)$/.test(e.textContent.trim())) return true;   // a button label
    if (e.hasAttribute('data-door-chip')) return true;   // re-pinned 2026-12-09 (plate rows u1): a row chip, checked by plate_rows_u1
    const card = e.closest('.door-alt-plate');
    if (card && card.querySelector('[data-door-warn="alt-unanswered"]') && /Not answered yet$/.test(e.textContent.trim())) return true;   // counted by its card
    if (e.closest('#mc-slot-name-preview') && /: label not checked$/.test(e.textContent.trim())) return true;   // repeats a box tag; line versions are label-summary
    if (e.closest('#mc-what-changes, .door-lead-panel, #mc-menu-edit-footer, #door-alt-save-issue')) return true;   // outside the plate cards: the check view (slice g)
    return false;
  };
  const stray = [...document.querySelectorAll('#mc-menu-edit-panel *')].filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && warnRgb.has(getComputedStyle(e).color) && shown(e) && e.getBoundingClientRect().width > 0 && !allowed(e)).map((e) => e.textContent.trim().slice(0, 80));
  if (stray.length) bad.push({ untagged: stray.slice(0, 5) });
  const all = [...document.querySelectorAll('#mc-menu-edit-panel [data-door-warn]')].filter(shown).length;
  const counted = ['meal', 'regular', 'vegan', 'halal', 'other'].reduce((n, k) => n + res[k].length, 0);
  if (all !== counted) bad.push({ total: { drawn: all, counted } });
  return { ok: !bad.length, bad, counted, kinds: ['meal', 'regular', 'vegan', 'halal', 'other'].flatMap((k) => res[k].map((w) => k + ':' + w.kind)) };
};
const openMeal = async (p, w, d, per) => { await p.evaluate(([w, d, per]) => { if (mcMenuEditKey) { _doorMenuDraftBaseline = null; closeMenuEdit(true); } openMenuEdit(w, d, per); }, [w, d, per]); await pause(p, 120); };

try {
  // 1: every published meal at 2000 px.
  const p = await boot(2000);
  await p.evaluate((src) => { window.__cmp = eval(src); }, '(' + compare.toString() + ')');
  const mismatched = [], seen = new Set();
  let total = 0;
  for (const [w, d, per] of meals) {
    await openMeal(p, w, d, per);
    const r = await p.evaluate(compare);
    if (!r.ok) mismatched.push({ meal: w + ' ' + d + ' ' + per, bad: r.bad || r.why });
    (r.kinds || []).forEach((k) => seen.add(k));
    total += r.counted || 0;
  }
  check('1 on every published meal the collector and the drawn warnings agree (' + meals.length + ' meals, ' + total + ' warnings)', meals.length === 84 && mismatched.length === 0, mismatched.slice(0, 4));

  // 2: each kind made on a made-up meal.
  const made = await p.evaluate(async () => {
    const out = {};
    const run = () => { renderSlots(); updateSlotSummary(); };
    const cmp = () => { const r = window.__cmp(); return r; };
    _doorMenuDraftBaseline = null; closeMenuEdit(true);
    openMenuEdit(3, 'SUNDAY', 'dinner');
    REGISTRY_LIST.splice(0, REGISTRY_LIST.length);
    DOOR_RECIPE_DATA = DOOR_RECIPE_DATA.concat([
      { recipeName: 'Audit Peanut Stew', recipeId: 'audit-peanut-stew', allergens: ['Peanuts (Peanut butter)'], category: 'protein', stream: 'regular' },
      { recipeName: 'Audit Bolognese', recipeId: 'audit-bolognese', allergens: ['None'], category: 'protein', stream: 'regular', servedWith: [{ name: 'Audit Pasta', role: 'starch' }] },
      { recipeName: 'Audit Label Dish', recipeId: 'audit-label', allergens: null, category: 'protein', stream: 'regular' },
    ]);
    const S = MEAL_SLOT_STATE;
    // typed dish (new), words held, broken link, CODEX lists, label, link offer
    S.starch = { manual: 'Audit Mash', flags: {} };
    S.vegside = { recipeName: 'Audit Gone', recipeId: 'audit-gone', flags: {} };
    S.main = { recipeName: 'Audit Peanut Stew', recipeId: 'audit-peanut-stew', flags: {} };
    S.mainalt = { recipeName: 'Audit Label Dish', recipeId: 'audit-label', flags: {}, labelUnchecked: true };
    SLOT_HELD.veganalt = { typed: 'Audit Bol', kind: 'start', recipe: 'Audit Bolognese' };
    run();
    out.a = cmp();
    // link offer and words replaced
    S.main = { manual: 'audit peanut stews', flags: {} };
    S.vegside = { recipeName: 'Audit Bolognese', recipeId: 'audit-bolognese', displayText: 'Audit Bolognese', flags: {}, _replaced: 'Audit Old Veg' };
    delete SLOT_HELD.veganalt;
    run();
    out.b = cmp();
    // usually served with, a plate-item question
    slotSelect('main', 'Audit Bolognese');
    await new Promise((r) => setTimeout(r, 50));
    slotAutoSave('xtra', 'Audit Pickles');
    await new Promise((r) => setTimeout(r, 50));
    run();
    out.c = cmp();
    // the anaphylactic meal not named (made-up resident), Other plates item card not answered
    REGISTRY_LIST.push({ room: '901a', name: 'Audit Resident', tags: ['No Peanuts'], section: 'Regular', accommodations: ['No Peanuts'], allergens: ['No Peanuts'], isAnaph: true });
    S.main = { recipeName: 'Audit Peanut Stew', recipeId: 'audit-peanut-stew', flags: { hasPeanuts: true } };
    run();
    out.d = cmp();
    REGISTRY_LIST.splice(0, REGISTRY_LIST.length);
    doorAddPlateRow('anaphAlt');
    run();
    out.e = cmp();
    doorAddPlateRow('gfAlt');
    const gf = document.getElementById('mc-kalt-gfAlt');
    if (gf) { gf.value = 'Audit Plain Chicken'; gf.dispatchEvent(new Event('input')); }
    run();
    out.f = cmp();
    // a list item off the recipe list
    S.platextras = { recipeName: 'Audit Gone Item', recipeId: 'audit-gone-item', flags: {}, inName: false };
    run();
    out.g = cmp();
    // the line follows the boxes: fixing the item takes it away again
    S.platextras = { manual: 'Audit Pickles', flags: {}, declared: true, inName: false };
    run();
    out.h = cmp();
    // more kinds: menu words offer, halal plate names pork, a line note, no allergen source, REQUIRED
    S.vegside = { recipeName: 'Audit Bolognese', recipeId: 'audit-bolognese', displayText: 'Zzz Audit Other Words', flags: {} };
    S.mainalt = { manual: 'Audit Pork Ribs', flags: { hasPork: true }, declared: true };
    run();
    out.i = cmp();
    slotAutoSave('starch', 'Audit Chicken Strips');
    await new Promise((r) => setTimeout(r, 50));
    ALT_MEALS.splice(0, ALT_MEALS.length); ALT_MEALS_NONE = false;
    run();
    out.j = cmp();
    return out;
  }).catch((e) => ({ err: String(e) }));
  const allKinds = new Set(Object.values(made).flatMap((r) => (r && r.kinds) || []).map((k) => k.split(':')[1]));
  const needed = ['typed', 'held', 'binding', 'codex-lists', 'label', 'link-suggest', 'replaced', 'served-with', 'plate-item', 'anaph-missing', 'nolist-anaph', 'alt-unanswered',
    'route-offer', 'halal-pork', 'label-summary', 'typed-summary', 'line-note', 'alt-required'];
  const missing = needed.filter((k) => !allKinds.has(k));
  const disagree = Object.entries(made).filter(([, r]) => !r || !r.ok).map(([k, r]) => ({ step: k, bad: r && (r.bad || r.why || r.err) }));
  check('2 every kind of warning is made on a made-up meal, and the collector and the screen agree each time', !made.err && missing.length === 0 && disagree.length === 0, { missing, disagree, err: made.err });
  check('2b a recipe off the list is a red line above the plates as soon as it is set, counted, and gone once fixed', !!made.g && (made.g.kinds || []).includes('meal:off-list') && made.g.ok && !!made.h && made.h.ok && !(made.h.kinds || []).includes('meal:off-list'), { g: made.g, h: made.h });

  // 3: answering a typed dish takes its warning away.
  const answered = await p.evaluate(() => {
    _doorMenuDraftBaseline = null; closeMenuEdit(true);
    openMenuEdit(3, 'SUNDAY', 'dinner');
    MEAL_SLOT_STATE.starch = { manual: 'Audit Mash', flags: {} };
    renderSlots(); updateSlotSummary();
    const mash = () => doorPlateWarnings().regular.filter((w) => w.kind === 'typed' && w.slot === 'starch').length;
    const before = mash();
    slotDeclareNothing('starch');
    const after = mash();
    return { before, after, agree: window.__cmp().ok };
  });
  check('3 answering a typed dish takes its warning away, and the screen agrees', answered.before === 1 && answered.after === 0 && answered.agree, answered);

  // 5: doorRevealSlot
  const reveal = await p.evaluate(() => {
    const panel = document.getElementById('mc-menu-edit-panel');
    window.scrollTo(0, 0);
    const ok = doorRevealSlot('vegside');
    const box = document.getElementById('slot-search-vegside');
    const r = box.getBoundingClientRect();
    return { ok, focused: document.activeElement === box, inView: r.top >= 0 && r.bottom <= innerHeight, none: doorRevealSlot('no-such-box') };
  });
  check('5 doorRevealSlot brings a box into view with the cursor in it, and says false for a box not on the meal', reveal.ok === true && reveal.focused && reveal.inView && reveal.none === false, reveal);
  await p.close();

  // 4: phone, a sample of meals.
  const q = await boot(390);
  await q.evaluate((src) => { window.__cmp = eval(src); }, '(' + compare.toString() + ')');
  const sample = meals.filter((_, i) => i % 7 === 0);
  const phoneBad = [];
  for (const [w, d, per] of sample) {
    await openMeal(q, w, d, per);
    const r = await q.evaluate(compare);
    if (!r.ok) phoneBad.push({ meal: w + ' ' + d + ' ' + per, bad: r.bad || r.why });
  }
  check('4 at 390 px the collector and the screen agree (' + sample.length + ' meals)', phoneBad.length === 0, phoneBad.slice(0, 3));
  await q.close();
  check('6 no uncaught browser errors', errors.length === 0, errors.slice(0, 5));
} finally { await browser.close(); }
const failed = results.filter((r) => !r.pass);
console.log(`${results.length - failed.length}/${results.length} passed`);
process.exitCode = failed.length ? 1 : 0;
