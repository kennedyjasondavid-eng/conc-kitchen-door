// tests/import_answers_r1_r3_gate.mjs — remembered import answers you can see and take back (2026-12-07).
// Plan: docs/DOOR_IMPORT_ANSWERS_PLAN_2026-12-07.md, slices R1 to R3. Joan, 2026-12-07: rooms 405 and 709 read the same
// on the Dec 8 meal list but differently on the plating sheets. A Needs Review answer given on Nov 16 to a broken cell
// ("No sp+B4:B23icy Meals") was Halal, and DOOR remembered it for room 405 and added it on every import, with nothing on
// screen saying so. The same answer marked every word of the row answered, so "No Sauce -Vegetables …" never reached
// the cook.
//   1. R2: a broken spreadsheet cell is read as one; real meal-list words are not (B12, D3, A1)
//   2. R1/R2: 405's real Nov 16 entry is not used: the import says so, proposes Halal off (held) and asks about its words
//   3. R1: a tag an earlier answer adds shows as a line with Take back; a tag the row gives does not; a new resident
//      never inherits an answer
//   4. R1: one merge (newer wins, an entry without _at by its newest piece), a take-back over an older answer, both orders
//   5. R1: every reader and writer of the store goes through the merge; side sends read the kitchen copy first; a sync
//      that keeps a newer entry sends it (an older build sent its whole file over a take-back)
//   6. R3: an answer remembers a tag only for the ticked words, never the parsed ones; today only remembers nothing; a
//      note covers the rest; a broken cell remembers nothing; an earlier answer still in force is kept
//   7. R3: an earlier one-tag answer that cannot be what the words meant is asked again (502, 1211, 701a on today's
//      store); every other room in today's store reads as before
//   9. review fold: sends run one at a time on a fresh read; an intake or discharge retires the room answer; a tie
//      settles on one copy
//   8. R1/R3: the screen: the line escapes and is allowlisted; Take back asks and writes a dated record; the pieces
//      question has Go back, Today only and Remember; Undo with nothing before writes a take-back
// Made-up rooms are 39xx; 405's entry and the Dec 8 words are the real ones. Authored to fail on main 0a5196c.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const ROOT = new URL('../', import.meta.url);
const html = fs.readFileSync(new URL('index.html', ROOT), 'utf8');
// Re-pinned 2026-12-08: the store as it was when this gate was written (learned_nr.json at ad2f1d0, #353). The live
// file changes whenever the kitchen answers or takes back an answer (the Dec 8 16:32-16:40 publishes did), and a gate
// on live resident data must not name rooms (CLAUDE.md, live-data rule). Tests 1, 2 and 7 read rooms in this copy.
const LEARNED = JSON.parse(fs.readFileSync(new URL('tests/fixtures/learned_nr_2026-12-07_ad2f1d0.json', ROOT), 'utf8'));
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
const REC405 = { room: '405', section: 'Regular', tags: ['Soft Meals', 'No Pork', 'No Spicy', 'Halal'] };

test('1. R2: a broken spreadsheet cell is read as one; real meal-list words are not', () => {
  const b = core();
  const junk = (t) => vm.runInContext('doorLooksLikeSheetJunk(' + JSON.stringify(t) + ')', b);
  for (const t of ['No sp+B4:B23icy Meals', 'see $B$4', '=SUM(A1:A9)', '+B4', '#REF!', '#N/A', 'x #DIV/0!', 'C$12']) assert.ok(junk(t), t + ' is junk');
  for (const t of ['No B12', 'Vitamin B12', 'Vitamin D3', 'x2 portions', 'A1 diet', 'No B&B', '1:1 assist', 'eats at 5:30', 'Halal + No Pork', 'Diabetic + low sodium'])
    assert.equal(junk(t), '', t + ' is words');
  // Every word and every remembered text in today's store: only 405's Nov 16 cell reads as broken.
  const hits = new Set();
  Object.entries(LEARNED).forEach(([room, e]) => Object.keys(e).concat([e._resolved_text || '']).forEach((k) => { if (k && !k.startsWith('_') || k === e._resolved_text) { if (junk(k)) hits.add(room); } }));
  assert.deepEqual([...hits], ['405'], 'only 405 holds a broken cell');
});

