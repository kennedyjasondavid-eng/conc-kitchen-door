// B30b (HOUSE register B30b; Jason, Decisions 31, 2026-12-16; design conc-kitchen-house
// docs/HOUSE_PAPER_LINE_DESIGN_2026-12-16.md), in the real page: every plating print and download checks the kitchen list
// first and says on paper, in words, whether the list it used matches the kitchen copy.
//   1. A match: the kitchen copy (read with this computer key) has the same plating facts and nothing waits to send. The
//      print carries the service (set first and larger), "List matches the kitchen copy · checked …" and
//      "Generated …" (Decisions 36: printed and downloaded copies alike); the match is recorded.
//   2. A difference only in bookkeeping (the daily import stamp, history, compliance answers) is still a match.
//   3. The kitchen list changed: the ask offers to take it and review; taking it prints nothing, the sheet is rebuilt,
//      and the next print matches.
//   4. Changes wait to send: the ask never overwrites them; an unconfirmed print says so in words.
//   5. A failed read, no key, a public copy, no kitchen list and a verified-empty kitchen list each say their own words,
//      with the last confirmed match; missing and empty are kept apart.
//   6. Ctrl+P (no check) says in plain words the resident list was not checked for this print, the last confirmation or
//      "Never confirmed", and points to Print Sheet, keeping a warning about changes not yet in the kitchen (Decisions
//      37, 38); Print Sheet keeps its checked words through beforeprint.
//   7. A multi-day workbook (7 tabs) and Download All (14 files) carry the line in a row and in every sheet footer.
//   8. The label print puts the line in each page top margin; the compliance print opens its window and carries the line,
//      worded "Rooms and restrictions match the kitchen copy" (Decisions 40, 44).
//  10. The label line leaves the labels where they were: same pages, same label positions (Decisions 39; needs pdftotext).
//   9. A long sheet prints the line on every page (needs pdftotext; reported, not counted, without it).
// Invented residents and menu only; GitHub reads are answered by the gate; nothing is sent. Authored to fail on main ae86301.
import path from 'node:path'; import fs from 'node:fs'; import os from 'node:os'; import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
const req = createRequire(import.meta.url);
let pw; try { pw = req('playwright'); } catch { pw = createRequire(path.resolve('../conc-kitchen-expo/package.json'))('playwright'); }
const { chromium } = pw;
const source = path.resolve(process.env.DOOR_GATE_HTML || 'index.html');
const XLSX_JS = req.resolve('xlsx-js-style/dist/xlsx.bundle.js');
const JSZIP_JS = req.resolve('jszip/dist/jszip.min.js');
const XLSXn = req('xlsx-js-style'); const JSZipN = req('jszip');
const results = [], errors = [];
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (!pass ? ' ' + JSON.stringify(detail).slice(0, 700) : '')); };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'b30b-'));

const menu = {};
for (const w of [1, 2, 3, 4]) { menu[w] = {}; for (const d of ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY']) {
  const day = menu[w][d] = {}; for (const p of ['breakfast', 'lunch', 'dinner']) Object.assign(day, { [p]: 'Plain Rice', [p + '_mainItem']: 'Plain Rice', [p + '_sides']: '', [p + '_veg']: 'Plain Rice', [p + '_flags']: {}, [p + '_gfMeal']: 'Plain Rice' });
} }
const res = (room, extra) => Object.assign({ room, tags: ['Regular'], rawRestriction: 'Regular', section: 'Regular' }, extra || {});
const base = [res('R901'), res('R902', { tags: ['No Pork'], rawRestriction: 'No Pork' }), res('R903'), res('R904')];
const local = { residents: base.map((r) => Object.assign({}, r)), anaphRooms: [] };
const kitchenMeta = { version: 30, exported: '2026-12-15T10:00:00Z', registryModifiedAt: '2026-12-15T10:00:00Z', count: 4 };
// What the gate answers for door_state.json: { status, body }.
let kitchen = { status: 200, body: { _meta: kitchenMeta, residents: base.map((r) => Object.assign({}, r)), anaphRooms: [] } };

