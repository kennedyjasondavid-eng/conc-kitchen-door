// tests/change_log_90_days_q4_gate.mjs — HOUSE shared storage plan, slice Q4 (DOOR), ruling Q-G.
// (conc-kitchen-house docs/HOUSE_SHARED_STORAGE_PLAN_2026-11-30.md §7.2; Jason, 2026-11-30: "Yes, all on leans")
//
// Kitchen failure this prevents: DOOR, EXPO, HUB and CODEX share one browser allowance. DOOR's change log
// (concMenuChangeLog) had no cap: every sync merged the kitchen's whole change_log.json back into it (283K on
// Jason's Edge on 2026-11-30), so the shared allowance filled, a menu edit's log write threw, and CODEX said
// storage was full. The fix must not cost the history either: a cap that pushed the short copy would shorten
// change_log.json, the one shared change history, for every DOOR computer.
//
// The rule (Q-G): the computer keeps the newest 90 days (and always the newest DOOR_CHANGE_LOG_COPIES entries,
// which ↩ Undo Last reads); the repository keeps everything; DOOR's Change log screen offers the rest from it.
//   1. a sync merge of a fixed change_log.json with entries older and newer than 90 days keeps only the newer ones
//      on the computer, kept entries byte-identical (afterSig and before included); the boot sync uses the same
//      merge, and no code writes concMenuChangeLog except the one trimming writer
//   2. a full allowance: the merge's write goes through doorSetItemSafe and the trimmed log lands
//   3. a new menu change after the merge: the computer still holds 90 days; the change_log.json it sends holds
//      every entry the kitchen held plus the new one
//   4. ↩ Undo Last on a kept entry works as before (its afterSig is compared, its before is written back), and the
//      undone entry leaves the sent history as on main, while the old entries stay in it
//   5. the Change log screen still shows an entry older than 90 days, read from the kitchen's change_log.json
//   6. a kitchen copy that can't be read: a save sends nothing (the entry stays here for the next sync), and the boot
//      sync's unread copy merges and sends nothing; the computer's own copy is still trimmed
//   7. independent review fold: Undo takes away only the entry it undid (another computer's entry merged in while Undo's
//      question was open stays, here and in the sent file); an Undo whose send couldn't read the kitchen copy is
//      remembered, so the next sync takes the entry off and sends the history without it
// Authored to fail on main 68fd6fb (1, 2, 3, 5, 6, 7).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8').replace(/\r\n?/g, '\n');
const FIXTURE = JSON.parse(fs.readFileSync(path.join(root, 'tests/fixtures/change_log_q4_90days_2026-11-30.json'), 'utf8'));
const NOW = Date.parse('2026-11-30T12:00:00Z');
const CUT = NOW - 90 * 864e5;
const out = (v) => JSON.parse(JSON.stringify(v));
const NEWER = FIXTURE.filter((e) => e.id >= CUT);
const OLDER = FIXTURE.filter((e) => e.id < CUT);

function fnSrc(name) {
  const m = new RegExp('(async\\s+)?function\\s+' + name + '\\s*\\(').exec(html);
  if (!m) return null;
  let depth = 0, i = html.indexOf('{', m.index);
  for (; i < html.length; i++) {
    if (html[i] === '{') depth++;
    else if (html[i] === '}') { depth--; if (depth === 0) break; }
  }
  return html.slice(m.index, i + 1);
}
const fn = (name) => { const s = fnSrc(name); assert.ok(s, 'missing function ' + name); return s; };
const opt = (name) => fnSrc(name) || '';
const constLine = (name) => { const m = new RegExp('const ' + name + ' = [^\\n]*').exec(html); return m ? m[0] : ''; };
function core(name) {
  const a = html.indexOf('/* DOOR_TESTABLE_CORE_START ' + name + ' */');
  const b = html.indexOf('/* DOOR_TESTABLE_CORE_END ' + name + ' */');
  return a >= 0 && b > a ? html.slice(a, b) : '';
}
const EXP = /const DOOR_EXPENDABLE_KEYS = \[[\s\S]*?\];/.exec(html)[0];

function storage(seed, cap) {
  const store = { ...seed };
  const size = () => Object.keys(store).reduce((n, k) => n + k.length + store[k].length, 0);
  return {
    _store: store,
    getItem: (k) => (Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null),
    setItem: (k, v) => {
      const before = store[k];
      store[k] = String(v);
      if (cap && size() > cap) {
        if (before === undefined) delete store[k]; else store[k] = before;
        const e = new Error('The quota has been exceeded.'); e.name = 'QuotaExceededError'; throw e;
      }
    },
    removeItem: (k) => { delete store[k]; },
  };
}

