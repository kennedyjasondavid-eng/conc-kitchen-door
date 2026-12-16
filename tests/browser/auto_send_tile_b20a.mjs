// B20a (HOUSE service workplan, B20), in the real page at 1280 and 390 px: Settings' "Send changes to the kitchen
// automatically" tile shows the state DOOR sends by. The first click turns it off and the tick goes; the off note and
// the delivery strip say so; a cleared Enter Changes form does not change it; a background send is held while it is
// off; the choice is remembered on this computer (B20c owns what a reopened DOOR does with it). No resident data: an empty page, network blocked.
import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire(path.resolve('../conc-kitchen-expo/package.json'))('playwright'); }
const { chromium } = pw;
const source = path.resolve(process.env.DOOR_GATE_HTML || 'index.html');
const results = [], errors = [];
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (!pass ? ' ' + JSON.stringify(detail).slice(0, 600) : '')); };
const browser = await chromium.launch();
const TILE = '[onclick*="gh_auto_publish"]';
const state = (p) => p.evaluate((sel) => {
  const t = document.querySelector(sel), box = t.querySelector('.cb-box'), tick = t.querySelector('.cb-check');
  const note = document.getElementById('gh-auto-publish-off-note');
  const strip = document.getElementById('door-delivery-strip');
  return { input: t.querySelector('input').checked, aria: t.getAttribute('aria-checked'),
    ticked: getComputedStyle(tick).display !== 'none', boxBg: getComputedStyle(box).backgroundColor,
    note: !!note && !note.hidden && note.getBoundingClientRect().height > 0, strip: strip && !strip.hidden ? strip.textContent : '' };
}, TILE);
try {
  for (const [w, h] of [[1280, 900], [390, 860]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h } });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('dialog', async (d) => { await d.accept(); });
    await p.route(/^https?:/, (r) => r.abort());
    await p.addInitScript(() => {
      if (sessionStorage.getItem('_s')) return; sessionStorage.setItem('_s', '1');
      localStorage.setItem('concFirstRunDone', '1'); localStorage.setItem('concOperatorName', 'QA Lead');
      window.Chart = function () { return { destroy() {}, update() {} }; };
    });
    await p.goto(pathToFileURL(source).href);
    await p.waitForFunction(() => typeof toggleCb === 'function' && typeof doorRenderDeliveryStrip === 'function');
    await p.evaluate(() => {
      PublishAuth.getSavedToken = () => 'stub-key'; PublishAuth.isExpired = () => false;
      localStorage.removeItem('concLastPublishSkip'); localStorage.removeItem('concPublishOutbox');
      showScreen('settings', document.querySelector('[data-screen="settings"]'));
    });
    let s = await state(p);
    check(w + ' on at boot: ticked, said on, no off note', s.input && s.aria === 'true' && s.ticked && !s.note, s);
    await p.click(TILE);
    s = await state(p);
    check(w + ' the first click turns it off: the tick goes, it says off, the note shows', !s.input && s.aria === 'false' && !s.ticked && s.note, s);
    check(w + ' the strip names it at once', /isn’t set to send changes to the kitchen on its own/.test(s.strip), s);
    const held = await p.evaluate(async () => { try { return await _doPublishToGitHub(false); } catch (e) { return { threw: e.message }; } });
    check(w + ' a background send is held while it is off', held && held.skipped && held.reason === 'auto_publish_off', held);
    await p.evaluate(() => clearForm());
    s = await state(p);
    check(w + ' a cleared Enter Changes form leaves it off', !s.input && !s.ticked && s.aria === 'false', s);
    // A menu save while it is off: held, recorded, owed (as publishAndSync does on a skip).
    await p.evaluate(() => { localStorage.setItem('concLastPublishSkip', JSON.stringify({ reason: 'auto_publish_off', message: 'auto-publish is off', at: new Date().toISOString() }));
      localStorage.setItem('concPublishOutbox', JSON.stringify([{ operationId: 'h1', ts: new Date().toISOString(), context: 'menu edit saved', reason: 'auto_publish_off' }])); doorRenderDeliveryStrip(); });
    await p.keyboard.press('Escape');
    await p.focus(TILE); await p.keyboard.press('Space');
    s = await state(p);
    check(w + ' Space turns it back on in one press: ticked, said on, no note', s.input && s.ticked && s.aria === 'true' && !s.note, s);
    check(w + ' the strip no longer names it', !/set to send changes to the kitchen on its own/.test(s.strip), s);
    check(w + ' the save that waited is offered Try again, not Settings', /waited while sending was off/.test(s.strip) && /Try again/.test(s.strip) && !/Open settings/.test(s.strip), s);
    await p.evaluate(() => { localStorage.removeItem('concLastPublishSkip'); localStorage.removeItem('concPublishOutbox'); });
    await p.click(TILE);
    const kept = await p.evaluate(() => localStorage.getItem('concAutoSendOff'));
    await p.click(TILE);
    const cleared = await p.evaluate(() => localStorage.getItem('concAutoSendOff'));
    check(w + ' the choice is remembered on this computer: off kept, on cleared', kept === '1' && cleared === null, { kept, cleared });
    await ctx.close();
  }
} finally { await browser.close(); }
check('no page errors', errors.length === 0, errors);
const failed = results.filter((r) => !r.pass).length;
console.log(`${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
