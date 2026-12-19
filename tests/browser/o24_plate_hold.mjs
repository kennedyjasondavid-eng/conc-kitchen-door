// O24 (Jason, 2026-12-19, HOUSE Main safety commission): an anaphylactic resident whose own assigned plate RECORDS their
// allergen is held off that plate AND has an explicit red stop on their row until a supervisor confirms an alternative.
// Naming the separate meal or acknowledging a warning does not establish suitability. The resident stays accounted for
// exactly once; Generate is not newly blocked; the existing regular-meal hold, the separate meal, slice B's UNRESOLVED rows
// for unanswered dishes and NOT READY for an unnamed separate meal are kept.
// Before this, only the regular meal's ticks decided the hold: sesame recorded on the vegan or halal plate left a
// sesame-anaphylactic resident on it under a plain "No sesame", and answering an unanswered halal dish truthfully turned
// their red UNRESOLVED row into that plain line. Every check here needs BOTH the hold and the red stop (the O24
// investigation's diagnostic accepted either).
// Invented menu and invented residents only; every outside request is aborted. Authored to fail on fc4f846.
import path from 'node:path'; import fs from 'node:fs';
import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
const req = createRequire(import.meta.url);
let pw; try { pw = req('playwright'); } catch { pw = createRequire(path.resolve('../conc-kitchen-expo/package.json'))('playwright'); }
const { chromium } = pw;
const source = path.resolve(process.env.DOOR_GATE_HTML || 'index.html');
const XLSX_JS = req.resolve('xlsx-js-style/dist/xlsx.bundle.js');
const JSZIP_JS = req.resolve('jszip/dist/jszip.min.js');
const results = [], errors = [];
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (!pass ? ' ' + String(JSON.stringify(detail === undefined ? null : detail)).slice(0, 900) : '')); };

// ── the invented menu (dinner; every other meal plain rice) ─────────────────────────────
const D = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
const menu = {};
for (const w of [1, 2, 3, 4]) { menu[w] = {}; for (const d of D) { const day = menu[w][d] = {};
  for (const p of ['breakfast', 'lunch', 'dinner']) Object.assign(day, { [p]: 'Plain Rice', [p + '_mainItem']: 'Plain Rice', [p + '_sides']: '', [p + '_veg']: 'Plain Rice', [p + '_flags']: {}, [p + '_altMealsNone']: true });
} }
const SES = { hasSesame: true };
// reg/veg/hal/side: what each dish is recorded to contain, or null for a typed dish nobody answered.
const meal = (w, d, { reg = {}, veg = {}, hal = {}, side = {}, anaphAlt = 'Gate Plain Plate' }) => {
  const box = (manual, f) => f === null ? { manual, flags: {} } : { manual, flags: f, declared: true };
  Object.assign(menu[w][d], {
    dinner: 'Gate Pork Stir-fry, Gate Greens', dinner_mainItem: 'Gate Pork Stir-fry', dinner_sides: 'Gate Greens',
    dinner_veg: 'Gate Tofu Stir-fry, Gate Greens', dinner_halal: 'Gate Chicken Stir-fry, Gate Greens',
    dinner_flags: Object.assign({ hasPork: true }, reg || {}, side || {}), dinner_altMealsNone: true,
    dinner_slots: { main: box('Gate Pork Stir-fry', reg === null ? null : Object.assign({ hasPork: true }, reg)), vegside: box('Gate Greens', side),
      veganalt: box('Gate Tofu Stir-fry', veg), mainalt: box('Gate Chicken Stir-fry', hal === null ? null : Object.assign({ hasChicken: true }, hal)) } });
  if (anaphAlt) menu[w][d].dinner_anaphAlt = anaphAlt;
};
meal(1, 'SUNDAY', {});                                   // S0: nothing recorded anywhere (clear control)
meal(1, 'MONDAY', { veg: SES, hal: SES });               // S1: sesame on the vegan and halal plates only
meal(1, 'TUESDAY', { reg: SES });                        // S2: sesame on the regular plate only (the existing hold)
meal(1, 'WEDNESDAY', { reg: SES, veg: SES, hal: SES });  // S3: both
meal(1, 'THURSDAY', { veg: null, hal: null });           // S5: the vegan and halal mains typed, nobody answered (slice B)
meal(1, 'FRIDAY', { side: SES });                        // S6: the shared side records sesame
meal(1, 'SATURDAY', { veg: { hasSoy: true } });          // S7: soy on the vegan plate (a second anaphylactic need)
meal(2, 'SUNDAY', { reg: SES, veg: SES, hal: SES, anaphAlt: '' });   // S8: both, separate meal not named
meal(2, 'MONDAY', { veg: SES, hal: SES, anaphAlt: '' }); // S1u: as S1, separate meal not named
meal(2, 'TUESDAY', { hal: null });                       // the correction target: the halal main unanswered
// Review fold r1: the plates the CONTAINS line does not read.
meal(3, 'MONDAY', {});                                   // the no-pork plate's own dish records sesame
Object.assign(menu[3].MONDAY, { dinner_noPorkAlt: 'Gate Beef Stir-fry' });
menu[3].MONDAY.dinner_slots.noporkalt = { manual: 'Gate Beef Stir-fry', flags: { hasBeef: true, hasSesame: true }, declared: true };
meal(3, 'TUESDAY', {});                                  // two soft / plain plates; the soft one records sesame
Object.assign(menu[3].TUESDAY, { dinner_altMealsNone: false, dinner_altMeals: [{ type: 'soft', text: 'Gate Sesame Congee', flags: { hasSesame: true } }, { type: 'plain', text: 'Gate Plain Rice Bowl', flags: {} }] });
meal(3, 'WEDNESDAY', { hal: null });                     // halal main unanswered; the halal side version records sesame
menu[3].WEDNESDAY.dinner_slots.vegside.lines = { halal: { mode: 'swap', manual: 'Gate Sesame Slaw', flags: { hasSesame: true }, declared: true } };
meal(3, 'THURSDAY', { reg: { hasSoy: true }, veg: Object.assign({ hasSoy: true }, SES) });   // mixed: soy on the regular meal, sesame on the vegan plate
meal(3, 'FRIDAY', { reg: { hasSoy: true }, veg: Object.assign({ hasSoy: true }, SES), anaphAlt: '' });   // mixed, separate meal not named

