// B31b (HOUSE service workplan, G00 finding 2 and the relief walk, 2026-12-15): the day's change queue survives a
// reload, a closed tab or a crash, says it was kept when the page opens again, and leaving with changes still queued
// asks first.
//
// Before B31b: `let changesQueue = []` lived only in memory and the page's beforeunload guard covered menu drafts only,
// so a refresh lost every queued intake, update and discharge with no word (intake mode already kept its own queue).
//
// Authored to fail on main c61eaa8.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

function fnBlock(name) {
  const m = new RegExp('(?:async\\s+)?function\\s+' + name + '\\s*\\(').exec(html);
  assert.ok(m, 'missing function ' + name);
  let depth = 0, i = html.indexOf('{', m.index);
  for (; i < html.length; i++) {
    if (html[i] === '{') depth++;
    else if (html[i] === '}') { depth--; if (depth === 0) break; }
  }
  return html.slice(m.index, i + 1);
}

function sandbox(seed) {
  const store = { ...(seed || {}) };
  const warnings = [];
  const sb = {
    console: { warn: (...a) => warnings.push(a.join(' ')), log() {} }, JSON, Date,
    localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } },
    doorSetItemSafe: (k, v) => { if (sb._full) return false; store[k] = String(v); return true; }, showToast: m => sb._toasts.push(m), _toasts: [],
    changesQueue: []
  };
  vm.createContext(sb);
  const keyLine = /const DOOR_CHANGES_QUEUE_KEY = '[^']+';/.exec(html);
  assert.ok(keyLine, 'DOOR_CHANGES_QUEUE_KEY is declared');
  vm.runInContext(keyLine[0] + '\nlet DOOR_QUEUE_RESTORED = null;\nlet DOOR_QUEUE_KEEP_FAILED = false, DOOR_QUEUE_KEEP_TOLD = false;\n' + fnBlock('doorLoadChangesQueue') + '\n' + fnBlock('doorKeepChangesQueue') + '\n' + fnBlock('doorQueuedBeforeToday')
    + ';this.load = doorLoadChangesQueue; this.keep = doorKeepChangesQueue; this.old = doorQueuedBeforeToday; this.KEY = DOOR_CHANGES_QUEUE_KEY; this.failed = () => DOOR_QUEUE_KEEP_FAILED;', sb);
  return { sb, store, warnings };
}

const q = [{ room: 'T101', type: 'intake', tags: { halal: true }, route: 'Halal' }, { room: 'T103', type: 'update', tags: {}, route: 'Regular' }];

test('1. the queue is written on every redraw and read back on load', () => {
  const { sb, store } = sandbox();
  vm.runInContext('changesQueue = ' + JSON.stringify(q) + '; keep();', sb);
  const saved = JSON.parse(store[sb.KEY]);
  assert.equal(saved.changes.length, 2);
  assert.ok(saved.savedAt, 'it records when');
  const again = sandbox({ [sb.KEY]: store[sb.KEY] });
  const got = again.sb.load();
  assert.equal(JSON.stringify(got.map(c => c.room)), '["T101","T103"]');
});

test('2. an empty queue leaves nothing behind', () => {
  const { sb, store } = sandbox();
  vm.runInContext('changesQueue = ' + JSON.stringify(q) + '; keep(); changesQueue = []; keep();', sb);
  assert.equal(store[sb.KEY], undefined);
});

test('3. an unreadable or wrong-shaped copy starts an empty queue, keeps the raw copy aside, and says so', () => {
  for (const raw of ['{not json', '"a string"', JSON.stringify({ v: 1, changes: 'no' })]) {
    const key = /const DOOR_CHANGES_QUEUE_KEY = '([^']+)';/.exec(html)[1];
    const { sb, store, warnings } = sandbox({ [key]: raw });
    const got = sb.load();
    assert.equal(JSON.stringify(got), '[]', raw);
    assert.ok(warnings.length, 'a warning for ' + raw);
    assert.equal(store[key + '_unreadable'], raw, 'the raw copy is kept, never thrown away');
  }
  const { sb } = sandbox();
  assert.equal(JSON.stringify(sb.load()), '[]', 'nothing stored: empty');
});

test('4. the queue starts from the kept copy, every redraw keeps it, Go home keeps the cleared state', () => {
  assert.match(html, /let changesQueue = \(typeof doorLoadChangesQueue === 'function'\) \? doorLoadChangesQueue\(\) : \[\];/);
  const rq = fnBlock('renderQueue');
  assert.ok(rq.indexOf('doorKeepChangesQueue') > -1 && rq.indexOf('doorKeepChangesQueue') < rq.indexOf('intake-mode'),
    'renderQueue keeps the queue before anything else, intake mode included');
  assert.match(fnBlock('goHome'), /changesQueue = \[\];\s*\n?\s*if \(typeof doorKeepChangesQueue === 'function'\) doorKeepChangesQueue\(\);/);
});

test('5. leaving with changes still queued asks first; opening again says the queue was kept', () => {
  assert.match(html, /window\.addEventListener\('beforeunload', event => \{\s*\n\s*if \(doorMenuDraftIsDirty\(\) \|\| \(typeof changesQueue !== 'undefined' && changesQueue\.length && DOOR_QUEUE_KEEP_FAILED\)\)/, 'asks only when the queue could not be kept');
  assert.match(html, /Today(?:’|\\u2019)s Queue kept/);
});

// Review fold (2026-12-15)
test('6. the kept queue is drawn when the page opens, so the note and the screen agree', () => {
  const at = html.indexOf("window.addEventListener('load', () => {\n  if (!DOOR_QUEUE_RESTORED) return;");
  assert.ok(at > 0);
  const seg = html.slice(at, at + 600);
  assert.ok(seg.indexOf('renderQueue()') > 0 && seg.indexOf('updateBadge()') > 0 && seg.indexOf('renderQueue()') < seg.indexOf('showToast('));
});

test('7. each change records when it was entered, and one from before today is marked and asked about', () => {
  const { sb } = sandbox();
  vm.runInContext('changesQueue = ' + JSON.stringify(q) + '; keep();', sb);
  assert.ok(vm.runInContext('changesQueue.every(c => !!c.queuedAt)', sb));
  assert.equal(sb.old({ queuedAt: new Date().toISOString() }), false);
  assert.equal(sb.old({ queuedAt: new Date(Date.now() - 2 * 864e5).toISOString() }), true);
  assert.equal(sb.old({}), false, 'no stamp: not called old');
  assert.match(fnBlock('renderQueue'), /before today/);
  const g = html.slice(html.indexOf('async function generateFiles('), html.indexOf('async function generateFiles(') + 2500);
  assert.match(g, /Changes from before today/);
});

test('8. a keep that fails says so once and makes leaving ask', () => {
  const { sb } = sandbox();
  sb._full = true;
  vm.runInContext('changesQueue = ' + JSON.stringify(q) + '; keep(); keep();', sb);
  assert.equal(sb.failed(), true);
  assert.equal(sb._toasts.length, 1);
  assert.match(sb._toasts[0], /could not be kept/);
});
