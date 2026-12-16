// B30f (HOUSE register B30f; Jason, 2026-12-16, Treatment C, rulings index), in the real page: each plating-sheet row says
// what to do at the pass.
//   1. A "Plating instructions" column heading over every section's rows, the Regular Meal notes and the anaphylactic
//      section, on the sheet and in the workbook.
//   2. One vocabulary: the dietary instructions are short and bold ("No dairy", "No gluten", "Not spicy", "No nightshades
//      (e.g. tomato, potato, pepper, eggplant)": Jason, 2026-12-16, the restriction's name with illustrative examples), the same words on a section row and on a Regular Meal notes row.
//   3. Other instructions stay apart, in italics, on their own line: "Extra veg, less starch" and the lead's own note.
//   4. Meaning kept, nothing added: the soft note stays "Soft"; a diabetic room on a meal that is not starchy reads
//      "Diabetic" (never "Extra veg, less starch"); every conflict note DOOR knows has a plating word or prints as written.
//   5. No unconfirmed allergen beside a room: the CHECK BEFORE SERVING box carries it.
//   6. A section that runs onto the next page repeats its title, meal line, CHECK box and column heading there (needs
//      pdftotext; reported, not counted, without it).
//   7. Display only: the note words routing and the other outputs read (doorSectionLineNotes, the row's conflictNote and
//      serviceNote) are what they were, and every room sits where it sat.
// Invented residents and menu only; nothing is sent. Authored to fail on the D30b branch head ae90b84 (B30f's base); after D30b merged, on DOOR main 7c00e3e.
import path from 'node:path'; import fs from 'node:fs'; import os from 'node:os'; import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
const req = createRequire(import.meta.url);
let pw; try { pw = req('playwright'); } catch { pw = createRequire(path.resolve('../conc-kitchen-expo/package.json'))('playwright'); }
const { chromium } = pw;
const source = path.resolve(process.env.DOOR_GATE_HTML || 'index.html');
const XLSX_JS = req.resolve('xlsx-js-style/dist/xlsx.bundle.js');
const JSZIP_JS = req.resolve('jszip/dist/jszip.min.js');
const results = [], errors = [];
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (!pass ? ' ' + String(JSON.stringify(detail === undefined ? null : detail)).slice(0, 900) : '')); };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'b30f-'));

const menu = {};
for (const w of [1, 2, 3, 4]) { menu[w] = {}; for (const d of ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY']) {
  const day = menu[w][d] = {}; for (const p of ['breakfast', 'lunch', 'dinner']) Object.assign(day, { [p]: 'Plain Rice', [p + '_mainItem']: 'Plain Rice', [p + '_sides']: '', [p + '_veg']: 'Plain Rice', [p + '_flags']: {}, [p + '_gfMeal']: 'Plain Rice' });
} }
// MONDAY: a spicy, dairy and nightshade meal that is not starchy. TUESDAY: the same, starchy (isCarb).
const stew = (extra) => Object.assign({ dinner: 'Gate Beef Stew, Potatoes, Garden Salad', dinner_mainItem: 'Gate Beef Stew', dinner_sides: 'Potatoes, Garden Salad',
  dinner_veg: 'Gate Vegan Pot Pie, Potatoes, Garden Salad', dinner_halal: 'Gate Halal Chicken Stew', dinner_mainAlt: 'Gate Halal Chicken Stew', dinner_anaphAlt: 'Gate Plain Chicken and Rice',
  dinner_flags: { hasBeef: true, hasDairy: true, hasGluten: true, hasSulphites: true, hasNightshades: true, isSpicy: true },
  dinner_slots: { main: { manual: 'Gate Beef Stew', flags: { hasBeef: true, hasDairy: true, hasGluten: true, hasSulphites: true, hasNightshades: true, isSpicy: true }, declared: true },
    starch: { manual: 'Potatoes', flags: {} }, xtra: { manual: 'Garden Salad', flags: {}, declared: true },
    veganalt: { manual: 'Gate Vegan Pot Pie', flags: { hasGluten: true, hasBeans: true, hasSulphites: true }, declared: true },
    mainalt: { manual: 'Gate Halal Chicken Stew', flags: { hasChicken: true, hasGluten: true, hasNightshades: true, isSpicy: true }, declared: true } } }, extra || {});
