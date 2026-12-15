// B31d (HOUSE service workplan, relief walk 2026-12-15): DOOR records which allergy is anaphylactic, on the Enter
// Changes form and in the queue editor, and Generate keeps it, so the alert names that allergy.
//
// Before B31d: the form had one on/off switch; the queue editor offered a per-allergen picker but saveChangeEdit never
// stored it; an intake reached the registry with no anaphTags, so getAnaphDisplayAllergens treated every No-tag as
// anaphylactic. A peanut intake with an ordinary No Dairy restriction printed "ANAPHYLACTIC ALERT — (No Dairy)".
//
// The safe fallback stays: no allergy chosen means every allergy ticked counts (getAnaphDisplayAllergens). An update
// that chooses none keeps what the resident already has; only the toggle, its question or the list removes it.
//
// Authored to fail on main 52dde43.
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

function transitionSandbox() {
  const sb = {
    console, TAG_LABELS_MAP: { noPeanuts: 'No Peanuts', noDairy: 'No Dairy', noTreeNuts: 'No Tree Nuts', halal: 'Halal' },
    doorIsAnaphAllergenTag: l => /^No /.test(l),
    ROUTING_TAGS: new Set(['Halal']), ALLERGEN_TAGS: new Set(['No Peanuts', 'No Dairy']), ACCOMMODATION_TAGS: new Set([]),
    filterServiceNote: () => '', dedupeServiceNote: (a, b) => b, doorApplyDocTags: () => {}, doorApplyBreakfastNote: () => {},
    pushResidentHistory: () => {}, clearResidentHistory: () => {}, getOperatorName: () => 'test'
  };
  vm.createContext(sb);
  vm.runInContext(fnBlock('doorQueuedAnaphTags') + '\n' + fnBlock('doorRegistryQueueTransition') + ';this.run = doorRegistryQueueTransition; this.q = doorQueuedAnaphTags;', sb);
  return sb;
}
const out = (sb, expr) => JSON.parse(vm.runInContext('JSON.stringify(' + expr + ')', sb));

test('1. an anaphylactic intake keeps the allergy chosen', () => {
  const sb = transitionSandbox();
  vm.runInContext(`this.list = []; this.rooms = [];
    run(list, rooms, [{ room: 'T201', type: 'intake', tags: { noPeanuts: true, noDairy: true }, route: 'Anaphylactic Alternative', isAnaph: true, anaphTags: ['noPeanuts'] }], []);`, sb);
  assert.deepEqual(out(sb, 'list[0].anaphTags'), ['noPeanuts']);
  assert.deepEqual(out(sb, 'rooms'), ['T201']);
});

test('2. an intake with no allergy chosen keeps the safe fallback (empty: every allergy counts)', () => {
  const sb = transitionSandbox();
  vm.runInContext(`this.list = []; run(list, [], [{ room: 'T202', type: 'intake', tags: { noPeanuts: true }, isAnaph: true }], []);`, sb);
  assert.deepEqual(out(sb, 'list[0].anaphTags || []'), []);
});

