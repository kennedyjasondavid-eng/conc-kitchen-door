// tests/import_answers_r4_r5_gate.mjs — import answers plan R4 and R5 (docs/DOOR_IMPORT_ANSWERS_PLAN_2026-12-07.md).
// Two rooms read the same on the Dec 8 meal list but differently on the plating sheets: one got Halal from a remembered
// answer, the other a note, and words a tag answer did not cover reached nobody.
//   R4: words no answer reads go on the plating sheet as the room note, in the list words; only Not applicable drops
//       them. Notes are not repeated when a part already says them.
//   R5: Review & Generate, Needs a look: rooms with the same meal-list words and different records.
// Every room here is made up (30xx). Authored to fail on main (after R1 to R3, #348).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { learnedAnswersSrc, learnedAnswersStubs } from './helpers/learned_answers_src.mjs';

const html = fs.readFileSync(process.env.R45_HTML || new URL('../index.html', import.meta.url), 'utf8');
function between(a, b) { const s = html.indexOf(a); assert.ok(s >= 0, 'missing ' + a); const e = html.indexOf(b, s); assert.ok(e > s, 'missing ' + b); return html.slice(s, e); }
function fn(name) { return between('function ' + name + '(', '\n}\n') + '\n}\n'; }
function asyncFn(name) { return between('async function ' + name + '(', '\n}\n') + '\n}\n'; }
function bracedConst(name) {
  const start = html.indexOf('const ' + name + ' =');
  assert.ok(start >= 0, 'missing ' + name);
  let depth = 0, i = html.indexOf('{', start);
  for (; i < html.length; i++) { if (html[i] === '{') depth++; else if (html[i] === '}') { depth--; if (depth === 0) break; } }
  return html.slice(start, html.indexOf(';', i) + 1);
}
const out = (v) => JSON.parse(JSON.stringify(v));
const TAGSETS = () => between('const ROUTING_TAGS = new Set([', '\nfunction migrateResidentTiers(');
const CORE = () => between('/* DOOR_TESTABLE_CORE_START learned-answers */', '/* DOOR_TESTABLE_CORE_END learned-answers */');

function coreBox() {
  const box = { console };
  vm.createContext(box);
  vm.runInContext(CORE(), box, { filename: 'index.html#learned-answers', timeout: 5000 });
  return box;
}
function reviewBox({ registry = [], queue = [], nrItems = [] } = {}) {
  const store = { concUnresolvedNR: JSON.stringify(nrItems), concNRResolutions: '{}', concLearnedNR: '{}' };
  const REGISTRY_LIST = registry.map((r) => out(r)), REGISTRY_MAP = {};
  REGISTRY_LIST.forEach((r) => { REGISTRY_MAP[r.room.toLowerCase()] = r; });
  const box = { console, REGISTRY_LIST, REGISTRY_MAP, anaphRooms: [], changesQueue: out(queue), RECENT_LOG: [], __toasts: [],
    localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } },
    document: { getElementById: () => null, querySelectorAll: () => [] },
    buildReview() {}, saveRecentLog() {}, renderRecentLog() {}, renderQueue() {},
    PublishAuth: { sidePublish: async () => {} }, doorApplyDocTags() {}, doorTodayMealFlags: () => ({}),
    routeResident: (tags) => (tags.halal ? 'Halal' : 'Regular'),
  };
  box.showToast = (m) => box.__toasts.push(String(m));
  vm.createContext(box);
  const src = [bracedConst('TAG_LABELS_MAP'), TAGSETS(), fn('importTagLabels'), between('const SYSTEM_NOTE_PATTERNS = [', '\nfunction isSystemNote('),
    fn('isSystemNote'), fn('filterServiceNote'), fn('dedupeServiceNote'), between('function doorNrQueuedChange(', '\nasync function nrDoneReview('),
    learnedAnswersSrc(html), learnedAnswersStubs, asyncFn('nrDoneReview')];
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