test('2. R1/R2: 405, as on Dec 8: the Nov 16 answer is not used; Halal comes off (held) and its words are asked about', () => {
  assert.ok(LEARNED['405'] && LEARNED['405']._tags.includes('halal'), 'the store still holds the Nov 16 answer');
  const sb = importSandbox([REC405], { 405: LEARNED['405'] });
  const d = diff(sb, [['405', DEC8]]);
  const line = d.learnedLines.find((x) => x.room === '405');
  assert.ok(line, 'the import shows a line for 405');
  assert.equal(line.ignored, 'broken-cell');
  assert.deepEqual(out(line.ignoredTags), ['halal']);
  const u = out(d.updates.find((x) => x.room === '405'));
  assert.ok(u, 'an update for 405');
  assert.ok(u.oldTags.halal && !u.newTags.halal, 'it proposes Halal off');
  assert.ok(vm.runInContext('doorImportRemovalHeld(__diff.updates.find(x => x.room === "405"), "halal")', sb), 'held: the row has words DOOR cannot read');
  const ticks = vm.runInContext('doorImportDefaultSelections(__diff)', sb).updates.get('405');
  assert.equal(ticks.halal, false, 'Halal starts unticked: Joan decides');
  const nr = d.needsReview.find((x) => x.room === '405');
  assert.ok(nr && nr.unmatched.length === 2, '405 words are asked about again');
  // On main the same row gave Halal with no line and no update.
  // 709, the same words, an answer from before Oct 19 with no tags: unchanged.
  const sb2 = importSandbox([{ room: '709', tags: ['No Pork', 'No Spicy', 'Soft Meals'], section: 'Halal' }], { 709: LEARNED['709'] });
  const d2 = diff(sb2, [['709', DEC8]]);
  assert.equal(d2.learnedLines.length, 0); assert.equal(d2.updates.length, 0); assert.equal(d2.needsReview.length, 0);
});

test('3. R1: a tag an earlier answer adds shows a line; a tag the row gives does not; a new resident never inherits it', () => {
  // Re-pinned 2026-12-07 (Q1): an answer is used only on the words it was given on, so the entry names today's row
  // (it read 'old words', which Q1 now sets aside; tests/import_answers_q1_gate.mjs checks that case).
  const entry = { _resolved_text: 'halal / sesmae seeds', _tags: ['noSesame'], 'sesmae seeds': { action: 'map', ts: 1790000000000 } };
  const sb = importSandbox([{ room: '3901', tags: ['Halal', 'No Sesame'], section: 'Halal' }], { 3901: entry });
  const d = diff(sb, [['3901', 'Halal / sesmae seeds']]);
  const line = d.learnedLines.find((x) => x.room === '3901');
  assert.deepEqual(out(line && line.tags), ['noSesame'], 'the line names the tag the answer adds');
  assert.equal(line.at, 1790000000000, 'when: the newest piece stamp');
  assert.equal(d.updates.length, 0, 'and the record already holds it, so nothing else shows (the 405 case on main)');
  // A tag the row itself gives: no line. (Re-pinned 2026-12-07, Q1 review fold: the entry names this row; on another
  // row, read 'x', Q1 now shows its not-used line.)
  const sb2 = importSandbox([{ room: '3902', tags: ['Halal'], section: 'Halal' }], { 3902: { _resolved_text: 'halal / no soda', _tags: ['halal'], 'no soda': { action: 'map', ts: 1 } } });
  assert.equal(diff(sb2, [['3902', 'Halal / no soda']]).learnedLines.length, 0);
  // A new resident (not on the list): the entry is not used, its words are asked, and the line says why.
  const sb3 = importSandbox([], { 3901: entry });
  const d3 = diff(sb3, [['3901', 'Halal / sesmae seeds']]);
  assert.ok(!d3.intakes[0].newTags.noSesame, 'the new resident does not inherit No Sesame');
  assert.equal(d3.learnedLines[0].ignored, 'new-resident');
  assert.ok(d3.needsReview.some((x) => x.room === '3901'), 'its words are asked about');
});

