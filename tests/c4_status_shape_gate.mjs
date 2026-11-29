// tests/c4_status_shape_gate.mjs — one status shape for sending (C4, 2026-11-29).
// HOUSE walkthrough fix plan §5 C4 (Jason, 2026-11-29: approved): a change reads "Saved on this computer" until it
// reaches the kitchen, then "In the kitchen hh:mm", or "Not sent: why". DOOR keeps its own verbs (Save, Send to
// kitchen, Generate). One owner, doorStatusWords (its words in doorStatusTable, inside the publish-validation core), writes every send status line:
//   1. the owner gives each state its shape
//   2. none of the old ways of saying it is left in the page
//   3. no send status phrase is written outside the owner
//   4. the places that report a send read it: the sync bar after a send or a skip, the Save footer, side sends,
//      the publish status line, the delivery line, Generate without a key, the menu Save message
// Authored to fail on main fd2472f.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync(process.env.C4_HTML || new URL('../index.html', import.meta.url), 'utf8');
function between(a, b) { const s = html.indexOf(a); assert.ok(s >= 0, 'missing ' + a); const e = html.indexOf(b, s); assert.ok(e > s, 'missing ' + b); return html.slice(s, e); }
function fn(name) { return between('function ' + name + '(', '\n}\n') + '\n}\n'; }

test('1. the owner gives each state its shape', () => {
  const owner = fn('doorStatusTable') + fn('doorStatusClock') + fn('doorStatusWords');
  const box = { console };
  vm.createContext(box);
  vm.runInContext(owner, box);
  const w = (state, o) => vm.runInContext('doorStatusWords(' + JSON.stringify(state) + ',' + JSON.stringify(o || {}) + ')', box);
  const at = '2026-11-29T15:42:00Z';
  assert.match(w('kitchen', { at }), /^In the kitchen \d{1,2}:\d{2}.*\.$/);
  assert.match(w('kitchen', { what: 'Learned review rule', at }), /^Learned review rule: In the kitchen /);
  assert.equal(w('notSent', { why: 'this computer isn’t connected', next: 'Use Connect.' }), 'Not sent: this computer isn’t connected. Use Connect.');
  assert.equal(w('notSent', { why: 'x.', kept: true }), 'Not sent: x. Saved on this computer.', 'a trailing full stop is not doubled');
  assert.equal(w('notSent', {}), 'Not sent.');
  assert.equal(w('saved', { why: '12 residents' }), 'Saved on this computer: 12 residents.');
  assert.match(w('pending', { at, why: 'kitchen delivery not confirmed yet' }), /^Sent, confirmation pending \(.+\): kitchen delivery not confirmed yet\.$/);
});

test('2. none of the old ways of saying it is left in the page', () => {
  for (const old of ['Not sent to the kitchen', "'Not sent — ", "'Not sent \\u2014 ", "'Not sent. '", 'saved on this computer, not sent to the kitchen',
    '— sent to the kitchen', 'Committed — kitchen delivery pending', 'Committed — delivery pending', 'Committed — confirmation on this computer',
    'Available to the kitchen', 'couldn’t send to the kitchen just now', 'Saved on this computer only', 'not sent to the kitchen yet',
    'Saved on this computer — ', 'Couldn\\u2019t send to the kitchen', 'Committed — but the menu changed']) {   // the last added in the review fold, 2026-11-29
    assert.ok(!html.includes(old), 'still in the page: ' + old);
  }
});

test('3. no send status phrase is written outside the owner', () => {
  const ownerStart = html.indexOf('function doorStatusTable(');
  const ownerEnd = html.indexOf('\n}\n', html.indexOf('function doorStatusWords(')) + 3;
  const rest = (html.slice(0, ownerStart) + html.slice(ownerEnd)).split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');
  const lits = rest.match(/(['"`])(?:Not sent|In the kitchen|Saved on this computer)[^'"`\n]*\1/g) || [];
  assert.deepEqual(lits, [], 'status words written by hand: ' + lits.join(' | '));
});

test('4. the places that report a send read the owner', () => {
  const pas = between('function publishAndSync(', '\nfunction ');
  assert.match(pas, /doorStatusWords\('notSent', \{ why: _skipLabel/, 'a skipped send');
  assert.match(pas, /doorStatusWords\('pending'/, 'committed, confirmation pending');
  assert.match(pas, /doorStatusTable\(\)\.saved \+ ' · ' \+ timeStr \+ ' · ' \+ DOOR_OFFLINE_COPY/, 'offline');
  assert.match(fn('doorResolveSaveStatus'), /doorStatusWords\(outcome\.pending \? 'pending' : 'kitchen'/, 'the Save footer');
  assert.match(fn('doorDeliveryRender'), /doorStatusWords\('kitchen'/, 'the delivery line');
  assert.match(fn('doorMenuSavedMessage'), /doorStatusWords\('notSent'/, 'the menu Save message');
  const side = between('  sidePublish(', '\n  githubHeaders(');
  assert.ok((side.match(/doorStatusWords\(/g) || []).length >= 5, 'side sends');
  assert.match(between('async function _doPublishToGitHub(', '\n  let _rulesSentAt'), /doorStatusWords\('notSent'/, 'the publish status line');
});

test('5. the build stamp moved', () => {
  assert.match(html, /const DOOR_APP_VERSION = 'v31-standard\.(160|1[6-9]\d|[2-9]\d\d)';/);
});