test('1. R4: the words an answer leaves without a reading', () => {
  const b = coreBox();
  const left = (pending, pieces) => out(vm.runInContext('doorNrUncoveredPieces(' + JSON.stringify(pending) + ',' + JSON.stringify(pieces) + ')', b));
  const P = ['No Sauce', 'prefered rice', 'roti'];
  assert.deepEqual(left([{ action: 'map', value: 'halal', pieces: ['roti'] }], P), ['No Sauce', 'prefered rice'], 'a tag covers only its ticked words');
  assert.deepEqual(left([{ action: 'map', value: 'halal', pieces: [] }], P), P, 'today only covers none');
  assert.deepEqual(left([{ action: 'note', value: '' }], P), [], 'a whole-item note covers all');
  assert.deepEqual(left([{ action: 'skip', value: '' }], P), [], 'a whole-item Not applicable drops all');
  assert.deepEqual(left([{ action: 'skip', value: '', noun: 'Sauce' }], P), ['prefered rice', 'roti'], 'a per-word answer covers its word (and its "No")');
  assert.deepEqual(left([{ action: 'note', value: 'No Sauce', noun: 'No Sauce', auto: true }], P), P, 'an earlier automatic note is worked out again');
  assert.deepEqual(left([], ['Roti', 'roti ']), ['Roti'], 'each word once');
});

// Review fold (2026-12-07) P2-1: an automatic note is not remembered, so the words are asked again until someone answers them.
test('2. R4: a tag answer that does not cover the words puts them on the queued change as the note; only what the person said is remembered', async () => {
  const box = reviewBox({
    queue: [{ room: '3010', type: 'update', tags: { noPork: true }, tagLabels: ['No Pork'], route: 'Regular', isAnaph: false }],
    nrItems: [{ room: '3010', text: 'No Pork, No Sauce, prefered rice', unmatched: ['No Sauce', 'prefered rice'] }],
  });
  box.__ask = (o) => ({ answer: true, checked: ['prefered rice'].filter((p) => o.checks.includes(p)) });
  await answer(box, '3010', [{ action: 'map', value: 'halal' }]);
  const c = out(box.changesQueue[0]);
  assert.equal(c.tags.halal, true);
  assert.equal(c.serviceNote, 'No Sauce', 'the word no tag covers reaches the plating sheet, as the list says it');
  assert.ok(box.__toasts.some((t) => /“No Sauce” goes on the plating sheet as a note/.test(t)), 'the person is told');
  const saved = JSON.parse(box.__store.concNRResolutions)['3010'];
  assert.ok(saved.some((d) => d.action === 'note' && d.value === 'No Sauce' && d.auto), 'the note shows on the answered card');
  const learned = JSON.parse(box.__store.concLearnedNR)['3010'];
  assert.equal(learned['no sauce'], undefined, 'the automatic note is not remembered: the next import asks again');
  assert.equal(learned['prefered rice'].action, 'map');
  assert.ok(box.RECENT_LOG.some((e) => /Words no answer covered saved as service note: "No Sauce"/.test(e.desc)), 'the log names the words');
});

test('3. R4: Not applicable is the only answer that drops words; a note answer keeps them', async () => {
  const skip = reviewBox({ registry: [{ room: '3020', tags: ['Regular'], rawRestriction: 'Regular', serviceNote: '' }],
    nrItems: [{ room: '3020', text: 'roti', unmatched: ['roti'] }] });
  await answer(skip, '3020', [{ action: 'skip', value: '' }]);
  assert.equal(skip.REGISTRY_MAP['3020'].serviceNote, '', 'Not applicable: nothing on the sheet');
  const today = reviewBox({ registry: [{ room: '3021', tags: ['Regular'], rawRestriction: 'Regular', serviceNote: '' }],
    nrItems: [{ room: '3021', text: 'Halal roti', unmatched: ['roti'] }] });
  today.__ask = () => ({ answer: 'alt', checked: [] });
  await answer(today, '3021', [{ action: 'map', value: 'halal' }]);
  assert.equal(today.REGISTRY_MAP['3021'].serviceNote, 'roti', 'today only: the tag today, and the words still reach the cook');
});

