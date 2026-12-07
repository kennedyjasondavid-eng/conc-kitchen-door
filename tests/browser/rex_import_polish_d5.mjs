// tests/browser/rex_import_polish_d5.mjs — Rex's week sheet and Menu Config polish, in the real page (D5, 2026-11-29).
// HOUSE walkthrough fix plan §11 row D5 and §11.1 ("No breakfast This week only"). Node half:
// tests/rex_import_polish_d5_gate.mjs. Not run by `node --test tests/*.mjs`; in CI's browser step. Real Chromium,
// offline, on Sun Nov 29 2026 in Toronto, at 1280 and 390 px. DOOR's menu is the published one with Week 2 as it stood
// before the Nov 29 import; the sheet is Rex's real Week 2 (its rows handed to DOOR's own reader). It checks:
//   1 every breakfast item in the review offers no This week only and says breakfast changes are every cycle
//   2 Sunday breakfast's plan lists the vegan patty sandwich leaving as well as the sausage sandwich coming
//   4 "N to look at" counts down as answers are picked
//   5 More opens on one press even when the page moves between press and release (the delivery strip showing; the
//     move is forced with a transform so it is the same at every width)
//   6 the two allergen to-do lists sit in one quiet line with a count, each list inside it
//   7 the meal editor plate summary says Gluten, never Wheat
// Exits non-zero if a check fails. Authored to fail on origin/main 6e72643.
import fs from 'node:fs';
import { published } from '../helpers/published.mjs';
const _pw = await import(process.env.DOOR_PW || '../../../conc-recipe-hub/tests/_pw.mjs').catch(() => import('playwright'));
const chromium = _pw.chromium || (_pw.default && _pw.default.chromium);
const ROOT = new URL('../../', import.meta.url);
const J = (f) => JSON.parse(fs.readFileSync(new URL(f, ROOT), 'utf8'));
const state = published('door_state.json');
const menu = published('menu_current.json').menu;
menu['2'] = J('tests/fixtures/rex_week/door_wk2_before_2026-11-29.json').days;
const ROWS = J('tests/fixtures/rex_week/Week 2 - Menu Nov 29- Dec 05.rows.json');
const results = [];
const check = (name, ok, detail) => { results.push({ name, ok: !!ok, detail }); };

