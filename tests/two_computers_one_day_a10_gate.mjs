// A10 (HOUSE walkthrough fix plan §3 A10, friction log 107; 2026-11-28): two computers saving the same menu day.
//
// Ana and Ben each had DOOR open. Ana replaced Rice with Corn on the Cob on Wk1 SAT dinner and saved; it reached the
// kitchen. Ben, whose view was older, changed the main and saved. The kitchen copy read "Chicken Tacos, Rice, Sauteed
// Cabbage": Ana's change was gone and nobody was told. Menu days merge newest-edit-wins per day, so the later save
// replaced the whole day.
//
// Now each computer remembers the copy of a day it started from (its base, never sent). When the kitchen copy and this
// computer's copy both changed since then, they are merged meal by meal and box by box: different meals or boxes keep
// both; the same box keeps the kitchen copy and holds this computer's change, not sent, until someone chooses.
//
// Two stand-in computers share one kitchen menu_overlay.json, each running index.html's real save, merge and
// resolution code in its own vm sandbox. Red on main (aa06064).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

function fnBlock(name) {
  const m = html.match(new RegExp('\\n(async )?function ' + name + '\\('));
  if (!m) return '';
  const start = m.index + 1;
  let depth = 0, i = html.indexOf('{', start);
  for (; i < html.length; i++) {
    if (html[i] === '{') depth++;
    else if (html[i] === '}') { depth--; if (depth === 0) { i++; break; } }
  }
  return html.slice(start, i) + '\n';
}
const constLine = (name) => { const m = html.match(new RegExp('\\nconst ' + name + ' = [\\s\\S]*?;\\n')); return m ? m[0] : ''; };
const coreSrc = () => {
  const s = html.indexOf('/* DOOR_TESTABLE_CORE_START publish-validation */');
  const e = html.indexOf('/* DOOR_TESTABLE_CORE_END publish-validation */');
  return html.slice(s, e);
};

const kitchen = { overlay: null };
function computer(name, clock) {
  const store = new Map();
  const localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  };
  class D extends Date { static now() { return clock.t; } }
  const said = [];
  const c = {
    Array, JSON, Object, Number, String, Set, Map, Math, isFinite, console, Date: D, localStorage,
    escapeHtml: (s) => String(s), _escJsAttrCall: (f, a) => f + '(' + a.map(x => JSON.stringify(x)).join(',') + ')',
    doorSetItemSafe: (k, v) => { localStorage.setItem(k, v); return true; },
    getOperatorName: () => name,
    showToast: (m) => said.push(m), updateSyncBar: (m) => said.push(m),
    PublishAuth: { sidePublish() {} },
    document: { getElementById: () => null },
  };
  vm.createContext(c);
  const src = [
    coreSrc(),
    constLine('DOOR_WORD_SLOT_IDS'), constLine('DOOR_WORD_SEP_RE'), constLine('DOOR_LINE_SIDE_IDS'),
    html.match(/\nconst DOOR_LINE_WORD_IDS = \{[\s\S]*?\n\};/)[0],
    html.match(/\nconst DOOR_SLOT_KITCHEN_LABEL = \{[\s\S]*?\n\};/)[0],
    '\nfunction _slotText(s) { return s ? (s.displayText || s.recipeName || s.manual || \'\') : \'\'; }\n',
    'function flagsToMenuAllergens(f) { return Object.keys(f || {}).filter(k => f[k]).sort().join(","); }\n',
    ...['doorWordPieces', 'doorFindDishRun', 'doorKeepLineWords', 'doorKeptLineWords', 'doorLineWordMap',
      'loadMenuBaseOverlay', 'saveMenuBaseOverlay',
      'doorLoadDayBases', 'doorLoadHeldDays', 'doorSaveHeldDays', 'doorSaveDayBases', 'doorRebaseAfterPublish', 'doorBaseMenuDay',
      'doorRecordDayBases', 'doorMergeOverlayWithKitchen',
      'doorDayName', 'doorClock', 'doorWhoChanged', 'doorSayTwoComputers', 'renderHeldDaysBanner',
      'doorResolveHeldDay'].map(fnBlock),
    constLine('DOOR_DAY_BASES_KEY'), constLine('DOOR_DAY_HELD_KEY'),
  ].join('\n');
  vm.runInContext(src, c, { timeout: 2000 });
  const merge = (local, cloud, opts) => (typeof c.doorMergeOverlayWithKitchen === 'function'
    ? c.doorMergeOverlayWithKitchen(local, cloud, opts) : c.doorMergeMenuOverlayWithCloud(local, cloud));
  const pc = {
    name, c, said, store,
    overlay: () => JSON.parse(JSON.stringify(c.loadMenuBaseOverlay())),
    // a save from any writer: change the day, then the one overlay writer
    save(week, day, change) {
      const next = pc.overlay();
      next[week] = next[week] || {};
      next[week][day] = next[week][day] || {};
      change(next[week][day]);
      c.saveMenuBaseOverlay(next);
    },
    // the publisher: merge with the kitchen copy at its revision (bases kept until it lands), send, then acknowledge
    // the publisher as doorPublishCapture and doorPublishAcknowledge run it: merge (bases kept), send, write the
    // receipt unless this computer changed meanwhile, then re-base the days sent
    publish(duringPublish) {
      const before = localStorage.getItem('concMenuBase');
      const r = merge(pc.overlay(), kitchen.overlay || {}, { keepBases: false });
      kitchen.overlay = JSON.parse(JSON.stringify(r.merged));
      if (duringPublish) duringPublish();
      if (localStorage.getItem('concMenuBase') === before) localStorage.setItem('concMenuBase', JSON.stringify(r.merged));
      if (typeof c.doorRebaseAfterPublish === 'function') c.doorRebaseAfterPublish(r.merged, r);
      return r;
    },
    sync() {
      const r = merge(pc.overlay(), kitchen.overlay || {});
      localStorage.setItem('concMenuBase', JSON.stringify(r.merged));
      return r;
    },
    held: () => (typeof c.doorLoadHeldDays === 'function' ? JSON.parse(JSON.stringify(c.doorLoadHeldDays())) : []),
  };
  return pc;
}