test('3. an update that chooses an allergy replaces it; one that chooses none keeps what the resident has', () => {
  let sb = transitionSandbox();
  vm.runInContext(`this.list = [{ room: 'T203', tags: ['No Peanuts','No Dairy'], isAnaph: true, anaphTags: ['noDairy'] }];
    run(list, ['T203'], [{ room: 'T203', type: 'update', tags: { noPeanuts: true, noDairy: true }, isAnaph: true, anaphTags: ['noPeanuts'] }], []);`, sb);
  assert.deepEqual(out(sb, 'list[0].anaphTags'), ['noPeanuts']);
  for (const anaphTags of ['undefined', '[]']) {
    sb = transitionSandbox();
    vm.runInContext(`this.list = [{ room: 'T204', tags: ['No Peanuts'], isAnaph: true, anaphTags: ['noPeanuts'] }];
      run(list, ['T204'], [{ room: 'T204', type: 'update', tags: { noPeanuts: true }, isAnaph: true, anaphTags: ${anaphTags} }], []);`, sb);
    assert.deepEqual(out(sb, 'list[0].anaphTags'), ['noPeanuts'], 'kept while still ticked, anaphTags ' + anaphTags);
  }
  // Review folds: an old anaphylactic allergy no longer ticked, nothing chosen -> it is kept (and asked about), and
  // every allergy now ticked is added. Never narrower than before (the T9 case: peanuts stay).
  sb = transitionSandbox();
  vm.runInContext(`this.list = [{ room: 'T206', tags: ['No Peanuts'], isAnaph: true, anaphTags: ['noPeanuts'] }];
    run(list, ['T206'], [{ room: 'T206', type: 'update', tags: { noTreeNuts: true }, isAnaph: true, anaphTags: [] }], []);`, sb);
  assert.deepEqual(out(sb, 'list[0].anaphTags').sort(), ['noPeanuts', 'noTreeNuts'], 'tree nuts covered and peanuts kept');
  sb = transitionSandbox();
  vm.runInContext(`this.list = [{ room: 'T209', tags: ['No Peanuts', 'No Dairy'], isAnaph: true, anaphTags: ['noPeanuts'] }];
    run(list, ['T209'], [{ room: 'T209', type: 'update', tags: { noDairy: true }, isAnaph: false }], []);`, sb);
  assert.ok(out(sb, 'list[0].anaphTags').includes('noPeanuts'), 'an import-style update never drops peanuts silently');
});

test('4. the queue editor stores the allergy it offers', () => {
  const s = fnBlock('saveChangeEdit');
  const q = s.indexOf('c.isAnaph = isAnaph;');
  assert.ok(q > 0);
  assert.match(s.slice(q, q + 300), /c\.anaphTags = isAnaph \? getAnaphTagsFromEditor\(\)\.filter\(k => tags\[k\]\) : \[\]/);
});

function formSandbox(checked, picked, anaph = true) {
  const toasts = [];
  const el = { value: '', style: {}, focus() {}, classList: { toggle() {} } };
  const fields = { 'room-number': { ...el, value: 'T205' }, 'change-type': { ...el, value: 'intake' }, 'change-notes': { ...el } };
  const picks = picked.map(k => ({ dataset: { key: k } }));
  const sb = {
    console, REGISTRY_MAP: {}, changesQueue: [], checkedBoxes: checked, anaphActive: anaph, moderateActive: false,
    TAG_LABELS_MAP: { noPeanuts: 'No Peanuts', noDairy: 'No Dairy', halal: 'Halal' },
    doorIsAnaphAllergenTag: l => /^No /.test(l),
    document: { getElementById: id => fields[id] || { ...el }, querySelectorAll: sel => (sel === '.anaph-pick-tag:checked' ? picks : []) },
    setTimeout: () => {}, showToast: m => toasts.push(m),
    getTagLabels: () => [], routeResident: () => 'Anaphylactic Alternative', doorTodayMealFlags: () => ({}),
    doorIsAnaphResident: () => false, doorRetireLearnedRooms: () => {}, renderQueue: () => {}, clearForm: () => {}, updateBadge: () => {}
  };
  vm.createContext(sb);
  vm.runInContext(fnBlock('addChange') + ';this.run = addChange;', sb);
  return sb;
}

test('5. the Enter Changes form records the allergy chosen, only from the allergies ticked', async () => {
  let sb = formSandbox({ noPeanuts: true, noDairy: true }, ['noPeanuts', 'halal']);
  await sb.run();
  assert.deepEqual(out(sb, 'changesQueue[0].anaphTags'), ['noPeanuts']);
  sb = formSandbox({ noPeanuts: true }, ['noPeanuts'], false);
  await sb.run();
  assert.deepEqual(out(sb, 'changesQueue[0].anaphTags'), [], 'not anaphylactic: none');
});