const res = (room, extra) => Object.assign({ room, tags: ['Regular'], rawRestriction: 'Regular', section: 'Regular' }, extra || {});
const residents = [res('R100'),
  res('R201', { tags: ['No Sesame'], rawRestriction: 'Sesame (anaphylactic)', isAnaph: true, anaphTags: ['noSesame'] }),
  res('R202', { tags: ['Vegan', 'No Sesame'], rawRestriction: 'Vegan, Sesame (anaphylactic)', section: 'Vegan', isAnaph: true, anaphTags: ['noSesame'] }),
  res('R203', { tags: ['Halal', 'No Sesame'], rawRestriction: 'Halal, Sesame (anaphylactic)', section: 'Halal', isAnaph: true, anaphTags: ['noSesame'] }),
  res('R204', { tags: ['Vegan', 'No Sesame', 'No Soy'], rawRestriction: 'Vegan, Sesame (anaphylactic), Soy (anaphylactic)', section: 'Vegan', isAnaph: true, anaphTags: ['noSesame', 'noSoy'] }),
  res('R301', { tags: ['Vegan'], rawRestriction: 'Vegan', section: 'Vegan' }),
  res('R302', { tags: ['Halal'], rawRestriction: 'Halal', section: 'Halal' }),
  // Shared rooms: R701A sesame-anaphylactic on the regular plate, R701B vegan; R703A soy-anaphylactic, R703B vegan (control).
  res('R701A', { tags: ['No Sesame'], rawRestriction: 'Sesame (anaphylactic)', isAnaph: true, anaphTags: ['noSesame'] }),
  res('R701B', { tags: ['Vegan'], rawRestriction: 'Vegan', section: 'Vegan' }),
  res('R703A', { tags: ['No Soy'], rawRestriction: 'Soy (anaphylactic)', isAnaph: true, anaphTags: ['noSoy'] }),
  res('R703B', { tags: ['Vegan'], rawRestriction: 'Vegan', section: 'Vegan' }),
  // R901A sesame-anaphylactic on the regular plate; R901B their vegan roommate, anaphylactic to soy (review fold r1 #3).
  res('R901A', { tags: ['No Sesame'], rawRestriction: 'Sesame (anaphylactic)', isAnaph: true, anaphTags: ['noSesame'] }),
  res('R901B', { tags: ['Vegan', 'No Soy'], rawRestriction: 'Vegan, Soy (anaphylactic)', section: 'Vegan', isAnaph: true, anaphTags: ['noSoy'] }),
  res('R801', { tags: ['No Pork', 'No Sesame'], rawRestriction: 'No Pork, Sesame (anaphylactic)', isAnaph: true, anaphTags: ['noSesame'] }),
  res('R802', { tags: ['Soft Meals', 'No Sesame'], rawRestriction: 'Soft Meals, Sesame (anaphylactic)', isAnaph: true, anaphTags: ['noSesame'] }),
  res('R803', { tags: ['Soft Meals'], rawRestriction: 'Soft Meals' })];