const browser = await chromium.launch();
async function boot(opts) {
  opts = opts || {};
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, timezoneId: 'America/Toronto', acceptDownloads: true });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route(/^https?:/, (r) => {
    const url = r.request().url();
    if (url.includes('xlsx-js-style@1.2.0')) return r.fulfill({ body: fs.readFileSync(XLSX_JS, 'utf8'), contentType: 'application/javascript' });
    if (url.includes('jszip/3.10.1')) return r.fulfill({ body: fs.readFileSync(JSZIP_JS, 'utf8'), contentType: 'application/javascript' });
    if (/api\.github\.com\/repos\/[^/]+\/[^/]+\/contents\/door_state\.json/.test(url) || /raw\.githubusercontent\.com\/.*\/door_state\.json/.test(url)) {
      if (kitchen.status === 0) return r.abort();
      return r.fulfill({ status: kitchen.status, body: kitchen.status === 200 ? JSON.stringify(kitchen.body) : 'x', contentType: 'application/json' });
    }
    return r.abort();
  });
  await page.addInitScript(({ menu, local, residents }) => {
    if (sessionStorage.getItem('b30bBooted')) return; sessionStorage.setItem('b30bBooted', '1');
    localStorage.clear(); localStorage.setItem('concUploadedMenu', JSON.stringify(menu)); localStorage.setItem('concMenuBase', '{}');
    localStorage.setItem('concRegistryState', JSON.stringify(residents ? { residents, anaphRooms: [] } : local));
    localStorage.setItem('concRegistryProvenance', '2026-12-15T10:00:00Z');
    localStorage.setItem('concAltFlagSweepV1', '1'); localStorage.setItem('concFirstRunDone', '1'); localStorage.setItem('concOperatorName', 'QA Lead');
    window.Chart = function () { return { destroy() {}, update() {} }; };
  }, { menu, local, residents: opts.residents || null });
  await page.goto(pathToFileURL(source).href);
  await page.waitForFunction(() => typeof renderPlatingPreview === 'function' && typeof XLSX !== 'undefined' && typeof JSZip !== 'undefined');
  await page.evaluate((key) => {
    if (key) { PublishAuth.getSavedToken = () => 'stub-key'; PublishAuth.isExpired = () => false; }
    else { PublishAuth.getSavedToken = () => ''; }
    window.publishToGitHub = async () => ({ skipped: true, reason: 'gate', message: 'the gate sends nothing' });
    window.__printed = [];
    window.print = () => {
      window.dispatchEvent(new Event('beforeprint'));
      const el = document.querySelector('#ps-preview .door-paper-line');
      window.__printed.push(el ? el.textContent : '(no line)');
      window.dispatchEvent(new Event('afterprint'));
    };
    showScreen('plating', document.querySelector('[data-screen="plating"]'));
    psPeriod = 'dinner'; psWeek = 1; psDay = 'MONDAY';
  }, opts.key !== false);
  return { page, ctx };
}
const askText = (page) => page.evaluate(() => { const o = document.querySelector('.door-ask'); return o ? o.textContent.replace(/\s+/g, ' ') : ''; });
async function answer(page, label) { await page.locator('.door-ask button', { hasText: label }).first().click(); }
async function printAndAnswer(page, label) {
  const p = page.evaluate(() => printPlatingPreview());
  if (label) { await page.waitForSelector('.door-ask', { timeout: 5000 }); const t = await askText(page); await answer(page, label); await p; return t; }
  // No ask expected: an unexpected one is reported and answered Go back, so the gate never waits for ever.
  const asked = await Promise.race([p.then(() => ''), page.waitForSelector('.door-ask', { timeout: 15000 }).then(() => askText(page)).catch(() => '')]);
  if (asked) { console.log('UNEXPECTED ASK ' + asked.slice(0, 300)); await answer(page, 'Go back'); }
  await p; return asked;
}
const lastPrinted = (page) => page.evaluate(() => window.__printed[window.__printed.length - 1] || '');
const printedCount = (page) => page.evaluate(() => window.__printed.length);

