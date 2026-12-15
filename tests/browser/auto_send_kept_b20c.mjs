// B20c (HOUSE register B20c; Jason, Decisions 32, 2026-12-16), in the real page at 1280 and 390 px: DOOR remembers the
// auto-send choice on this computer. A computer that turned it off opens with it still off, sends nothing by itself at
// boot (the boot drain and a menu save are both held), says so beside the tile, and offers "Send waiting changes now"
// (the manual send) and "Turn back on". A computer that never chose opens with it on, as before.
// Before B20c the choice was not saved: reopening DOOR turned it back on and the boot drain sent what had waited.
// The stored choice is set by an init script (file:// storage does not reliably survive a reload). Empty page, network
// blocked, sends stubbed. Authored to fail on main 87cad04. Review fold: boot runs the real publisher (the outbox is counted), the stored
// choice holds an automatic send by itself, a second tab is followed, and Send now says what happened.
import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire(path.resolve('../conc-kitchen-expo/package.json'))('playwright'); }
const { chromium } = pw;
const source = path.resolve(process.env.DOOR_GATE_HTML || 'index.html');
const results = [], errors = [];
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (!pass ? ' ' + JSON.stringify(detail).slice(0, 600) : '')); };
const browser = await chromium.launch();
const TILE = '[onclick*="gh_auto_publish"]';
async function boot(w, h, storedOff) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('dialog', async (d) => { await d.accept(); });
  await p.route(/^https?:/, (r) => r.abort());
  await p.addInitScript((off) => {
    localStorage.setItem('concFirstRunDone', '1'); localStorage.setItem('concOperatorName', 'QA Lead');
    if (off) localStorage.setItem('concAutoSendOff', '1'); else localStorage.removeItem('concAutoSendOff');
    // A save that waited before the reopen: the boot drain would send it.
    localStorage.setItem('concPublishOutbox', JSON.stringify([{ operationId: 'w1', ts: new Date().toISOString(), context: 'menu edit saved', reason: 'auto_publish_off' }]));
    window.Chart = function () { return { destroy() {}, update() {} }; };
    window.__sends = [];
  }, storedOff);
  await p.goto(pathToFileURL(source).href);
  await p.waitForFunction(() => typeof toggleCb === 'function' && typeof publishToGitHub === 'function');
  // A connected computer. Boot runs with the REAL publisher (network blocked): the review fold checks the outbox itself.
  await p.evaluate(() => { PublishAuth.getSavedToken = () => 'stub-key'; PublishAuth.isExpired = () => false; });
  return { p, ctx };
}
// After boot, every GitHub write is stubbed and recorded, never made.
async function stubSends(p) {
  await p.evaluate(() => {
    const real = window._doPublishToGitHub;
    window._doPublishToGitHub = async (manual) => { window.__sends.push({ manual: !!manual, held: !manual && !document.querySelector('[onclick*="gh_auto_publish"] input').checked });
      return manual || document.querySelector('[onclick*="gh_auto_publish"] input').checked ? { ok: true, stub: true } : { skipped: true, reason: 'auto_publish_off', message: 'auto-publish is off' }; };
    window.__realPublish = real;
  });
}
const state = (p) => p.evaluate((sel) => {
  const t = document.querySelector(sel), note = document.getElementById('gh-auto-publish-off-note');
  return { input: t.querySelector('input').checked, aria: t.getAttribute('aria-checked'), ticked: getComputedStyle(t.querySelector('.cb-check')).display !== 'none',
    note: !!note && !note.hidden, noteText: note ? note.textContent.replace(/\s+/g, ' ').trim() : '', stored: localStorage.getItem('concAutoSendOff') };
}, TILE);
try {
  for (const [w, h] of [[1280, 900], [390, 860]]) {
    // A computer that chose off.
    let { p, ctx } = await boot(w, h, true);
    let s = await state(p);
    check(w + ' reopened after choosing off: it is still off, said off, the note shows', !s.input && s.aria === 'false' && !s.ticked && s.note, s);
    check(w + ' the note says it stays off and changes wait here', /stays off when DOOR is reopened/.test(s.noteText) && /changes wait here/.test(s.noteText), s.noteText);
    await p.waitForTimeout(3500);   // past the boot drain (0.5 s, the list read, then 1.5 s)
    const ob = await p.evaluate(() => JSON.parse(localStorage.getItem('concPublishOutbox') || '[]').length);
    check(w + ' the boot drain held: the save that waited is still one entry, nothing appended', ob === 1, ob);
    // The stored choice holds the automatic send even where the tile reads on (a second tab, a stale tile).
    const held = await p.evaluate(async () => { const i = document.querySelector('[onclick*="gh_auto_publish"] input'); const was = i.checked; i.checked = true;
      const r = await _doPublishToGitHub(false); i.checked = was; return r; });
    check(w + ' an automatic send is held by the stored choice alone', held && held.skipped && held.reason === 'auto_publish_off', held);
    await stubSends(p);
    let sends = await p.evaluate(() => window.__sends);
    await p.evaluate(() => showScreen('settings', document.querySelector('[data-screen="settings"]')));
    await p.getByRole('button', { name: 'Send waiting changes now' }).click();
    await p.waitForTimeout(300);
    sends = await p.evaluate(() => window.__sends);
    s = await state(p);
    check(w + ' Send waiting changes now sends by hand and leaves auto-send off', sends.some((x) => x.manual) && !s.input && s.stored === '1', { sends, s });
    const said = await p.evaluate(() => document.getElementById('gh-auto-publish-send-result').textContent);
    check(w + ' the send says what happened beside the button', /^In the kitchen \d{1,2}:\d{2}/.test(said) && /Auto-send stays off/.test(said), said);
    const roles = await p.evaluate(() => ({ note: document.getElementById('gh-auto-publish-off-note').getAttribute('role'), words: document.getElementById('gh-auto-publish-off-words').getAttribute('role') }));
    check(w + ' the status is the words, not the buttons', roles.note === null && roles.words === 'status', roles);
    // Another tab turns it back on: this tab follows at once.
    await p.evaluate(() => { localStorage.removeItem('concAutoSendOff'); window.dispatchEvent(new StorageEvent('storage', { key: 'concAutoSendOff', oldValue: '1', newValue: null })); });
    s = await state(p);
    check(w + ' another tab turned it on: this tab reads on', s.input && s.ticked && !s.note, s);
    await p.evaluate(() => { localStorage.setItem('concAutoSendOff', '1'); window.dispatchEvent(new StorageEvent('storage', { key: 'concAutoSendOff', oldValue: null, newValue: '1' })); });
    s = await state(p);
    check(w + ' another tab turned it off: this tab reads off', !s.input && !s.ticked && s.note, s);
    await p.getByRole('button', { name: 'Turn back on' }).click();
    s = await state(p);
    check(w + ' Turn back on: ticked, said on, the note goes, the choice is cleared', s.input && s.ticked && s.aria === 'true' && !s.note && s.stored === null, s);
    await ctx.close();
    // A computer that never chose: on, as before.
    ({ p, ctx } = await boot(w, h, false));
    s = await state(p);
    check(w + ' a computer that never chose opens with it on', s.input && s.ticked && !s.note, s);
    await ctx.close();
  }
} finally { await browser.close(); }
check('no page errors', errors.length === 0, errors);
const failed = results.filter((x) => !x.pass).length;
console.log(`${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