const slot = (t) => ({ recipeName: t });
const SAT = () => ({
  lunch: 'Chicken Wrap, Fries', lunch_slots: { main: slot('Chicken Wrap'), starch: slot('Fries') }, lunch_flags: { hasChicken: true, hasGluten: true },
  lunch_sides: 'Fries', lunch_mainItem: 'Chicken Wrap',
  dinner: 'Beef Tacos, Rice, Sauteed Cabbage', dinner_slots: { main: slot('Beef Tacos'), starch: slot('Rice'), vegside: slot('Sauteed Cabbage') },
  dinner_flags: { hasBeef: true, hasBrassicas: true }, dinner_sides: 'Rice, Sauteed Cabbage', dinner_mainItem: 'Beef Tacos', allergens_dinner: 'hasBeef,hasBrassicas',
});
// The kitchen and both computers start in step: Wk1 SAT and SUN as published at 1000.
function start() {
  const clock = { t: 2000 };
  const ana = computer('Ana', clock), ben = computer('Ben', clock);
  const meta = ana.c.doorNormalizeMenuOverlay({})._meta;
  kitchen.overlay = { _meta: Object.assign({}, meta, { dayEditedAt: { '1|SATURDAY': 1000, '1|SUNDAY': 1000 } }), '1': { SATURDAY: SAT(), SUNDAY: { lunch: 'Soup, Bun' } } };
  ana.sync(); ben.sync();
  return { clock, ana, ben };
}
const anaCorn = (d) => {
  d.dinner_slots.starch = slot('Corn on the Cob');
  d.dinner = 'Beef Tacos, Corn on the Cob, Sauteed Cabbage';
  d.dinner_sides = 'Corn on the Cob, Sauteed Cabbage';
  d.dinner_flags = Object.assign({}, d.dinner_flags, { hasCorn: true });
};
const benChicken = (d) => {
  d.dinner_slots.main = slot('Chicken Tacos');
  d.dinner = 'Chicken Tacos, Rice, Sauteed Cabbage';
  d.dinner_mainItem = 'Chicken Tacos';
  d.dinner_flags = { hasChicken: true, hasBrassicas: true };
};

