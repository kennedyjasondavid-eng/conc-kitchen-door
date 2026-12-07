// tests/browser/rex_week_moves_d1.mjs — Rex's week sheet: meals that moved within the week, in the real review (D1).
// HOUSE walkthrough fix plan §11 row D1 and §11.1 (2026-11-29). Not run by `node --test tests/*.mjs`; in CI's browser
// step. Real Chromium, offline, on Sun Nov 29 2026 in Toronto, at 1280 and 390 px. DOOR's menu is the published one
// with Week 2 as it stood before the Nov 29 import (tests/fixtures/rex_week/door_wk2_before_2026-11-29.json); the sheet
// is the frozen made-up Week 2 (its rows handed to DOOR's own reader, so no xlsx library is needed). It checks the review
// shows the three breakfasts as one item with one answer, the changed lunch's plate on Clear in red with its fallback,
// and that Save writes each breakfast whole (its gluten-free plate with it, Thursday no pork plate) and clears the plate.
// Exits non-zero if a check fails. Authored to fail on origin/main 6990d24 (no group item).
import fs from 'node:fs';
import { published } from '../helpers/published.mjs';
const _pw = await import(process.env.DOOR_PW || '../../../conc-recipe-hub/tests/_pw.mjs').catch(() => import('playwright'));
const chromium = _pw.chromium || (_pw.default && _pw.default.chromium);
const ROOT = new URL('../../', import.meta.url);
const J = (f) => JSON.parse(fs.readFileSync(new URL(f, ROOT), 'utf8'));
const state = published('door_state.json');
const menu = published('menu_current.json').menu;
const WK2 = J('tests/fixtures/rex_week/door_wk2_before_2026-11-29.json').days;
menu['2'] = WK2;
const ROWS = J('tests/fixtures/rex_week/Week 2 made-up D1 rotation.rows.json');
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
  await page.evaluate((rows) => doorOpenRexWeekReview(doorReadRexWeekRows(rows), 'Week 2 Nov 29 - Dec 5.xlsx', '2026-11-29'), ROWS);
  await page.waitForSelector('.rex-week-review', { timeout: 10000 });
  const review = page.locator('.rex-week-review');
  const txt = await review.innerText();
  check(w + ' two items to look at', /\b2\s*to look at/.test(txt), txt.match(/\d+\s*to look at/)?.[0]);
  const groups = await review.locator('.rex-group').count();
  check(w + ' the three breakfasts are one item', groups === 1 && await review.locator('[data-rex-group="2-TUESDAY+WEDNESDAY+THURSDAY-breakfast"]').count() === 1, groups);
  check(w + ' no breakfast asked on its own', await review.locator('.rex-q[data-rex-meal$="-breakfast"]').count() === 0);
  const g = review.locator('.rex-group');
  check(w + ' one answer for the group, no This week only', await g.locator('[data-rex-choice]').count() === 2 && await g.locator('[value="week"]').count() === 0);
  check(w + ' the group says breakfast changes are every cycle', /Breakfast changes are every cycle/.test(await g.innerText()));
  const gt = await g.innerText();
  check(w + ' the group names each move and its plate', /from Thursday, with its Gluten free/.test(gt) && /Tuesday\s+Cereal and milk, fruit/.test(gt), gt.slice(0, 400));
  const pl = review.locator('[data-rex-plates="2-WEDNESDAY-lunch"] .rex-plate[data-alt="gfAlt"]');
  check(w + ' Wed lunch: drumsticks plate on Clear, red, with its fallback', await pl.locator('input[value="clear"]').isChecked() && /Names chicken/.test(await pl.innerText()) && /house plate/.test(await pl.innerText()));
  const noScroll = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
  check(w + ' no sideways scroll', noScroll);
  await page.click('#rex-week-save');
  await page.clock.runFor(1500);
  const day = (d, p) => page.evaluate(([d, p]) => { const m = getMenuData()['2'][d]; return { text: m[p], gf: m[p + '_gfAlt'], np: m[p + '_noPorkAlt'] || '', pork: !!(m[p + '_flags'] || {}).hasPork }; }, [d, p]);
  const tue = await day('TUESDAY', 'breakfast'), wed = await day('WEDNESDAY', 'breakfast'), thu = await day('THURSDAY', 'breakfast');
  check(w + ' Tue: the sausage breakfast with its plate', tue.text === WK2.THURSDAY.breakfast && tue.gf === WK2.THURSDAY.breakfast_gfAlt && tue.pork, tue);
  check(w + ' Wed: the cereal breakfast with its Chex plate', wed.text === WK2.TUESDAY.breakfast && wed.gf === WK2.TUESDAY.breakfast_gfAlt, wed);
  check(w + ' Thu: the frittata with its plate, no pork plate', thu.text === WK2.WEDNESDAY.breakfast && thu.gf === WK2.WEDNESDAY.breakfast_gfAlt && !/pork|sausage/i.test(thu.gf + thu.np) && !thu.pork, thu);
  const wl = await day('WEDNESDAY', 'lunch');
  check(w + ' Wed lunch: Baked Basa, the drumsticks plate cleared', /^Baked Basa/.test(wl.text) && wl.gf === '', wl);
  check(w + ' no page errors', errors.length === 0, errors);
  await browser.close();
}
const bad = results.filter(r => !r.ok);
results.forEach(r => console.log((r.ok ? 'ok   ' : 'FAIL ') + r.name + (r.ok ? '' : ' :: ' + JSON.stringify(r.detail))));
console.log(results.length - bad.length + '/' + results.length + ' passed');
process.exit(bad.length ? 1 : 0);