Object.assign(menu[1].MONDAY, stew());
Object.assign(menu[1].TUESDAY, stew({ dinner_flags: { hasBeef: true, hasDairy: true, hasGluten: true, hasSulphites: true, hasNightshades: true, isSpicy: true, isCarb: true } }));

const res = []; let n = 100;
const add = (tags, extra) => { n++; res.push(Object.assign({ room: 'R' + n, tags, rawRestriction: tags.join(', '), section: tags[0] || 'Regular' }, extra || {})); };
for (let i = 0; i < 34; i++) add(['Regular'], i === 3 ? { serviceNote: 'Gate lead note: sauce on the side' } : {});
n = 199; [['Vegan'], ['Vegan', 'No Dairy'], ['Vegan', 'Lactose Intolerant'], ['Vegan', 'No Nightshades'], ['Vegan', 'Low Carb'], ['Vegan'], ['Vegan', 'Soft Meals'],
  ['Vegan', 'No Dairy', 'No Spicy'], ['Vegan'], ['Vegan', 'No Sulphites'], ['Vegan'], ['Vegan', 'No Beans']].forEach((t, i) => add(t, i === 5 ? { serviceNote: 'Gate lead note: cut into small pieces' } : {}));
n = 299; [['Halal'], ['Halal', 'No Dairy'], ['Halal', 'No Spicy'], ['Halal', 'No Fish'], ['Halal', 'Diabetic'], ['Halal'], ['Halal', 'No Nightshades'], ['Halal']].forEach((t) => add(t));
n = 399; [['GF'], ['GF', 'No Dairy'], ['GF'], ['GF', 'No Spicy'], ['GF'], ['GF'], ['GF'], ['GF']].forEach((t) => add(t));
n = 599; [['No Spicy'], ['No Spicy', 'Diabetic'], ['Diabetic'], ['No Nightshades'], ['No Fish']].forEach((t) => add(t));
// A regular room with an allergy and a preference the meal sets off: the allergy stands apart.
res.push({ room: 'R700', tags: ['No Nightshades', 'No Spicy'], rawRestriction: 'No Nightshades, No Spicy', section: 'Regular' });
add(['No Dairy'], { isAnaph: true, rawRestriction: 'No Dairy (anaphylactic)' });

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, timezoneId: 'America/Toronto' });
const page = await ctx.newPage();
page.on('pageerror', (e) => errors.push(e.message));
await page.route(/^https?:/, (r) => {
  const url = r.request().url();
  if (url.includes('xlsx-js-style@1.2.0')) return r.fulfill({ body: fs.readFileSync(XLSX_JS, 'utf8'), contentType: 'application/javascript' });
  if (url.includes('jszip/3.10.1')) return r.fulfill({ body: fs.readFileSync(JSZIP_JS, 'utf8'), contentType: 'application/javascript' });
  return r.abort();
});
await page.addInitScript(({ menu, res }) => {
  if (sessionStorage.getItem('b30fBooted')) return; sessionStorage.setItem('b30fBooted', '1');
  localStorage.clear(); localStorage.setItem('concUploadedMenu', JSON.stringify(menu)); localStorage.setItem('concMenuBase', '{}');
  localStorage.setItem('concRegistryState', JSON.stringify({ residents: res, anaphRooms: [] })); localStorage.setItem('concRegistryProvenance', '2026-12-15T10:00:00Z');
  localStorage.setItem('concAltFlagSweepV1', '1'); localStorage.setItem('concFirstRunDone', '1'); localStorage.setItem('concOperatorName', 'QA Lead');
  window.Chart = function () { return { destroy() {}, update() {} }; };
}, { menu, res });
await page.goto(pathToFileURL(source).href);
await page.waitForFunction(() => typeof computePlatingData === 'function' && typeof buildPlatingHtml === 'function' && typeof XLSX !== 'undefined');