test('A10-1 Ana and Ben: both changes to Wk1 SAT dinner reach the kitchen, and Ben is told', () => {
  const { clock, ana, ben } = start();
  clock.t = 3000; ana.save('1', 'SATURDAY', anaCorn); ana.publish();
  clock.t = 4000; ben.save('1', 'SATURDAY', benChicken); const r = ben.publish();
  const d = kitchen.overlay['1'].SATURDAY;
  assert.equal(d.dinner, 'Chicken Tacos, Corn on the Cob, Sauteed Cabbage', 'the menu words carry both changes, each in place');
  assert.equal(d.dinner_slots.main.recipeName, 'Chicken Tacos');
  assert.equal(d.dinner_slots.starch.recipeName, 'Corn on the Cob', 'Ana’s starch is kept');
  assert.equal(d.dinner_mainItem, 'Chicken Tacos');
  assert.equal(d.dinner_sides, 'Corn on the Cob, Sauteed Cabbage');
  assert.deepEqual({ ...d.dinner_flags }, { hasChicken: true, hasBrassicas: true, hasCorn: true }, 'ticks: Ben took Beef off, Ana added Corn');
  assert.equal(d.allergens_dinner, 'hasBrassicas,hasChicken,hasCorn', 'the allergen line follows the merged ticks');
  assert.deepEqual([...r.keptBoth.map(x => x.by)], ['Ana']);
  assert.ok(ben.said.some(m => /Kept both changes to Wk1 Sat: yours and Ana/.test(m)), 'Ben is told: ' + ben.said.join(' | '));
  assert.equal(ben.held().length, 0, 'nothing held');
  // Ana takes Ben's merge at her next sync, and both computers are back in step
  ana.sync();
  assert.deepEqual(ana.overlay()['1'].SATURDAY, ben.overlay()['1'].SATURDAY);
  assert.ok(kitchen.overlay._meta.dayEditedAt['1|SATURDAY'] > 3000, 'the merge is the newest copy');
  assert.equal(kitchen.overlay._meta.dayEditedBy['1|SATURDAY'], 'Ben');
  ben.sync();
  assert.deepEqual({ ...ben.c.doorLoadDayBases() }, {}, 'in step again: no base left');
});

test('A10-2 a lunch and a dinner on the same day keep both', () => {
  const { clock, ana, ben } = start();
  clock.t = 3000;
  ana.save('1', 'SATURDAY', (d) => { d.lunch_slots.starch = slot('Salad'); d.lunch = 'Chicken Wrap, Salad'; d.lunch_sides = 'Salad'; });
  ana.publish();
  clock.t = 4000; ben.save('1', 'SATURDAY', benChicken); ben.publish();
  const d = kitchen.overlay['1'].SATURDAY;
  assert.equal(d.lunch, 'Chicken Wrap, Salad', 'Ana’s lunch is kept');
  assert.equal(d.dinner, 'Chicken Tacos, Rice, Sauteed Cabbage', 'Ben’s dinner is kept');
  assert.equal(ben.held().length, 0);
});

test('A10-3 the same box: the kitchen copy stays, Ben’s change is held and not sent, and he chooses', () => {
  for (const choice of ['mine', 'theirs']) {
    const { clock, ana, ben } = start();
    clock.t = 3000; ana.save('1', 'SATURDAY', anaCorn); ana.publish();
    clock.t = 4000;
    ben.save('1', 'SATURDAY', (d) => {
      benChicken(d);
      d.dinner_slots.starch = slot('Roast Potatoes'); d.dinner = 'Chicken Tacos, Roast Potatoes, Sauteed Cabbage'; d.dinner_sides = 'Roast Potatoes, Sauteed Cabbage';
      d.lunch_slots.starch = slot('Salad'); d.lunch = 'Chicken Wrap, Salad'; d.lunch_sides = 'Salad';
    });
    const r = ben.publish();
    assert.equal(r.held.length, 1, 'held, not merged');
    let d = kitchen.overlay['1'].SATURDAY;
    assert.equal(d.dinner, 'Beef Tacos, Corn on the Cob, Sauteed Cabbage', 'the kitchen keeps Ana’s dinner; Ben’s is not sent');
    const h = ben.held();
    assert.equal(h.length, 1);
    assert.equal(h[0].by, 'Ana');
    // 2026-12-07, two lists slice m: the starch box is labelled Side (was Side (starch)).
    assert.ok(h[0].items.some(x => x.meal === 'dinner' && x.what === 'Side' && x.mine === 'Roast Potatoes' && x.theirs === 'Corn on the Cob'), JSON.stringify(h[0].items));
    assert.ok(ben.said.some(m => /Wk1 Sat has changes from two computers/.test(m)), 'Ben is told: ' + ben.said.join(' | '));
    // a second publish before he chooses still sends nothing of his for that day, and holds it once
    ben.publish();
    assert.equal(kitchen.overlay['1'].SATURDAY.dinner, 'Beef Tacos, Corn on the Cob, Sauteed Cabbage');
    assert.equal(ben.held().length, 1, 'held once');
    clock.t = 5000;
    ben.c.doorResolveHeldDay(h[0].id, choice);
    assert.equal(ben.held().length, 0);
    ben.publish();
    d = kitchen.overlay['1'].SATURDAY;
    assert.equal(d.lunch, 'Chicken Wrap, Salad', choice + ': Ben’s lunch, which only he changed, is kept either way');
    assert.equal(d.dinner, choice === 'mine' ? 'Chicken Tacos, Roast Potatoes, Sauteed Cabbage' : 'Beef Tacos, Corn on the Cob, Sauteed Cabbage', choice);
  }
});