test('4. R1: one merge: newer wins, an entry without _at by its newest piece, a take-back over an older answer', () => {
  const b = core();
  const merge = (a, c) => out(vm.runInContext('doorMergeLearnedNR(' + JSON.stringify(a) + ',' + JSON.stringify(c) + ')', b));
  const oldAns = { _tags: ['halal'], lunch: { action: 'map', ts: 100 } };
  const back = { _takenBack: 200, _at: 200 };
  assert.deepEqual(merge({ r: back }, { r: oldAns }).r, back, 'take-back over an older answer');
  assert.deepEqual(merge({ r: oldAns }, { r: back }).r, back, 'either order');
  const reAnswer = { _tags: ['halal'], lunch: { action: 'map', ts: 300 } };
  assert.deepEqual(merge({ r: back }, { r: reAnswer }).r, reAnswer, 'an older build answer given after the take-back wins by its piece stamp');
  assert.deepEqual(Object.keys(merge({ a: 1 }, { b: 2 })).sort(), ['a', 'b'], 'rooms only one side holds are kept');
  assert.deepEqual(out(vm.runInContext('doorLearnedNewerThanKitchen(' + JSON.stringify({ r: back, s: oldAns }) + ',' + JSON.stringify({ r: oldAns, s: oldAns }) + ')', b)), ['r']);
});

test('5. R1: every reader and writer of the store goes through the one merge; side sends read the kitchen copy first', async () => {
  assert.ok(!/Object\.assign\(\{\}, local, (d|remote)\)\)\);?\s*\n[^\n]*\n?/.test(between("['learned_nr.json',", '}],')), 'pullSecondaryState');
  assert.match(between("['learned_nr.json',", '}],'), /doorAdoptKitchenLearnedNR\(d\)/, 'pullSecondaryState merges');
  assert.match(between('(function bootLearnedNR() {', '})();'), /doorAdoptKitchenLearnedNR\(remote\)/, 'boot merges');
  assert.match(html, /learned:\(typeof doorMergeLearnedNR === 'function' \? doorMergeLearnedNR\(local\('concLearnedNR',\{\}\),cloud\['learned_nr\.json'\]\)/, 'the full publish merges');
  for (const f of ['nrDoneReview', 'doorLearnedTakeBack']) assert.match(afn(f), /doorSendLearnedNR\(/, f + ' sends through the read and merge');
  assert.match(fn('nrUndoReview'), /doorSendLearnedNR\(/, 'Undo too');
  const sends = html.split("sidePublish('learned_nr.json'").length - 1;
  assert.equal(sends, 2, 'only doorSendLearnedNR and doorAdoptKitchenLearnedNR send the store');
  // The send reads first: an unreadable kitchen copy sends nothing; a readable one is merged in.
  const mk = (read) => {
    const store = { concLearnedNR: JSON.stringify({ r: { _takenBack: 500, _at: 500 } }) };
    const box = { console, __sent: [], localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); } },
      doorReadKitchenFile: async () => read, PublishAuth: { sidePublish: async (p, c) => { box.__sent.push(JSON.parse(c)); return {}; }, getSavedToken: () => 'k' } };
    vm.createContext(box); vm.runInContext(CORE() + between('let _doorLearnedSendChain', '\n}\n') + '\n}\n' + afn('doorSendLearnedNROnce') + fn('doorAdoptKitchenLearnedNR'), box); box.__store = store; return box;
  };
  const b1 = mk({ error: 'network' });
  assert.equal((await vm.runInContext('doorSendLearnedNR()', b1)).skipped, true); assert.equal(b1.__sent.length, 0, 'unreadable: nothing sent');
  const b2 = mk({ ok: true, data: { r: { _tags: ['halal'], lunch: { action: 'map', ts: 100 } }, s: { _tags: [], x: { action: 'skip', ts: 9 } } } });
  await vm.runInContext('doorSendLearnedNR()', b2);
  assert.deepEqual(b2.__sent[0].r, { _takenBack: 500, _at: 500 }, 'the take-back is sent');
  assert.ok(b2.__sent[0].s, 'and another computer entry is kept');
  // An older build sent its whole file over the take-back: the next sync of a computer that holds it sends it again.
  const b3 = mk(null);
  const newer = out(vm.runInContext('doorAdoptKitchenLearnedNR(' + JSON.stringify({ r: { _tags: ['halal'], lunch: { action: 'map', ts: 100 } } }) + ')', b3));
  await new Promise((r) => setImmediate(r));
  assert.deepEqual(newer, ['r']); assert.deepEqual(b3.__sent[0].r, { _takenBack: 500, _at: 500 }, 'the sync sends the take-back again');
  const b4 = mk(null);
  vm.runInContext('doorAdoptKitchenLearnedNR(' + JSON.stringify({ r: { _takenBack: 500, _at: 500 } }) + ')', b4);
  await new Promise((r) => setImmediate(r));
  assert.equal(b4.__sent.length, 0, 'a sync with nothing newer sends nothing');
});

