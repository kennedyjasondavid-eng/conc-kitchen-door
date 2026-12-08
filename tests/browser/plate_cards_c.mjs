// tests/browser/plate_cards_c.mjs — 2026-12-06. Calmer meal panel, slice c (Jason: "Follow leans on all four ... Review
// at each slice. Let's just ensure we aren't losing any important functionality"): each plate card (Regular, Vegan,
// Halal, Other plates) opens and closes on its head.
// Checks, at 2000 px (side panel) and 390 px (phone):
//   1 on every published meal the regular plate opens open and the others closed (unless a card holds a red warning);
//     a closed card names its main dish and its count equals the warning list (doorPlateWarnings); every box is still
//     drawn; opening a meal changes nothing;
//   2 a head opens and closes its card (aria-expanded follows), by click and by keyboard; the choice is kept while the
//     meal is open (a box edited, the boxes drawn again) and reset when another meal opens;
//   3 a card holding a red warning opens by itself, and stays closed once someone closes it, its count in red;
//   4 the places that point at a box open its card first: doorRevealSlot, Name their meal now, + Add a plate for;
//   5 no uncaught browser errors.
// Made-up dishes only; no network, nothing sent.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
import { published } from '../helpers/published.mjs';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire(path.resolve('../conc-kitchen-expo/package.json'))('playwright'); }
const { chromium } = pw;
const source = path.resolve(process.env.DOOR_GATE_HTML || 'index.html');
const results = [], errors = [];
const check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (!pass && detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 900) : '')); };
const menu = published('menu_current.json').menu;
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
  await p.evaluate(() => showScreen('menu-config'));
  await pause(p, 400);
  return p;
}
// The cards as drawn, and what the warning list says each holds.
const READ = () => {
  const pw = doorPlateWarnings();
  // Re-pinned 2026-12-08 (two lists slice q): the other plates are rows of Who gets what, never a folded card; the census
  // checks below that they are drawn and never hidden.
  return ['regular', 'vegan', 'halal'].map((k) => {
    const sec = document.querySelector('[data-plate-card="' + k + '"]');
    const head = sec && sec.querySelector('.door-plate-head');
    const body = document.getElementById('door-plate-body-' + k);
    const badge = document.getElementById('door-plate-badge-' + k);
    const sum = document.getElementById('door-plate-sum-' + k);
    const list = pw[k] || [];
    const look = list.filter((w) => (w.level === 'danger' || w.level === 'todo') && !w.quiet);
    return { k, has: !!(sec && head && body), expanded: head && head.getAttribute('aria-expanded'), hidden: body ? body.hidden : null,
      badge: badge ? badge.textContent : null, badgeCls: badge ? badge.className : '', sum: sum ? sum.textContent : null,
      look: look.length, danger: look.some((w) => w.level === 'danger'), offer: list.filter((w) => w.level === 'offer').length };
  });
};