test('A10-4 a Rex import on one computer and a meal-view save on the other, one day: caught, both kept', () => {
  const { clock, ana, ben } = start();
  clock.t = 3000;
  // the week sheet rewrites the whole day through the same writer
  ana.save('1', 'SATURDAY', (d) => {
    d.lunch = 'Fish Sandwich, Fries'; d.lunch_slots = { main: slot('Fish Sandwich'), starch: slot('Fries') }; d.lunch_flags = { hasFish: true, hasGluten: true }; d.lunch_mainItem = 'Fish Sandwich';
  });
  ana.publish();
  clock.t = 4000; ben.save('1', 'SATURDAY', benChicken); ben.publish();
  const d = kitchen.overlay['1'].SATURDAY;
  assert.equal(d.lunch, 'Fish Sandwich, Fries');
  assert.equal(d.dinner, 'Chicken Tacos, Rice, Sauteed Cabbage');
});

test('A10-5 different days merge as today, with no question and no notice', () => {
  const { clock, ana, ben } = start();
  clock.t = 3000; ana.save('1', 'SATURDAY', anaCorn); ana.publish();
  clock.t = 4000; ben.save('1', 'SUNDAY', (d) => { d.lunch = 'Soup, Roll'; }); const r = ben.publish();
  assert.equal(kitchen.overlay['1'].SATURDAY.dinner, 'Beef Tacos, Corn on the Cob, Sauteed Cabbage');
  assert.equal(kitchen.overlay['1'].SUNDAY.lunch, 'Soup, Roll');
  assert.equal((r.keptBoth || []).length, 0);
  assert.equal(ben.held().length, 0);
  assert.equal(ben.said.length, 0, 'nothing said');
});

test('A10-6 a save made offline meets the same check when it syncs and sends', () => {
  const { clock, ana, ben } = start();
  clock.t = 3000; ben.save('1', 'SATURDAY', benChicken);   // offline: nothing sent
  clock.t = 4000; ana.save('1', 'SATURDAY', anaCorn); ana.publish();   // Ana's reaches the kitchen first, newer
  clock.t = 5000; ben.sync(); ben.publish();   // Ben is back online
  const d = kitchen.overlay['1'].SATURDAY;
  assert.equal(d.dinner, 'Chicken Tacos, Corn on the Cob, Sauteed Cabbage', 'neither change lost: ' + d.dinner);
});

test('A10-7 the bases never leave the computer; the kitchen file names who edited a day', () => {
  const { clock, ana, ben } = start();
  clock.t = 3000; ana.save('1', 'SATURDAY', anaCorn);
  assert.ok(ana.store.has('concMenuDayBases'), 'Ana remembers what she started from');
  ana.publish();
  const sent = JSON.stringify(kitchen.overlay);
  assert.ok(!/concMenuDayBases|"copy"/.test(sent), 'no base in the kitchen file');
  assert.equal(kitchen.overlay._meta.dayEditedBy['1|SATURDAY'], 'Ana');
  assert.ok(/doorMergeOverlayWithKitchen\(local\('concMenuBase',\{\}\),cloud\['menu_overlay\.json'\],\{keepBases:false\}\)/.test(html), 'the publisher merges through the A10 merge, keeping the bases until the commit lands');
  assert.ok(/overlay:overlayMerge\.merged,/.test(html) && /doorRebaseAfterPublish\(inputs\.overlay, inputs\.overlayMerge\)/.test(html), 'the acknowledge step re-bases the days it sent');
  assert.ok(/const mergeResult = doorMergeOverlayWithKitchen\(local, d\);/.test(html), 'the sync merges through it');
  assert.ok(/doorMergeOverlayWithKitchen\(local, remote\)/.test(html), 'the boot sync merges through it');
  assert.ok(/id="mc-two-computers-banner"/.test(html) && /renderHeldDaysBanner\(\);\n  renderUnmappedAllergenBanner/.test(html), 'the Menu page shows held days');
});

