// tests/import_answers_q1_gate.mjs — a remembered answer expires when the row changes (Q1, 2026-12-07).
// Plan: docs/DOOR_IMPORT_ANSWERS_PLAN_2026-12-07.md, Q1 (Jason, 2026-12-07: "Build Q1"). A Needs Review answer is used
// only on the meal-list words it was given on. When the room row says something else, the answer is not used, the
// import says so (with the words it was given on) and its words are asked again; it applies again if the row goes back.
//   1. a changed row: the answer adds nothing, says why, and its words go back to Needs Review; an allergen it gave is
//      proposed off, held
//   2. case and spacing are not a change; the row going back to its words uses the answer again (the store is untouched)
//   3. an older entry: its _resolved_text names the words; with no words recorded it reads as before
//   4. a new answer names its words (_text) and carries an earlier answer only when that was given on the same row
//   5. the anaphylactic question is asked again on a changed row
//   6. the screen: the line names the old words, escaped
//   7. review fold: an answer given in Needs Review is used again on its own row (the text it saves is the text the
//      next import reads); an expired answer that gave no tag still shows its line
// Made-up rooms 39xx. Authored to fail on main 72c65dd.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const ROOT = new URL('../', import.meta.url);
const html = fs.readFileSync(new URL('index.html', ROOT), 'utf8');
const LEARNED = JSON.parse(fs.readFileSync(new URL('learned_nr.json', ROOT), 'utf8'));
function between(a, b) { const s = html.indexOf(a); assert.ok(s >= 0, 'missing ' + a); const e = html.indexOf(b, s); assert.ok(e > s, 'missing ' + b); return html.slice(s, e); }
function fn(name) { return between('function ' + name + '(', '\n}\n') + '\n}\n'; }
function afn(name) { return between('async function ' + name + '(', '\n}\n') + '\n}\n'; }
function bracedConst(name) {
  const start = html.indexOf('const ' + name + ' =');
  assert.ok(start >= 0, 'missing ' + name);
  let depth = 0, i = html.indexOf('{', start);
  for (; i < html.length; i++) { if (html[i] === '{') depth++; else if (html[i] === '}') { depth--; if (depth === 0) break; } }
  return html.slice(start, html.indexOf(';', i) + 1);
}
const out = (v) => JSON.parse(JSON.stringify(v));
const on = (tags) => Object.keys(tags || {}).filter((k) => tags[k]).sort();
const CORE = () => between('/* DOOR_TESTABLE_CORE_START learned-answers */', '/* DOOR_TESTABLE_CORE_END learned-answers */');
const DEC8 = 'Soft Meals/ No Pepper/No Pork / No spicy Meals /  No Sauce -Vegetables with Chicken or Fish for dinner / lunch';

function core() {
  const box = { console };
  vm.createContext(box);
  vm.runInContext(CORE(), box);
  return box;
}
// The import module with a resident list and a learned store, as import_keeps_restrictions_gate does.
function importSandbox(registry, learned) {
  const store = { concLearnedNR: JSON.stringify(learned || {}), concDismissedDiffs: '{}', concCustomTagRules: '[]' };
  const REGISTRY_LIST = (registry || []).map((r) => ({ ...r })), REGISTRY_MAP = {};
  REGISTRY_LIST.forEach((r) => { REGISTRY_MAP[r.room.toLowerCase()] = r; });
  const box = { console, REGISTRY_LIST, REGISTRY_MAP, anaphRooms: [], changesQueue: [], IMPORT_STATE: null, MEAL: { lunch: 'lunch' },
    localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem() {} },
    document: { getElementById: () => null, querySelectorAll: () => [] }, showToast() {}, escapeHtml: (s) => String(s), _escAttr: (s) => String(s) };
  vm.createContext(box);
  const src = [bracedConst('TAG_LABELS_MAP'), fn('getRoomBase'), between('const ALLERGEN_TAGS = new Set([', '\nfunction migrateResidentTiers('),
    between('const IMPORT_TAG_RULES = [', '\nfunction handleImportFile('), fn('doorImportRemovalHeld'), fn('doorImportDefaultSelections')];
  vm.runInContext(src.join('\n'), box, { filename: 'index.html#import-module', timeout: 5000 });
  assert.equal(typeof box.doorLearnedEntryUse, 'function', 'the learned-answers core sits in the import module');
  box.__store = store;
  return box;
}
function diff(sb, rows) {
  vm.runInContext('__entries = ' + JSON.stringify(rows.map(([r, t]) => ({ room: r, text: t }))) + '.map(e => ({ room: e.room, parsed: normalizeRestriction(e.text) }));'
    + '__diff = diffImportAgainstRegistry(__entries);', sb);
  return sb.__diff;
}