const ANAPH = ['R201', 'R202', 'R203', 'R204', 'R701A', 'R703A', 'R901A', 'R901B', 'R801', 'R802'];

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
await page.addInitScript(({ menu, residents, anaph }) => {
  if (sessionStorage.getItem('o24')) return; sessionStorage.setItem('o24', '1');
  localStorage.clear(); localStorage.setItem('concUploadedMenu', JSON.stringify(menu)); localStorage.setItem('concMenuBase', '{}');
  localStorage.setItem('concMealSwaps', '{}'); localStorage.setItem('concSpecialMeals', '{}');
  localStorage.setItem('concRegistryState', JSON.stringify({ residents, anaphRooms: anaph }));
  localStorage.setItem('concRegistryProvenance', '2026-12-15T10:00:00Z');
  localStorage.setItem('concAltFlagSweepV1', '1'); localStorage.setItem('concFirstRunDone', '1'); localStorage.setItem('concOperatorName', 'QA Lead');
  window.Chart = function () { return { destroy() {}, update() {} }; };
}, { menu, residents, anaph: ANAPH });
await page.goto(pathToFileURL(source).href);
await page.waitForFunction(() => typeof computePlatingData === 'function' && typeof buildPlatingHtml === 'function' && typeof XLSX !== 'undefined');

const read = (week, day) => page.evaluate(([week, day]) => {
  const pd = computePlatingData('dinner', week, day);
  const box = document.createElement('table'); box.innerHTML = buildPlatingHtml(pd, false);
  const rows = [...box.querySelectorAll('tr')].map((tr) => ({ text: tr.textContent.replace(/\s+/g, ' ').trim(), cls: tr.className || '', room: ((tr.querySelectorAll('td')[1] || {}).textContent || '').trim() }));
  let cells = [];
  try { const b = buildDaySheet('dinner', week, day, pd); const ws = b && b.ws ? b.ws : b;
    cells = Object.keys(ws).filter((k) => /^[A-C]\d+$/.test(k)).map((k) => ({ k, v: String(ws[k].v || ''), red: !!(ws[k].s && ws[k].s.fill && /F2DCDC/i.test(JSON.stringify(ws[k].s.fill))) })); } catch (e) { cells = [{ k: 'err', v: e.message }]; }
  const seats = {}, times = {};
  const seat = (room, where) => { seats[room] = where; times[room] = (times[room] || 0) + 1; };
  pd.sections.forEach((s) => s.residents.forEach((r) => seat(r.room, s.rule.key)));
  pd.anaphSect.forEach((r) => seat(r.room, 'ANAPHYLACTIC'));
  const counted = pd.regCount + pd.anaphSect.length + pd.sections.filter((s) => s.rule.key !== 'regular').reduce((n, s) => n + s.residents.length, 0);
  const preview = doorSeatsForFacts(doorPlateFactsFor(week, day, 'dinner'), REGISTRY_LIST, anaphRooms);
  const ready = doorPlatingReadiness([{ period: 'dinner', week, day }]);
  return { rows, cells, seats, times, counted, total: REGISTRY_LIST.length, preview, ready: { ready: ready.ready, kinds: ready.issues.map((i) => i.kind), issues: ready.issues },
    vegTotal: (rows.find((r) => /^Vegan \/ Vegetarian Total/.test(r.text)) || {}).text || '' };
}, [week, day]);
const rowOf = (m, room) => m.rows.find((r) => r.room === room);
const red = (r) => !!r && /ps-anaph-row/.test(r.cls);
const stop = (r, dish, alg) => !!r && new RegExp('Held off the [a-z /]+ plate · UNRESOLVED — Do not serve the ' + dish + ' \\(' + alg + '\\)\\. Supervisor to confirm an alternative before service').test(r.text);
const heldAndStopped = (m, room, dish, alg) => m.seats[room] === 'ANAPHYLACTIC' && red(rowOf(m, room)) && stop(rowOf(m, room), dish, alg);
const once = (m) => Object.values(m.times).every((n) => n === 1) && Object.keys(m.times).length === m.total && m.counted === m.total;

