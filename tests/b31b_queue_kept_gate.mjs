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
    doorSetItemSafe: (k, v) => { store[k] = String(v); return true; },
    changesQueue: []
  };
  vm.createContext(sb);
  const keyLine = /const DOOR_CHANGES_QUEUE_KEY = '[^']+';/.exec(html);
  assert.ok(keyLine, 'DOOR_CHANGES_QUEUE_KEY is declared');
  vm.runInContext(keyLine[0] + '\n' + fnBlock('doorLoadChangesQueue') + '\n' + fnBlock('doorKeepChangesQueue')
    + ';this.load = doorLoadChangesQueue; this.keep = doorKeepChangesQueue; this.KEY = DOOR_CHANGES_QUEUE_KEY;', sb);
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
  assert.match(html, /window\.addEventListener\('beforeunload', event => \{\s*\n\s*if \(doorMenuDraftIsDirty\(\) \|\| \(typeof changesQueue !== 'undefined' && changesQueue\.length\)\)/);
  assert.match(html, /Today(?:’|\\u2019)s Queue kept/);
});