const ROW = 'Halal / sesmae seeds';
const ENTRY = { _v: 2, _at: 1790000000000, _by: 'Joan', _text: 'halal / sesmae seeds', _tags: [],
  'sesmae seeds': { action: 'map', value: 'noSesame', ts: 1790000000000 } };
const REC = { room: '3901', tags: ['Halal', 'No Sesame'], section: 'Halal' };

test('1. a changed row: the answer is not used, the import says why, and its words are asked again', () => {
  const sb = importSandbox([REC], { 3901: ENTRY });
  const d = diff(sb, [['3901', 'Halal / sesmae seeds / no pork']]);
  const line = d.learnedLines.find((x) => x.room === '3901');
  assert.ok(line, 'a line for 3901');
  assert.equal(line.ignored, 'row-changed');
  assert.deepEqual(out(line.ignoredTags), ['noSesame'], 'it names the tag it no longer adds');
  assert.equal(line.wasText, 'halal / sesmae seeds', 'and the words it was given on');
  assert.ok(d.needsReview.some((x) => x.room === '3901' && x.unmatched.some((u) => /sesmae/i.test(u))), 'its word is asked again');
  const u = out(d.updates.find((x) => x.room === '3901'));
  assert.ok(u && u.oldTags.noSesame && !u.newTags.noSesame, 'No Sesame is proposed off');
  assert.ok(vm.runInContext('doorImportRemovalHeld(__diff.updates.find(x => x.room === "3901"), "noSesame")', sb), 'held: an allergen');
  assert.equal(vm.runInContext('doorImportDefaultSelections(__diff)', sb).updates.get('3901').noSesame, false, 'unticked');
});

test('2. case and spacing are no change; the row going back to its words uses the answer again', () => {
  const sb = importSandbox([REC], { 3901: ENTRY });
  const d = diff(sb, [['3901', '  HALAL /  Sesmae seeds ']]);
  assert.equal(d.updates.length, 0, 'the record holds No Sesame, and the answer still gives it');
  assert.ok(!d.needsReview.some((x) => x.room === '3901'), 'nothing asked');
  const before = sb.__store.concLearnedNR;
  diff(sb, [['3901', 'Halal / sesmae seeds / no pork']]);
  assert.equal(sb.__store.concLearnedNR, before, 'reading a changed row writes nothing to the store');
  const back = diff(sb, [['3901', ROW]]);
  assert.equal(back.updates.length, 0, 'back on its words, the answer is used again');
});

test('3. an older entry: _resolved_text names its words; with no words recorded it reads as before', () => {
  const b = core();
  const use = (entry, parsed) => out(vm.runInContext('doorLearnedEntryUse(' + JSON.stringify(entry) + ',' + JSON.stringify(parsed) + ', { inRegistry: true })', b));
  const old = { _resolved_text: 'no sea food', _tags: ['noFish', 'noShellfish'], 'sea food': { action: 'map', ts: 5 } };
  assert.deepEqual(use(old, { rawText: 'No Sea Food', tags: {}, unmatched: ['sea food'] }).tags, ['noFish', 'noShellfish'], 'same words: used');
  const moved = use(old, { rawText: 'No Sea Food / Halal', tags: { halal: true }, unmatched: ['sea food'] });
  assert.equal(moved.ignored, 'row-changed'); assert.deepEqual(moved.tags, []); assert.deepEqual(moved.silenced, []);
  assert.deepEqual(moved.ignoredTags, ['noFish', 'noShellfish']);
  // No words recorded (an older answer that left some words unanswered): it cannot tell, so it reads as before.
  const bare = { _tags: ['noFish'], 'sea food': { action: 'map', ts: 5 } };
  const u = use(bare, { rawText: 'anything / sea food', tags: {}, unmatched: ['sea food'] });
  assert.equal(u.ignored, ''); assert.deepEqual(u.tags, ['noFish']); assert.deepEqual(u.silenced, ['sea food']);
  assert.equal(vm.runInContext('doorLearnedRowChanged({}, "x")', b), false, 'no words: never a change');
});

test('4. a new answer names its words, and carries an earlier answer only from the same row', () => {
  const b = core();
  const make = (pending, pieces, opts) => out(vm.runInContext('doorLearnedEntryFromAnswer(' + JSON.stringify(pending) + ',' + JSON.stringify(pieces) + ',' + JSON.stringify(Object.assign({ now: 1000 }, opts || {})) + ')', b));
  const e = make([{ action: 'map', value: 'halal', pieces: ['lunch'] }], ['lunch'], { text: '  Halal  / Lunch ' });
  assert.equal(e._text, 'halal / lunch', 'the words, case and spacing aside');
  const same = make([{ action: 'skip' }], ['new word'], { text: 'Halal / sesmae seeds', before: ENTRY });
  assert.deepEqual(same['sesmae seeds'], ENTRY['sesmae seeds'], 'same row: the earlier answer is kept');
  const moved = make([{ action: 'skip' }], ['new word'], { text: 'Halal / sesmae seeds / new word', before: ENTRY });
  assert.equal(moved['sesmae seeds'], undefined, 'a changed row: the earlier answer is not carried');
  assert.equal(moved._text, 'halal / sesmae seeds / new word');
});

