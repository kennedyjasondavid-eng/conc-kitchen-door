// F8 of the HOUSE plate final state plan (conc-kitchen-house docs/HOUSE_PLATE_FINAL_STATE_PLAN_2026-11-30.md; ruled C8,
// Jason 2026-11-30): the kitchen alternative plates are plate cards of items, suggested by plate logic, never CODEX recipes.
// Real app in Chromium, the published menu, network blocked, made-up residents only, at 1280 and 390 px:
// every published lunch and dinner opens with its plates read in and nothing changed, and Save with no edit writes the same
// meal; a plate is added, a suggestion taken, an item answered, saved and reopened; the sheet prints the answer.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
import { published } from '../helpers/published.mjs';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire(path.resolve('../conc-kitchen-expo/package.json'))('playwright'); }
const { chromium } = pw;
const source = path.resolve(process.env.DOOR_GATE_HTML || 'index.html');
const results = [], errors = [];
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (!pass ? ' ' + JSON.stringify(detail).slice(0, 600) : '')); };
const menu = published('menu_current.json').menu;
const overlay = published('menu_overlay.json');
const RES = [['Regular'], ['GF'], ['GF'], ['Diabetic'], ['No Dairy'], ['No Eggs'], ['Halal']].map((tags, i) => ({ room: String(300 + i) + 'z', tags, rawRestriction: tags.join(', ') }));
const browser = await chromium.launch();
try {
  for (const width of [1280, 390]) {
    const p = await browser.newPage({ viewport: { width, height: 900 } });
    p.on('pageerror', (e) => errors.push(width + ' ' + e.message));
    await p.route(/^https?:/, (r) => r.abort());
    await p.addInitScript(({ m, o }) => {
      if (sessionStorage.getItem('__seeded')) return; sessionStorage.setItem('__seeded', '1');
      localStorage.setItem('concUploadedMenu', JSON.stringify(m)); localStorage.setItem('concMenuBase', JSON.stringify(o));
      localStorage.setItem('concAltFlagSweepV1', 'done'); localStorage.setItem('concOperatorName', 'QA');
      window.Chart = function () { return { destroy() {}, update() {} }; };
    }, { m: menu, o: overlay });
    await p.goto(pathToFileURL(source).href);
    await p.waitForFunction(() => typeof openMenuEdit === 'function' && typeof doorAltPlatesOpen === 'function');
    const census = await p.evaluate((res) => {
      REGISTRY_LIST.length = 0; res.forEach((x) => REGISTRY_LIST.push(x));
      window.publishAndSync = () => {}; window.showToast = () => {}; doorAsk = async () => true;
      showScreen('menu-config');
      const out = { meals: 0, dirty: [], readIn: 0, cards: 0, bad: [] };
      const m = getMenuData();
      for (const wk of Object.keys(m)) for (const day of Object.keys(m[wk])) for (const per of ['lunch', 'dinner']) {
        if (!m[wk][day][per]) continue;
        out.meals++;
        openMenuEdit(Number(wk), day, per);
        const tag = wk + ' ' + day.slice(0, 3) + ' ' + per;
        DOOR_ALT_PLATE_KEYS.forEach((k) => {
          const P = ALT_PLATE_ITEMS[k], text = doorAltEditorText(k);
          if (!P) { out.bad.push(tag + ' ' + k + ' no record'); return; }
          if (text) { out.readIn++; if (P.edited) out.bad.push(tag + ' ' + k + ' saved before F8 but read as changed'); }
          if (document.querySelector('#door-alt-plate-' + k + ' .door-alt-plate')) out.cards++;
        });
        if (doorMenuDraftIsDirty()) out.dirty.push(tag);
        // Save with no edit writes nothing new for the plates: the snapshot holds no alts and the plate words are as stored.
        const snap = _buildSlotSnapshot();
        if (snap && snap.alts) out.bad.push(tag + ' snapshot holds alts');
        const vals = doorKitchenAltInputValues();
        Object.keys(vals).forEach((k) => { if (vals[k] !== String(m[wk][day][per + '_' + k] || '').trim()) out.bad.push(tag + ' ' + k + ' text moved'); });
        closeMenuEdit(true);
      }
      return out;
    }, RES);
    check(width + ' every published lunch and dinner opens with its plates read in (' + census.meals + ' meals, ' + census.readIn + ' plates)', census.meals >= 50 && census.readIn > 20 && census.bad.length === 0, census.bad.slice(0, 5));
    check(width + ' opening a meal changes nothing', census.dirty.length === 0, census.dirty.slice(0, 5));
    // A meal whose main is typed and whose starch holds Gluten. Add the gluten-free plate, take the suggestion, answer the
    // swap, save, reopen. Re-pinned 2026-11-30 (#321): this was Wk1 THU dinner (Couscous), whose main #321 linked to Roast
    // Chicken Legs, so it is no longer typed; the meal is now chosen by that condition from the published menu (the first
    // lunch or dinner with a typed main, a starch box holding Gluten, no gluten-free plate yet and gluten-free residents).
    const pick = await p.evaluate(() => {
      const m = getMenuData();
      for (const wk of ['1', '2', '3', '4']) for (const day of ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY']) for (const per of ['lunch', 'dinner']) {
        const d = (m[wk] || {})[day] || {}, sl = d[per + '_slots'] || {};
        const main = sl.main, st = sl.starch;
        if (!main || main.recipeName || !main.manual || !st || Array.isArray(st) || !(st.flags || {}).hasGluten) continue;
        if (String(d[per + '_gfAlt'] || '').trim()) continue;
        const pd = computePlatingData(per, +wk, day, REGISTRY_LIST);
        const gf = pd.sections.find((x) => x.rule.key === 'gf');
        if (!gf || !gf.residents.length) continue;
        return { wk, day, per, starch: String(st.displayText || st.manual || st.recipeName), gfResidents: gf.residents.length };
      }
      return null;
    });
    check(width + ' a meal with a typed main and a gluten starch is on the menu', !!pick, pick);
    if (!pick) { await p.close(); continue; }
    const flow = await p.evaluate(async (pick) => {
      const out = {};
      const { wk, day, per, starch } = pick;
      openMenuEdit(+wk, day, per);
      const before = String(getMenuData()[wk][day][per + '_gfAlt'] || '');
      out.before = before;
      doorAddPlateRow('gfAlt');
      const card = document.querySelector('#door-alt-plate-gfAlt .door-alt-plate');
      out.card = !!card;
      out.cardVisible = !!(card && card.getBoundingClientRect().width > 0);
      out.suggestions = [...document.querySelectorAll('#door-alt-plate-gfAlt .door-alt-suggestion')].map((e) => e.textContent);
      out.dirtyAfterAdd = doorMenuDraftIsDirty();
      const btn = [...document.querySelectorAll('#door-alt-plate-gfAlt .door-alt-suggestion')].find((e) => e.textContent.includes(starch + ' holds Gluten'));
      btn && btn.querySelector('.door-alt-use').click();
      out.text = document.getElementById('mc-kalt-gfAlt').value;
      out.dirtyAfterUse = doorMenuDraftIsDirty();
      out.notAnswered = (document.querySelector('#door-alt-plate-gfAlt .door-alt-contains') || {}).textContent || '';
      // answer the swapped item: nothing to declare
      const i = ALT_PLATE_ITEMS.gfAlt.items.findIndex((x) => x.mode === 'swap');
      document.querySelectorAll('#door-alt-plate-gfAlt .door-alt-item')[i].querySelector('.door-alt-none').click();
      // the typed main never answers for the plate (its box carries the whole meal), so it is swapped for a plain leg
      out.stillOpen = (document.querySelector('#door-alt-plate-gfAlt .door-alt-contains') || {}).textContent || '';
      const mi = ALT_PLATE_ITEMS.gfAlt.items.findIndex((x) => x.from === 'main');
      const sel = document.querySelectorAll('#door-alt-plate-gfAlt .door-alt-item')[mi].querySelector('.door-alt-mode');
      sel.value = 'swap'; sel.dispatchEvent(new Event('change'));
      const box = document.querySelectorAll('#door-alt-plate-gfAlt .door-alt-item')[mi].querySelector('.door-alt-words');
      box.value = 'Plain chicken leg'; box.dispatchEvent(new Event('change'));
      const ch = document.querySelectorAll('#door-alt-plate-gfAlt .door-alt-item')[mi].querySelector('.door-alt-none');
      ch.click();
      out.text = document.getElementById('mc-kalt-gfAlt').value;
      out.answered = (document.querySelector('#door-alt-plate-gfAlt .door-alt-contains') || {}).textContent || '';
      await saveMenuEdit();
      if (mcMenuEditKey) closeMenuEdit(true);
      const d = getMenuData()[wk][day];
      out.saved = { text: d[per + '_gfAlt'], alts: d[per + '_slots'] && d[per + '_slots'].alts };
      openMenuEdit(+wk, day, per);
      out.reopen = { edited: ALT_PLATE_ITEMS.gfAlt.edited, items: ALT_PLATE_ITEMS.gfAlt.items, dirty: doorMenuDraftIsDirty(),
        card: !!document.querySelector('#door-alt-plate-gfAlt .door-alt-plate'), row: document.querySelector('.mc-kalt-row[data-kalt="gfAlt"]').style.display };
      closeMenuEdit(true);
      const pd = computePlatingData(per, +wk, day, REGISTRY_LIST);
      const gf = pd.sections.find((s) => s.rule.key === 'gf');
      out.sheet = { gfResidents: gf ? gf.residents.length : 0, contains: gf ? doorSectionAllergenStr(gf, pd) : null, plate: gf ? getAltMeal(gf.rule.altType, pd.ctx) : null };
      return out;
    }, pick);
    const gfStarch = 'Gluten-free ' + pick.starch;
    check(width + ' adding a plate shows its card and changes nothing yet', flow.card && flow.cardVisible && !flow.dirtyAfterAdd, flow);
    check(width + ' the plate logic suggests a gluten-free swap for the starch, naming why', flow.suggestions.some((s) => s.includes(pick.starch + ' holds Gluten') && s.includes(gfStarch)), flow.suggestions);
    check(width + ' taking it writes the plate words from its items', flow.text.split(', ').includes(gfStarch) && !flow.text.split(', ').includes(pick.starch) && flow.dirtyAfterUse, flow.text);
    check(width + ' until every item says what it contains the sheet reads the plate as today', /as it does today/.test(flow.notAnswered), flow.notAnswered);
    check(width + ' one item answered is not enough while the typed main is on it', /as it does today/.test(flow.stillOpen), flow.stillOpen);
    check(width + ' every item answered: the card says what the sheet prints', /Contains/.test(flow.answered), flow.answered);
    check(width + ' Save stores the items with the boxes and the plate words', flow.saved.text === flow.text && flow.saved.alts && flow.saved.alts.gfAlt && flow.saved.alts.gfAlt.items.some((x) => x.mode === 'swap' && x.manual === gfStarch && x.declared === true), flow.saved);
    check(width + ' reopen: the same items, read as changed, nothing new', flow.reopen.edited && flow.reopen.card && flow.reopen.row !== 'none' && !flow.reopen.dirty, flow.reopen);
    check(width + ' the sheet serves the plate and prints what its items contain', flow.sheet.plate === flow.text && flow.sheet.gfResidents === pick.gfResidents && typeof flow.sheet.contains === 'string' && !/WHEAT/i.test(flow.sheet.contains), flow.sheet);
    await p.close();
  }
  check('no uncaught browser errors', errors.length === 0, errors);
} finally { await browser.close(); }
const failed = results.filter((x) => !x.pass).length;
console.log((results.length - failed) + '/' + results.length + ' passed');
if (failed) process.exit(1);