function makeBox({ local, kitchen, cap, seed, kitchenError, onAsk } = {}) {
  let kErr = !!kitchenError;
  const ls = storage({ ...(seed || {}), concMenuChangeLog: JSON.stringify(local || []) }, cap);
  const els = {};
  for (const id of ['mc-change-log', 'mc-log-filter', 'mc-log-count', 'mc-log-entries']) els[id] = { id, innerHTML: '', textContent: '', value: 'all', style: { display: 'block' } };
  const pushed = [], reads = [], written = [], asked = [];
  let kitchenFile = out(kitchen || []);
  class FixedDate extends Date {
    constructor(...a) { if (a.length) super(...a); else super(NOW); }
    static now() { return NOW; }
  }
  const box = {
    console: { log() {}, info() {}, warn() {}, error() {} }, JSON, Math, Promise, Set, Map, Array, Object, String, Number, setTimeout, clearTimeout,
    Date: FixedDate, localStorage: ls,
    document: { getElementById: (id) => els[id] || null },
    doorReadKitchenFile: async (file) => {
      reads.push(file);
      if (file !== 'change_log.json') return { absent: true };
      if (kErr) return { error: 'HTTP 500', status: 500 };
      return { ok: true, data: out(kitchenFile), via: 'key' };
    },
    PublishAuth: {
      sidePublish: (p, content, label) => { pushed.push({ path: p, data: JSON.parse(content), label }); if (p === 'change_log.json') kitchenFile = JSON.parse(content); return Promise.resolve({}); },
      showSidePublishResult() {},
    },
    doorStatusWords: () => '',
    getSelectedSite: () => 'rexdale', getOperatorName: () => 'Test Cook',
    doorIcon: () => '', formatShortDate: (d) => String(d),
    doorAsk: async (o) => { asked.push(o); if (onAsk) await onAsk(box); return true; },
    doorTellNoSavedOriginal: async () => { asked.push({ title: 'no saved original' }); },
    loadMenuEdits: () => ({}), saveMenuEdits() {}, loadMealSwaps: () => ({}),
    dayLabel: (d) => d,
    doorMealSig: (x) => x, doorMealCopy: () => FIXTURE[0].afterSig, doorStoredMenuDay: () => ({}),
    loadMenuBaseOverlay: () => ({}), saveMenuBaseOverlay() {}, doorRefuseNewerMeal: () => false,
    doorWriteMealCopy: (node, period, before) => { written.push({ period, before: out(before) }); },
    doorSavedOriginal: () => null, publishAndSync() {}, renderMenuConfig() {},
  };
  const src = [EXP, fn('doorSetItemSafe'), constLine('DOOR_CHANGE_LOG_COPIES'), constLine('DOOR_CHANGE_LOG_KEEP_DAYS'),
    core('change-log'), constLine('DOOR_CHANGE_LOG_UNDONE_KEY'), opt('doorChangeLogUndone'), opt('doorSetChangeLogUndone'), opt('doorWriteChangeLog'), opt('doorPushChangeLog'), opt('doorMergeKitchenChangeLog'),
    opt('doorChangeLogShowOlder'), opt('doorChangeLogShown'), opt('doorChangeLogOlderLine'),
    (html.match(/^let _doorChangeLogOlder[^\n]*/gm) || []).map((l) => l.replace(/^let /, 'var ')).join('\n'),
    fn('doorText'), fn('escapeHtml'),
    fn('loadChangeLog'), fn('saveChangeLog'), fn('appendChangeLog'), fn('renderChangeLog'), fn('revertLastChange'),
    fn('pullSecondaryState')].join('\n');
  vm.createContext(box);
  vm.runInContext(src, box, { filename: 'index.html#change-log-q4', timeout: 10000 });
  box.__ls = ls; box.__els = els; box.__pushed = pushed; box.__reads = reads; box.__written = written; box.__asked = asked;
  box.__kitchen = () => kitchenFile;
  box.__setKitchen = (v) => { kitchenFile = out(v); };
  box.__kitchenError = (v) => { kErr = v; };
  return box;
}
const stored = (box) => JSON.parse(box.__ls.getItem('concMenuChangeLog') || '[]');
const ids = (arr) => arr.map((e) => e.id);
const flush = async () => { for (let i = 0; i < 10; i++) await new Promise((r) => setImmediate(r)); };

// This computer holds the newest three entries and one old one; the kitchen holds the whole fixed history.
const LOCAL = [FIXTURE[0], FIXTURE[1], FIXTURE[2], OLDER[5]].map(out);