try {
  // 1. A match.
  let { page, ctx } = await boot();
  await printAndAnswer(page, null);
  let line = await lastPrinted(page);
  check('1 a match prints the service, the list check and the print time', /^For [A-Z][a-z]{2}, [A-Z][a-z]{2} \d{1,2} dinner \(Wk 1 Mon\) · List matches the kitchen copy · checked .+ · Generated .+$/.test(line), line);
  const svc = await page.evaluate(() => { const e = document.querySelector('#ps-preview .door-paper-line .door-paper-service'); return e ? e.textContent : ''; });
  check('1 the service is set on its own, first (Decisions 36)', /^For [A-Z][a-z]{2}, [A-Z][a-z]{2} \d{1,2} dinner \(Wk 1 Mon\)$/.test(svc), svc);
  const rec = await page.evaluate(() => JSON.parse(localStorage.getItem('concKitchenListConfirmed') || 'null'));
  check('1 the match is recorded, read with the key', rec && rec.via === 'key' && rec.residents === 4, rec);
  // 2. Bookkeeping only.
  await page.evaluate(() => { REGISTRY_LIST[0].lastImported = '2026-12-16'; REGISTRY_LIST[0]._history = [{ at: 'x' }]; REGISTRY_LIST[1].confirm = 'Confirmed'; REGISTRY_LIST[1].docs = { a: 1 }; REGISTRY_LIST[2].complianceResolvedAt = 'x'; });
  let st = await page.evaluate(async () => (await doorCheckKitchenList()).state);
  check('2 a difference only in bookkeeping is still a match', st === 'match', st);
  // 6. Ctrl+P after a checked print: not checked.
  await page.evaluate(() => { window.dispatchEvent(new Event('beforeprint')); window.__ctrlp = document.querySelector('#ps-preview .door-paper-line').textContent; window.dispatchEvent(new Event('afterprint')); });
  const ctrlp = await page.evaluate(() => window.__ctrlp);
  check('6 Ctrl+P says the resident list was not checked for this print, the last confirmation, and Print Sheet', /RESIDENT LIST NOT CHECKED FOR THIS PRINT\. Last confirmed: [A-Z][a-z]{2} \d.*To check it, print from Print Sheet\./.test(ctrlp) && !/Printed |Downloaded /.test(ctrlp), ctrlp);
  check('6 Print Sheet kept its checked words through beforeprint', /List matches the kitchen copy/.test(line), line);
  // 7. A multi-day workbook and Download All.
  const dl = async (fn) => { const [d] = await Promise.all([page.waitForEvent('download', { timeout: 20000 }), page.evaluate(fn)]); const f = path.join(tmp, d.suggestedFilename()); await d.saveAs(f); return f; };
  const wbFile = await dl(() => downloadPlatingSheet('Lunch Week One.xlsx', 'lunch', 1));
  const buf = fs.readFileSync(wbFile); const zip = await JSZipN.loadAsync(buf);
  const sheets = Object.keys(zip.files).filter((p) => /^xl\/worksheets\/sheet\d+\.xml$/.test(p));
  const footers = await Promise.all(sheets.map(async (p) => { const x = await zip.file(p).async('string'); const m = x.match(/<oddFooter>([\s\S]*?)<\/oddFooter>/); return { ok: /<pageMargins[^>]*\/><headerFooter>/.test(x), f: m ? m[1] : '' }; }));
  check('7 a lunch workbook has seven tabs, each with a footer in order after the margins', sheets.length === 7 && footers.every((x) => x.ok && /List matches the kitchen copy/.test(x.f) && /Generated /.test(x.f) && !/Downloaded /.test(x.f)), { n: sheets.length, footers: footers.map((x) => x.f.slice(0, 120)) });
  const days = footers.map((x) => (x.f.match(/\(Wk 1 ([A-Z][a-z]{2})\)/) || [])[1]);
  check('7 each tab footer names its own service', new Set(days).size === 7 && days.every(Boolean), days);
  const wbR = XLSXn.read(buf, { type: 'buffer' });
  const rowsHave = wbR.SheetNames.every((n) => Object.values(wbR.Sheets[n]).some((c) => c && typeof c.v === 'string' && /^For .* · List matches the kitchen copy · checked .* · Generated /.test(c.v)));
  check('7 every tab carries the line in a row too', rowsHave, wbR.SheetNames);
  const zipFile = await dl(() => downloadAllFiles());
  const all = await JSZipN.loadAsync(fs.readFileSync(zipFile));
  const names = Object.keys(all.files);
  let allOk = names.length === 14, bad = [];
  for (const n of names) {
    const inner = await JSZipN.loadAsync(await all.file(n).async('uint8array'));
    for (const p of Object.keys(inner.files).filter((q) => /^xl\/worksheets\/sheet\d+\.xml$/.test(q))) {
      const x = await inner.file(p).async('string');
      if (!/<headerFooter><oddFooter>[^<]*List matches the kitchen copy[^<]*Generated /.test(x)) { allOk = false; bad.push(n + ' ' + p); }
      const order = ['<sheetData', '<mergeCells', '<pageMargins', '<pageSetup', '<headerFooter', '<ignoredErrors'].map((t) => x.indexOf(t)).filter((i) => i >= 0);
      if (order.some((v, i) => i && v < order[i - 1])) { allOk = false; bad.push(n + ' ' + p + ' element order'); }
      if (/^Labels /.test(n) && !/<printOptions horizontalCentered="1"\/><pageMargins[^>]*\/><pageSetup[^>]*\/><headerFooter>/.test(x)) { allOk = false; bad.push(n + ' print settings'); }
    }
  }
  check('7 Download All: 14 files, every sheet footer carries the line in schema order, the Labels print settings kept', allOk, { n: names.length, bad: bad.slice(0, 5) });
  // 8. The label print and the compliance print.
  await page.evaluate(() => printLabels());
  const lab = await page.evaluate(() => (document.getElementById('door-label-paper-line') || {}).textContent || '');
  check('8 the label print puts the line in each page top margin', /@page avery-5160 \{ @top-center \{ content: "List matches the kitchen copy · checked .* · Generated /.test(lab), lab.slice(0, 200));
  const [pop] = await Promise.all([page.waitForEvent('popup'), page.evaluate(() => printComplianceList())]);
  await pop.waitForFunction(() => /Compliance Review/.test(document.body.textContent || ''));
  const comp = await pop.evaluate(() => (document.querySelector('thead .door-paper-line') || {}).textContent || '');
  check('8 the compliance print opens its window and carries the line in its repeating head', /^Rooms and restrictions match the kitchen copy · checked .* · Generated /.test(comp) && !/List matches/.test(comp), comp);
  await pop.close();
  // 3. The kitchen list changed.
  // The kitchen copy keeps local provenance, so a background pull (after the popup closes) skips it and the ask is
  // the only way it arrives (review fold: the race made this step flaky).
  kitchen = { status: 200, body: { _meta: Object.assign({}, kitchenMeta), residents: base.concat([res('R905', { tags: ['Halal'], rawRestriction: 'Halal', section: 'Halal' })]), anaphRooms: [] } };
  const before = await printedCount(page);
  let t = await printAndAnswer(page, 'Take the kitchen list and review');
  const after = await page.evaluate(() => ({ n: REGISTRY_LIST.length, has: !!REGISTRY_MAP['r905'] }));
  check('3 the ask offers to take the kitchen list; taking it prints nothing and takes the list', /The kitchen list has changed/.test(t) && (await printedCount(page)) === before && after.n === 5 && after.has, { t, after });
  await printAndAnswer(page, null);
  line = await lastPrinted(page);
  check('3 the next print matches', /List matches the kitchen copy/.test(line), line);
  // 4. Changes wait to send.
  await page.evaluate(() => localStorage.setItem('concPublishOutbox', JSON.stringify([{ operationId: 'w1', ts: new Date().toISOString(), context: 'a resident change', reason: 'offline' }])));
  t = await printAndAnswer(page, 'Print this unconfirmed copy');
  line = await lastPrinted(page);
  check('4 waiting changes: the ask offers Send first, and the copy says so in words', /Send first/.test(t) && /LIST NOT CONFIRMED: changes on this computer have not reached the kitchen \(a save waits to send\)\. Last confirmed: [A-Z].*Confirm rooms with the shift lead before serving\./.test(line), { t, line });
  const ctrlpWait = await page.evaluate(() => { window.dispatchEvent(new Event('beforeprint')); const t = document.querySelector('#ps-preview .door-paper-line').textContent; window.dispatchEvent(new Event('afterprint')); return t; });
  check('6 Ctrl+P with a change waiting keeps the stronger warning (Decisions 38)', /RESIDENT LIST NOT CHECKED FOR THIS PRINT\. CHANGES ON THIS COMPUTER HAVE NOT REACHED THE KITCHEN \(a save waits to send\)\./.test(ctrlpWait), ctrlpWait);
  const kept = await page.evaluate(() => REGISTRY_LIST.length);
  kitchen.body = { _meta: kitchenMeta, residents: base.slice(0, 2), anaphRooms: [] };
  t = await printAndAnswer(page, 'Go back');
  check('4 with changes waiting, nothing here is overwritten', (await page.evaluate(() => REGISTRY_LIST.length)) === kept, kept);
  await page.evaluate(() => localStorage.removeItem('concPublishOutbox'));
  // 4. Waiting kinds: an interrupted send, and changes entered (in another tab) but not generated.
  await page.evaluate(() => localStorage.setItem('concPublishTransaction', JSON.stringify({ status: 'pending' })));
  st = await page.evaluate(async () => { const c = await doorCheckKitchenList(); return c.state + '|' + c.reason; });
  check('4 a send cut off part way counts as waiting', /^waiting\|.*a send was cut off part way/.test(st), st);
  await page.evaluate(() => { localStorage.removeItem('concPublishTransaction'); localStorage.setItem('concIntakeQueue', JSON.stringify([{ room: 'R901', type: 'update' }])); });
  t = await printAndAnswer(page, 'Go back');
  check('4 changes entered but not generated (another tab) ask for Generate first, not a send', /Changes here are not generated yet/.test(t) && /Generate them first/.test(t) && !/Send first/.test(t), t);
  await page.evaluate(() => localStorage.removeItem('concIntakeQueue'));
  // 3. Taking the kitchen list refuses a copy older than this computer list.
  kitchen = { status: 200, body: { _meta: Object.assign({}, kitchenMeta, { registryModifiedAt: '2026-12-01T10:00:00Z' }), residents: base.slice(0, 3), anaphRooms: [] } };
  await page.evaluate(() => localStorage.setItem('concRegistryProvenance', '2026-12-15T10:00:00Z'));
  const nBefore = await page.evaluate(() => REGISTRY_LIST.length);
  const refused = await page.evaluate(async () => { const c = await doorCheckKitchenList(); return { state: c.state, r: doorAdoptCheckedList(c), n: REGISTRY_LIST.length }; });
  check('3 taking the kitchen list refuses a copy older than this computer list', refused.state === 'differs' && refused.r.taken === false && /newer than the kitchen copy/.test(refused.r.why) && refused.n === nBefore, refused);
  // 3. A check that cannot run never blocks paper: it reads as not confirmed.
  const thrown = await page.evaluate(async () => { const real = window.houseFlowCanonical; window.houseFlowCanonical = () => { throw new Error('x'); }; try { const c = await doorCheckKitchenList(); return c.state + '|' + c.reason; } finally { window.houseFlowCanonical = real; } });
  check('3 a check that cannot run reads as not confirmed', thrown === 'failed|the list check could not run', thrown);
  // 5. The failures, each in its own words.
  const words = async (k) => { kitchen = k; await printAndAnswer(page, 'Print this unconfirmed copy'); return lastPrinted(page); };
  const fail = await words({ status: 500 });
  check('5 a failed read says so, with the last confirmed match', /^For .* · LIST NOT CONFIRMED: couldn.t read the kitchen list \(HTTP 500\)\. Last confirmed: [A-Z][a-z]{2} \d/.test(fail), fail);
  const ctrlpFail = await page.evaluate(() => { window.dispatchEvent(new Event('beforeprint')); const t = document.querySelector('#ps-preview .door-paper-line').textContent; window.dispatchEvent(new Event('afterprint')); return t; });
  check('6 Ctrl+P after a check that failed keeps that failure on the line (Decisions 38)', /RESIDENT LIST NOT CHECKED FOR THIS PRINT\. THE LAST CHECK HERE \(.+\) DID NOT CONFIRM THE LIST: couldn.t read the kitchen list \(HTTP 500\)\./.test(ctrlpFail), ctrlpFail);
  { const lp = page.evaluate(() => printLabels()); await page.waitForSelector('.door-ask', { timeout: 5000 }); await answer(page, 'Print this unconfirmed copy'); await lp; }
  const labNot = await page.evaluate(() => (document.getElementById('door-label-paper-line') || {}).textContent || '');
  check('8 an unconfirmed label print says so in each page top margin, with the instruction (Decisions 37, 39)', /content: "LIST NOT CONFIRMED: couldn.t read the kitchen list \(HTTP 500\)\. Last confirmed: .* Confirm rooms with the shift lead before serving\. · Generated /.test(labNot), labNot.slice(0, 300));
  const longest = await page.evaluate(() => { const l = doorPaperLine({ period: 'breakfast', week: 4, day: 'WEDNESDAY' }, { check: { state: 'failed', reason: 'x'.repeat(300), at: new Date().toISOString() }, at: new Date().toISOString() }).footer; return { n: l.length, l }; });
  const shorts = await page.evaluate(() => ['waiting', 'differs', 'noKey', 'public', 'missing', 'empty', 'failed', 'other'].map((state) => doorPaperListWords({ state, at: new Date().toISOString(), reason: state === 'waiting' ? 'changes on this computer have not reached the kitchen (' + DOOR_LIST_NOT_GENERATED + ')' : 'a reason long enough to be cut somewhere in the middle of a word here' }).short));
  check('7 each short reason is whole words, and changes not generated say so', shorts.every((x) => /^LIST NOT CONFIRMED: [^.]*[a-z\u2026]\. /.test(x) && !/ [a-z]{1,2}\. Last/.test(x)) && /changes here not generated yet/.test(shorts[0]), shorts);
  check('7 the longest not-confirmed footer keeps the instruction and Generated within 240 characters', longest.n <= 240 && /Confirm rooms with the shift lead before serving\. · Generated /.test(longest.l), longest);
  const missing = await words({ status: 404 });
  const empty = await words({ status: 200, body: { _meta: kitchenMeta, residents: [], anaphRooms: [] } });
  check('5 no kitchen list and a verified-empty kitchen list are kept apart', /there is no resident list in the kitchen yet/.test(missing) && /the kitchen list has no residents/.test(empty), { missing, empty });
  await ctx.close();
  // 5. No key: the public copy never claims a match.
  kitchen = { status: 200, body: { _meta: kitchenMeta, residents: base.map((r) => Object.assign({}, r)), anaphRooms: [] } };
  ({ page, ctx } = await boot({ key: false }));
  st = await page.evaluate(async () => { const c = await doorCheckKitchenList(); return c.state + '|' + (c.reason || ''); });
  const never = await page.evaluate(() => { localStorage.removeItem('concKitchenListConfirmed'); window.dispatchEvent(new Event('beforeprint')); const t = document.querySelector('#ps-preview .door-paper-line').textContent; window.dispatchEvent(new Event('afterprint')); return t; });
  check('6 Ctrl+P on a computer that never confirmed says so (Decisions 37, 38)', /RESIDENT LIST NOT CHECKED FOR THIS PRINT\. (THE LAST CHECK HERE \(.+\) DID NOT CONFIRM THE LIST: this computer reads the public copy, which can lag\. )?Never confirmed on this computer\. To check it, print from Print Sheet\./.test(never), never);
  check('5 a computer without a key never claims a match', /^(public\|this computer reads the public copy, which can lag|noKey\|)/.test(st) && !/^match/.test(st), st);
  await ctx.close();
  // 9. A long sheet prints the line on every page.
  let pdftotext = true; try { execFileSync('pdftotext', ['-v'], { stdio: 'ignore' }); } catch { pdftotext = false; }
  if (pdftotext) {
    const many = Array.from({ length: 160 }, (_, i) => res('R' + (1000 + i), { tags: [['No Pork'], ['No Dairy'], ['Vegetarian'], ['No Fish']][i % 4], rawRestriction: 'Restriction words long enough to wrap a row on the sheet, room ' + i, serviceNote: 'Sauce on the side, cut into small pieces' }));
    kitchen = { status: 200, body: { _meta: kitchenMeta, residents: many, anaphRooms: [] } };
    ({ page, ctx } = await boot({ residents: many }));
    await page.evaluate(async () => { const c = await doorCheckKitchenList(); _doorPaperRun = { check: c, verb: 'Printed', at: new Date().toISOString() }; renderPlatingPreview(); });
    await page.emulateMedia({ media: 'print' });
    const pdf = path.join(tmp, 'long.pdf'); await page.pdf({ path: pdf, format: 'Letter' });
    const text = execFileSync('pdftotext', [pdf, '-']).toString();
    const pages = (text.match(/\f/g) || []).length;
    const lines = (text.match(/List matches the kitchen copy/g) || []).length;
    check('9 a long sheet prints the line on every page', pages >= 2 && lines >= pages, { pages, lines });
    await ctx.close();
    // 10. The label line leaves the labels where they were (Decisions 39).
    kitchen = { status: 200, body: { _meta: kitchenMeta, residents: many, anaphRooms: [] } };
    ({ page, ctx } = await boot({ residents: many }));
    await page.evaluate(() => printLabels());
    const lineCss = await page.evaluate(() => document.getElementById('door-label-paper-line').textContent);
    await page.emulateMedia({ media: 'print' });
    const labelPdf = async (withLine, f) => { await page.evaluate((w) => { document.getElementById('door-label-paper-line').textContent = w; document.body.classList.add('printing-labels'); }, withLine ? lineCss : ''); await page.pdf({ path: f, preferCSSPageSize: true }); await page.evaluate(() => document.body.classList.remove('printing-labels')); return f; };
    const bboxWords = (f) => { const h = execFileSync('pdftotext', ['-bbox', f, '-']).toString(); const out = []; let pg = 0; for (const ln of h.split('\n')) { if (/<page /.test(ln)) pg++; const m = ln.match(/<word xMin="([\d.]+)" yMin="([\d.]+)"[^>]*>([^<]*)<\/word>/); if (m) out.push({ pg, x: +m[1], y: +m[2], w: m[3] }); } return out; };
    const pdfPages = (f) => Number((execFileSync('pdfinfo', [f]).toString().match(/Pages:\s+(\d+)/) || [])[1]);
    const a = await labelPdf(false, path.join(tmp, 'labels-plain.pdf')), b = await labelPdf(true, path.join(tmp, 'labels-line.pdf'));
    const wa = bboxWords(a), wb = bboxWords(b);
    const lineWords = new Set(); for (const x of wb) if (x.y < 30) lineWords.add(x.pg + '|' + x.x + '|' + x.y);
    const labelsB = wb.filter((x) => !lineWords.has(x.pg + '|' + x.x + '|' + x.y));
    const same = wa.length === labelsB.length && wa.every((x, i) => x.w === labelsB[i].w && x.pg === labelsB[i].pg && Math.abs(x.x - labelsB[i].x) < 0.5 && Math.abs(x.y - labelsB[i].y) < 0.5);
    const lineOnEvery = Array.from({ length: pdfPages(b) }, (_, i) => wb.some((x) => x.pg === i + 1 && x.y < 30 && /Generated/.test(x.w))).every(Boolean);
    check('10 the label line is in every page top margin and moves no label (pages, words, positions)', pdfPages(a) === pdfPages(b) && pdfPages(a) >= 2 && same && lineOnEvery, { pagesPlain: pdfPages(a), pagesLine: pdfPages(b), plain: wa.length, labels: labelsB.length, firstLineWordY: (wb.find((x) => /Generated/.test(x.w)) || {}).y });
    await ctx.close();
  } else console.log('NOTE 9 skipped: pdftotext is not installed here (the line is in a repeating table head; checked by hand where it is)');
} finally { await browser.close(); fs.rmSync(tmp, { recursive: true, force: true }); }
check('no page errors', errors.length === 0, errors);
const failed = results.filter((x) => !x.pass).length;
console.log(`${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
