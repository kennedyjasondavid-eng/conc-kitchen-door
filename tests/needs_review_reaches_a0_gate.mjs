// tests/needs_review_reaches_a0_gate.mjs — a Needs Review answer reaches the resident (A0, 2026-11-28).
// Found by the HOUSE walkthrough deep dive (conc-kitchen-house docs/HOUSE_WALKTHROUGH_FIX_PLAN_2026-11-28.md §3 A0,
// friction log 91–94). An import with a new intake, room 3725 "Halal, Peanut allergy - ANAPHYLACTIC (epipen)", and an
// update, room 3106 "No Spicy, Diabetic": DOOR read neither allergy, the supervisor answered No Peanuts and No Spicy in
// Needs Review, and after Generate 3725 was Halal only and 3106 had lost No Spicy. nrDoneReview wrote the answer to the
// resident record, which an intake does not have yet, and Generate then applied the import's queued change over it.
//   1. the parser reads "<food> allergy", "allergic to <food>", "anaphylactic to <food>"; EpiPen is never a food
//   2. an answer for an intake lands on its queued change and survives Generate, with the plate worked out again
//   3. an answer for an update lands on its queued change, never on the record, and survives Generate
//   4. with no queued change the answer goes onto the record, its allergen lists follow; Undo puts either back
//   5. a queued change whose text says anaphylactic is offered the list at Generate; the answer travels on the change
//   6. Generate asks before the other anaphylactic questions; Needs a look shows the line
// Every room here is invented (30xx–37xx). Authored to fail on main 1985fdb (1–6). Env: A0_HTML (another index.html).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { learnedAnswersSrc, learnedAnswersStubs } from './helpers/learned_answers_src.mjs';

const html = fs.readFileSync(process.env.A0_HTML || new URL('../index.html', import.meta.url), 'utf8');
function between(a, b) { const s = html.indexOf(a); assert.ok(s >= 0, 'missing ' + a); const e = html.indexOf(b, s); assert.ok(e > s, 'missing ' + b); return html.slice(s, e); }
function fn(name) { return between('function ' + name + '(', '\n}\n') + '\n}\n'; }
function asyncFn(name) { return between('async function ' + name + '(', '\n}\n') + '\n}\n'; }
const has = (name) => html.includes('function ' + name + '(');
function bracedConst(name) {
  const start = html.indexOf('const ' + name + ' =');
  assert.ok(start >= 0, 'missing ' + name);
  let depth = 0, i = html.indexOf('{', start);
  for (; i < html.length; i++) { if (html[i] === '{') depth++; else if (html[i] === '}') { depth--; if (depth === 0) break; } }
  return html.slice(start, html.indexOf(';', i) + 1);
}
const out = (v) => JSON.parse(JSON.stringify(v));
const TAGSETS = () => between('const ROUTING_TAGS = new Set([', '\nfunction migrateResidentTiers(');

// --- the import parser in a sandbox -------------------------------------------------------------
function parserBox() {
  const store = { concLearnedNR: '{}', concDismissedDiffs: '{}', concCustomTagRules: '[]' };
  const box = { console, REGISTRY_LIST: [], REGISTRY_MAP: {}, anaphRooms: [], changesQueue: [], IMPORT_STATE: null,
    localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem() {} },
    document: { getElementById: () => null, querySelectorAll: () => [] }, showToast() {}, escapeHtml: (s) => String(s), _escAttr: (s) => String(s) };
  vm.createContext(box);
  vm.runInContext([bracedConst('TAG_LABELS_MAP'), fn('getRoomBase'), TAGSETS(), between('const IMPORT_TAG_RULES = [', '\nfunction handleImportFile(')].join('\n'),
    box, { filename: 'index.html#import', timeout: 5000 });
  return box;
}
const parse = (box, t) => out(vm.runInContext('normalizeRestriction(' + JSON.stringify(t) + ')', box));
const on = (tags) => Object.keys(tags).filter((k) => tags[k]).sort();