test('6. the form shows the choice beside the switch, as real checkboxes, with the fallback said plainly', () => {
  assert.match(html, /id="anaph-pick"/);
  const r = fnBlock('doorRenderAnaphPick');
  assert.match(r, /type="checkbox"/);
  assert.match(r, /anaph-pick-tag/);
  assert.match(html, /None chosen: DOOR treats every allergy ticked above as anaphylactic/);
  for (const fn of ['toggleAnaph', 'toggleCb', 'clearForm']) assert.match(fnBlock(fn), /doorRenderAnaphPick/, fn + ' redraws the choice');
});

// Review fold (2026-12-15)
test('7. the question Generate asks first reads the allergy just chosen, as Generate will store it', () => {
  const q = fnBlock('doorAnaphRoomsNamingNoAllergen');
  assert.match(q, /doorQueuedAnaphTags\(c, r\)/);
  const sb = transitionSandbox();
  // peanuts unticked, tree nuts ticked and chosen: Generate keeps tree nuts, and the question must see tree nuts
  assert.deepEqual(JSON.parse(vm.runInContext(`JSON.stringify(q({ type: 'update', tags: { noTreeNuts: true }, isAnaph: true, anaphTags: ['noTreeNuts'] }, { anaphTags: ['noPeanuts'] }))`, sb)), ['noTreeNuts']);
  assert.deepEqual(JSON.parse(vm.runInContext(`JSON.stringify(q({ type: 'intake', tags: { noPeanuts: true }, isAnaph: true, anaphTags: ['noPeanuts', 'noDairy'] }, null))`, sb)), ['noPeanuts'], 'only allergies ticked');
});

test('8. the form says what an unticked allergy means', () => {
  assert.match(html, /Tick each allergy that is anaphylactic \(epi-pen\)/);
  assert.match(html, /still kept out of meals as an ordinary allergy, not in red/);
});

test('9. the question still asks when an old anaphylactic allergy is no longer ticked (T9)', () => {
  const sb = transitionSandbox();
  const got = JSON.parse(vm.runInContext(`JSON.stringify(q({ type: 'update', tags: { noDairy: true }, isAnaph: false }, { anaphTags: ['noPeanuts'] }))`, sb));
  assert.ok(got.includes('noPeanuts'), 'kept, so doorAnaphRoomsNamingNoAllergen sees peanuts missing from the restriction and asks');
});

function questionSandbox() {
  const sb = {
    console, TAG_LABELS_MAP: { noPeanuts: 'No Peanuts', noDairy: 'No Dairy', noTreeNuts: 'No Tree Nuts' },
    doorIsAnaphAllergenTag: l => /^No /.test(l)
  };
  vm.createContext(sb);
  vm.runInContext(fnBlock('doorQueuedAnaphTags') + '\n' + fnBlock('doorAnaphRoomsNamingNoAllergen') + ';this.ask = doorAnaphRoomsNamingNoAllergen;', sb);
  return sb;
}

test('10. Generate asks about T9 (peanuts dropped, nothing chosen) and names peanuts; not about an explicit new choice', () => {
  let sb = questionSandbox();
  const t9 = JSON.parse(vm.runInContext(`JSON.stringify(ask([{ room: 'T209', isAnaph: true, tags: ['No Peanuts','No Dairy'], anaphTags: ['noPeanuts'] }], ['T209'],
    [{ room: 'T209', type: 'update', tags: { noDairy: true }, isAnaph: true }]))`, sb));
  assert.equal(t9.length, 1, 'asked');
  assert.deepEqual(t9[0].anaphFor, ['No Peanuts']);
  sb = questionSandbox();
  const chose = JSON.parse(vm.runInContext(`JSON.stringify(ask([{ room: 'T202', isAnaph: true, tags: ['No Peanuts'], anaphTags: ['noPeanuts'] }], ['T202'],
    [{ room: 'T202', type: 'update', tags: { noTreeNuts: true }, isAnaph: true, anaphTags: ['noTreeNuts'] }]))`, sb));
  assert.equal(chose.length, 0, 'an explicit new choice is the supervisor answer');
});
