// tests/browser/import_answers_r1_r3.mjs — the import shows what earlier answers add, and Take back (2026-12-07).
// Plan docs/DOOR_IMPORT_ANSWERS_PLAN_2026-12-07.md R1 to R3, in the real page at 1280 and 390 px, from the frozen
// publication, network blocked. Made-up rooms: 3951 holds an answer (No Sesame, remembered for "sesmae seeds"); 3952 the
// shape of 405 on Dec 8 (a Halal answer given to a broken cell, on a row that does not say Halal).
import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
import { published } from '../helpers/published.mjs';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire(path.resolve('../conc-kitchen-expo/package.json'))('playwright'); }
const { chromium } = pw;
const source = path.resolve(process.env.DOOR_GATE_HTML || 'index.html');
const results = [], errors = [];
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (!pass ? ' ' + JSON.stringify(detail).slice(0, 600) : '')); };
const menu = published('menu_current.json').menu;
const DEC8 = 'Soft Meals/ No Pepper/No Pork / No spicy Meals /  No Sauce -Vegetables with Chicken or Fish for dinner / lunch';
const LEARNED = {
  3951: { _resolved_text: 'halal / sesmae seeds', _tags: ['noSesame'], halal: { action: 'map', ts: 1794849561683 }, 'sesmae seeds': { action: 'map', ts: 1794849561683 } },
  3952: { _resolved_text: 'soft meals/ no pepper/no pork / no sp+b4:b23icy meals /  no sauce -vegetables with chicken or fish for dinner / lunch', _tags: ['halal'],
    'no sauce -vegetables with chicken or fish for dinner': { action: 'map', ts: 1794849561683 }, lunch: { action: 'map', ts: 1794849561683 } },
};
const browser = await chromium.launch();
async function boot(width, height) {
  const ctx = await browser.newContext({ viewport: { width, height } });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  await p.route(/^https?:/, (r) => r.abort());
  await p.addInitScript(({ m, learned }) => {
    if (sessionStorage.getItem('_s')) return; sessionStorage.setItem('_s', '1');
    localStorage.setItem('concUploadedMenu', JSON.stringify(m)); localStorage.setItem('concAltFlagSweepV1', 'done');
    localStorage.setItem('concOperatorName', 'QA Lead'); localStorage.setItem('concFirstRunDone', '1');
    localStorage.setItem('concLearnedNR', JSON.stringify(learned));
    window.Chart = function () { return { destroy() {}, update() {} }; };
  }, { m: menu, learned: LEARNED });
  await p.goto(pathToFileURL(source).href);
  await p.waitForFunction(() => typeof recomputeImportDiff === 'function' && typeof doorLearnedTakeBack === 'function');
  await p.evaluate(({ dec8 }) => {
    window.__sent = [];
    window.PublishAuth.sidePublish = async (path, content) => { window.__sent.push({ path, content: JSON.parse(content) }); return {}; };
    window.doorReadKitchenFile = async () => ({ absent: true });
    const add = [{ room: '3951', tags: ['Halal', 'No Sesame'], section: 'Halal' }, { room: '3952', tags: ['Soft Meals', 'No Pork', 'No Spicy', 'Halal'], section: 'Regular' }];
    add.forEach((r) => { REGISTRY_LIST.push(r); REGISTRY_MAP[r.room.toLowerCase()] = r; });
    const rawEntries = [['3951', 'Halal / sesmae seeds'], ['3952', dec8]].map(([room, text]) => ({ room, parsed: normalizeRestriction(text) }));
    openUploadDialog();
    IMPORT_STATE = { rawEntries, duplicates: [], dupChoice: {}, fileName: 'made-up.xlsx', resolutions: new Map() };
    recomputeImportDiff();
  }, { dec8: DEC8 });
  return { p, ctx };
}
const lines = (p) => p.evaluate(() => [...document.querySelectorAll('#import-learned-lines .door-learned-line')].map((el) => ({
  room: el.getAttribute('data-learned-room'), text: el.textContent.replace(/\s+/g, ' ').trim(), button: !!el.querySelector('button'),
  red: /danger-ink/.test(el.getAttribute('style') || '') })));