const read = (day) => page.evaluate((day) => {
  const pd = computePlatingData('dinner', 1, day);
  const box = document.createElement('div'); box.innerHTML = buildPlatingHtml(pd, false);
  const rooms = {};
  document.body.appendChild(box);   // styles are read in the page
  box.querySelectorAll('tr').forEach((tr) => { const td = tr.querySelectorAll('td'); if (td.length === 3 && /^R\d{3}$/.test(td[1].textContent.trim())) {
    const c = td[2]; rooms[td[1].textContent.trim()] = { text: c.textContent.replace(/\s+/g, ' ').trim(), instr: [...c.querySelectorAll('.ps-instr')].map((e) => e.textContent).join('|'),
      other: [...c.querySelectorAll('.ps-instr-other')].map((e) => e.textContent).join('|'), bold: [...c.querySelectorAll('.ps-instr')].every((e) => +getComputedStyle(e).fontWeight >= 700),
      italic: [...c.querySelectorAll('.ps-instr-other')].every((e) => getComputedStyle(e).fontStyle === 'italic') }; } });
  const heads = [...box.querySelectorAll('tr.ps-col-head')].map((tr) => tr.textContent.replace(/\s+/g, ' ').trim());
  const sectHeads = box.querySelectorAll('td.ps-sect-hdr, td.ps-anaph-hdr').length;
  const theadSections = [...box.querySelectorAll('thead')].filter((t) => t.querySelector('td.ps-sect-hdr, td.ps-anaph-hdr') && t.querySelector('tr.ps-col-head')).length;
  for (const td of box.querySelectorAll('td.ps-check')) { const th = td.closest('thead'); if (th) th.dataset.box = '1'; }
  box.remove();
  let ws = null; try { const b = buildDaySheet('dinner', 1, day, pd); ws = b && b.ws ? b.ws : b; } catch (e) { ws = null; }
  const cells = [];
  if (ws) Object.keys(ws).filter((k) => /^[ABC]\d+$/.test(k)).forEach((k) => { const c = ws[k]; cells.push({ k, v: String(c.v || ''), bold: !!(c.s && c.s.font && c.s.font.bold) }); });
  const seats = {}, lineNotes = {};
  pd.sections.forEach((s) => s.residents.forEach((r) => { seats[r.room] = s.rule.key; lineNotes[r.room] = doorSectionLineNotes(r, s, pd.mealFlags, doorSectionAllergenStr(s, pd)); }));
  pd.anaphSect.forEach((r) => { seats[r.room] = 'ANAPH'; });
  const totalsInSection = [...box.querySelectorAll('tr.ps-sect-total')].filter((tr) => /Total (Standard|Restrictions)/.test(tr.textContent)).some((tr) => !!tr.closest('table').querySelector('thead'));
  const regular = {}; (pd.regularNotes || []).forEach((r) => { regular[r.room] = { conflictNote: r.conflictNote, serviceNote: r.serviceNote }; });
  return { rooms, heads, sectHeads, theadSections, cells, seats, lineNotes, regular, totalsInSection };
}, day);

const mon = await read('MONDAY');
const tue = await read('TUESDAY');
const R = mon.rooms;

// 1 ── the column heading
check('1a every section, the anaphylactic section and the Regular Meal notes carry "Restriction | Room | Plating instructions"',
  mon.heads.length >= 4 && mon.heads.length === mon.sectHeads && mon.heads.every((h) => h === 'RestrictionRoomPlating instructions'), { heads: mon.heads, sects: mon.sectHeads });
const wbHeads = mon.cells.filter((c) => c.v === 'Plating instructions');
check('1b the workbook carries the heading over each section and the Regular Meal notes', wbHeads.length >= 4 && wbHeads.every((c) => c.bold), wbHeads.length);

