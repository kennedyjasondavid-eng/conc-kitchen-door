// B31e (HOUSE service workplan, relief walk 2026-12-15): DOOR's Review screen previews the plates the lunch sheet
// will use, with every queued change applied the way Generate applies it.
//
// Before B31e the Routing Preview took today's plates and added +1 for an intake's entry-time route and -1 for a
// discharge, onto plates that exist today. An update or a switch moved nobody, and a plate the changes open (a new
// No Beef or anaphylactic plate) never showed. The walk saw the table say "Anaphylactic Alternative" while the
// preview said "Halal 1", and an intake "-> Halal" with no Halal row at all. The plating sheet itself was right.
//
// Now the preview, the table's lunch column and the resident count all read one projection,
// doorProjectRegistryQueue (the same one the plating readiness check already used), seated by computePlatingData.
//
// Authored to fail on main b7f89e5.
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

// A plating engine stand-in: seats whatever list it is given (a room tagged noBeef on Vegan, an anaphylactic room on
// the Anaphylactic Alternative, everyone else Regular) and records what it was asked.
function sandbox() {
  const sb = {
    console, calls: [],
    REGISTRY_LIST: [{ room: 'T202', tags: [] }, { room: 'T203', tags: [] }],
    MEAL_DATA: { week: 1, day: 'MONDAY', lunch: { name: 'Test lunch' } },
    getAltMeal: (t) => 'plate ' + t,
    getAnaphConflictRooms: () => new Set(),
    computeSections: () => [],
  };
  sb.computePlatingData = (period, week, day, registry, rooms) => {
    const reg = registry || sb.REGISTRY_LIST;
    sb.calls.push({ period, n: reg.length, rooms: rooms || null });
    const conflictRooms = new Set(reg.filter(r => (rooms || []).includes(r.room)).map(r => r.room));
    const rest = reg.filter(r => !conflictRooms.has(r.room));
    const veg = rest.filter(r => (r.tags || []).includes('No Beef'));
    const reg2 = rest.filter(r => !veg.includes(r));
    const sections = [];
    if (veg.length) sections.push({ rule: { label: 'Vegan / Vegetarian', key: 'vegan', altType: 'veg' }, residents: veg });
    sections.push({ rule: { label: 'Regular', key: 'regular', altType: 'main' }, residents: reg2 });
    return { conflictRooms, sections, ctx: {} };
  };
  vm.createContext(sb);
  vm.runInContext(fnBlock('computeBaseSections') + '\n' + fnBlock('doorReviewLunchPreview') + ';this.base = computeBaseSections; this.preview = doorReviewLunchPreview;', sb);
  return sb;
}
const out = (sb, expr) => JSON.parse(vm.runInContext('JSON.stringify(' + expr + ')', sb));

test('1. with no list given, today\'s plates read today\'s list, as before', () => {
  const sb = sandbox();
  const s = out(sb, 'base()');
  assert.deepEqual(s.map(x => [x.name, x.count]), [['Regular', 2]]);
  assert.equal(sb.calls[0].n, 2);
});

test('2. the projected list is seated the way the sheet seats it: an update moves, a new plate shows', () => {
  const sb = sandbox();
  const p = out(sb, `preview({ residents: [{ room: 'T201', tags: ['Halal'] }, { room: 'T202', tags: ['No Beef'] }, { room: 'T203', tags: ['No Soy'], isAnaph: true }], anaphRooms: ['T203'] })`);
  assert.deepEqual(p.sections.map(x => [x.name, x.count]), [['Anaphylactic Alternative', 1], ['Vegan / Vegetarian', 1], ['Regular', 1]]);
  assert.equal(p.roomPlate.t202, 'Vegan / Vegetarian');
  assert.equal(p.roomPlate.t203, 'Anaphylactic Alternative');
  assert.equal(p.roomPlate.t201, 'Regular');
  assert.equal(p.total, 3);
  assert.equal(JSON.stringify(sb.calls.at(-1).rooms), '["T203"]', 'the projected anaphylactic list is what the engine reads');
});

test('3. a projection that cannot run says so (null), so Review keeps its old adding-up rather than a guess', () => {
  const sb = sandbox();
  assert.equal(out(sb, 'preview(null)'), null);
  assert.equal(out(sb, 'preview({})'), null);
});

const review = fnBlock('buildReview');

test('4. Review reads one projection for the count, the plates and the table', () => {
  assert.match(review, /projectedForReview = doorProjectRegistryQueue\(changesQueue\)/);
  assert.match(review, /doorPlatingReadiness\(doorRotationServices\(\), projectedForReview\)/);
  assert.match(review, /typeof doorReviewLunchPreview === 'function' \? doorReviewLunchPreview\(projectedForReview\) : null/);
  assert.match(review, /projectedForReview\.residents\.length/, 'the resident count');
  assert.match(review, /doorReviewLunchCell\(c, lunchPreview\)/, 'the table lunch column');
  assert.match(review, /lunchPreview \? lunchPreview\.total : net/, 'the preview badge');
});

test('5. the preview draws the projected plates, and shows a plate the changes empty as 0', () => {
  const i = review.indexOf("document.getElementById('preview-sections')");
  assert.ok(i > 0);
  const before = review.slice(review.indexOf('// Preview sections'), i);
  assert.match(before, /lunchPreview\.sections\.map/);
  assert.match(before, /count: 0, d: -s\.count/);
  assert.match(review.slice(i, i + 1200), /previewSections\.map/);
  assert.doesNotMatch(review.slice(i, i + 1200), /NEW<\/span>/, 'an update is not new: the change reads +N');
});

// Review fold (2026-12-15)
test('6. a switch names the room the resident moves to and its plate, not the plate left behind', () => {
  const sb = { console };
  vm.createContext(sb);
  vm.runInContext(fnBlock('doorReviewLunchCell') + ';this.cell = doorReviewLunchCell;', sb);
  const preview = { roomPlate: { t201: 'Regular', t202: 'Vegan / Vegetarian' } };
  sb.preview = preview;
  // a two-way swap: each row names its own destination
  assert.equal(vm.runInContext(`cell({ type: 'switch', room: 'T201', route: '→ T202' }, preview)`, sb), '→ T202 · Vegan / Vegetarian');
  assert.equal(vm.runInContext(`cell({ type: 'switch', room: 'T202', route: '→ T201' }, preview)`, sb), '→ T201 · Regular');
  assert.equal(vm.runInContext(`cell({ type: 'switch', room: 'T201', route: '→ T299' }, preview)`, sb), '→ T299', 'an empty destination still names it');
  assert.equal(vm.runInContext(`cell({ type: 'update', room: 'T202', route: 'Halal' }, preview)`, sb), '→ Vegan / Vegetarian');
  assert.equal(vm.runInContext(`cell({ type: 'intake', room: 'T205', route: 'Halal' }, null)`, sb), '→ Halal', 'no preview: the route as entered');
});

test('7. a projection that throws leaves Review drawn, and the preview says it could not work it out', () => {
  assert.match(review, /try \{ projectedForReview = doorProjectRegistryQueue\(changesQueue\); \} catch \(e\) \{ reviewProjectionFailed = true;/);
  assert.match(review, /couldn’t work out the plates with today’s changes applied/);
});
