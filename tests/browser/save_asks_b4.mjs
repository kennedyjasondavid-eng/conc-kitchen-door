// B4 (HOUSE walkthrough fix plan 2026-11-28 §4 B4; friction log 26, 28), in the real page at 1280 and 390 px:
// - the red anaphylactic Save question adds "Name their meal now" while their meal is not named: it saves nothing, opens
//   the anaphylactic plate box and puts the cursor there; once named, Save asks without it. Going back stays the default.
// - with soft residents on the list, the soft question names how many and its main (focused) button is "Go back and add
//   one"; Escape goes back; "Save with none required" is the plain one. With no list it asks as before.
// Published menu, network blocked, made-up residents only.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
import { published } from '../helpers/published.mjs';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire(path.resolve('../conc-kitchen-expo/package.json'))('playwright'); }
const { chromium } = pw;
const source = path.resolve(process.env.DOOR_GATE_HTML || 'index.html');
const results = [], errors = [];
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (!pass ? ' ' + JSON.stringify(detail).slice(0, 700) : '')); };
const menu = published('menu_current.json').menu;
const overlay = published('menu_overlay.json');
const RES = [
  { room: '101z', tags: ['Regular'] }, { room: '102z', tags: ['Halal'] }, { room: '103z', tags: ['Vegan'] },
  { room: '900z', tags: ['No Peanuts'], isAnaph: true, anaphTags: ['noPeanuts'] },
];
const SOFT = [{ room: '105z', tags: ['Soft Meals'] }, { room: '106z', tags: ['Soft Meals'] }];
const browser = await chromium.launch();
async function boot(w, h, res) {
  const p = await browser.newPage({ viewport: { width: w, height: h } });
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('dialog', async (d) => { errors.push('native dialog: ' + d.message()); await d.accept(); });
  await p.route(/^https?:/, (r) => r.abort());
  await p.addInitScript(({ m, o }) => {
    if (sessionStorage.getItem('_s')) return; sessionStorage.setItem('_s', '1');
    localStorage.setItem('concUploadedMenu', JSON.stringify(m)); localStorage.setItem('concMenuBase', JSON.stringify(o));
    localStorage.setItem('concAltFlagSweepV1', 'done'); localStorage.setItem('concOperatorName', 'QA'); localStorage.setItem('concFirstRunDone', '1');
    window.Chart = function () { return { destroy() {}, update() {} }; };
  }, { m: menu, o: overlay });
  await p.goto(pathToFileURL(source).href);
  await p.waitForFunction(() => typeof openMenuEdit === 'function');
  await p.evaluate((list) => {
    REGISTRY_LIST.length = 0; list.forEach((r) => REGISTRY_LIST.push(r));
    anaphRooms = list.filter((r) => r.isAnaph).map((r) => r.room);
    window.publishAndSync = () => Promise.resolve();
    showScreen('menu-config');
    // Start Save; answer the questions this gate is not about with their default; report the first one it is about.
    window.__save = async (want, press) => {
      const before = localStorage.getItem('concMenuBase');
      const done = saveMenuEdit(); let fin = false; done.then(() => { fin = true; });
      for (let i = 0; i < 120 && !fin; i++) {
        await new Promise((r) => setTimeout(r, 25));
        const halal = [...document.querySelectorAll('.modal-overlay.open')].find((o) => !o.classList.contains('door-ask') && /halal/i.test(o.textContent));
        if (halal) { const y = document.getElementById('_halal-yes'); if (y) y.click(); continue; }
        const ask = document.querySelector('.door-ask');
        if (!ask) continue;
        const title = ask.querySelector('h2').textContent;
        if (!want.test(title)) { ask.querySelector('.door-ask-go').click(); continue; }
        const info = { title, red: /danger/.test(ask.querySelector('h2').getAttribute('style') || ''),
          buttons: [...ask.querySelectorAll('button')].map((b) => ({ t: b.textContent, primary: b.classList.contains('btn-primary') })),
          focused: document.activeElement && document.activeElement.textContent, text: ask.textContent };
        if (press === 'Escape') document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        else ([...ask.querySelectorAll('button')].find((b) => b.textContent === press) || ask.querySelector('.door-ask-cancel')).click();
        await new Promise((r) => setTimeout(r, 60));
        return { ...info, wrote: localStorage.getItem('concMenuBase') !== before };
      }
      await done;
      return { title: null, wrote: localStorage.getItem('concMenuBase') !== before };
    };
  }, res);
  return p;
}
try {
  for (const [w, h] of [[1280, 900], [390, 860]]) {
    let p = await boot(w, h, RES);
    // 1. A new anaphylactic conflict with their meal not named: Name their meal now.
    const named = await p.evaluate(async () => {
      openMenuEdit(1, 'MONDAY', 'lunch');
      const box = document.getElementById('mc-kalt-anaphAlt'); if (box) box.value = '';
      const cb = document.getElementById('mc-edit-flag-hasPeanuts'); if (cb && !cb.checked) cb.click();
      updateSlotSummary();
      const r = await window.__save(/^Anaphylactic residents affected$/, 'Name their meal now');
      const input = document.getElementById('mc-kalt-anaphAlt');
      const row = document.querySelector('.mc-kalt-row[data-kalt="anaphAlt"]');
      return { r, focused: document.activeElement === input, shown: row && row.style.display !== 'none',
        status: document.getElementById('mc-footer-status').textContent, open: mcMenuEditKey };
    });
    const btns = (named.r.buttons || []).map((b) => b.t);
    check(w + ' the red anaphylactic question offers Name their meal now; going back stays the default',
      named.r.title === 'Anaphylactic residents affected' && named.r.red && btns.includes('Name their meal now') && btns.includes('Go back') && named.r.focused === 'Go back' && /DRAFT/.test(named.r.text), named.r);
    check(w + ' Name their meal now saves nothing, opens the anaphylactic plate box and puts the cursor there',
      !named.r.wrote && named.shown && named.focused && /Name the anaphylactic residents/.test(named.status) && named.open === '1-MONDAY-lunch', named);
    // Named: Save asks without it, and acknowledging saves.
    const after = await p.evaluate(async () => {
      document.getElementById('mc-kalt-anaphAlt').value = 'Plain chicken, rice, carrots'; updateSlotSummary();
      return window.__save(/^Anaphylactic residents affected$/, 'I understand, save');
    });
    check(w + ' once their meal is named, the question has no Name their meal now and acknowledging saves',
      after.title === 'Anaphylactic residents affected' && !(after.buttons || []).some((b) => b.t === 'Name their meal now') && after.wrote, after);
    await p.close();
    // 2. Soft residents on the list: the count, Go back and add one is the main button; Escape goes back.
    p = await boot(w, h, RES.concat(SOFT));
    const soft = await p.evaluate(async () => {
      openMenuEdit(1, 'SUNDAY', 'lunch');
      ALT_MEALS_NONE = false; if (typeof renderAltMealsSection === 'function') renderAltMealsSection();
      (document.querySelectorAll('#mc-alt-meals-list input') || []).forEach((i) => { i.value = ''; });
      slotSaveManual('xtra', 'Audit Cookie'); MEAL_SLOT_STATE.xtra.declared = true; updateSlotSummary();
      const esc = await window.__save(/^No soft/, 'Escape');
      // Re-pinned 2026-12-06 (calmer meal panel, slice f): the answer reads None needed, as the soft plate badge does.
      // Re-pinned 2026-12-07 (two lists slice m): the answer reads They can eat the regular plate.
      const none = await window.__save(/^No soft/, 'They can eat the regular plate');
      return { esc, none };
    });
    const primary = (soft.esc.buttons || []).find((b) => b.primary);
    check(w + ' with 2 soft residents the question says how many and Go back and add one is the main, focused button',
      soft.esc.title === 'No soft plate for 2 residents?' && /2 residents eat soft meals/.test(soft.esc.text) && primary && primary.t === 'Go back and add one' && soft.esc.focused === 'Go back and add one', soft.esc);
    check(w + ' Escape goes back and saves nothing', !soft.esc.wrote, soft.esc);
    check(w + ' Save with none required is still there, and saves', soft.none.title === 'No soft plate for 2 residents?' && soft.none.wrote, soft.none);
    await p.close();
    // 3. No resident list: asked as before.
    p = await boot(w, h, []);
    const nolist = await p.evaluate(async () => {
      openMenuEdit(1, 'SUNDAY', 'lunch');
      ALT_MEALS_NONE = false;
      slotSaveManual('xtra', 'Audit Cookie'); MEAL_SLOT_STATE.xtra.declared = true; updateSlotSummary();
      return window.__save(/^No soft/, 'Go back and add one');
    });
    check(w + ' with no resident list the soft question asks as before', nolist.title === 'No soft or plain alternative?' && !nolist.wrote, nolist);
    await p.close();
  }
  check('no uncaught browser errors or native dialogs', errors.length === 0, errors);
} finally { await browser.close(); }
const failed = results.filter((r) => !r.pass).length;
console.log((results.length - failed) + '/' + results.length + ' passed');
if (failed) process.exit(1);
