// B31a (HOUSE service workplan, G00 finding 1, 2026-12-15): a change that names a
// room the resident list does not hold is refused when it is added, and if one still
// reaches Generate (an older queue, an import) it is not counted as recorded: Generate
// says it was not applied and leaves it in the queue to fix.
//
// Before B31a: addChange queued an Update or Discharge for any room; at Generate,
// doorRegistryQueueTransition applied an update only if the room was found and
// skipped it otherwise, while the confirmation still read "1 update recorded".
// A mistyped room lost a restriction change and told the supervisor it went through.
//
// Authored to fail on main e47e584: doorQueueUnmatched is missing, addChange queues
// the unknown room, and generateFiles counts every queued change.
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

const residents = [{ room: 'T101', section: 'Regular' }, { room: 'T103', section: 'Halal' }];

test('1. doorQueueUnmatched names each change whose room the list does not hold', () => {
  const sb = {};
  vm.createContext(sb);
  vm.runInContext(fnBlock('doorQueueUnmatched') + ';this.f = doorQueueUnmatched;', sb);
  const queue = [
    { room: 'T101', type: 'update' },        // known
    { room: 't103', type: 'discharge' },     // known, other case
    { room: 'T102', type: 'update' },        // unknown
    { room: 'T104', type: 'discharge' },     // unknown
    { room: 'T105', type: 'switch', route: '→ T106' },   // unknown source room
    { room: 'T107', type: 'intake' },        // an intake is never unmatched
    { room: 'T107', type: 'update' },        // matched by the intake in the same queue
    { room: 'T110', type: 'reassign', fromRoom: 'T109' },  // unknown source room
    { room: 'T111', type: 'reassign', fromRoom: 'T101' }   // known source room
  ];
  const got = sb.f(residents, queue).map(c => c.type + ':' + c.room);
  assert.deepEqual(got, ['update:T102', 'discharge:T104', 'switch:T105', 'reassign:T110']);
  assert.equal(JSON.stringify(sb.f([], [])), '[]');
  assert.equal(JSON.stringify(sb.f(null, null)), '[]');
});

function addChangeSandbox(type, room) {
  const REGISTRY_MAP = {};
  residents.forEach(r => { REGISTRY_MAP[r.room.toLowerCase()] = r; });
  const toasts = [];
  const el = { value: '', style: {}, focus() {} };
  const fields = { 'room-number': { ...el, value: room }, 'change-type': { ...el, value: type }, 'change-notes': { ...el } };
  const sb = {
    console, REGISTRY_MAP, changesQueue: [], checkedBoxes: {}, anaphActive: false, moderateActive: false,
    document: { getElementById: id => fields[id] || { ...el } },
    setTimeout: () => {},
    showToast: m => toasts.push(m),
    getTagLabels: () => [], routeResident: () => 'Regular', doorTodayMealFlags: () => ({}),
    doorIsAnaphResident: () => false, doorRetireLearnedRooms: () => {}, renderQueue: () => {}, clearForm: () => {}, updateBadge: () => {}
  };
  vm.createContext(sb);
  vm.runInContext(fnBlock('addChange') + ';this.run = addChange;', sb);
  return { sb, toasts };
}

for (const type of ['update', 'discharge', 'switch']) {
  test(`2. addChange refuses a ${type} for a room not on the list, and says what to do`, async () => {
    const { sb, toasts } = addChangeSandbox(type, 'T102');
    await sb.run();
    assert.equal(vm.runInContext('changesQueue.length', sb), 0, 'nothing queued');
    assert.equal(toasts.length, 1, 'one message');
    assert.match(toasts[0], /T102/);
    assert.match(toasts[0], /not on the resident list/i);
    assert.match(toasts[0], /New Intake/);
  });
}

test('3. addChange still queues a change for a room on the list, and any new intake', async () => {
  for (const [type, room] of [['update', 'T101'], ['discharge', 't103'], ['intake', 'T108']]) {
    const { sb, toasts } = addChangeSandbox(type, room);
    await sb.run();
    assert.equal(vm.runInContext('changesQueue.length', sb), 1, type + ' queued');
    assert.equal(toasts.length, 0);
  }
});

test('4. Generate counts only changes it applies, says which were not applied, and keeps them queued', () => {
  const g = fnBlock('generateFiles');
  const filterAt = g.indexOf('doorQueueUnmatched(');
  const countAt = g.indexOf("const intakes = changesQueue.filter");
  assert.ok(filterAt > 0, 'generateFiles asks doorQueueUnmatched');
  assert.ok(countAt > filterAt, 'the unmatched changes leave the queue before anything is counted');
  assert.match(g, /Not applied/, 'the confirmation says which changes were not applied');
  assert.match(g, /changesQueue\s*=\s*_unmatched/, 'after Generate the unmatched changes stay in the queue');
  assert.doesNotMatch(g, /changesQueue\s*=\s*\[\]\s*;\s*renderQueue/, 'the queue is not simply emptied');
});

// Review fold (2026-12-15): Done keeps what was not applied; the screen says so plainly.
test('5. Done after Generate keeps a change that was not applied', () => {
  const sb = { changesQueue: [{ room: 'T102', type: 'update' }], renderQueue() {}, updateBadge() {}, renderRecentLog() {},
    showScreen() {}, document: { querySelector: () => null } };
  vm.createContext(sb);
  vm.runInContext(fnBlock('resetAndGoHome') + ';resetAndGoHome();', sb);
  assert.equal(vm.runInContext('changesQueue.length', sb), 1, 'the kept change is still queued');
});

test('6. the confirmation names the kind of change in kitchen words and changes its headline', () => {
  const g = fnBlock('generateFiles');
  assert.match(g, /restriction change/);
  assert.match(g, /room move/);
  assert.match(g, /Some Not Applied/);
  assert.match(g, /No Resident Changes Applied/);
  assert.match(html, /id="confirm-title"/, 'the headline has an id Generate can set');
});

test('7. a room already in the queue gets a message, not only a red border', async () => {
  const { sb, toasts } = addChangeSandbox('intake', 'T108');
  vm.runInContext("changesQueue.push({ room: 'T108', type: 'intake' })", sb);
  await sb.run();
  assert.equal(vm.runInContext('changesQueue.length', sb), 1);
  assert.equal(toasts.length, 1);
  assert.match(toasts[0], /already in Today/);
});