test('1. the parser reads an allergy written as an allergy; EpiPen and "anaphylactic" are never foods', async () => {
  const b = parserBox();
  const r = parse(b, 'Halal, Peanut allergy - ANAPHYLACTIC (epipen)');
  assert.deepEqual(on(r.tags), ['halal', 'noPeanuts'], 'the walkthrough intake');
  assert.deepEqual(r.unmatched, [], 'nothing left to ask once the allergen is read');
  assert.deepEqual(r.ambiguous, [], 'epipen is not asked about as a food');
  assert.equal(r.isAnaphCandidate, true);
  for (const [t, want] of [
    ['allergic to sesame', ['noSesame']], ['Anaphylactic to tree nuts', ['noTreeNuts']], ['Shellfish allergy', ['noShellfish']],
    ['seafood allergy', ['noFish', 'noShellfish']], ['Egg allergy', ['noEggs']], ['Almond allergy', ['noTreeNuts']],
    ['Peanut allergy', ['noPeanuts']], ['GF, soy allergy', ['glutenFree', 'noSoy']], ['Allergy to fish', ['noFish']],
  ]) assert.deepEqual(on(parse(b, t).tags), want, t);
  assert.ok(!on(parse(b, 'Peanut allergy').tags).includes('noTreeNuts'), 'a peanut is not a tree nut');
  const alone = parse(b, 'ANAPHYLACTIC (epipen)');
  assert.ok(alone.unmatched.length > 0, 'with no allergen read, the signal stays a question');
  assert.deepEqual(alone.ambiguous, [], 'but never "epipen / No epipen"');
  assert.equal(alone.isAnaphCandidate, true);
  // Locks: rows that read before read the same.
  for (const [t, want] of [['No Spicy, Diabetic', ['diabetic', 'noSpicy']], ['Lactose intolerant', ['lactoIntolerant']],
    ['Halal / No Sea Foods', ['halal', 'noFish', 'noShellfish']], ['Allergic to Peanut', ['noPeanuts']]]) {
    assert.deepEqual(on(parse(b, t).tags), want, t);
  }
});

// --- Needs Review, the queue and Generate in a sandbox -------------------------------------------
function reviewBox({ registry = [], queue = [], nrItems = [] } = {}) {
  const store = { concUnresolvedNR: JSON.stringify(nrItems), concNRResolutions: '{}', concLearnedNR: '{}' };
  const REGISTRY_LIST = registry.map((r) => out(r)), REGISTRY_MAP = {};
  REGISTRY_LIST.forEach((r) => { REGISTRY_MAP[r.room.toLowerCase()] = r; });
  const box = { console, REGISTRY_LIST, REGISTRY_MAP, anaphRooms: [], changesQueue: out(queue), RECENT_LOG: [],
    localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } },
    document: { getElementById: () => null, querySelectorAll: () => [] },
    showToast() {}, buildReview() {}, saveRecentLog() {}, renderRecentLog() {}, renderQueue() {},
    PublishAuth: { sidePublish: async () => {} },
    doorApplyDocTags() {},
    doorTodayMealFlags: () => ({}),
    // The plate as routing reads it, simplified: Halal first, then No Spicy (Bland), else Regular.
    routeResident: (tags) => (tags.halal ? 'Halal' : tags.noSpicy ? 'Bland / No Spicy' : 'Regular'),
  };
  vm.createContext(box);
  const src = [bracedConst('TAG_LABELS_MAP'), TAGSETS(), fn('importTagLabels'), between('const SYSTEM_NOTE_PATTERNS = [', '\nfunction isSystemNote('), fn('isSystemNote'), fn('filterServiceNote'), fn('dedupeServiceNote')];
  // Re-pinned 2026-12-07 (import answers R1 to R3): nrDoneReview is async (a tag answer asks which words it means) and
  // writes the store through the learned-answers core; the stubs tick every word.
  if (html.includes('const DOOR_NR_RECORD_FIELDS')) src.push(between('function doorNrQueuedChange(', '\nasync function nrDoneReview('));
  src.push(learnedAnswersSrc(html), learnedAnswersStubs, asyncFn('nrDoneReview'), fn('nrUndoReview'), fn('doorRegistryQueueTransition'));
  vm.runInContext(src.join('\n'), box, { filename: 'index.html#review', timeout: 5000 });
  box.__store = store;
  return box;
}
async function answer(box, room, pending) {
  const res = JSON.parse(box.__store.concNRResolutions);
  res['_pending_' + room] = pending;
  box.__store.concNRResolutions = JSON.stringify(res);
  await vm.runInContext('nrDoneReview(' + JSON.stringify(room) + ')', box);
}
const generate = (box) => vm.runInContext('doorRegistryQueueTransition(REGISTRY_LIST, anaphRooms, changesQueue, [], {})', box);
const rec = (box, room) => out(box.REGISTRY_LIST.find((r) => r.room === room) || null);