try {
  // 1. The O24 failure itself: sesame recorded on the assigned vegan and halal plates only.
  const s1 = await read(1, 'MONDAY');
  check('1a vegan plate records sesame: R202 is held off it AND its row is a red stop naming the dish and the allergen', heldAndStopped(s1, 'R202', 'Gate Tofu Stir-fry', 'sesame'), { seat: s1.seats.R202, row: rowOf(s1, 'R202') });
  check('1b halal plate records sesame: R203 is held off it AND its row is a red stop naming the halal dish', heldAndStopped(s1, 'R203', 'Gate Chicken Stir-fry', 'sesame'), { seat: s1.seats.R203, row: rowOf(s1, 'R203') });
  check('1c the row leads with ANAPHYLACTIC and says the whole plate is held (never the plain "No sesame" of a preference)', /ANAPHYLACTIC · Held off the vegan \/ vegetarian plate · UNRESOLVED/.test((rowOf(s1, 'R202') || {}).text) && !/No sesame$/.test((rowOf(s1, 'R202') || {}).text), rowOf(s1, 'R202'));
  check('1d every resident is accounted for exactly once, and the counts add up to the list', once(s1), { times: s1.times, counted: s1.counted, total: s1.total });
  check('1e the vegan plate no longer counts R202, R204 or the held roommates R701B and R901B (R301 and R703B remain)', /Vegan \/ Vegetarian Total2$/.test(s1.vegTotal), s1.vegTotal);
  const c202 = s1.cells.find((c) => /Do not serve the Gate Tofu Stir-fry \(sesame\)/.test(c.v));
  check('1f the workbook row says the same, in a red cell', !!c202 && c202.red, s1.cells.filter((c) => /R202|UNRESOLVED/.test(c.v)));
  check('1g the alert names the held rooms and the plate they sit on, and claims no replacement for them', s1.rows.some((r) => /ANAPHYLACTIC ALERT — .*Room R202 \(No Sesame\)/.test(r.text))
    && s1.rows.some((r) => /The plate they are seated on records an anaphylactic allergen — Do not serve it to .*Room R202 \(vegan \/ vegetarian\)/.test(r.text)) && !s1.rows.some((r) => /They get:/.test(r.text)), s1.rows.filter((r) => /ALERT|plate they|They get/.test(r.text)).map((r) => r.text));
  check('1h the editor\'s seat preview seats them as the sheet does', s1.preview.R202 === 'Anaphylactic Alternative' && s1.preview.R203 === 'Anaphylactic Alternative' && s1.preview.R301 === 'Vegan / Vegetarian', s1.preview);
  check('1i the separate meal is named here: the sheet is ready, and naming it does not clear the stop', s1.ready.ready === true && stop(rowOf(s1, 'R202'), 'Gate Tofu Stir-fry', 'sesame'), s1.ready);
  check('1j the section line never offers the named separate meal as their meal when every room is held by its own plate',
    s1.rows.some((r) => /UNRESOLVED — Supervisor to confirm an alternative before service \(Gate Plain Plate, the separate meal named, is not confirmed for these rooms\)/.test(r.text)) && !s1.rows.some((r) => /Gate Plain Plate — prepared separately/.test(r.text)),
    s1.rows.filter((r) => /Gate Plain Plate/.test(r.text)).map((r) => r.text));
  // 2. Shared rooms.
  check('2a a roommate on a plate that records the anaphylactic roommate\'s allergen is held, red, naming the room it protects',
    s1.seats.R701B === 'ANAPHYLACTIC' && red(rowOf(s1, 'R701B')) && /Do not serve the Gate Tofu Stir-fry \(sesame\)\. Supervisor to confirm an alternative before service \(Room R701A, anaphylactic roommate\)\./.test((rowOf(s1, 'R701B') || {}).text), rowOf(s1, 'R701B'));
  check('2b the anaphylactic resident on a clean regular plate stays a count', s1.seats.R701A === 'regular', s1.seats.R701A);
  check('2c control: a roommate on a plate without the anaphylactic roommate\'s allergen (soy) stays on it', s1.seats.R703B === 'vegan', s1.seats.R703B);
  const r901b = rowOf(s1, 'R901B');
  check('2d an anaphylactic resident held for their roommate\'s allergen stays ANAPHYLACTIC on their row, naming the room it protects',
    s1.seats.R901B === 'ANAPHYLACTIC' && red(r901b) && /^.*R901B\s*ANAPHYLACTIC · Held off the vegan \/ vegetarian plate · UNRESOLVED — Do not serve the Gate Tofu Stir-fry \(sesame\)\. Supervisor to confirm an alternative before service \(Room R901A, anaphylactic roommate\)\./.test(r901b && r901b.text), r901b);
  check('2e the alert names that room as R901A\'s roommate, and the section header has no empty brackets', s1.rows.some((r) => /Room R901B \(roommate of R901A\)/.test(r.text))
    && s1.rows.some((r) => /Room R901B \(vegan \/ vegetarian, Room R901A’s allergen\)/.test(r.text)) && !s1.rows.some((r) => /Anaphylactic Alternative \(\)/.test(r.text)), s1.rows.filter((r) => /R901B|Anaphylactic Alternative/.test(r.text)).map((r) => r.text));
  // 3. A second anaphylactic need.
  const s7 = await read(1, 'SATURDAY');
  check('3a soy recorded on the vegan plate: R204 (sesame and soy) is held and stopped for soy', heldAndStopped(s7, 'R204', 'Gate Tofu Stir-fry', 'soy'), { seat: s7.seats.R204, row: rowOf(s7, 'R204') });
  check('3b control: R202 (sesame only) stays on that vegan plate with no stop', s7.seats.R202 === 'vegan' && !/UNRESOLVED/.test((rowOf(s7, 'R202') || {}).text), rowOf(s7, 'R202'));
  check('3c soy-anaphylactic roommate R703A: their roommate R703B, on that vegan plate, is held for Room R703A', s7.seats.R703B === 'ANAPHYLACTIC' && /\(Room R703A, anaphylactic roommate\)/.test((rowOf(s7, 'R703B') || {}).text), rowOf(s7, 'R703B'));
  check('3d accounted for once', once(s7), { times: s7.times, counted: s7.counted });
  // 4. The existing regular-meal hold (kept) and both.
  const s2 = await read(1, 'TUESDAY');
  check('4a regular plate only: every anaphylactic room held with the separate meal, as before; the clean vegan plate adds no stop',
    ['R201', 'R202', 'R203', 'R204', 'R701A', 'R701B'].every((r) => s2.seats[r] === 'ANAPHYLACTIC') && s2.rows.some((r) => /They get: Gate Plain Plate — prepared separately/.test(r.text))
    && /^ANAPHYLACTIC$/.test(((rowOf(s2, 'R202') || {}).text || '').replace(/^.*R202\s*/, '')), { seats: s2.seats, r202: rowOf(s2, 'R202') });
  const s3 = await read(1, 'WEDNESDAY');
  // Review fold r1 #4 (Decisions 76 (d)): a resident the regular meal holds keeps that hold and its row exactly as before; an
  // extra stop that appeared only when an unrelated plate recorded the allergen is not added.
  check('4b both: the regular meal holds everyone as before, and their rows are as before',
    ['R202', 'R203'].every((x) => s3.seats[x] === 'ANAPHYLACTIC' && /^ANAPHYLACTIC$/.test(((rowOf(s3, x) || {}).text || '').replace(new RegExp('^.*' + x + '\\s*'), ''))) && s3.rows.some((r) => /They get: Gate Plain Plate — prepared separately/.test(r.text)), { r202: rowOf(s3, 'R202'), r203: rowOf(s3, 'R203') });
  check('4c both: the regular-plate resident keeps its row as before', /^ANAPHYLACTIC$/.test(((rowOf(s3, 'R201') || {}).text || '').replace(/^.*R201\s*/, '')), rowOf(s3, 'R201'));
  const s6 = await read(1, 'FRIDAY');
  check('4d a shared side records sesame: the regular meal holds them, as before', s6.seats.R202 === 'ANAPHYLACTIC' && s6.seats.R201 === 'ANAPHYLACTIC', s6.seats);
  // 4e-4g (review fold r1 #1, #2, #7): the plates the CONTAINS line does not read.
  const np = await read(3, 'MONDAY');
  check('4e the no-pork plate\'s own dish records sesame: R801 is held off it and stopped', heldAndStopped(np, 'R801', 'Gate Beef Stir-fry', 'sesame'), { seat: np.seats.R801, row: rowOf(np, 'R801') });
  const sf = await read(3, 'TUESDAY');
  check('4f two soft or plain plates: the soft one records sesame, so R802 (soft) is held and stopped; R803 (soft, not anaphylactic) stays',
    heldAndStopped(sf, 'R802', 'Gate Sesame Congee', 'sesame') && sf.seats.R803 === 'soft', { seat: sf.seats, row: rowOf(sf, 'R802') });
  const hs = await read(3, 'WEDNESDAY');
  check('4g the halal main is unanswered but its side version records sesame: R203 is held and stopped, naming the side', heldAndStopped(hs, 'R203', 'Gate Sesame Slaw', 'sesame'), { seat: hs.seats.R203, row: rowOf(hs, 'R203') });
  const mx = await read(3, 'THURSDAY');
  const mxSub = (mx.rows.find((r) => /Today’s meal contains allergen/.test(r.text)) || {}).text || '';
  check('4i mixed: the regular meal holds the soy rooms with the named meal, and R202 is held by its plate and stopped; "They get" names only the soy rooms',
    heldAndStopped(mx, 'R202', 'Gate Tofu Stir-fry', 'sesame') && /Do not deliver it to Rooms [^.]*R703A[^.]*\. They get: Gate Plain Plate — prepared separately, for Rooms [^.]*R703A/.test(mxSub)
    && !/They get:[^.]*R202/.test(mxSub) && /The plate they are seated on records an anaphylactic allergen — Do not serve it to Room R202/.test(mxSub) && once(mx), { mxSub, r202: rowOf(mx, 'R202') });
  const mu = await read(3, 'FRIDAY');
  const mIssue = (mu.ready.issues || []).find((i) => i.kind === 'anaph-missing') || {};
  check('4j mixed, separate meal not named: still NOT READY for the rooms the meal holds; the plate-held room keeps its own stop and is not listed as waiting for the meal',
    mu.ready.ready === false && (mIssue.rooms || []).includes('R703A') && !(mIssue.rooms || []).includes('R202') && heldAndStopped(mu, 'R202', 'Gate Tofu Stir-fry', 'sesame')
    && mu.rows.some((r) => /DRAFT \/ NOT FOR SERVICE — Separate anaphylactic meal not named\. Rooms [^.]*R703A/.test(r.text)) && !mu.rows.some((r) => /DRAFT[^.]*Rooms [^.]*R202/.test(r.text)) && once(mu), { ready: mu.ready, rows: mu.rows.filter((r) => /DRAFT/.test(r.text)).map((r) => r.text) });
  check('4h accounted for once on each of those meals', once(np) && once(sf) && once(hs), [np, sf, hs].map((m) => ({ c: m.counted, t: m.total })));
  // 5. Controls kept.
  const s0 = await read(1, 'SUNDAY');
  check('5a clear control: nobody held, no stop', !Object.values(s0.seats).includes('ANAPHYLACTIC') && !s0.rows.some((r) => /UNRESOLVED/.test(r.text)), s0.seats);
  const s5 = await read(1, 'THURSDAY');
  check('5b unanswered (missing evidence, not a recorded conflict): the residents stay seated with slice B\'s UNRESOLVED words',
    s5.seats.R202 === 'vegan' && s5.seats.R203 === 'halal' && /UNRESOLVED — Do not serve the Gate Tofu Stir-fry until the supervisor confirms it meets the no sesame requirement\./.test((rowOf(s5, 'R202') || {}).text), { r202: rowOf(s5, 'R202') });
  const s8 = await read(2, 'SUNDAY');
  check('5c separate meal not named on a regular-meal hold: still NOT READY', s8.ready.ready === false && s8.ready.kinds.includes('anaph-missing'), s8.ready);
  const s1u = await read(2, 'MONDAY');
  check('5d a plate-only hold with no separate meal named adds no download block; the stop is on the rows and the section line',
    s1u.ready.ready === true && heldAndStopped(s1u, 'R202', 'Gate Tofu Stir-fry', 'sesame') && s1u.rows.some((r) => /UNRESOLVED — no separate meal named\. Supervisor to confirm an alternative before service/.test(r.text))
    && !s1u.rows.some((r) => /DRAFT \/ NOT FOR SERVICE/.test(r.text)), { ready: s1u.ready, rows: s1u.rows.filter((r) => /UNRESOLVED|DRAFT/.test(r.text)).map((r) => r.text) });
  // 6. The correction: answering the unanswered halal main truthfully (it contains sesame) strengthens the protection.
  const before = await read(2, 'TUESDAY');
  const fixed = await page.evaluate(() => {
    const m = JSON.parse(localStorage.getItem('concUploadedMenu')); const b = m['2'].TUESDAY.dinner_slots.mainalt;
    b.flags = { hasChicken: true, hasSesame: true }; b.declared = true;
    localStorage.setItem('concUploadedMenu', JSON.stringify(m));
    if (typeof invalidateMenuCache === 'function') invalidateMenuCache();
    return getMenuData()['2'].TUESDAY.dinner_slots.mainalt.flags.hasSesame === true;
  });
  const after = await read(2, 'TUESDAY');
  check('6a before: unanswered, R203 is seated on the halal plate with a red UNRESOLVED row', before.seats.R203 === 'halal' && red(rowOf(before, 'R203')), rowOf(before, 'R203'));
  check('6b after answering it contains sesame: R203 is held AND red-stopped (never downgraded to a plain line)', fixed && heldAndStopped(after, 'R203', 'Gate Chicken Stir-fry', 'sesame'), { fixed, seat: after.seats.R203, row: rowOf(after, 'R203') });
  // 7. A dated occurrence: a special meal on the next Wk1 SUNDAY that is the S1 meal, whole.
  const dated = await page.evaluate(() => {
    const copy = doorMealCopy(getMenuData()['1'].MONDAY, 'dinner'); const name = 'Gate Holiday Dinner'; copy[''] = name;
    const key = doorDateKey(nextDateForSlot(1, 'SUNDAY')) + '-dinner';
    localStorage.setItem('concSpecialMeals', JSON.stringify({ [key]: { specialName: name, _meal: copy } }));
    const d = doorDatedMealFor(1, 'SUNDAY', 'dinner'); return d ? d.kind : null;
  });
  const sd = await read(1, 'SUNDAY');
  check('7 a dated special meal whose vegan plate records sesame holds and stops R202 on that date', dated === 'special' && heldAndStopped(sd, 'R202', 'Gate Tofu Stir-fry', 'sesame'), { dated, seat: sd.seats.R202, row: rowOf(sd, 'R202') });
} catch (e) {
  errors.push('gate: ' + (e && e.stack || e));
  check('the scenario ran to the end', false, String(e && e.message || e).slice(0, 300));
}
await browser.close();
const pageErrors = errors.filter((e) => !/Chart|ResizeObserver/.test(e));
check('no page errors', pageErrors.length === 0, pageErrors.slice(0, 3));
const passed = results.filter((r) => r.pass).length;
console.log(passed + '/' + results.length + ' passed');
process.exit(passed === results.length ? 0 : 1);
