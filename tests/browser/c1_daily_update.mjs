// C1 (HOUSE walkthrough fix plan 2026-11-28 §5 C1; friction log 95–97), in the real page at 1280 and 390 px: on Review
// & Generate, picking what an unread item means answers it at once (the counter moves, the item shows Undo), Generate
// waits until every item is answered, Undo puts an item back with its own words, and a queued intake whose meal list
// says anaphylactic reads "Anaphylactic? Generate asks", never "Auto". Invented rooms (39xx), network blocked.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire(path.resolve('../conc-kitchen-expo/package.json'))('playwright'); }
const { chromium } = pw;
const source = path.resolve(process.env.DOOR_GATE_HTML || 'index.html');
const results = [], errors = [];
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (!pass ? ' ' + JSON.stringify(detail).slice(0, 600) : '')); };
const menu = JSON.parse(fs.readFileSync('menu_current.json', 'utf8')).menu;
const browser = await chromium.launch();
async function boot(width, height) {
  const ctx = await browser.newContext({ viewport: { width, height } });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('dialog', async (d) => { await d.accept(); });
  await p.route(/^https?:/, (r) => r.abort());
  await p.addInitScript(({ m }) => {
    if (sessionStorage.getItem('_s')) return; sessionStorage.setItem('_s', '1');
    localStorage.setItem('concUploadedMenu', JSON.stringify(m)); localStorage.setItem('concAltFlagSweepV1', 'done');
    localStorage.setItem('concOperatorName', 'QA Lead'); localStorage.setItem('concFirstRunDone', '1');
    localStorage.setItem('concUnresolvedNR', JSON.stringify([
      { room: '3921', text: 'Halal, no spicey food please' }, { room: '3922', text: 'likes extra gravy' }]));
    window.Chart = function () { return { destroy() {}, update() {} }; };
  }, { m: menu });
  await p.goto(pathToFileURL(source).href);
  await p.waitForFunction(() => typeof buildReview === 'function' && typeof nrPickTag === 'function');
  await p.evaluate(() => {
    window.PublishAuth.sidePublish = async () => {};
    changesQueue.push({ room: '3921', type: 'intake', tags: { halal: true }, tagLabels: ['Halal'], route: 'Halal', isAnaph: false });
    changesQueue.push({ room: '3923', type: 'intake', tags: { noPeanuts: true }, tagLabels: ['No Peanuts'], route: 'Regular', isAnaph: false,
      anaphCandidate: { text: 'Peanut allergy - ANAPHYLACTIC (epipen)', allergens: ['No Peanuts'] } });
    showScreen('review', document.querySelector('[data-screen="review"]'));
    buildReview();
  });
  return { p, ctx };
}
const state = (p) => p.evaluate(() => {
  const banner = document.getElementById('nr-block-banner');
  const btn = document.getElementById('generate-btn');
  return { text: banner ? banner.textContent.replace(/\s+/g, ' ') : '', gen: btn ? btn.disabled : null,
    sideScroll: document.documentElement.scrollWidth > window.innerWidth + 1,
    q: changesQueue.find((c) => c.room === '3921') };
});
try {
  for (const [w, h] of [[1280, 900], [390, 860]]) {
    const { p, ctx } = await boot(w, h);
    let s = await state(p);
    check(w + ' two items to answer, Generate waits, nothing scrolls sideways', /0\/2 done/.test(s.text) && s.gen === true && !s.sideScroll, s);
    // Pick a tag: answered at once.
    await p.selectOption('#nr-tag-rvw_3921', 'noSpicy');
    s = await state(p);
    check(w + ' one pick answers the item: 1/2 done, it shows No Spicy and Undo', /1\/2 done/.test(s.text) && /No Spicy/.test(s.text) && /Undo/.test(s.text), s.text.slice(0, 400));
    check(w + ' the answer lands on the queued intake (A0)', s.q && s.q.tags.noSpicy === true, s.q);
    // Not applicable answers the other at once; Generate is ready.
    await p.click('#nr-row-rvw_3922 button:has-text("Not applicable")');
    s = await state(p);
    check(w + ' Not applicable answers at once; Generate is ready', /All restrictions resolved/.test(s.text) && s.gen === false, s);
    // Undo puts the first back with its own words.
    await p.click('#nr-block-banner button:has-text("Undo") >> nth=0');
    s = await state(p);
    check(w + ' Undo puts the item back with its own words, and takes the tag off the change',
      /no spicey food please/.test(s.text) && s.gen === true && s.q && !s.q.tags.noSpicy, s);
    // The anaphylactic intake is not called Auto.
    const status = await p.evaluate(() => { const rows = [...document.querySelectorAll('#review-changes-body tr')]; const r = rows.find((x) => /3923/.test(x.textContent)); return r ? r.textContent.replace(/\s+/g, ' ') : ''; });
    check(w + ' a queued intake whose meal list says anaphylactic reads "Anaphylactic? Generate asks", not Auto', /Anaphylactic\? Generate asks/.test(status) && !/Auto/.test(status), status);
    await ctx.close();
  }
  check('no page errors', !errors.length, errors);
} finally { await browser.close(); }
const failed = results.filter((r) => !r.pass).length;
console.log(`\nC1 daily update: ${results.length - failed}/${results.length}`);
process.exit(failed ? 1 : 0);