test('2. an answer for an intake lands on its queued change and survives Generate', async () => {
  const box = reviewBox({
    queue: [{ room: '3725', type: 'intake', tags: { halal: true }, tagLabels: ['Halal'], route: 'Halal', notes: 'From daily list import', isAnaph: false }],
    nrItems: [{ room: '3725', text: 'Halal, Peanut allergy - ANAPHYLACTIC (epipen)', isAnaphCandidate: true }],
  });
  await answer(box, '3725', [{ action: 'map', value: 'noPeanuts' }]);
  const c = out(box.changesQueue[0]);
  assert.equal(c.tags.noPeanuts, true, 'the queued intake carries the answer');
  assert.deepEqual(c.tagLabels.sort(), ['Halal', 'No Peanuts'].sort());
  generate(box);
  assert.deepEqual(rec(box, '3725').tags.sort(), ['Halal', 'No Peanuts'].sort(), 'the new resident has No Peanuts');
  assert.ok(rec(box, '3725').allergenFlags.includes('No Peanuts'));
});

test('3. an answer for an update lands on its queued change, never on the record, and survives Generate', async () => {
  const box = reviewBox({
    registry: [{ room: '3106', tags: ['Diabetic'], section: 'Diabetic', rawRestriction: 'Diabetic', serviceNote: '' }],
    queue: [{ room: '3106', type: 'update', tags: { diabetic: true }, tagLabels: ['Diabetic'], route: 'Regular', isAnaph: false }],
    nrItems: [{ room: '3106', text: 'No Spicy, Diabetic' }],
  });
  await answer(box, '3106', [{ action: 'map', value: 'noSpicy' }]);
  assert.deepEqual(rec(box, '3106').tags, ['Diabetic'], 'the record is left for the change to update');
  assert.equal(box.changesQueue[0].route, 'Bland / No Spicy', 'the plate is worked out again from the answered tags');
  generate(box);
  assert.deepEqual(rec(box, '3106').tags.sort(), ['Diabetic', 'No Spicy'].sort(), 'No Spicy survives Generate');
  // An intake into an occupied room: the old resident's record is never written.
  const box2 = reviewBox({
    registry: [{ room: '3220', tags: ['Vegan'], section: 'Vegan', rawRestriction: 'Vegan' }],
    queue: [{ room: '3220', type: 'intake', tags: { halal: true }, tagLabels: ['Halal'], route: 'Halal', isAnaph: false }],
    nrItems: [{ room: '3220', text: 'Halal, sesame allergy' }],
  });
  await answer(box2, '3220', [{ action: 'map', value: 'noSesame' }]);
  assert.deepEqual(rec(box2, '3220').tags, ['Vegan'], 'the leaving resident is untouched');
  generate(box2);
  assert.deepEqual(rec(box2, '3220').tags.sort(), ['Halal', 'No Sesame'].sort());
  // A note answer travels on the change too.
  const box3 = reviewBox({ queue: [{ room: '3301', type: 'intake', tags: {}, tagLabels: [], route: 'Regular', isAnaph: false }],
    nrItems: [{ room: '3301', text: 'Prefers white rice' }] });
  await answer(box3, '3301', [{ action: 'note', value: 'Prefers White Rice' }]);
  generate(box3);
  assert.match(rec(box3, '3301').serviceNote || '', /Prefers White Rice/);
});

test('4. with no queued change the answer goes onto the record with its lists; Undo puts either back', async () => {
  const box = reviewBox({
    registry: [{ room: '3410', tags: ['Halal'], section: 'Halal', rawRestriction: 'Halal', restrictions: ['Halal'], allergenFlags: [], accommodations: [], avoidances: [] }],
    nrItems: [{ room: '3410', text: 'Halal, sesame allergy' }],
  });
  await answer(box, '3410', [{ action: 'map', value: 'noSesame' }]);
  const r = rec(box, '3410');
  assert.deepEqual(r.tags.sort(), ['Halal', 'No Sesame'].sort());
  assert.ok(r.allergenFlags.includes('No Sesame') && r.avoidances.includes('No Sesame'), 'the allergen lists follow the tags');
  assert.equal(r.rawRestriction, r.tags.join(', '));
  vm.runInContext('nrUndoReview("3410")', box);
  assert.deepEqual(rec(box, '3410').tags, ['Halal'], 'Undo puts the record back');
  assert.deepEqual(rec(box, '3410').allergenFlags, []);
  const box2 = reviewBox({ queue: [{ room: '3725', type: 'intake', tags: { halal: true }, tagLabels: ['Halal'], route: 'Halal', isAnaph: false }],
    nrItems: [{ room: '3725', text: 'Halal, Peanut allergy' }] });
  await answer(box2, '3725', [{ action: 'map', value: 'noPeanuts' }]);
  vm.runInContext('nrUndoReview("3725")', box2);
  const c = out(box2.changesQueue[0]);
  assert.deepEqual(c.tags, { halal: true }, 'Undo puts the queued change back');
  assert.equal(c.route, 'Halal');
});