test('A10-8 (review P1-1) one computer saving the same day twice, with a publish between, sends both saves', () => {
  const { clock, ana } = start();
  clock.t = 3000; ana.save('1', 'SATURDAY', anaCorn); ana.publish();
  clock.t = 4000;
  ana.save('1', 'SATURDAY', (d) => { d.dinner_slots.starch = slot('Peas'); d.dinner = 'Beef Tacos, Peas, Sauteed Cabbage'; d.dinner_sides = 'Peas, Sauteed Cabbage'; });
  const r = ana.publish();
  assert.equal(kitchen.overlay['1'].SATURDAY.dinner, 'Beef Tacos, Peas, Sauteed Cabbage');
  assert.equal(ana.held().length, 0, 'nothing held');
  assert.equal((r.keptBoth || []).length, 0, 'no two-computer notice for her own change');
  assert.equal(ana.said.length, 0, ana.said.join(' | '));
});

test('A10-9 (review P1-2) a tick another computer put back after this one took it off is kept', () => {
  const { clock, ana, ben } = start();
  clock.t = 3000; ben.save('1', 'SATURDAY', (d) => { d.dinner_flags = { hasBeef: true }; }); ben.publish();
  clock.t = 4000; ana.sync();
  ana.save('1', 'SATURDAY', (d) => { d.dinner_flags = { hasBeef: true, hasBrassicas: true }; d.lunch = 'Chicken Wrap, Fries, Pickle'; });
  ana.publish();
  clock.t = 5000; ben.save('1', 'SATURDAY', (d) => { d.lunch_slots.starch = slot('Salad'); d.lunch_sides = 'Salad'; }); ben.publish();
  const d = kitchen.overlay['1'].SATURDAY;
  assert.equal(d.dinner_flags.hasBrassicas, true, 'Ana put Brassicas back after Ben took it off: it stays');
});

test('A10-10 (review P2-2) a computer whose change the kitchen already holds takes the kitchen copy, with nothing said', () => {
  const { clock, ana, ben } = start();
  clock.t = 3000; ana.save('1', 'SATURDAY', anaCorn); ana.publish();
  clock.t = 4000; ben.save('1', 'SATURDAY', benChicken); ben.publish();
  const stamp = kitchen.overlay._meta.dayEditedAt['1|SATURDAY'];
  clock.t = 5000; ana.sync();
  assert.equal(ana.said.length, 0, 'Ana is not told about a merge she did not make: ' + ana.said.join(' | '));
  assert.equal(ana.overlay()._meta.dayEditedAt['1|SATURDAY'], stamp, 'the stamp is not moved');
  ana.publish();
  assert.equal(kitchen.overlay._meta.dayEditedBy['1|SATURDAY'], 'Ben', 'Ben is still named');
});

test('A10-11 (review P2-1) a day not yet in the overlay starts from the base menu day, so different boxes keep both', () => {
  const clock = { t: 2000 };
  const ana = computer('Ana', clock), ben = computer('Ben', clock);
  const meta = ana.c.doorNormalizeMenuOverlay({})._meta;
  kitchen.overlay = { _meta: Object.assign({}, meta) };
  for (const pc of [ana, ben]) { pc.store.set('concUploadedMenu', JSON.stringify({ '1': { SATURDAY: SAT() } })); pc.sync(); }
  const fresh = (change) => (d) => { Object.assign(d, SAT()); change(d); };
  clock.t = 3000; ana.save('1', 'SATURDAY', fresh(anaCorn)); ana.publish();
  clock.t = 4000; ben.save('1', 'SATURDAY', fresh(benChicken)); ben.publish();
  assert.equal(kitchen.overlay['1'].SATURDAY.dinner, 'Chicken Tacos, Corn on the Cob, Sauteed Cabbage');
  assert.equal(ben.held().length, 0);
});

test('A10-12 a publish that does not write its receipt (an edit made meanwhile) keeps the held change for the next merge', () => {
  const { clock, ana, ben } = start();
  clock.t = 3000; ana.save('1', 'SATURDAY', anaCorn); ana.publish();
  clock.t = 4000;
  ben.save('1', 'SATURDAY', (d) => { d.dinner_slots.starch = slot('Roast Potatoes'); d.dinner = 'Beef Tacos, Roast Potatoes, Sauteed Cabbage'; d.dinner_sides = 'Roast Potatoes, Sauteed Cabbage'; });
  ben.publish(() => ben.save('1', 'SUNDAY', (d) => { d.lunch = 'Soup, Roll'; }));
  assert.equal(kitchen.overlay['1'].SATURDAY.dinner, 'Beef Tacos, Corn on the Cob, Sauteed Cabbage');
  ben.publish();
  assert.equal(kitchen.overlay['1'].SATURDAY.dinner, 'Beef Tacos, Corn on the Cob, Sauteed Cabbage', 'still not sent');
  assert.equal(kitchen.overlay['1'].SUNDAY.lunch, 'Soup, Roll');
  assert.equal(ben.held().length, 1, 'held once');
});
