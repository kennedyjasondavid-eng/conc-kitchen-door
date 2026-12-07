// tests/browser/other_plates_list_e.mjs — 2026-12-06. Calmer meal panel, slice e (Jason: "Follow leans on all four ...
// Review at each slice. Let's just ensure we aren't losing any important functionality"): the soft and plain plates are
// the first row of the one list of other plates, and each alternative plate card folds to one line (Change items).
// Checks, at 2000 px (side panel) and 390 px (phone):
//   1 on every published meal the soft and plain row sits inside the list of other plates, in no amber panel; every
//     alternative plate card opens folded, with its warnings, what the sheet prints and its suggestion count on the line;
//     opening a meal changes nothing;
//   2 Change items opens a card (its items and suggestions shown, focus on Done) and changes nothing; Done folds it
//     (focus on Change items); a change made in the open card still counts; the meal opens again folded;
//     words typed in an open card count before the box is left, and one click on Save saves them (review fold P2);
//   3 a plate someone adds opens its card at once and changes nothing until an item changes;
//   4 no uncaught browser errors.
// Made-up changes only; no network, nothing sent.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
import { published } from '../helpers/published.mjs';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire(path.resolve('../conc-kitchen-expo/package.json'))('playwright'); }
const { chromium } = pw;
const source = path.resolve(process.env.DOOR_GATE_HTML || 'index.html');
const results = [], errors = [];
const check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (!pass && detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 900) : '')); };
const menu = published('menu_current.json').menu;
const browser = await chromium.launch();
async function boot(width) {
  const p = await browser.newPage({ viewport: { width, height: 900 } });
  p.on('pageerror', (e) => errors.push(width + ': ' + e.message));
  p.on('dialog', async (x) => { await x.accept(); });
  await p.route(/^https?:/, (r) => r.abort());
  await p.addInitScript((m) => { localStorage.setItem('concUploadedMenu', JSON.stringify(m)); localStorage.setItem('concMenuBase', '{}'); localStorage.setItem('concAltFlagSweepV1', 'done'); window.Chart = function () { return { destroy() {}, update() {} }; }; }, menu);
  await p.goto(pathToFileURL(source).href);
  await p.waitForFunction(() => typeof openMenuEdit === 'function');
  await p.evaluate(() => showScreen('menu-config'));
  await p.waitForTimeout(400);
  return p;
}
const DAYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];