// --- the anaphylactic list at Generate -----------------------------------------------------------
function anaphBox(queue, rooms, answers) {
  const asked = [];
  const box = { console, anaphRooms: rooms || [], changesQueue: out(queue),
    doorAsk: async (o) => { asked.push(o); return answers.length ? answers.shift() : false; } };
  vm.createContext(box);
  const src = [bracedConst('TAG_LABELS_MAP'), TAGSETS(), fn('importTagLabels')];
  for (const f of ['doorMarkAnaphCandidates', 'doorAnaphCandidatesToAsk']) assert.ok(has(f), f), src.push(fn(f));
  assert.ok(has('doorAskAnaphCandidates'), 'doorAskAnaphCandidates'); src.push(asyncFn('doorAskAnaphCandidates'));
  vm.runInContext(src.join('\n'), box, { filename: 'index.html#anaph', timeout: 5000 });
  box.__asked = asked;
  return box;
}

test('5. a change whose meal-list text says anaphylactic is offered the list; the answer travels on the change', async () => {
  const q = [{ room: '3725', type: 'intake', tags: { halal: true, noPeanuts: true }, isAnaph: false },
    { room: '3510', type: 'intake', tags: { vegan: true }, isAnaph: false }];
  const box = anaphBox(q, [], [true]);
  vm.runInContext('doorMarkAnaphCandidates(changesQueue, ' + JSON.stringify([
    { room: '3725', parsed: { isAnaphCandidate: true, rawText: 'Halal, Peanut allergy - ANAPHYLACTIC (epipen)' } },
    { room: '3510', parsed: { isAnaphCandidate: false, rawText: 'Vegan' } }]) + ')', box);
  assert.equal(await vm.runInContext('doorAskAnaphCandidates(changesQueue)', box), true);
  assert.equal(box.__asked.length, 1, 'asked once, about 3725 only');
  assert.match(box.__asked[0].lines.join(' '), /peanuts/);
  assert.equal(box.__asked[0].goLabel, 'Put it on the list');
  assert.equal(box.changesQueue[0].isAnaph, true, 'Put it on the list sets c.isAnaph, which the intake reads');
  assert.equal(await vm.runInContext('doorAskAnaphCandidates(changesQueue)', box), true);
  assert.equal(box.__asked.length, 1, 'not asked again');
  // Not anaphylactic is kept; Go back (or Escape) stops Generate and decides nothing.
  const b2 = anaphBox([{ room: '3725', type: 'intake', tags: { noPeanuts: true }, isAnaph: false, anaphCandidate: { text: 'x' } }], [], ['alt']);
  assert.equal(await vm.runInContext('doorAskAnaphCandidates(changesQueue)', b2), true);
  assert.equal(b2.changesQueue[0].anaphAsked, 'no'); assert.equal(b2.changesQueue[0].isAnaph, false);
  const b3 = anaphBox([{ room: '3725', type: 'intake', tags: { noPeanuts: true }, isAnaph: false, anaphCandidate: { text: 'x' } }], [], [false]);
  assert.equal(await vm.runInContext('doorAskAnaphCandidates(changesQueue)', b3), false, 'Go back stops Generate');
  assert.equal(b3.changesQueue[0].isAnaph, false); assert.equal(b3.changesQueue[0].anaphAsked, undefined);
  // With no allergen read, it can't be put on the list from here: Go back, or Not anaphylactic.
  const b4 = anaphBox([{ room: '3611', type: 'intake', tags: { halal: true }, isAnaph: false, anaphCandidate: { text: 'ANAPHYLACTIC' } }], [], [true]);
  assert.equal(await vm.runInContext('doorAskAnaphCandidates(changesQueue)', b4), false);
  assert.equal(b4.changesQueue[0].isAnaph, false);
  // An update for a room already on the list is not asked.
  const b5 = anaphBox([{ room: '3725', type: 'update', tags: { noPeanuts: true }, isAnaph: false, anaphCandidate: { text: 'x' } }], ['3725'], []);
  assert.equal(await vm.runInContext('doorAskAnaphCandidates(changesQueue)', b5), true);
  assert.equal(b5.__asked.length, 0);
});