try {
  for (const [w, h] of [[1280, 900], [390, 860]]) {
    const { p, ctx } = await boot(w, h);
    let L = await lines(p);
    const a = L.find((x) => x.room === '3951'), b = L.find((x) => x.room === '3952');
    check(w + ' R1: a remembered allergen shows a red line with Take back', a && /No Sesame added by an earlier answer \(Nov 16\), not by today’s words/.test(a.text) && a.button && a.red, L);
    // Review fold P3 (2026-12-07): the line offers Forget it, so the broken-cell entry can be cleared.
    check(w + ' R2: the broken-cell answer is named and not used, with Forget it', b && /gave Halal\. Not used: it was given to a broken cell/.test(b.text) && b.button && /Forget it/.test(b.text), L);
    const sel = await p.evaluate(() => { const s = IMPORT_STATE.selections.updates.get('3952'); const u = IMPORT_STATE.diff.updates.find((x) => x.room === '3952');
      return { halalTick: s ? s.halal : null, off: !!(u && u.oldTags.halal && !u.newTags.halal), asked: (IMPORT_STATE.diff.needsReview.find((x) => x.room === '3952') || {}).unmatched }; });
    check(w + ' R2: Halal is proposed off, unticked, and the words are asked about', sel.off && sel.halalTick === false && sel.asked && sel.asked.length === 2, sel);
    const side = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    check(w + ' nothing scrolls sideways', !side, side);
    // Take back: asks in red, writes a dated take-back, sends it, and the import is read again.
    await p.click('#import-learned-lines .door-learned-line[data-learned-room="3951"] button');
    const ask = await p.waitForSelector('.door-ask', { timeout: 5000 }).then(() => p.evaluate(() => ({ title: document.querySelector('.door-ask h2').textContent,
      red: /danger/.test(document.querySelector('.door-ask h2').getAttribute('style') || ''), text: document.querySelector('.door-ask .modal-body').textContent })));
    check(w + ' Take back asks first, in red for an allergen', /Take back the earlier answer for room 3951\?/.test(ask.title) && ask.red && /No Sesame is an allergen/.test(ask.text), ask);
    await p.click('.door-ask .door-ask-go');
    await p.waitForFunction(() => window.__sent.length > 0, null, { timeout: 5000 }).catch(() => {});
    const after = await p.evaluate(() => {
      const e = JSON.parse(localStorage.getItem('concLearnedNR') || '{}')['3951'];
      const u = IMPORT_STATE.diff.updates.find((x) => x.room === '3951');
      return { e, sent: window.__sent.map((s) => s.content['3951']), off: !!(u && u.oldTags.noSesame && !u.newTags.noSesame),
        tick: (IMPORT_STATE.selections.updates.get('3951') || {}).noSesame, log: RECENT_LOG[0] && RECENT_LOG[0].desc };
    });
    L = await lines(p);
    check(w + ' Take back writes a dated record and sends it', after.e && after.e._takenBack && after.e._at && after.sent.some((x) => x && x._takenBack), after);
    check(w + ' the line goes; No Sesame is proposed off, unticked (an allergen)', !L.some((x) => x.room === '3951') && after.off && after.tick === false, { L, after });
    check(w + ' the change log says so', /taken back for room 3951 \(No Sesame\)/.test(after.log || ''), after.log);
    // Forget it on the broken-cell line: the entry goes and the line with it.
    await p.click('#import-learned-lines .door-learned-line[data-learned-room="3952"] button');
    await p.waitForSelector('.door-ask', { timeout: 5000 }); await p.click('.door-ask .door-ask-go');
    await p.waitForFunction(() => !document.querySelector('#import-learned-lines .door-learned-line[data-learned-room="3952"]'), null, { timeout: 5000 }).catch(() => {});
    const gone = await p.evaluate(() => ({ e: JSON.parse(localStorage.getItem('concLearnedNR') || '{}')['3952'], line: !!document.querySelector('#import-learned-lines .door-learned-line[data-learned-room="3952"]') }));
    check(w + ' Forget it clears the broken-cell entry and its line', gone.e && gone.e._takenBack && !gone.line, gone);
    await ctx.close();
  }
  check('no page errors', !errors.length, errors);
} finally { await browser.close(); }
const failed = results.filter((r) => !r.pass).length;
console.log(`\nImport answers R1 to R3: ${results.length - failed}/${results.length}`);
process.exit(failed ? 1 : 0);