try {
  for (const width of [2000, 390]) {
    const p = await boot(width);
    const census = await p.evaluate((DAYS) => {
      const bad = []; let meals = 0, cards = 0, withSug = 0, withWarn = 0; const made = [];
      for (const w of [1, 2, 3, 4]) for (const d of DAYS) for (const per of ['breakfast', 'lunch', 'dinner']) {
        if (mcMenuEditKey) { _doorMenuDraftBaseline = null; closeMenuEdit(true); }
        openMenuEdit(w, d, per); meals++;
        doorSetPlateCardOpen('other', true);
        const key = w + '-' + d + '-' + per;
        const list = document.getElementById('mc-kitchen-alts'), soft = document.getElementById('mc-alt-meals');
        if (!list || !soft || !list.contains(soft)) bad.push([key, 'soft row not in the list']);
        if (document.querySelector('[data-plate-card="other"] .amber-panel')) bad.push([key, 'amber panel']);
        document.querySelectorAll('[id^="door-alt-plate-"] .door-alt-plate').forEach((c) => {
          cards++;
          const k = c.parentElement.id.replace('door-alt-plate-', '');
          const t = c.querySelector('.door-alt-toggle');
          if (!c.classList.contains('door-alt-folded') || !t || t.getAttribute('aria-expanded') !== 'false' || c.querySelector('.door-alt-item')) bad.push([key, k, 'not folded']);
          if (!c.querySelector('.door-alt-contains') && String(doorAltEditorText(k) || '').trim()) bad.push([key, k, 'no contains line']);
          const want = (DOOR_ALT_CARD_WARN[k] || []).map((x) => x.kind).sort().join();
          const got = [...c.querySelectorAll('[data-door-warn]')].map((e) => e.getAttribute('data-door-warn')).sort().join();
          if (want !== got) bad.push([key, k, 'warnings', want, got]);
          if (want) withWarn++;
          const n = doorAltSuggestions(k, MEAL_SLOT_STATE, doorAltMealFlagsNow()).length;
          const ch = (c.querySelector('.door-alt-changes') || {}).textContent || '';
          if (n) withSug++;
          if (made.length < 3 && String(doorAltEditorText(k) || '').trim()) made.push({ w, d, per, k });
          const m = ch.match(/(\d+) suggestions?/);
          if (n && !m) bad.push([key, k, 'suggestions not counted', ch]);
        });
        if (doorMenuDraftIsDirty()) bad.push([key, 'dirty on open']);
      }
      return { bad, meals, cards, withSug, withWarn, made };
    }, DAYS);
    check(width + ' 1 every published meal: one list, soft row inside it, every plate card folded with its warnings and contains line, nothing changed (' + census.meals + ' meals, ' + census.cards + ' cards, ' + census.withWarn + ' with a warning)',
      census.bad.length === 0 && census.cards > 0, census.bad.slice(0, 6));

    const m = census.made[0];
    check(width + ' 2 a meal with a made alternative plate to try', !!m, census.made);
    if (m) {
      const sel = '#door-alt-plate-' + m.k + ' .door-alt-toggle';
      await p.evaluate((m) => { _doorMenuDraftBaseline = null; closeMenuEdit(true); openMenuEdit(m.w, m.d, m.per); doorSetPlateCardOpen('other', true); }, m);
      await p.click(sel);
      const opened = await p.evaluate((k) => { const c = document.querySelector('#door-alt-plate-' + k + ' .door-alt-plate'); return { items: c.querySelectorAll('.door-alt-item').length, add: !!c.querySelector('.door-alt-add'), folded: c.classList.contains('door-alt-folded'), focus: document.activeElement && document.activeElement.textContent, dirty: doorMenuDraftIsDirty() }; }, m.k);
      check(width + ' 2 Change items opens the card with its items, focus on Done, nothing changed', opened.items > 0 && opened.add && !opened.folded && opened.focus === 'Done' && !opened.dirty, opened);
      await p.keyboard.press('Enter');
      const folded = await p.evaluate((k) => { const c = document.querySelector('#door-alt-plate-' + k + ' .door-alt-plate'); return { folded: c.classList.contains('door-alt-folded'), focus: document.activeElement && document.activeElement.textContent, dirty: doorMenuDraftIsDirty() }; }, m.k);
      check(width + ' 2 Done (Enter) folds it again, focus on Change items, nothing changed', folded.folded && folded.focus === 'Change items' && !folded.dirty, folded);
      const changed = await p.evaluate((m) => {
        doorAltCardToggle(m.k);
        doorAltPlateAct(m.k, 'add', 0);
        const dirty = doorMenuDraftIsDirty();
        const stillOpen = !document.querySelector('#door-alt-plate-' + m.k + ' .door-alt-plate').classList.contains('door-alt-folded');
        _doorMenuDraftBaseline = null; closeMenuEdit(true); openMenuEdit(m.w, m.d, m.per);
        const again = document.querySelector('#door-alt-plate-' + m.k + ' .door-alt-plate');
        return { dirty, stillOpen, reopenFolded: !!(again && again.classList.contains('door-alt-folded')), size: DOOR_ALT_CARD_OPEN.size };
      }, m);
      check(width + ' 2 a change in the open card counts and keeps it open; the meal opens again folded', changed.dirty && changed.stillOpen && changed.reopenFolded && changed.size === 0, changed);
    }

    // review fold P2: words typed in an open card count before the box is left; one real click on Save saves
    if (m) {
      await p.evaluate((m) => { _doorMenuDraftBaseline = null; if (mcMenuEditKey) closeMenuEdit(true); openMenuEdit(m.w, m.d, m.per); doorSetPlateCardOpen('other', true); doorAltCardToggle(m.k);
        const it = ALT_PLATE_ITEMS[m.k].items.findIndex((x) => x && x.from); doorAltPlateAct(m.k, 'mode', it, 'swap'); }, m);
      // commit that change first by saving it, so the typing below is the only change
      await p.evaluate(async () => { await saveMenuEdit(); });
      await p.waitForTimeout(300);
      const box = p.locator('#door-alt-plate-' + m.k + ' .door-alt-words').first();
      const has = await box.count();
      if (has) {
        await box.click(); await p.keyboard.type(' XYZ');
        const typing = await p.evaluate(() => ({ dirty: doorMenuDraftIsDirty(), disabled: document.getElementById('mc-menu-save-btn').disabled }));
        await p.click('#mc-menu-save-btn');
        await p.waitForTimeout(400);
        const after = await p.evaluate((m) => ({ dirty: doorMenuDraftIsDirty(), saved: JSON.stringify(((getMenuData()[m.w][m.d][m.per + '_slots'] || {}).alts || {})[m.k] || null).includes('XYZ') }), m);
        check(width + ' 2 words typed in an open card make Save ready, and one click on Save saves them', typing.dirty && !typing.disabled && !after.dirty && after.saved, { typing, after });
      } else check(width + ' 2 an open card has a words box to type in', false, m);
      await p.evaluate(() => { _doorMenuDraftBaseline = null; if (mcMenuEditKey) closeMenuEdit(true); });
    }

    // 3 a plate someone adds opens its card at once, and changes nothing until an item changes
    const added = await p.evaluate((DAYS) => {
      for (const w of [1, 2, 3, 4]) for (const d of DAYS) for (const per of ['lunch', 'dinner']) {
        if (mcMenuEditKey) { _doorMenuDraftBaseline = null; closeMenuEdit(true); }
        openMenuEdit(w, d, per);
        const row = document.querySelector('.mc-kalt-row[data-kalt="gfAlt"]');
        if (!row || row.style.display !== 'none') continue;
        doorAddPlateRow('gfAlt');
        const c = document.querySelector('#door-alt-plate-gfAlt .door-alt-plate');
        return { key: w + d + per, card: !!c, open: !!(c && !c.classList.contains('door-alt-folded')), items: c ? c.querySelectorAll('.door-alt-item').length : 0, dirty: doorMenuDraftIsDirty() };
      }
      return null;
    }, DAYS);
    check(width + ' 3 a plate just added opens its card and changes nothing yet', added && added.card && added.open && added.items > 0 && !added.dirty, added);
    await p.evaluate(() => { _doorMenuDraftBaseline = null; if (mcMenuEditKey) closeMenuEdit(true); });
    await p.close();
  }
} finally {
  await browser.close();
}
check('4 no uncaught browser errors', errors.length === 0, errors.slice(0, 5));
const failed = results.filter((r) => !r.pass);
console.log(results.length - failed.length + '/' + results.length + ' passed');
process.exit(failed.length ? 1 : 0);
