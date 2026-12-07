// B3 (HOUSE walkthrough fix plan 2026-11-28 §4 B3; friction log 36, 37), in the real page at 1280 and 390 px:
// - Undo the last save puts back the meal as it was before its last save, not before its first change (Oct 30, by Jason);
//   it refuses when the meal has changed since, and the first-version restore lives under the ⋯ menu;
// - ↩ Undo Last uses DOOR's own dialog (never a browser alert) and undoes a one-date change with Undo it.
// Published menu, network blocked, sends stubbed.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
import { published } from '../helpers/published.mjs';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire(path.resolve('../conc-kitchen-expo/package.json'))('playwright'); }
const { chromium } = pw;
const source = path.resolve(process.env.DOOR_GATE_HTML || 'index.html');
const results = [], errors = [], nativeDialogs = [];
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (!pass ? ' ' + JSON.stringify(detail).slice(0, 700) : '')); };
const menu = published('menu_current.json').menu;
const overlay = published('menu_overlay.json');
const browser = await chromium.launch();
async function boot(width, height) {
  const p = await browser.newPage({ viewport: { width, height } });
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('dialog', async (d) => { nativeDialogs.push(d.type() + ': ' + d.message()); await d.accept(); });
  await p.route(/^https?:/, (r) => r.abort());
  await p.addInitScript(({ m, o }) => {
    if (sessionStorage.getItem('_s')) return; sessionStorage.setItem('_s', '1');
    localStorage.setItem('concUploadedMenu', JSON.stringify(m)); localStorage.setItem('concMenuBase', JSON.stringify(o));
    localStorage.setItem('concAltFlagSweepV1', 'done'); localStorage.setItem('concOperatorName', 'Ana'); localStorage.setItem('concFirstRunDone', '1');
    localStorage.removeItem('concChangeLog');
    window.Chart = function () { return { destroy() {}, update() {} }; };
  }, { m: menu, o: overlay });
  await p.goto(pathToFileURL(source).href);
  await p.waitForFunction(() => typeof openMenuEdit === 'function');
  await p.evaluate(() => {
    showScreen('menu-config', document.querySelector('[data-screen="menu-config"]'));
    window.publishAndSync = () => Promise.resolve();
    new MutationObserver(() => { const y = document.getElementById('_halal-yes'); if (y) y.click(); }).observe(document.body, { childList: true, subtree: true });
  });
  return p;
}
// Answers DOOR's next dialog with the button whose words match.
const answer = (p, words) => p.evaluate((w) => new Promise((res) => {
  const tick = () => {
    const box = document.querySelector('.door-ask');
    if (!box) return setTimeout(tick, 20);
    const title = box.querySelector('h2').textContent, text = box.textContent;
    const btn = [...box.querySelectorAll('button')].find((b) => b.textContent === w);
    if (btn) btn.click(); else box.querySelector('.door-ask-cancel').click();
    res({ title, text, clicked: !!btn });
  };
  tick();
}), words);
// Save's own questions (soft plate, removals) are answered yes; the dialogs under test are answered by answer().
const save = (p, xtra) => p.evaluate(async (x) => {
  slotSaveManual('xtra', x); MEAL_SLOT_STATE.xtra.declared = true;
  const real = window.doorAsk; window.doorAsk = async () => true;
  try { return await Promise.race([saveMenuEdit(), new Promise((r) => setTimeout(() => r('timeout'), 5000))]); } finally { window.doorAsk = real; }
}, xtra);
try {
  for (const [w, h] of [[1280, 900], [390, 860]]) {
    const p = await boot(w, h);
    await p.evaluate(() => openMenuEdit(2, 'TUESDAY', 'dinner'));
    const original = await p.evaluate(() => getMenuData()['2'].TUESDAY.dinner);
    await save(p, 'Audit Cup A');
    await save(p, 'Audit Cup B');
    const before = await p.evaluate(() => ({ words: getMenuData()['2'].TUESDAY.dinner,
      undoShown: getComputedStyle(document.getElementById('mc-menu-undo-save-btn')).display !== 'none',
      moreShown: getComputedStyle(document.getElementById('mc-menu-more')).display !== 'none',
      firstInMore: !!document.querySelector('#mc-menu-more #mc-menu-revert-btn'),
      revertOutside: [...document.querySelectorAll('#mc-menu-edit-footer > button')].map((b) => b.textContent) }));
    check(w + ' after two saves the footer offers Undo the last save; the first-version restore is under ⋯',
      /Audit Cup B/.test(before.words) && before.undoShown && before.moreShown && before.firstInMore && !before.revertOutside.includes('Put back the original'), before);
    // Undo the last save: back to the meal after save A, not the first version. An unsaved edit in the open meal is named
    // as lost (review P3-5).
    await p.evaluate(() => { slotSaveManual('starch', 'Audit Unsaved Rice'); updateSlotSummary(); });
    const q = p.evaluate(() => undoLastSave());
    const asked = await answer(p, 'Undo it');
    await q;
    const after1 = await p.evaluate(() => ({ words: getMenuData()['2'].TUESDAY.dinner, status: document.getElementById('mc-footer-status').textContent, open: mcMenuEditKey }));
    check(w + ' Undo the last save asks in DOOR’s dialog, naming the meal it goes back to and the newest-10 note',
      asked.title === 'Undo the last save?' && /Audit Cup A/.test(asked.text) && /newest 10/.test(asked.text) && /not saved yet will be lost/.test(asked.text), asked);
    check(w + ' it puts back the meal as it was before the last save (save A stays), and the meal stays open',
      /Audit Cup A/.test(after1.words) && !/Audit Cup B/.test(after1.words) && after1.open === '2-TUESDAY-dinner' && /Undid the last save/.test(after1.status), { after1, original });
    // A change since (another computer): it refuses, as Undo Last does.
    await save(p, 'Audit Cup C');
    await p.evaluate(() => {
      const o = loadMenuBaseOverlay(); o['2'].TUESDAY.dinner = 'Changed On Another Computer'; localStorage.setItem('concMenuBase', JSON.stringify(o));
    });
    const q2 = p.evaluate(() => undoLastSave());
    const refused = await answer(p, 'OK');
    const r2 = await q2;
    const after2 = await p.evaluate(() => loadMenuBaseOverlay()['2'].TUESDAY.dinner);
    check(w + ' a meal changed since its last save is not undone, and DOOR says why', r2 === false && /changed since its last save/.test(refused.text) && after2 === 'Changed On Another Computer', { refused, after2 });
    // The first version is still there under ⋯ (its own question).
    await p.evaluate(() => { closeMenuEdit(true); openMenuEdit(2, 'TUESDAY', 'dinner'); });
    const q3 = p.evaluate(() => revertMenuEdit());
    const first = await answer(p, 'Keep it');
    await q3;
    check(w + ' the ⋯ menu’s restore is the first version, asked as its own question', first.title === 'Put back the first version?', first);
    await p.evaluate(() => closeMenuEdit(true));
    // ↩ Undo Last on a one-date change: DOOR's dialog with Undo it, and the change goes.
    const key = await p.evaluate(() => {
      const d = new Date(Date.now() + 9 * 86400000); const iso = doorDateKey(d);
      const swaps = loadMealSwaps(); swaps[iso + '-lunch'] = { specialName: 'Audit One Date', veg: '', _oneDate: true, createdAt: new Date().toISOString() };
      saveMealSwaps(swaps, true);
      appendChangeLog({ type: 'one_date', week: 1, day: 'MONDAY', period: 'lunch', date: iso, newName: 'Audit One Date' });
      return iso + '-lunch';
    });
    const q4 = p.evaluate(() => revertLastChange());
    const od = await answer(p, 'Undo it');
    await q4;
    const gone = await p.evaluate((k) => !loadMealSwaps()[k] && REVERTED_SWAP_KEYS.has(k), key);
    check(w + ' ↩ Undo Last on a one-date change asks in DOOR’s dialog and Undo it takes the change back', od.clicked && /one-date change/.test(od.text) && gone, { od, gone });
    // An empty change log: DOOR's dialog, not an alert.
    // Re-pinned 2026-11-30 (Q4 review fold): saveChangeLog takes entries away only when its caller names them, so
    // saveChangeLog([]) no longer empties the log (no app path did); the check empties this computer's copy directly.
    await p.evaluate(() => localStorage.removeItem('concMenuChangeLog'));
    const q5 = p.evaluate(() => revertLastChange());
    const empty = await answer(p, 'OK');
    await q5;
    check(w + ' nothing to undo is said in DOOR’s dialog', empty.title === 'Nothing to undo', empty);
    await p.close();
  }
  check('no browser alert or confirm was used', nativeDialogs.length === 0, nativeDialogs);
  check('no uncaught browser errors', errors.length === 0, errors);
} finally { await browser.close(); }
const failed = results.filter((r) => !r.pass).length;
console.log((results.length - failed) + '/' + results.length + ' passed');
if (failed) process.exit(1);
