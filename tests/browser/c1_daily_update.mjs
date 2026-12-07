// C1 (HOUSE walkthrough fix plan 2026-11-28 §5 C1; friction log 95–97), in the real page at 1280 and 390 px: on Review
// & Generate, picking what an unread item means answers it at once (the counter moves, the item shows Undo), Generate
// waits until every item is answered, Undo puts an item back with its own words, and a queued intake whose meal list
// says anaphylactic reads "Anaphylactic? Generate asks", never "Auto". Invented rooms (39xx), network blocked.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
import { published } from '../helpers/published.mjs';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire(path.resolve('../conc-kitchen-expo/package.json'))('playwright'); }
const { chromium } = pw;
const source = path.resolve(process.env.DOOR_GATE_HTML || 'index.html');
const results = [], errors = [];
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (!pass ? ' ' + JSON.stringify(detail).slice(0, 600) : '')); };
const menu = published('menu_current.json').menu;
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
// Re-pinned 2026-12-07 (import answers R3): a tag answer first asks which words it means. answerWords ticks every word
// and remembers (or presses Today only, or Go back).
async function answerWords(p, how = 'remember') {
  await p.waitForSelector('.door-ask .door-ask-checks', { timeout: 5000 });
  if (how === 'back') { await p.click('.door-ask .door-ask-cancel'); return; }
  if (how === 'today') { await p.click('.door-ask .door-ask-alt'); return; }
  for (const cb of await p.$$('.door-ask .door-ask-checks input[type=checkbox]')) await cb.check();
  await p.click('.door-ask .door-ask-go');
}
try {
  for (const [w, h] of [[1280, 900], [390, 860]]) {
    const { p, ctx } = await boot(w, h);
    let s = await state(p);
    check(w + ' two items to answer, Generate waits, nothing scrolls sideways', /0\/2 done/.test(s.text) && s.gen === true && !s.sideScroll, s);
    // Review fold (P2-1): a key press on the closed list answers nothing; "Use this tag" answers.
    await p.focus('#nr-tag-rvw_3921'); await p.keyboard.press('ArrowDown');
    s = await state(p);
    check(w + ' ArrowDown on the tag list answers nothing', /0\/2 done/.test(s.text) && !(s.q && s.q.tags.noSpicy), s.text.slice(0, 200));
    await p.selectOption('#nr-tag-rvw_3921', 'noSpicy');
    s = await state(p);
    check(w + ' choosing a tag alone answers nothing', /0\/2 done/.test(s.text), s.text.slice(0, 200));
    const learned0 = await p.evaluate(() => JSON.stringify((JSON.parse(localStorage.getItem('concLearnedNR') || '{}'))['3921'] || null));
    await p.click('#nr-row-rvw_3921 button:has-text("Use this tag")');
    // R3: the question names the words; its go button waits for a tick; Go back writes nothing.
    const q = await p.waitForSelector('.door-ask', { timeout: 5000 }).then(() => p.evaluate(() => ({
      title: document.querySelector('.door-ask h2').textContent, boxes: document.querySelectorAll('.door-ask .door-ask-checks input').length,
      goOff: document.querySelector('.door-ask .door-ask-go').disabled, words: document.querySelector('.door-ask .door-ask-checks').textContent })));
    check(w + ' R3: a tag answer asks which words mean it; Remember waits for a tick', /Which words mean No Spicy\?/.test(q.title) && q.boxes >= 1 && q.goOff && /spicey food please/.test(q.words), q);
    await answerWords(p, 'back');
    s = await state(p);
    check(w + ' R3: Go back writes nothing', /0\/2 done/.test(s.text) && !(s.q && s.q.tags.noSpicy), s.text.slice(0, 200));
    await p.click('#nr-row-rvw_3921 button:has-text("Use this tag")');
    await answerWords(p);
    s = await state(p);
    check(w + ' one pick answers the item: 1/2 done, it shows No Spicy and Undo', /1\/2 done/.test(s.text) && /No Spicy/.test(s.text) && /Undo/.test(s.text), s.text.slice(0, 400));
    check(w + ' the answer lands on the queued intake (A0)', s.q && s.q.tags.noSpicy === true, s.q);
    // + another tag, then Undo: the learned entry is as it was before the answer.
    await p.selectOption('#nr-more-rvw_3921', 'noSesame');
    await p.click('#nr-block-banner button:has-text("Add")');
    await answerWords(p);
    await p.waitForFunction(() => { const c = changesQueue.find((x) => x.room === '3921'); return c && c.tags.noSesame; }, null, { timeout: 5000 }).catch(() => {});
    s = await state(p);
    check(w + ' + another tag gives both tags on the change', s.q && s.q.tags.noSpicy && s.q.tags.noSesame, s.q);
    await p.click('#nr-block-banner button:has-text("Undo") >> nth=0');
    const after = await p.evaluate(() => ({ learned: JSON.stringify((JSON.parse(localStorage.getItem('concLearnedNR') || '{}'))['3921'] || null), log: RECENT_LOG[0] && RECENT_LOG[0].desc }));
    s = await state(p);
    // Re-pinned 2026-12-07 (R1): with no entry before the answer, Undo writes a dated take-back (a delete would let the
    // kitchen copy bring the answer back).
    const _back = JSON.parse(after.learned || 'null');
    check(w + ' Undo puts the learned entry back and the log says so', learned0 === 'null' && _back && _back._takenBack && /answer undone/i.test(after.log || '') && s.q && !s.q.tags.noSesame && !s.q.tags.noSpicy, after);
    await p.selectOption('#nr-tag-rvw_3921', 'noSpicy');
    await p.click('#nr-row-rvw_3921 button:has-text("Use this tag")');
    await answerWords(p, 'today');
    s = await state(p);
    const learnedToday = await p.evaluate(() => (JSON.parse(localStorage.getItem('concLearnedNR') || '{}'))['3921'] || null);
    check(w + ' R3: Today only answers the item and remembers no tag', /No Spicy \(today only\)/.test(s.text) && s.q && s.q.tags.noSpicy && learnedToday && !(learnedToday._tags || []).length, { t: s.text.slice(0, 300), learnedToday });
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