test('6. Generate asks before the other anaphylactic questions; the import marks candidates; Needs a look shows the line', async () => {
  const gen = between('async function generateFiles(', '\n}\n');
  const i = gen.indexOf('doorAskAnaphCandidates(changesQueue)');
  assert.ok(i > 0, 'Generate asks');
  assert.ok(i < gen.indexOf('doorAskAnaphRoomsNamingNoAllergen(changesQueue)'), 'before the naming-none question');
  assert.match(gen.slice(i - 20, i + 60), /if \(!\(await doorAskAnaphCandidates/, 'Go back stops Generate');
  assert.match(fn('commitImportToQueue'), /doorMarkAnaphCandidates\(changesQueue, IMPORT_STATE\.entries/);
  assert.match(fn('buildReview'), /doorAnaphCandidatesToAsk\(changesQueue, anaphRooms\)/);
  assert.match(fn('commitImportToQueue'), /existing_q\.route = routeResident\(existing_q\.tags/, 'an import-dialog answer works out the plate too');
});

test('7. review fold: a reassign takes the list answer and a note; EpiPen after "No X"; severe; nut; oat milk; Undo keeps edits', async () => {
  // A reassign (moved resident) put on the list at Generate, with an answered note, through the real transition.
  const box = reviewBox({
    registry: [{ room: '3302', tags: ['Halal'], section: 'Halal', rawRestriction: 'Halal', serviceNote: '' }],
    queue: [{ room: '3402', fromRoom: '3302', type: 'reassign', tags: { halal: true, noPeanuts: true }, tagLabels: ['Halal', 'No Peanuts'], route: 'Halal', isAnaph: true, serviceNote: 'Prefers rice' }],
  });
  generate(box);
  const moved = rec(box, '3402');
  assert.equal(moved.isAnaph, true, 'a reassign put on the list is flagged');
  assert.ok(box.anaphRooms.includes('3402'), 'and on the anaphylactic list');
  assert.match(moved.serviceNote || '', /Prefers rice/, 'an answered note on a reassign reaches the resident');
  // Parser.
  const b = parserBox();
  for (const t of ['No Pork, Peanut allergy, EpiPen', 'No Dairy, peanut allergy, epipen', 'No Pork / Peanut allergy / epipen']) {
    const r = parse(b, t);
    assert.deepEqual(r.ambiguous, [], t + ': EpiPen is not a food');
    assert.ok(on(r.tags).includes('noPeanuts'), t);
    assert.equal(r.isAnaphCandidate, true, t);
  }
  assert.equal(parse(b, 'Diabetic, Severe peanut allergy').isAnaphCandidate, true, 'severe marks it');
  assert.deepEqual(on(parse(b, 'Nut allergy').tags), ['noPeanuts', 'noTreeNuts'], 'a plain nut allergy reads as both');
  assert.ok(!on(parse(b, 'Oat milk allergy').tags).includes('noDairy'), 'oat milk is not dairy');
  assert.ok(on(parse(b, 'Milk allergy').tags).includes('noDairy'));
  // Undo after the queue editor changed the change: only the answer's tag comes off.
  const box2 = reviewBox({ queue: [{ room: '3725', type: 'intake', tags: { halal: true }, tagLabels: ['Halal'], route: 'Halal', isAnaph: false }],
    nrItems: [{ room: '3725', text: 'Halal, Peanut allergy' }] });
  await answer(box2, '3725', [{ action: 'map', value: 'noPeanuts' }]);
  vm.runInContext('changesQueue[0].tags.glutenFree = true', box2);
  vm.runInContext('nrUndoReview("3725")', box2);
  assert.deepEqual(on(box2.changesQueue[0].tags), ['glutenFree', 'halal'], 'the edit made since is kept');
});