test('6. R3: what an answer remembers', () => {
  const b = core();
  const make = (pending, pieces, opts) => out(vm.runInContext('doorLearnedEntryFromAnswer(' + JSON.stringify(pending) + ',' + JSON.stringify(pieces) + ',' + JSON.stringify(Object.assign({ now: 1000 }, opts || {})) + ')', b));
  const P = ['No Sauce -Vegetables with Chicken or Fish for dinner', 'lunch'];
  const e = make([{ action: 'map', value: 'halal', pieces: ['lunch'] }], P, { text: 'Halal-ish row', by: 'Joan' });
  assert.deepEqual(e.lunch, { action: 'map', value: 'halal', ts: 1000 }, 'the ticked word');
  assert.equal(e['no sauce -vegetables with chicken or fish for dinner'], undefined, 'not the unticked word');
  assert.deepEqual(e._tags, ['halal']); assert.equal(e._resolved_text, undefined, 'not every word is answered');
  assert.equal(e._v, 2); assert.equal(e._at, 1000); assert.equal(e._by, 'Joan');
  assert.ok(!('soft meals' in e) && !('no pork' in e), 'parsed words are never remembered');
  const t = make([{ action: 'map', value: 'halal', pieces: [] }], P, { text: 'x' });
  assert.deepEqual(t._tags, [], 'today only remembers no tag'); assert.equal(Object.keys(t).filter((k) => !k.startsWith('_')).length, 0);
  const n = make([{ action: 'map', value: 'noSpicy', pieces: ['lunch'] }, { action: 'note', value: '' }], P, { text: 'row' });
  assert.equal(n['no sauce -vegetables with chicken or fish for dinner'].action, 'note', 'a note covers the words no tag took');
  assert.equal(n.lunch.action, 'map'); assert.equal(n._resolved_text, 'row');
  assert.equal(vm.runInContext('doorLearnedEntryFromAnswer([{ action: "map", value: "halal", pieces: ["x"] }], ["x"], { text: "No sp+B4:B23icy" })', b), null, 'a broken cell remembers nothing');
  const kept = make([{ action: 'skip', value: '' }], ['new word'], { text: 'r', before: { _v: 2, _tags: ['noFish'], 'sea food': { action: 'map', value: 'noFish', ts: 5 } } });
  assert.deepEqual(kept['sea food'], { action: 'map', value: 'noFish', ts: 5 }, 'an earlier answer still in force is kept');
  assert.deepEqual(kept._tags, ['noFish']);
  const fresh = make([{ action: 'skip', value: '' }], ['new word'], { text: 'r', before: { _tags: ['halal'], a: { action: 'map', ts: 5 }, b: { action: 'map', ts: 5 } } });
  assert.equal(fresh.a, undefined, 'an earlier one-tag answer being answered again is not carried');
  // The entry, read back against the row it answered.
  const use = (entry, parsed) => out(vm.runInContext('doorLearnedEntryUse(' + JSON.stringify(entry) + ',' + JSON.stringify(parsed) + ', { inRegistry: true })', b));
  // Re-pinned 2026-12-07 (Q1): read against the row it was given on (it read 'something'; another row now asks again).
  const u = use(e, { rawText: 'Halal-ish  row', tags: {}, unmatched: P });
  assert.deepEqual(u.tags, ['halal']); assert.deepEqual(u.silenced, ['lunch'], 'the unticked word is asked again');
  assert.equal(use({ _takenBack: 9, _at: 9 }, { rawText: 'x', tags: {}, unmatched: ['lunch'] }).tags.length, 0, 'a take-back adds nothing');
});