// 2 ── one vocabulary, short and bold
check('2a a No Dairy room on the vegan plate reads "No dairy", bold', R.R201 && R.R201.instr === 'No dairy' && R.R201.bold, R.R201);
check('2b two needs read as one line: "No dairy, not spicy"', R.R207 && R.R207.instr === 'No dairy, not spicy', R.R207);
check('2c a section No Nightshades and a Regular Meal No Nightshades read the same words',
  R.R203 && R.R203.instr === 'No nightshades (e.g. tomato, potato, pepper, eggplant)' && R.R603 && R.R603.instr.replace(/^Warning: /, '') === 'No nightshades (e.g. tomato, potato, pepper, eggplant)', { sect: R.R203, reg: R.R603 });
check('2d a section No Spicy and a Regular Meal No Spicy read the same words ("Not spicy")',
  R.R302 && /^Not spicy$/.test(R.R302.instr) && R.R600 && R.R600.instr === 'Not spicy', { sect: R.R302, reg: R.R600 });
check('2e gluten-free reads "No gluten"', R.R401 && /^No gluten/.test(R.R401.instr), R.R401);
const wb201 = mon.cells.find((c) => c.k.startsWith('C') && mon.cells.some((d) => d.k === 'B' + c.k.slice(1) && d.v === 'R201'));
check('2f the workbook row reads "No dairy", bold', wb201 && wb201.v === 'No dairy' && wb201.bold, wb201);

check('2h an allergy and a preference on one Regular Meal row: the allergy stands apart ("Warning: … · Not spicy")',
  R.R700 && R.R700.instr === 'Warning: No nightshades (e.g. tomato, potato, pepper, eggplant) \u00B7 Not spicy', R.R700);
check('2g an allergy on a Regular Meal row keeps its "Warning:" mark (an allergy apart from a preference)',
  R.R603 && R.R603.instr === 'Warning: No nightshades (e.g. tomato, potato, pepper, eggplant)' && R.R600 && R.R600.instr === 'Not spicy', { allergy: R.R603, other: R.R600 });

// 3 ── other instructions apart, in italics
check('3a the lead note sits on its own line, in italics, apart from the dietary line', R.R205 && R.R205.other === 'Gate lead note: cut into small pieces' && R.R205.italic && !R.R205.instr, R.R205);
check('3b a Regular Meal lead note is kept as written, in italics', R.R104 && R.R104.other === 'Gate lead note: sauce on the side' && R.R104.italic, R.R104);
check('3c a Low Carb room keeps "Extra veg, less starch" apart, in italics', R.R204 && R.R204.other === 'Extra veg, less starch' && R.R204.italic && !R.R204.instr, R.R204);

// 4 ── meaning kept, nothing added
check('4a the soft note stays "Soft" (no preparation added)', R.R206 && R.R206.instr === 'Soft' && !/cut/i.test(R.R206.text), R.R206);
check('4b a diabetic room on a meal that is not starchy reads "Diabetic", never an extra-veg instruction', R.R602 && R.R602.text === 'Diabetic' && !/veg/i.test(R.R602.text), R.R602);
check('4c on a starchy meal the same room reads "Extra veg, less starch"', tue.rooms.R602 && /Extra veg, less starch/.test(tue.rooms.R602.text), tue.rooms.R602);
const words = await page.evaluate(() => (typeof doorConflictRows === 'function' ? doorConflictRows() : CONFLICT_MAP).map((r) => [r.note, typeof doorPlatingWord === 'function' ? doorPlatingWord(r.note) : null]));
check('4d every conflict note DOOR knows has a plating word that keeps its meaning (a "No X" stays "No X")',
  words.every(([note, w]) => w && (w === note || /^(No |Not |NO |Soft)/.test(w))) && words.every(([note, w]) => !/cut|mince|puree|chop/i.test(w || '')), words);