try {
  for (const width of [2000, 390]) {
    const p = await boot(width);
    // 1 every published meal
    const census = await p.evaluate((READsrc) => {
      const READ = eval('(' + READsrc + ')');
      const bad = [], DAYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
      let meals = 0, closedCounted = 0, autoOpen = 0;
      for (const w of [1, 2, 3, 4]) for (const d of DAYS) for (const per of ['breakfast', 'lunch', 'dinner']) {
        if (mcMenuEditKey) { _doorMenuDraftBaseline = null; closeMenuEdit(true); }
        openMenuEdit(w, d, per);
        meals++;
        const key = w + '-' + d + '-' + per;
        const cards = READ();
        cards.forEach((c) => {
          if (!c.has) { bad.push([key, c.k, 'missing']); return; }
          const wantOpen = c.k === 'regular' || c.danger;
          if ((c.expanded === 'true') !== wantOpen || c.hidden === wantOpen) bad.push([key, c.k, 'open', c.expanded, c.hidden]);
          if (c.k !== 'regular' && c.danger) autoOpen++;
          if (!wantOpen) {
            closedCounted++;
            const want = c.look ? c.look + ' to look at' : (c.offer ? (c.offer === 1 ? '1 suggestion' : c.offer + ' suggestions') : null);
            if (want !== null && c.badge !== want) bad.push([key, c.k, 'badge', c.badge, want]);
            if (c.look && c.badgeCls.indexOf(c.danger ? 'danger' : 'todo') < 0) bad.push([key, c.k, 'colour', c.badgeCls]);
            if (!c.sum) bad.push([key, c.k, 'no summary']);
          } else if (c.badge) bad.push([key, c.k, 'badge on an open card', c.badge]);
        });
        // every box is still drawn, closed or not
        DOOR_PLATE_CARDS.forEach((pc) => doorPlateCardSlotIds(pc).forEach((id) => {
          if (!document.querySelector('#mc-slot-panel [data-plate-card="' + pc.key + '"] [data-slot="' + id + '"]')) bad.push([key, pc.key, 'box not drawn', id]);
        }));
        if (document.getElementById('mc-kitchen-alt-fields') && !document.querySelector('#door-plate-body-other #mc-kitchen-alt-fields')) bad.push([key, 'other', 'kitchen plates not in the card']);
        if (document.getElementById('door-plate-body-other').hidden) bad.push([key, 'other', 'the other plates are hidden']);   // slice q
        if (doorMenuDraftIsDirty()) bad.push([key, 'opening changed the meal']);
      }
      return { meals, closedCounted, autoOpen, bad: bad.slice(0, 12), nBad: bad.length };
    }, READ.toString());
    check(width + ' 1 on every published meal the regular plate opens open, the others closed with their dish and count, every box drawn, nothing changed (' + census.meals + ' meals, ' + census.closedCounted + ' closed cards)', census.meals === 84 && census.nBad === 0, census);

    // 2 a head opens and closes its card; the choice is kept while the meal is open
    await p.evaluate(() => { if (mcMenuEditKey) { _doorMenuDraftBaseline = null; closeMenuEdit(true); } openMenuEdit(3, 'SATURDAY', 'lunch'); });
    await pause(p);
    await p.locator('[data-plate-card="vegan"] .door-plate-head').click();
    await pause(p);
    const afterClick = await p.evaluate(() => ({ e: document.querySelector('[data-plate-card="vegan"] .door-plate-head').getAttribute('aria-expanded'), h: document.getElementById('door-plate-body-vegan').hidden, badge: document.getElementById('door-plate-badge-vegan').textContent, visible: !!document.getElementById('slot-search-veganalt') && document.getElementById('slot-search-veganalt').getBoundingClientRect().height > 0 }));
    await p.locator('[data-plate-card="regular"] .door-plate-head').focus();
    await p.keyboard.press('Enter');
    await pause(p);
    const afterKey = await p.evaluate(() => document.getElementById('door-plate-body-regular').hidden);
    await p.keyboard.press('Space');
    await pause(p);
    const afterSpace = await p.evaluate(() => document.getElementById('door-plate-body-regular').hidden);
    await p.locator('[data-plate-card="regular"] .door-plate-head').click();   // close the regular plate again
    await pause(p);
    const kept = await p.evaluate(() => {
      slotAutoSave('vegside', 'Audit Steamed Carrots');   // a box edited: the boxes are drawn again
      renderSlots(); updateSlotSummary();
      return { vegan: document.getElementById('door-plate-body-vegan').hidden, regular: document.getElementById('door-plate-body-regular').hidden };
    });
    const reset = await p.evaluate(() => { _doorMenuDraftBaseline = null; closeMenuEdit(true); openMenuEdit(3, 'SUNDAY', 'lunch'); return { vegan: document.getElementById('door-plate-body-vegan').hidden, regular: document.getElementById('door-plate-body-regular').hidden }; });
    check(width + ' 2 a head opens and closes its card (click, Enter, Space), the choice is kept while the meal is open and reset for the next meal',
      afterClick.e === 'true' && afterClick.h === false && afterClick.badge === '' && afterClick.visible && afterKey === true && afterSpace === false
      && kept.vegan === false && kept.regular === true && reset.vegan === true && reset.regular === false, { afterClick, afterKey, afterSpace, kept, reset });

    // 3 a red warning opens its card; once closed it stays closed, the count in red
    const red = await p.evaluate(() => {
      _doorMenuDraftBaseline = null; closeMenuEdit(true);
      const m = getMenuData(); const d = m['2'].MONDAY;
      openMenuEdit(2, 'MONDAY', 'dinner');
      MEAL_SLOT_STATE.mainalt = { manual: 'Audit Pork Ribs', flags: { hasPork: true }, declared: true };
      renderSlots(); updateSlotSummary();
      const pw = doorPlateWarnings();
      const opened = !document.getElementById('door-plate-body-halal').hidden;
      doorTogglePlateCard('halal');
      updateSlotSummary();
      return { danger: (pw.halal || []).some((w) => w.level === 'danger'), opened, closed: document.getElementById('door-plate-body-halal').hidden, badge: document.getElementById('door-plate-badge-halal').textContent, cls: document.getElementById('door-plate-badge-halal').className };
    });
    check(width + ' 3 a red warning opens its card, which stays closed once closed, its count in red', red.danger && red.opened && red.closed && /to look at/.test(red.badge) && /danger/.test(red.cls), red);

    // 4 the places that point at a box open its card first
    const reveal = await p.evaluate(() => {
      _doorMenuDraftBaseline = null; closeMenuEdit(true); openMenuEdit(3, 'SATURDAY', 'lunch');
      const was = document.getElementById('door-plate-body-vegan').hidden;
      const ok = doorRevealSlot('veganalt');
      const r1 = { was, ok, now: document.getElementById('door-plate-body-vegan').hidden, focused: document.activeElement && document.activeElement.id };
      const was2 = document.getElementById('door-plate-body-other').hidden;
      doorGoNameAnaphMeal();
      const r2 = { was: was2, now: document.getElementById('door-plate-body-other').hidden, focused: document.activeElement && document.activeElement.id };
      doorSetPlateCardOpen('other', false);
      doorAddPlateRow('gfAlt');
      const r3 = { now: document.getElementById('door-plate-body-other').hidden, focused: document.activeElement && document.activeElement.id };
      return { r1, r2, r3 };
    });
    check(width + ' 4 doorRevealSlot, Name their meal now and + Add a plate open the card and put the cursor in the box',
      // Re-pinned 2026-12-08 (two lists slice q): the other plates are never folded, so they are open before and after.
      reveal.r1.was && reveal.r1.ok && !reveal.r1.now && /veganalt/.test(reveal.r1.focused || '') && !reveal.r2.was && !reveal.r2.now && reveal.r2.focused === 'mc-kalt-anaphAlt' && !reveal.r3.now && reveal.r3.focused === 'mc-kalt-gfAlt', reveal);
    // 3b (review fold P1): a card a red warning opened stays open while the cook fixes it. A made-up anaphylactic
    // resident makes the Other plates card red (the anaphylactic meal not named); typing the meal into its box keeps the
    // card open and every letter in the box; the same after Name their meal now.
    const redMeal = await p.evaluate(() => {
      REGISTRY_LIST.length = 0;
      REGISTRY_LIST.push({ room: '101z', tags: ['Regular'] }, { room: '900z', tags: ['No Peanuts', 'No Tree Nuts', 'No Coconut', 'No Sesame', 'No Fish', 'No Dairy', 'GF', 'No Eggs'], isAnaph: true });
      anaphRooms = ['900z'];
      for (const w of [1, 2, 3, 4]) for (const d of ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY']) for (const per of ['lunch', 'dinner']) {
        if (mcMenuEditKey) { _doorMenuDraftBaseline = null; closeMenuEdit(true); }
        openMenuEdit(w, d, per);
        if ((doorPlateWarnings().other || []).some((x) => x.kind === 'anaph-missing')) return { w, d, per, open: !document.getElementById('door-plate-body-other').hidden };
      }
      return null;
    });
    let typed = null, typed2 = null;
    if (redMeal) {
      await p.locator('#mc-kalt-anaphAlt').click();
      await p.keyboard.type('Plain chicken', { delay: 20 });
      await pause(p);
      typed = await p.evaluate(() => ({ open: !document.getElementById('door-plate-body-other').hidden, val: document.getElementById('mc-kalt-anaphAlt').value, active: document.activeElement && document.activeElement.id }));
      await p.evaluate((m) => { _doorMenuDraftBaseline = null; closeMenuEdit(true); openMenuEdit(m.w, m.d, m.per); doorGoNameAnaphMeal(); }, redMeal);
      await p.keyboard.type('Plain chicken', { delay: 20 });
      await pause(p);
      typed2 = await p.evaluate(() => ({ open: !document.getElementById('door-plate-body-other').hidden, val: document.getElementById('mc-kalt-anaphAlt').value }));
    }
    await p.evaluate(() => { REGISTRY_LIST.length = 0; anaphRooms = []; });
    check(width + ' 3b a card a red warning opened stays open while its box is filled (typed, and after Name their meal now)',
      redMeal && redMeal.open && typed && typed.open && typed.val === 'Plain chicken' && typed.active === 'mc-kalt-anaphAlt' && typed2 && typed2.open && typed2.val === 'Plain chicken', { redMeal, typed, typed2 });

    // 3c (review fold P3-1): after Save the same meal opens again with the cards as the cook left them.
    const afterSave = await p.evaluate(async () => {
      _doorMenuDraftBaseline = null; closeMenuEdit(true); openMenuEdit(3, 'SATURDAY', 'lunch');
      doorSetPlateCardOpen('vegan', true); doorSetPlateCardOpen('regular', false);
      _doorReopenAfterSave = true;
      try { openMenuEdit(3, 'SATURDAY', 'lunch'); } finally { _doorReopenAfterSave = false; }
      return { vegan: !document.getElementById('door-plate-body-vegan').hidden, regular: !document.getElementById('door-plate-body-regular').hidden };
    });
    check(width + ' 3c after Save the meal opens again with the cards as they were', afterSave.vegan === true && afterSave.regular === false, afterSave);

    if (width === 390) {
      const fit = await p.evaluate(() => Array.from(document.querySelectorAll('.door-plate-head')).map((h) => { const r = h.getBoundingClientRect(); return r.right <= window.innerWidth + 1 && r.left >= -1; }));
      check('390 the card heads fit the phone screen', fit.length === 3 &&   // re-pinned 2026-12-08 (slice q): three cards
      fit.every(Boolean), fit);
    }
    await p.close();
  }
  check('5 no uncaught browser errors', errors.length === 0, errors);
} finally { await browser.close(); }
const failed = results.filter((r) => !r.pass);
console.log(`${results.length - failed.length}/${results.length} passed`);
process.exitCode = failed.length ? 1 : 0;