test('7. R3: earlier one-tag answers to several words are asked again; every other room in today store reads as before', () => {
  const b = importSandbox([], {});
  const again = [], changed = [];
  Object.entries(LEARNED).forEach(([room, entry]) => {
    if (!entry._resolved_text) return;
    const parsed = out(vm.runInContext('normalizeRestriction(' + JSON.stringify(entry._resolved_text) + ')', b));
    const use = out(vm.runInContext('doorLearnedEntryUse(' + JSON.stringify(entry) + ',' + JSON.stringify(parsed) + ', { inRegistry: true })', b));
    if (use.askAgain) again.push(room);
    if (use.ignored) { changed.push(room); return; }
    // As main read it: tags when the text is the same, and every unread word silenced unless asked again.
    const tags = (entry._tags || []).filter((k) => !parsed.tags[k]).sort();
    assert.deepEqual(use.tags.slice().sort(), tags, room + ': the same tags as before');
    if (!use.askAgain) assert.equal(use.silenced.length, parsed.unmatched.length, room + ': its words stay answered');
  });
  // One Halal answer marked the other words answered, though each row gives Halal itself: 502 "no sodium", 1211
  // "daiabetic", 701a "no tofu", "high protein", "low sugar".
  assert.deepEqual(again.sort(), ['1211', '502', '701a'], 'asked again: a one-tag answer that cannot be what the words meant');
});

test('8. R1/R3: the screen', () => {
  assert.match(bracedConst('DOOR_INLINE_HANDLER_ALLOWLIST'), /\bdoorLearnedTakeBack: true/);
  const lines = fn('doorLearnedLinesHTML');
  assert.match(lines, /_escJsAttrCall\('doorLearnedTakeBack', \[x\.room\]\)/);
  assert.ok((lines.match(/_impEsc\(/g) || []).length >= 6, 'every word in the line is escaped');
  assert.match(lines, /not by today’s words/); assert.match(lines, /danger-ink/, 'an allergen reads in red');
  const tb = afn('doorLearnedTakeBack');
  assert.match(tb, /doorSiteGuard\(\)/); assert.match(tb, /await doorAsk\(/, 'Take back asks');
  assert.match(tb, /_takenBack: now, _at: Math\.max\(now, doorLearnedAt\(entry\) \+ 1\)/, 'a dated take-back');
  assert.match(tb, /recomputeImportDiff\(true\)/, 'and the import is read again');
  assert.match(html, /id="import-learned-lines"/);
  const ask = afn('doorAskLearnPieces');
  assert.match(ask, /checks: pieces, goLabel: 'Remember for these words', altLabel: 'Today only'/);
  assert.match(ask, /if \(!res \|\| !res\.answer\) return null;/, 'Go back writes nothing');
  assert.match(afn('nrQuickAnswer'), /if \(!\(await doorNrAskPiecesFor\(room, \[_d\]\)\)\) return false;/);
  assert.match(afn('nrAddAnother'), /doorNrAskPiecesFor\(room, _asked\)\)\) return false;\n  const undone = nrUndoReview/, 'asked before the earlier answer is put back');
  assert.match(fn('nrUndoReview'), /\{ _takenBack: _stamp, _at: _stamp \}/, 'Undo with nothing before writes a take-back');
  assert.match(fn('doorAsk'), /resolve\(boxes\.length \? \{ answer: v, checked: v \? picked\(\) : \[\] \} : v\)/, 'doorAsk answers as before without boxes');
});