test('1. a sync merge keeps only the newest 90 days on the computer, entries unchanged; one writer for the log', async () => {
  assert.ok(NEWER.length > 10 && OLDER.length > 10, 'the fixture holds entries on both sides of 90 days');
  const box = makeBox({ local: LOCAL, kitchen: FIXTURE });
  await box.pullSecondaryState('o/r');
  const kept = stored(box);
  assert.deepEqual(ids(kept), ids(NEWER), 'the computer keeps exactly the entries newer than 90 days, newest first');
  assert.deepEqual(kept, out(NEWER), 'kept entries are byte-identical: afterSig and before kept for Undo');
  assert.ok(kept[0].before && kept[0].afterSig, 'the newest entry keeps its Undo copy');
  const before = JSON.stringify(FIXTURE).length, after = box.__ls.getItem('concMenuChangeLog').length;
  console.log('  fixed example: change_log.json ' + before + ' characters; on the computer after the merge ' + after);
  assert.ok(after < before * 0.6, 'the computer holds less than the whole history');
  assert.equal(box.__pushed.filter((p) => p.path === 'change_log.json').length, 0, 'nothing local-only, so nothing is sent');
  // The boot sync and the secondary pull use the same merge; nothing writes the key but the one trimming writer.
  const writers = html.match(/localStorage\.setItem\(\s*'concMenuChangeLog'/g) || [];
  assert.equal(writers.length, 0, 'no bare localStorage.setItem of concMenuChangeLog is left');
  const boot = html.slice(html.indexOf('(function bootRemoteState()'));
  const bootChange = boot.slice(boot.indexOf("read('change_log.json')"), boot.indexOf("read('custom_tag_rules.json')"));
  assert.match(bootChange, /doorMergeKitchenChangeLog\(/, 'the boot sync merges through doorMergeKitchenChangeLog');
  assert.match(fn('pullSecondaryState'), /doorMergeKitchenChangeLog\(/, 'the secondary pull merges through doorMergeKitchenChangeLog');
});

test('2. a full allowance: the merge writes through doorSetItemSafe and the trimmed log lands', async () => {
  // The allowance holds another app's data and room for the 90 days, but not the whole history.
  const seed = { other_app_working_data: 'w'.repeat(4000) };
  const cap = 4000 + 'other_app_working_data'.length + 'concMenuChangeLog'.length + JSON.stringify(NEWER).length + 500;
  assert.ok(JSON.stringify(FIXTURE).length + 4000 > cap, 'the whole history does not fit');
  const box = makeBox({ local: LOCAL, kitchen: FIXTURE, cap, seed });
  await box.pullSecondaryState('o/r');
  assert.deepEqual(ids(stored(box)), ids(NEWER), 'the trimmed log was written');
  assert.equal(box.__ls.getItem('other_app_working_data').length, 4000, 'another app’s data is never removed');
});

test('3. a new change after the merge: the computer keeps 90 days; the sent history keeps every kitchen entry', async () => {
  const box = makeBox({ local: LOCAL, kitchen: FIXTURE });
  await box.pullSecondaryState('o/r');
  box.appendChangeLog({ type: 'permanent_edit', week: 2, day: 'MONDAY', period: 'lunch', oldName: 'a', newName: 'b', afterSig: 'sig-new' }, { mirror: false });
  await flush();
  const kept = stored(box);
  assert.equal(kept[0].afterSig, 'sig-new', 'the new change is first on the computer');
  assert.ok(kept.every((e) => e.id >= CUT), 'the computer still holds only the newest 90 days');
  const sent = box.__pushed.filter((p) => p.path === 'change_log.json');
  assert.equal(sent.length, 1, 'the change log is sent once');
  const sentIds = new Set(ids(sent[0].data));
  for (const e of FIXTURE) assert.ok(sentIds.has(e.id), 'the sent change_log.json keeps entry ' + e.timestamp);
  assert.equal(sent[0].data.length, FIXTURE.length + 1, 'every entry the kitchen held plus the new one');
  assert.equal(sent[0].data[0].afterSig, 'sig-new');
});

test('4. ↩ Undo Last on a kept entry works as before, and the old entries stay in the sent history', async () => {
  const box = makeBox({ local: LOCAL, kitchen: FIXTURE });
  await box.pullSecondaryState('o/r');
  const newest = stored(box)[0];
  assert.equal(newest.afterSig, FIXTURE[0].afterSig);
  await box.revertLastChange();
  await flush();
  assert.equal(box.__written.length, 1, 'the meal went back from the copy kept with the change');
  assert.deepEqual(box.__written[0].before, FIXTURE[0].before);
  const kept = stored(box);
  assert.equal(kept[0].type, 'undo', 'the undo is logged');
  assert.ok(!ids(kept).includes(FIXTURE[0].id), 'the undone change leaves this computer’s log, as on main');
  const sent = box.__pushed.filter((p) => p.path === 'change_log.json').pop();
  assert.ok(sent, 'the change log was sent');
  const sentIds = new Set(ids(sent.data));
  assert.ok(!sentIds.has(FIXTURE[0].id), 'the undone change leaves the sent history, as on main');
  for (const e of OLDER) assert.ok(sentIds.has(e.id), 'the sent history keeps the old entry ' + e.timestamp);
});

test('5. the Change log screen still shows an entry older than 90 days, from the kitchen’s change_log.json', async () => {
  const box = makeBox({ local: LOCAL, kitchen: FIXTURE });
  await box.pullSecondaryState('o/r');
  const oldest = OLDER[OLDER.length - 1];
  box.renderChangeLog();
  let shown = box.__els['mc-log-entries'].innerHTML;
  if (!shown.includes(oldest.newName)) {
    assert.match(shown, /doorChangeLogShowOlder\(\)/, 'the screen offers the older entries');
    assert.match(shown, /90 days/, 'and says the computer keeps 90 days');
    await box.doorChangeLogShowOlder();
    shown = box.__els['mc-log-entries'].innerHTML;
  }
  assert.ok(shown.includes(oldest.newName), 'the oldest entry is shown');
  assert.ok(shown.includes(NEWER[0].newName), 'the newest entry is shown too');
  assert.deepEqual(ids(stored(box)), ids(NEWER), 'showing the older entries does not put them back on the computer');
});

test('6. a kitchen copy that can’t be read: nothing is sent that could shorten change_log.json', async () => {
  const local = out(FIXTURE);   // a computer from before Q4, holding the whole history
  const box = makeBox({ local, kitchen: FIXTURE, kitchenError: true });
  box.appendChangeLog({ type: 'permanent_edit', week: 1, day: 'MONDAY', period: 'lunch', oldName: 'a', newName: 'b' }, { mirror: false });
  await flush();
  assert.equal(box.__pushed.length, 0, 'an unread kitchen copy sends nothing');
  assert.ok(stored(box).every((e) => e.id >= CUT) && stored(box).length === NEWER.length + 1, 'the new entry is kept here, 90 days only');
  const boot = makeBox({ local: out(FIXTURE), kitchen: FIXTURE });
  vm.runInContext('doorMergeKitchenChangeLog(null)', boot);
  assert.equal(boot.__pushed.length, 0, 'the boot sync sends nothing when it couldn’t read the kitchen copy');
  assert.deepEqual(ids(stored(boot)), ids(NEWER), 'and still trims this computer’s copy');
});

test('7. review fold: Undo removes only its own entry, and an unsent Undo is finished by the next sync', async () => {
  // (a) another computer's change arrives by sync while Undo's question is open
  const other = { id: NOW - 3600000, timestamp: new Date(NOW - 3600000).toISOString(), site: 'rexdale', type: 'permanent_edit', week: 3, day: 'FRIDAY', period: 'lunch', oldName: 'x', newName: 'Other computer dish' };
  const withOther = doorSorted([other, ...FIXTURE]);
  const a = makeBox({ local: LOCAL, kitchen: FIXTURE, onAsk: async (b) => { b.__setKitchen(withOther); await b.pullSecondaryState('o/r'); } });
  await a.pullSecondaryState('o/r');
  await a.revertLastChange();
  await flush();
  assert.ok(ids(stored(a)).includes(other.id), 'the other computer’s entry stays on this computer');
  const sentA = a.__pushed.filter((p) => p.path === 'change_log.json').pop();
  assert.ok(ids(sentA.data).includes(other.id), 'and in the sent change_log.json');
  assert.ok(!ids(sentA.data).includes(FIXTURE[0].id), 'only the undone entry leaves it');
  // (b) the Undo's send can't read the kitchen copy: nothing is sent; the next sync takes the entry off and sends
  const b = makeBox({ local: LOCAL, kitchen: FIXTURE });
  await b.pullSecondaryState('o/r');
  b.__kitchenError(true);
  await b.revertLastChange();
  await flush();
  assert.equal(b.__pushed.length, 0, 'nothing sent while the kitchen copy is unread');
  b.__kitchenError(false);
  await b.pullSecondaryState('o/r');   // the kitchen still holds the undone entry
  assert.ok(!ids(stored(b)).includes(FIXTURE[0].id), 'the sync does not bring the undone entry back');
  const sentB = b.__pushed.filter((p) => p.path === 'change_log.json').pop();
  assert.ok(sentB && !ids(sentB.data).includes(FIXTURE[0].id), 'the sync sends the history without it');
  for (const e of OLDER) assert.ok(ids(sentB.data).includes(e.id), 'and with every old entry');
  b.__pushed.length = 0;
  await b.pullSecondaryState('o/r');   // the kitchen no longer holds it: nothing more to send
  assert.equal(b.__pushed.length, 0, 'once the kitchen copy lacks it, the removal is done');
});
function doorSorted(a) { return a.slice().sort((x, y) => y.id - x.id); }