test('5. the anaphylactic question is asked again on a changed row', () => {
  const b = core();
  const entry = Object.assign({}, ENTRY, { _anaph: { action: 'skip', ts: 1 } });
  const use = (raw) => out(vm.runInContext('doorLearnedEntryUse(' + JSON.stringify(entry) + ',' + JSON.stringify({ rawText: raw, tags: {}, unmatched: ['sesmae seeds'] }) + ', { inRegistry: true })', b));
  assert.equal(use(ROW).anaphDone, true);
  assert.equal(use(ROW + ' / epipen').anaphDone, false);
});

test('6. the screen: the line names the words it was given on, escaped', () => {
  const box = { TAG_LABELS_MAP: { noSesame: 'No Sesame' }, _impEsc: (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'),
    _escAttr: (s) => String(s), _escJsAttrCall: () => 'x()', doorIsAnaphAllergenTag: () => true };
  vm.createContext(box);
  vm.runInContext(fn('doorLearnedWhen') + fn('doorLearnedLinesHTML'), box);
  const h = vm.runInContext('doorLearnedLinesHTML([{ room: "3901", tags: [], ignored: "row-changed", ignoredTags: ["noSesame"], wasText: "halal / <b>sesmae</b>", at: 0, by: "" }])', box);
  assert.match(h, /meal list words have changed since/);
  assert.match(h, /&lt;b&gt;sesmae&lt;\/b&gt;/, 'the old words are escaped');
  assert.doesNotMatch(h, /<b>sesmae/);
  assert.match(h, /asked again in Needs Review/);
  assert.match(html, /wasText: u\.wasText \|\| ''/, 'the import line carries the words');
});

test('7. review fold: an answer is used again on its own row; an expired answer with no tag still shows its line', () => {
  // The words a Needs Review item carries are the row the import read (the list written to concUnresolvedNR).
  assert.match(html, /unresolved\.map\(r => \(\{ room: r\.room, text: r\.rawText \|\| r\.unmatched\.join\(', '\)/, 'Needs Review keeps the row as read');
  const row = '  Soft Meals / No Pepper / sesmae seeds ';
  const sb = importSandbox([{ room: '3902', tags: ['Soft Meals', 'No Sesame'], section: 'Regular' }], {});
  const d = diff(sb, [['3902', row]]);
  const r = d.needsReview.find((x) => x.room === '3902');
  assert.ok(r && r.unmatched.length, 'its words are asked about');
  const text = r.rawText || r.unmatched.join(', ');
  const entry = vm.runInContext('doorLearnedEntryFromAnswer(' + JSON.stringify([{ action: 'map', value: 'noSesame', pieces: r.unmatched }]) + ',' + JSON.stringify(r.unmatched) + ',' + JSON.stringify({ text, now: 5 }) + ')', sb);
  sb.__store.concLearnedNR = JSON.stringify({ 3902: entry });
  const again = diff(sb, [['3902', row]]);
  assert.ok(!again.learnedLines.some((x) => x.ignored === 'row-changed'), 'not read as a changed row');
  assert.ok(!again.needsReview.some((x) => x.room === '3902'), 'its words stay answered');
  const up = again.updates.find((x) => x.room === '3902');
  assert.ok(!up || up.newTags.noSesame, 'No Sesame stays: the answer gives it');
  // A note answer, then the row changes: no tag, but the line still says why the words are asked again.
  const note = vm.runInContext('doorLearnedEntryFromAnswer(' + JSON.stringify([{ action: 'note', value: '' }]) + ',' + JSON.stringify(r.unmatched) + ',' + JSON.stringify({ text, now: 6 }) + ')', sb);
  sb.__store.concLearnedNR = JSON.stringify({ 3902: note });
  const moved = diff(sb, [['3902', row + ' / no pork']]);
  const line = moved.learnedLines.find((x) => x.room === '3902');
  assert.ok(line && line.ignored === 'row-changed' && line.ignoredTags.length === 0, 'the line shows with no tag');
  assert.match(fn('doorLearnedLinesHTML'), /x\.ignoredTags\.length \? ' gave '/, 'and reads without an empty tag list');
});