for (const width of [1280, 390]) {
  const w = width + 'px';
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width, height: width < 600 ? 860 : 900 }, timezoneId: 'America/Toronto' });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('dialog', (d) => { errors.push('dialog: ' + d.message()); d.dismiss(); });
  await page.route(/^https?:/, (r) => r.abort());
  await page.clock.install({ time: new Date('2026-11-29T09:00:00') });
  await page.addInitScript(({ menu, state }) => {
    if (sessionStorage.getItem('_seeded')) return;
    localStorage.clear();
    localStorage.setItem('concUploadedMenu', JSON.stringify(menu));
    localStorage.setItem('concMenuBase', '{}');
    localStorage.setItem('concMealSwaps', '{}');
    localStorage.setItem('concRegistryState', JSON.stringify({ residents: state.residents, anaphRooms: state.anaphRooms }));
    localStorage.setItem('concAltFlagSweepV1', '1');
    localStorage.setItem('concOperatorName', 'Jason');
    sessionStorage.setItem('_seeded', '1');
  }, { menu, state });
  await page.goto(new URL('index.html', ROOT).href);
  await page.clock.runFor(4000);
  await page.evaluate(() => showScreen('menu-config'));

  // 6. the folded allergen to-do line
  const todo = await page.evaluate(() => {
    const box = document.getElementById('mc-allergen-todo');
    if (!box) return { missing: true };
    const sum = document.getElementById('mc-allergen-todo-summary');
    const r = { shown: getComputedStyle(box).display !== 'none', closed: !box.open, line: sum ? sum.textContent : '',
      color: sum ? getComputedStyle(sum).fontWeight : '', inside: !!box.querySelector('#mc-typed-unanswered') && !!box.querySelector('#mc-sort-allergens') };
    box.open = true;
    r.lists = ['mc-typed-unanswered', 'mc-sort-allergens'].map(id => { const el = document.getElementById(id); return el.style.display !== 'none' && el.querySelectorAll('a[href^="#menu-config/edit/"]').length > 0 && el.offsetHeight > 0; });
    box.open = false;
    return r;
  });
  check(w + ' 6 one quiet allergen to-do line with a count, closed', todo.shown && todo.closed && /^Allergen to-dos: \d+ on \d+ meals \(\d+ typed dishes to answer, \d+ to sort\)$/.test(todo.line) && Number(todo.color) < 600, todo);
  check(w + ' 6 both lists are inside it and open from it', todo.inside && todo.lists && todo.lists.every(Boolean), todo);

  // 5. More: one press opens it, even when the page moves before the release
  const more = page.locator('details.mc-more > summary');
  const box = await more.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.evaluate(() => { const s = document.getElementById('door-delivery-strip'); s.hidden = false; s.className = 'door-strip'; s.textContent = 'Sending to the kitchen…'; s.style.minHeight = '64px'; document.querySelector('details.mc-more').style.transform = 'translateY(80px)'; });
  const moved = await page.evaluate(() => document.querySelector('details.mc-more > summary').getBoundingClientRect().y);
  check(w + ' 5 (setup) the page moved More from under the pointer', box.y + box.height / 2 < moved, { before: box.y, after: moved });
  await page.mouse.up();
  await page.waitForTimeout(100);
  const openShift = await page.evaluate(() => document.querySelector('details.mc-more').open);
  check(w + ' 5 one press opens More though the page moved before the release', openShift === true, openShift);
  await page.evaluate(() => { const s = document.getElementById('door-delivery-strip'); s.hidden = true; s.textContent = ''; s.style.minHeight = ''; document.querySelector('details.mc-more').style.transform = ''; });
  await more.click();
  const closedByClick = await page.evaluate(() => !document.querySelector('details.mc-more').open);
  await more.click();
  const openByClick = await page.evaluate(() => document.querySelector('details.mc-more').open);
  check(w + ' 5 each plain click toggles More once', closedByClick && openByClick, { closedByClick, openByClick });
  await page.keyboard.press('Escape');
  const escClosed = await page.evaluate(() => !document.querySelector('details.mc-more').open);
  await more.focus();
  await page.keyboard.press('Enter');
  const enterOpen = await page.evaluate(() => document.querySelector('details.mc-more').open);
  await page.mouse.click(width - 5, (width < 600 ? 860 : 900) - 5);
  const outsideClosed = await page.evaluate(() => !document.querySelector('details.mc-more').open);
  check(w + ' 5 Escape closes it, Enter opens it, a press outside closes it', escClosed && enterOpen && outsideClosed, { escClosed, enterOpen, outsideClosed });

  // the review on Rex's real Week 2 sheet
  await page.evaluate((rows) => doorOpenRexWeekReview(doorReadRexWeekRows(rows), 'Week 2 - Menu Nov 29- Dec 05.xlsx', '2026-11-29'), ROWS);
  await page.waitForSelector('.rex-week-review', { timeout: 10000 });
  await page.clock.runFor(300);
  const bf = await page.evaluate(() => {
    const body = document.querySelector('.rex-week-review .modal-body');
    const items = [...body.querySelectorAll(':scope > .rex-q, :scope > .rex-auto')].filter(el => /-breakfast$/.test(el.dataset.rexMeal || el.dataset.rexGroup || ''));
    return items.map(el => ({ key: el.dataset.rexMeal || el.dataset.rexGroup, week: el.querySelectorAll('input[value="week"]').length, line: !!el.querySelector(':scope > .rex-breakfast-cycle, :scope > div > .rex-breakfast-cycle') || /Breakfast changes are every cycle/.test(el.innerText) }));
  });
  check(w + ' 1 every breakfast item: no This week only, and the every-cycle line (' + bf.length + ' items)', bf.length >= 3 && bf.every(x => x.week === 0 && x.line), bf);
  const sun = await page.evaluate(() => { const el = document.querySelector('.rex-kept[data-rex-kept-for="2-SUNDAY-breakfast"]'); return el ? el.innerText : null; });
  check(w + ' 2 Sunday breakfast lists the patty sandwich leaving and the sausage sandwich coming', !!sun && /− Vegan Breakfast Patty Sandwich/.test(sun) && /\+ Vegan Breakfast Sausage Sandwich/.test(sun), sun);
  const count = () => page.evaluate(() => { const el = document.querySelector('#rex-to-look'); return el ? el.innerText : (document.querySelector('.rex-week-review .modal-body').innerText.match(/\d+\s*to look at/) || [''])[0]; });
  const total = await page.evaluate(() => Number((document.querySelector('#rex-to-look') || {}).dataset ? document.querySelector('#rex-to-look').dataset.total : 0));
  const c0 = await count();
  const firsts = page.locator('.rex-week-review .modal-body > .rex-q input[data-rex-choice]:checked');
  await firsts.nth(0).click();
  const c1 = await count();
  await firsts.nth(0).click();   // the same answer again counts once
  const c1b = await count();
  const n = await firsts.count();
  for (let i = 1; i < n; i++) await firsts.nth(i).click();
  const cAll = await count();
  check(w + ' 4 the count goes down as items are answered', total >= 4 && c0 === total + ' to look at' && c1 === (total - 1) + ' to look at (1 answered)' && c1b === c1 && n === total && cAll === 'all ' + total + ' answered', { total, c0, c1, c1b, n, cAll });
  await page.click('#rex-week-cancel');

  // 7. the meal editor: Gluten, not Wheat
  const ed = await page.evaluate(() => {
    const m = getMenuData();
    let at = null;
    Object.keys(m).some(wk => Object.keys(m[wk]).some(d => ['lunch', 'dinner'].some(p => { const f = (m[wk][d] || {})[p + '_flags'] || {}; if (f.hasGluten) { at = [Number(wk), d, p]; return true; } return false; })));
    if (!at) return { none: true };
    handleMealCellClick(at[0], at[1], at[2]);
    const s = document.querySelector('.door-plate-summary');
    return { at, text: s ? s.innerText : '' };
  });
  check(w + ' 7 the plate summary says Gluten, not Wheat', /Gluten/.test(ed.text) && !/wheat/i.test(ed.text), ed);
  check(w + ' no page errors', errors.length === 0, errors);
  await browser.close();
}
const bad = results.filter(r => !r.ok);
results.forEach(r => console.log((r.ok ? 'ok   ' : 'FAIL ') + r.name + (r.ok ? '' : ' :: ' + JSON.stringify(r.detail))));
console.log(results.length - bad.length + '/' + results.length + ' passed');
process.exit(bad.length ? 1 : 0);
