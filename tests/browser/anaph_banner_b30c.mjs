// B30c (HOUSE finished-product assessment 2026-12-15, independent H2), in the real page: the anaphylactic banner on the
// plating sheet names only the rooms the meal is held from (each with its own allergens in this meal, a roommate said
// as one) and the meal they get instead. Before B30c it named EVERY anaphylactic room with every allergen in the meal,
// under "Do not deliver to these rooms", so a room whose allergy was not in the meal was told not to get it.
// Invented menu and residents only; network blocked. Authored to fail on main 065e72a.
import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire(path.resolve('../conc-kitchen-expo/package.json'))('playwright'); }
const { chromium } = pw;
const source = path.resolve(process.env.DOOR_GATE_HTML || 'index.html');
import fs from 'node:fs';
const require_src = () => { const h = fs.readFileSync(source, 'utf8'); const i = h.indexOf('function buildDaySheet('); return h.slice(i, i + 4000); };
const results = [], errors = [];
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (!pass ? ' ' + JSON.stringify(detail).slice(0, 600) : '')); };
const menu = {};
for (const w of [1, 2, 3, 4]) { menu[w] = {}; for (const d of ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY']) {
  const day = menu[w][d] = {}; for (const p of ['breakfast', 'lunch', 'dinner']) Object.assign(day, { [p]: 'Plain Rice', [p + '_mainItem']: 'Plain Rice', [p + '_sides']: '', [p + '_veg']: 'Plain Rice', [p + '_flags']: {} });
} }
Object.assign(menu[1].MONDAY, { dinner: 'Creamy Chicken Pasta', dinner_mainItem: 'Creamy Chicken Pasta', dinner_flags: { hasDairy: true, hasGluten: true }, dinner_anaphAlt: 'Plain Chicken and Rice' });
const state = { residents: [
  { room: 'R903', isAnaph: true, anaphTags: ['noPeanuts'], tags: ['No Peanuts'], rawRestriction: 'No Peanuts', section: 'Regular' },
  { room: '905a', isAnaph: true, anaphTags: ['noDairy'], tags: ['No Dairy'], rawRestriction: 'No Dairy', section: 'Regular' },
  { room: '905b', tags: ['Regular'], rawRestriction: 'Regular', section: 'Regular' },
  { room: 'R907', tags: ['Regular'], rawRestriction: 'Regular', section: 'Regular' }
], anaphRooms: ['R903', '905a'] };
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ timezoneId: 'America/Toronto' });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('dialog', (d) => d.accept());
  await page.route(/^https?:/, (r) => r.abort());
  await page.addInitScript(({ menu, state }) => {
    localStorage.clear(); localStorage.setItem('concUploadedMenu', JSON.stringify(menu)); localStorage.setItem('concMenuBase', '{}');
    localStorage.setItem('concRegistryState', JSON.stringify(state)); localStorage.setItem('conc-door-anaph', JSON.stringify(state.anaphRooms));
    localStorage.setItem('concAltFlagSweepV1', '1'); localStorage.setItem('concFirstRunDone', '1'); localStorage.setItem('concOperatorName', 'QA Lead');
    window.Chart = function () { return { destroy() {}, update() {} }; };
  }, { menu, state });
  await page.goto(pathToFileURL(source).href);
  await page.waitForFunction(() => typeof computePlatingData === 'function' && typeof buildPlatingHtml === 'function');
  const r = await page.evaluate(() => {
    const pd = computePlatingData('dinner', 1, 'MONDAY');
    const box = document.createElement('div'); box.innerHTML = buildPlatingHtml(pd, false);
    const head = (box.querySelector('.ps-banner:not([style])') || [...box.querySelectorAll('.ps-banner')].find(e => /ANAPHYLACTIC ALERT/.test(e.textContent)) || {}).textContent || '';
    const sub = (box.querySelector('.ps-banner-sub') || {}).textContent || '';
    const words = typeof doorAnaphBannerWords === 'function' ? doorAnaphBannerWords(pd) : null;
    return { head: head.trim(), sub: sub.trim(), words, anaph: (pd.anaphSect || []).map(x => x.room) };
  });
  check('the conflicting room is named with its own allergen', /Room 905a \(No Dairy\)/.test(r.head), r);
  check('its roommate is named as whose roommate', /Room 905b \(roommate of 905a\)/.test(r.head), r);
  check('a room whose allergy is not in the meal is not named', !/R903/.test(r.head) && !/Peanut/.test(r.head), r);
  check('the line says what they get instead', /They get: Plain Chicken and Rice — prepared separately/.test(r.sub), r);
  check('the workbook uses the same words (one helper)', !!r.words && r.head.endsWith(r.words.head) && r.sub === r.words.sub, r);
  // Review fold: an older record with no anaphTags whose tag also sits in avoidances names its allergen once; an
  // anaphylactic roommate with no allergen in this meal is named as whose roommate it is.
  const more = await page.evaluate(() => {
    const keep = REGISTRY_LIST.slice();
    REGISTRY_LIST.push({ room: 'R911', isAnaph: true, tags: ['No Dairy'], avoidances: ['No Dairy'], rawRestriction: 'No Dairy', section: 'Regular' },
      { room: '913a', isAnaph: true, anaphTags: ['noDairy'], tags: ['No Dairy'], rawRestriction: 'No Dairy', section: 'Regular' },
      { room: '913b', isAnaph: true, anaphTags: ['noShellfish'], tags: ['No Shellfish'], rawRestriction: 'No Shellfish', section: 'Regular' });
    anaphRooms.push('R911', '913a', '913b');
    const w = doorAnaphBannerWords(computePlatingData('dinner', 1, 'MONDAY'));
    REGISTRY_LIST.splice(0, REGISTRY_LIST.length, ...keep); anaphRooms.splice(anaphRooms.indexOf('R911'), 3);
    return w && w.head; });
  check('an allergen is named once', /Room R911 \(No Dairy\)/.test(more || '') && !/No Dairy, No Dairy/.test(more || ''), more);
  check('an anaphylactic roommate with no allergen in the meal is named as whose roommate', /Room 913b \(roommate of 913a\)/.test(more || ''), more);
  check('the workbook draws its banner from the same helper', /bw \? bw\.head : 'ANAPHYLACTIC ALERT/.test(require_src()), '');
  // The ordinary case: a meal with no conflict has no banner at all.
  const none = await page.evaluate(() => { const pd = computePlatingData('lunch', 1, 'MONDAY'); const box = document.createElement('div'); box.innerHTML = buildPlatingHtml(pd, false);
    return { banner: /ANAPHYLACTIC ALERT/.test(box.textContent), words: typeof doorAnaphBannerWords === 'function' ? doorAnaphBannerWords(pd) : 'no helper' }; });
  check('a meal with no conflict has no banner', !none.banner, none);
} finally { await browser.close(); }
check('no page errors', errors.length === 0, errors);
const failed = results.filter((x) => !x.pass).length;
console.log(`${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