test('9. review fold: sends run one at a time on a fresh read; a new resident retires the answer; a tie settles', async () => {
  // P2-1: two sends whose kitchen reads overlap: the second answer is neither written over nor left out.
  const store = { concLearnedNR: JSON.stringify({ a: { _v: 2, _at: 10, x: { action: 'skip', ts: 10 } } }) };
  let release; const slow = new Promise((r) => { release = r; });
  let reads = 0;
  const box = { console, __sent: [], localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); } },
    doorReadKitchenFile: async () => { reads++; if (reads === 1) await slow; return { ok: true, data: {} }; },
    PublishAuth: { sidePublish: async (p, c) => { box.__sent.push(JSON.parse(c)); return {}; } } };
  vm.createContext(box);
  vm.runInContext(CORE() + between('let _doorLearnedSendChain', '\n}\n') + '\n}\n' + afn('doorSendLearnedNROnce'), box);
  const first = vm.runInContext('doorSendLearnedNR()', box);
  const s2 = JSON.parse(store.concLearnedNR); s2.b = { _v: 2, _at: 20, y: { action: 'skip', ts: 20 } }; store.concLearnedNR = JSON.stringify(s2);
  const second = vm.runInContext('doorSendLearnedNR()', box);
  release(); await first; await second;
  assert.deepEqual(Object.keys(JSON.parse(store.concLearnedNR)).sort(), ['a', 'b'], 'this computer keeps both answers');
  assert.deepEqual(Object.keys(box.__sent.at(-1)).sort(), ['a', 'b'], 'and the last send carries both');
  // P2-2: an intake or a discharge retires the room entry; the next import (the new resident on the list) uses nothing.
  const store2 = { concLearnedNR: JSON.stringify({ 3961: { _tags: ['noSesame'], 'sesmae seeds': { action: 'map', ts: 5 } } }) };
  const b2 = { console, localStorage: { getItem: (k) => store2[k] ?? null, setItem: (k, v) => { store2[k] = String(v); } }, getOperatorName: () => 'QA',
    doorSendLearnedNR: () => Promise.resolve() };
  vm.createContext(b2); vm.runInContext(CORE() + fn('doorRetireLearnedRooms'), b2);
  assert.deepEqual(out(vm.runInContext('doorRetireLearnedRooms(["3961", "3999"], "intake")', b2)), ['3961'], 'only a room with an entry');
  const e = JSON.parse(store2.concLearnedNR)['3961'];
  assert.ok(e._takenBack && e._at > 5, 'a dated take-back');
  const sb = importSandbox([{ room: '3961', tags: ['Halal'], section: 'Halal' }], JSON.parse(store2.concLearnedNR));
  const d = diff(sb, [['3961', 'Halal / sesmae seeds']]);
  assert.ok(!d.updates.some((u) => u.room === '3961' && u.newTags.noSesame), 'the new resident is not given No Sesame');
  assert.ok(d.needsReview.some((x) => x.room === '3961'), 'and their words are asked about');
  assert.equal(out(vm.runInContext('doorLearnedEntryFromAnswer([{ action: "skip", value: "" }], ["w"], { text: "t", before: ' + JSON.stringify(e) + ' })', b2))['sesmae seeds'], undefined, 'no old piece carried');
  const commit = fn('commitImportToQueue');
  assert.equal((commit.match(/_retire\.push\(r\.room\);/g) || []).length, 4, 'every intake and discharge the import queues');
  assert.match(commit, /doorRetireLearnedRooms\(_retire, 'resident-changed'\)/);
  assert.match(html, /if \(type === 'intake' \|\| type === 'discharge'\) doorRetireLearnedRooms\(\[room\], type\);/, 'and one entered by hand');
  // P3: the same stamp settles on the same copy whichever way the merge runs.
  const b3 = core();
  const x = { _at: 7, p: { action: 'map', value: 'halal', ts: 7 } }, y = { _at: 7, p: { action: 'skip', ts: 7 } };
  const m1 = out(vm.runInContext('doorMergeLearnedNR(' + JSON.stringify({ r: x }) + ',' + JSON.stringify({ r: y }) + ')', b3)).r;
  const m2 = out(vm.runInContext('doorMergeLearnedNR(' + JSON.stringify({ r: y }) + ',' + JSON.stringify({ r: x }) + ')', b3)).r;
  assert.deepEqual(m1, m2, 'a tie settles on one copy');
});