// Review fold (2026-12-07) P2-2: dedupeServiceNote stays an exact match for every caller ("No extra sauce" holds
// "extra sauce" and means the opposite); only the R4 automatic note skips a word a note part already opens with.
test('4. R4: an automatic note is not repeated when a note part already opens with its words; every other note is kept', () => {
  const b = coreBox();
  const left = (pieces, note) => out(vm.runInContext('doorNrUncoveredPieces([], ' + JSON.stringify(pieces) + ',' + JSON.stringify(note) + ')', b));
  assert.deepEqual(left(['No Sauce'], 'No Pepper/ No Sauce; No Sauce -Vegetables with Chicken'), [], 'already said');
  assert.deepEqual(left(['No Sauce'], 'No Saucer'), ['No Sauce'], 'whole words only');
  assert.deepEqual(left(['extra sauce'], 'No extra sauce'), ['extra sauce'], 'held inside another part means something else');
  assert.deepEqual(left(['roti'], 'Roti (dinner)'), []);
  const d0 = { console }; vm.createContext(d0); vm.runInContext(fn('dedupeServiceNote'), d0);
  const d = (a, n) => vm.runInContext('dedupeServiceNote(' + JSON.stringify(a) + ',' + JSON.stringify(n) + ')', d0);
  assert.equal(d('No dairy except butter', 'No dairy'), 'No dairy except butter; No dairy', 'the stricter note is kept');
  assert.equal(d('Not spicy', 'spicy'), 'Not spicy; spicy');
  assert.equal(d('Roti', 'roti'), 'Roti', 'an exact repeat is not added');
});

test('5. R5: rooms with the same meal-list words and different records', () => {
  const b = coreBox();
  const recs = {
    '3030': { tags: ['Soft Meals', 'No Pork', 'No Spicy', 'Halal'], note: '' },
    '3031': { tags: ['No Pork', 'No Spicy', 'Soft Meals'], note: 'No Sauce' },
    '3040': { tags: ['Regular'], note: '' }, '3041': { tags: [], note: 'likes tea' },
    '3050': { tags: ['Halal'], note: 'a' }, '3051': { tags: ['Halal'], note: 'b' },
    '3060': { tags: ['Halal'], note: '' },
  };
  vm.runInContext('__recs = ' + JSON.stringify(recs), b);
  const run = (rows, unreadWords) => out(vm.runInContext('doorSameWordsDifferentRecord(' + JSON.stringify(rows) +
    ', (r) => __recs[r] || null, (t) => ' + JSON.stringify(unreadWords || []) + '.filter((w) => t.toLowerCase().includes(w)))', b));
  const text = 'No Pork, No Spicy Meals, Soft, No Sauce';
  const g = run([{ room: '3030', text }, { room: '3031', text: ' no pork,  no spicy meals, soft, no sauce ' }], ['no sauce']);
  assert.equal(g.length, 1, 'case and spacing aside, the same words');
  assert.deepEqual(g[0].rooms, ['3030', '3031']);
  assert.deepEqual(g[0].detail, [{ room: '3030', only: ['Halal'], note: false }, { room: '3031', only: [], note: true }]);
  assert.deepEqual(run([{ room: '3040', text: 'Regular' }, { room: '3041', text: 'Regular' }]), [], 'notes alone, with every word read: not listed');
  assert.deepEqual(run([{ room: '3050', text: 'Halal' }, { room: '3051', text: 'Halal' }]), [], 'the same tags, every word read');
  assert.equal(run([{ room: '3050', text: 'Halal roti' }, { room: '3051', text: 'Halal roti' }], ['roti']).length, 1, 'unread words and different notes: listed');
  assert.deepEqual(run([{ room: '3030', text }, { room: '9999', text }]), [], 'a room with no record (a discharge) is left out');
  assert.deepEqual(run([{ room: '3030', text }, { room: '3060', text: 'Halal' }]), [], 'different words: not a group');
});

test('6. R4 and R5 on screen', () => {
  assert.match(html, /doorSetItemSafe\('concImportWords', JSON\.stringify\(\(IMPORT_STATE\.entries \|\| \[\]\)\.map\(e => \(\{ room: e\.room, text: \(e\.parsed && e\.parsed\.rawText\) \|\| '' \}\)\)\)\)/,
    'the import keeps each room words on this computer');
  assert.match(html, /const attentionHtml = reconcileHtml \+ autoDischargeHtml \+ nrHtml \+ doorSameWordsHTML\(\) \+ flagsHtml;/, 'Needs a look shows the groups');
  const r = fn('doorSameWordsHTML');
  assert.match(r, /have the same words on the meal list/);
  assert.match(r, /escapeHtml\(g\.text\)/, 'the list words are escaped');
  assert.ok(!/\bname\b/i.test(r.replace(/textContent|innerHTML/g, '')), 'rooms only, never names');
  assert.match(html, /Words no tag covers go on the plating sheet as a note; choose Not applicable if they don’t matter\./, 'the Needs Review card says what happens to other words');
  assert.match(html, /Note\$\{d\.value \? ': ' \+ escapeHtml\(d\.value\) : ''\}/, 'the answered card shows the words its note carries');
});