const cat = await page.evaluate(() => typeof doorPlatingWord === 'function' ? [doorPlatingWord('no tomato/potato/pepper'), doorPlatingWord('no broccoli/cauliflower/cabbage')] : []);
check('4e the nightshade and brassica lines name the restriction, with examples marked illustrative (Jason, 2026-12-16)',
  cat[0] === 'No nightshades (e.g. tomato, potato, pepper, eggplant)' && cat[1] === 'No brassicas (e.g. broccoli, cauliflower, cabbage, kale, Brussels sprouts)', cat);

// 5 ── no unconfirmed allergen beside a room
check('5 no room row repeats "not confirmed" (the box carries it)', !Object.values(R).some((r) => /not confirmed/i.test(r.text)), Object.entries(R).filter(([, r]) => /not confirmed/i.test(r.text)));

// 6 ── a continuation page keeps its section's context
check('6a each section header (title, meal line, CHECK box, column heading) is a repeating table header', mon.theadSections === mon.sectHeads, { thead: mon.theadSections, sects: mon.sectHeads });
check('6d the two totals sit in a table of their own, never under a repeating section header', mon.totalsInSection === false, mon.totalsInSection);
let pdftotext = true; try { execFileSync('pdftotext', ['-v'], { stdio: 'ignore' }); } catch { pdftotext = false; }
if (pdftotext) {
  await page.evaluate(() => { showScreen('plating', document.querySelector('[data-screen="plating"]')); psPeriod = 'dinner'; psWeek = 1; psDay = 'MONDAY'; renderPlatingPreview(); });
  await page.emulateMedia({ media: 'print' });
  const pdf = path.join(tmp, 'sheet.pdf'); await page.pdf({ path: pdf, format: 'Letter' });
  const pages = execFileSync('pdftotext', ['-layout', pdf, '-']).toString().split('\f').filter((p) => p.trim());
  // A page that starts inside a section: the first room row on it comes after that section's title and heading again.
  const cont = pages.slice(1).map((p) => { const lines = p.split('\n'); const room = lines.findIndex((l) => /\bR\d{3}\b/.test(l));
    return { room, title: lines.findIndex((l) => /Special Meal \d|Regular Meal|Anaphylactic Alternative/.test(l)), head: lines.findIndex((l) => /Plating instructions/.test(l)) }; });
  check('6b on every later page, the first room row comes after its section title and the column heading (needs pdftotext)',
    pages.length >= 2 && cont.every((c) => c.room < 0 || (c.title >= 0 && c.title < c.room && c.head >= 0 && c.head < c.room)), { pages: pages.length, cont });
  const vegPages = pages.filter((p) => /Special Meal \d \(Vegan/.test(p));
  check('6c where the vegan section continues, its CHECK BEFORE SERVING box is printed again on that page',
    vegPages.every((p) => /CHECK BEFORE SERVING: DAIRY/.test(p)), vegPages.length);
} else console.log('REPORTED 6b-6c not run: pdftotext is not installed');

// 7 ── display only
check('7a the note words the other outputs read are unchanged ("dairy-free", "no tomato/potato/pepper")',
  mon.lineNotes.R201 === 'dairy-free' && mon.lineNotes.R203 === 'no tomato/potato/pepper' && /^extra veg less starch/.test(mon.lineNotes.R204 || ''), mon.lineNotes);
check('7b the Regular Meal row keeps its stored words (conflictNote "No Spicy"; serviceNote the lead note)',
  mon.regular.R600 && mon.regular.R600.conflictNote === 'No Spicy' && mon.regular.R104 && mon.regular.R104.serviceNote === 'Gate lead note: sauce on the side', mon.regular);
check('7c the seats: vegan rooms on the vegan plate, the anaphylactic room held, regular No Spicy rooms on the regular plate',
  mon.seats.R201 === 'vegan' && mon.seats.R605 === 'ANAPH' && mon.seats.R600 === 'regular', mon.seats);

check('no page errors', errors.length === 0, errors);
await browser.close();
const failed = results.filter((r) => !r.pass);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
