// tests/c1_daily_update_words_gate.mjs — the daily update's words and polish (C1, 2026-11-29).
// HOUSE walkthrough fix plan §5 C1 (conc-kitchen-house docs/HOUSE_WALKTHROUGH_FIX_PLAN_2026-11-28.md; friction log 95–97,
// with 5 and 35):
//   1. in Needs Review, picking what the words mean answers the item at once (one action, not four), on the queued
//      change as A0 rules; Undo puts it back with the import's own words
//   2. a second tag for an answered item gives both tags; one Undo takes both off
//   3. "Keep as a service note" and "Not applicable" answer at once too; the row offers them without + Add / Done
//   4. the import no longer says "won't block you"; one continue button names what comes next
//   5. a room listed twice in the same words is one row, not a question; rows that differ are still asked about
//   6. the Review queue never says "Auto" for a change whose meal list says anaphylactic
//   7. a Menu Config card names three or fewer allergens; the soft badge says set or not named
//   8. the Active swaps banner shows Revert first, the two buttons the same weight
// Every room here is invented (39xx). Authored to fail on main fd2472f.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { learnedAnswersSrc, learnedAnswersStubs } from './helpers/learned_answers_src.mjs';

const html = fs.readFileSync(process.env.C1_HTML || new URL('../index.html', import.meta.url), 'utf8');
function between(a, b) { const s = html.indexOf(a); assert.ok(s >= 0, 'missing ' + a); const e = html.indexOf(b, s); assert.ok(e > s, 'missing ' + b); return html.slice(s, e); }
function fn(name) { return between('function ' + name + '(', '\n}\n') + '\n}\n'; }
function afn(name) { return between('async function ' + name + '(', '\n}\n') + '\n}\n'; }
const flush = () => new Promise((r) => setImmediate(r));
function bracedConst(name) {
  const start = html.indexOf('const ' + name + ' =');
  assert.ok(start >= 0, 'missing ' + name);
  let depth = 0, i = html.indexOf('{', start);
  for (; i < html.length; i++) { if (html[i] === '{') depth++; else if (html[i] === '}') { depth--; if (depth === 0) break; } }
  return html.slice(start, html.indexOf(';', i) + 1);
}
const out = (v) => JSON.parse(JSON.stringify(v));
const TAGSETS = () => between('const ROUTING_TAGS = new Set([', '\nfunction migrateResidentTiers(');

function reviewBox({ registry = [], queue = [], nrItems = [] } = {}) {
  const store = { concUnresolvedNR: JSON.stringify(nrItems), concNRResolutions: '{}', concLearnedNR: '{}' };
  const REGISTRY_LIST = registry.map((r) => out(r)), REGISTRY_MAP = {};
  REGISTRY_LIST.forEach((r) => { REGISTRY_MAP[r.room.toLowerCase()] = r; });
  const els = {};
  const box = { console, REGISTRY_LIST, REGISTRY_MAP, anaphRooms: [], changesQueue: out(queue), RECENT_LOG: [],
    localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } },
    document: { getElementById: (id) => els[id] || null, querySelectorAll: () => [] },
    showToast(m) { box.__toasts.push(m); }, buildReview() {}, saveRecentLog() {}, renderRecentLog() {}, renderQueue() {},
    PublishAuth: { sidePublish: async (p, c) => { box.__sent.push(p); } }, doorApplyDocTags() {}, doorTodayMealFlags: () => ({}),
    __toasts: [], __sent: [],
    routeResident: (tags) => (tags.halal ? 'Halal' : tags.noSpicy ? 'Bland / No Spicy' : 'Regular'),
  };
  vm.createContext(box);
  const src = [bracedConst('TAG_LABELS_MAP'), TAGSETS(), fn('importTagLabels'), between('const SYSTEM_NOTE_PATTERNS = [', '\nfunction isSystemNote('),
    fn('isSystemNote'), fn('filterServiceNote'), fn('dedupeServiceNote'), fn('nrGetAction'), fn('nrGetTag'),
    // Re-pinned 2026-12-07 (import answers R1 to R3): the answer functions are async (a tag answer asks which words it
    // means; the stubs tick every word) and write the store through the learned-answers core.
    between('function doorNrQueuedChange(', '\nasync function nrDoneReview('), learnedAnswersSrc(html), learnedAnswersStubs, afn('nrDoneReview'), fn('nrUndoReview'),
    afn('nrQuickAnswer'), fn('nrTagAlreadyThere'), afn('nrPickTag'), afn('nrAddAnother'), fn('doorRegistryQueueTransition')];
  vm.runInContext(src.join('\n'), box, { filename: 'index.html#review', timeout: 5000 });
  box.__store = store; box.__els = els;
  return box;
}
const pick = async (box, el, room, sid, value) => { box.__els[el + sid] = { value }; await vm.runInContext((el === 'nr-tag-' ? 'nrPickTag(' : 'nrAddAnother(') + JSON.stringify(room) + ',' + JSON.stringify(sid) + ')', box); await flush(); };
const res = (box) => JSON.parse(box.__store.concNRResolutions);
const unresolved = (box) => JSON.parse(box.__store.concUnresolvedNR || '[]');

test('1. picking a tag answers the item at once, on the queued change; Undo puts it back with its own words', async () => {
  const box = reviewBox({
    queue: [{ room: '3901', type: 'intake', tags: { halal: true }, tagLabels: ['Halal'], route: 'Halal', isAnaph: false }],
    nrItems: [{ room: '3901', text: 'Halal, no spicey foods please', unmatched: ['spicey foods please'] }],
  });
  await pick(box, 'nr-tag-', '3901', 's1', 'noSpicy');
  // Re-pinned 2026-12-07 (R3): the answer carries the words it was remembered for (the stub ticks every one).
  assert.deepEqual(out(res(box)['3901']), [{ action: 'map', value: 'noSpicy', pieces: ['spicey foods please'] }], 'answered with one pick');
  assert.equal(res(box)['_pending_3901'], undefined, 'nothing left pending');
  assert.equal(box.changesQueue[0].tags.noSpicy, true, 'A0: the answer lands on the queued intake');
  assert.equal(unresolved(box).length, 1, 'the list stays until Generate, so the last answer keeps its Undo');
  vm.runInContext(fn('doorNrUnansweredCount'), box);
  assert.equal(vm.runInContext('doorNrUnansweredCount()', box), 0, 'and counts nothing left to answer');
  vm.runInContext("nrUndoReview('3901')", box);
  assert.equal(box.changesQueue[0].tags.noSpicy, undefined, 'Undo takes the tag back off the change');
  const back = unresolved(box).find((x) => x.room === '3901');
  assert.equal(back && back.text, 'Halal, no spicey foods please', 'Undo puts the item back with the import words');
  assert.equal(res(box)['3901'], undefined);
  // With no tag chosen, nothing is answered.
  await pick(box, 'nr-tag-', '3901', 's1', '');
  assert.equal(res(box)['3901'], undefined, 'an empty pick answers nothing');
});

test('2. another tag gives both tags; one Undo takes both off', async () => {
  const box = reviewBox({
    queue: [{ room: '3902', type: 'update', tags: { diabetic: true }, tagLabels: ['Diabetic'], route: 'Regular', isAnaph: false }],
    registry: [{ room: '3902', tags: ['Diabetic'], section: 'Diabetic' }],
    nrItems: [{ room: '3902', text: 'Diabetic, no spicy no sesame seeds' }, { room: '3903', text: 'Halal, kosher?' }],
  });
  await pick(box, 'nr-tag-', '3902', 's2', 'noSpicy');
  await pick(box, 'nr-more-', '3902', 's2', 'noSesame');
  const c = out(box.changesQueue[0]);
  assert.equal(c.tags.noSpicy, true); assert.equal(c.tags.noSesame, true);
  assert.deepEqual(out(res(box)['3902']).map((d) => d.value).sort(), ['noSesame', 'noSpicy']);
  assert.deepEqual(out(box.REGISTRY_LIST[0].tags), ['Diabetic'], 'A0: the record is not written while a change is queued');
  await pick(box, 'nr-more-', '3902', 's2', 'noSesame');
  assert.equal(out(res(box)['3902']).length, 2, 'the same tag twice is not added twice');
  vm.runInContext("nrUndoReview('3902')", box);
  const after = out(box.changesQueue[0]);
  assert.equal(after.tags.noSpicy, undefined); assert.equal(after.tags.noSesame, undefined);
  assert.equal(after.tags.diabetic, true, 'what the change had before stays');
});

test('3. a service note or Not applicable answers at once; the row offers them without + Add / Done', async () => {
  const box = reviewBox({
    queue: [{ room: '3904', type: 'intake', tags: {}, tagLabels: [], route: 'Regular', isAnaph: false }],
    nrItems: [{ room: '3904', text: 'small portions' }, { room: '3905', text: 'likes tea' }],
  });
  await vm.runInContext("nrQuickAnswer('3904', 'note')", box);
  assert.match(box.changesQueue[0].serviceNote || '', /small portions/, 'the note lands on the change');
  await vm.runInContext("nrQuickAnswer('3905', 'skip')", box);
  assert.deepEqual(out(res(box)['3905']), [{ action: 'skip', value: '' }]);
  const rows = between('const cardsHtml = nrItems.map(r => {', 'const doneCount = resolved.length;');
  assert.match(rows, /data-nr-quick="1"/, 'a row with nothing pending shows the quick answers');
  // Review fold 2026-11-29 (P2-1): the list never answers on change; "Use this tag" does.
  assert.ok(!/onchange="\$\{_escJsAttrCall\('nrPickTag'/.test(rows) && !/onchange="\$\{_escJsAttrCall\('nrAddAnother'/.test(rows), 'no list answers on its own');
  assert.match(rows, /_escJsAttrCall\('nrPickTag', \[r\.room, sid\]\)\}"[\s\S]{0,200}>Use this tag<\/button>/, 'Use this tag answers');
  assert.match(rows, /nrQuickAnswer', \[r\.room, 'note'\]/); assert.match(rows, /nrQuickAnswer', \[r\.room, 'skip'\]/);
  assert.match(rows, /!pending\.length && !\(r\.ambiguous \|\| \[\]\)\.length/, 'nouns still asked one by one keep Done');
  assert.match(rows, />Undo<\/button>/, 'an answered item says Undo');
  for (const h of ['nrQuickAnswer', 'nrPickTag', 'nrAddAnother']) assert.match(bracedConst('DOOR_INLINE_HANDLER_ALLOWLIST'), new RegExp('\\b' + h + ': true'));
  for (const h of ['nrQuickAnswer', 'nrAddAnother']) assert.match(fn(h), /doorSiteGuard\(\)/, h + ' is refused on another site');
});

test('3b. review fold: a tag already on the change answers nothing; Undo puts the learned entry back; + another writes once', async () => {
  const box = reviewBox({
    queue: [{ room: '3931', type: 'intake', tags: { halal: true }, tagLabels: ['Halal'], route: 'Halal', isAnaph: false }],
    nrItems: [{ room: '3931', text: 'halal no spicey no sesmae' }, { room: '3932', text: 'small portions' }],
  });
  box.__store.concLearnedNR = JSON.stringify({ '3931': { _resolved_text: 'older words', _tags: ['noFish'] } });
  await pick(box, 'nr-tag-', '3931', 'a', 'halal');
  assert.equal(res(box)['3931'], undefined, 'a tag the change already has answers nothing');
  assert.match(box.__toasts.at(-1) || '', /already on this change\. Pick what the words mean/);
  await pick(box, 'nr-tag-', '3931', 'a', 'noSpicy');
  const learnedAfter = JSON.parse(box.__store.concLearnedNR)['3931'];
  assert.deepEqual(learnedAfter._tags, ['noSpicy'], 'the answer is learned');
  const logBefore = box.RECENT_LOG.length, sentBefore = box.__sent.length;
  await pick(box, 'nr-more-', '3931', 'a', 'noSesame');
  assert.deepEqual(JSON.parse(box.__store.concLearnedNR)['3931']._tags.sort(), ['noSesame', 'noSpicy'], 'both tags learned');
  assert.equal(box.RECENT_LOG.length - logBefore, 1, '+ another tag logs only the new tag');
  assert.equal(box.__sent.length - sentBefore, 1, '+ another tag sends the learned file once');
  assert.equal(box.RECENT_LOG.filter((e) => /classified as No Spicy/.test(e.desc)).length, 1, 'the first tag is logged once');
  vm.runInContext("nrUndoReview('3931')", box); await flush();
  // Re-pinned 2026-12-07 (R1): the entry from before comes back stamped now (_at), so it wins the merge.
  const _back = JSON.parse(box.__store.concLearnedNR)['3931']; assert.equal(typeof _back._at, 'number'); delete _back._at;
  assert.deepEqual(_back, { _resolved_text: 'older words', _tags: ['noFish'] }, 'Undo puts the learned entry back as before the answer');
  assert.match(box.RECENT_LOG[0].desc, /answer undone/i, 'the log says the answer was undone');
  assert.equal(box.__sent.at(-1), 'learned_nr.json', 'and the learned file is sent');
  // No change queued (the answer went onto the resident): + another tag says so and writes nothing.
  const box2 = reviewBox({ registry: [{ room: '3933', tags: ['Vegan'], section: 'Vegan' }], nrItems: [{ room: '3933', text: 'vegan, no gluten pls' }] });
  await pick(box2, 'nr-tag-', '3933', 'b', 'glutenFree');
  const tagsBefore = JSON.stringify(box2.REGISTRY_LIST[0].tags);
  await pick(box2, 'nr-more-', '3933', 'b', 'noSoy');
  assert.match(box2.__toasts.at(-1) || '', /no change in today’s queue/);
  assert.equal(JSON.stringify(box2.REGISTRY_LIST[0].tags), tagsBefore, 'the record is not written');
  // A per-word Not applicable stays when a tag is added.
  const box3 = reviewBox({ queue: [{ room: '3934', type: 'update', tags: {}, tagLabels: [], route: 'Regular', isAnaph: false }], nrItems: [{ room: '3934', text: 'beans? x' }] });
  const r3 = res(box3); r3['_pending_3934'] = [{ action: 'skip', value: '', noun: 'beans' }, { action: 'map', value: 'noSpicy' }];
  box3.__store.concNRResolutions = JSON.stringify(r3); await vm.runInContext("nrDoneReview('3934')", box3);
  await pick(box3, 'nr-more-', '3934', 'c', 'noSoy');
  assert.ok(out(res(box3)['3934']).some((d) => d.action === 'skip' && d.noun === 'beans'), 'the per-word Not applicable is kept');
});

test('3c. review fold: a soft plate set in the alternatives list counts as set; none needed shows no badge', async () => {
  const box = { console };
  vm.createContext(box);
  vm.runInContext(fn('doorSoftBadgeState'), box);
  const menu = JSON.parse(fs.readFileSync(new URL('../menu_current.json', import.meta.url), 'utf8')).menu;
  let falseMissing = 0, counted = 0;
  for (const wk of Object.keys(menu)) for (const day of Object.keys(menu[wk] || {})) for (const p of ['breakfast', 'lunch', 'dinner']) {
    const d = menu[wk][day] || {};
    const alts = (d[p + '_altMeals'] || []).filter((a) => a && a.type === 'soft');
    if (!d[p + '_softAlt'] && (alts.length || d[p + '_altMealsNone'])) {
      counted++;
      if (vm.runInContext('doorSoftBadgeState(' + JSON.stringify(d) + ',' + JSON.stringify(p) + ', true)', box) === 'missing') falseMissing++;
    }
  }
  assert.ok(counted >= 20, 'today’s menu has meals whose soft plate is set only in the alternatives list or marked none needed (' + counted + ')');
  assert.equal(falseMissing, 0, 'none of them reads "soft plate not named"');
  assert.equal(vm.runInContext('doorSoftBadgeState({ lunch_altMealsNone: true }, "lunch", true)', box), 'none');
  assert.equal(vm.runInContext('doorSoftBadgeState({}, "lunch", true)', box), 'missing');
  assert.equal(vm.runInContext('doorSoftBadgeState({}, "lunch", false)', box), '');
  assert.match(html, /const _softState = doorSoftBadgeState\(dayData, period, hasSoftResidents\);/);
});

test('3d. review fold: the import starts its rooms fresh; stopped sends say why', async () => {
  assert.match(html, /unresolved\.forEach\(r => \{ delete res\[r\.room\]; delete res\['_pending_' \+ r\.room\]; delete ap\[r\.room\]; \}\)/);
  for (const k of ['routing-invalid', 'meal-unavailable', 'plating-unavailable']) assert.match(bracedConst('DOOR_PUBLISH_SKIP_REASONS'), new RegExp("'" + k + "':\\s+\\{ label: '[^']+didn’t send it'"));
});

test('4. the import says the words are answered next, and has one continue button', async () => {
  assert.ok(!/won.t block you/.test(html), 'no "won\'t block you"');
  assert.match(fn('renderNeedsReviewPane'), /answer these on the next screen before the sheets are made/);
  const f = fn('updateImportFooterCount');
  assert.ok(!/Commit & continue/.test(f));
  assert.match(f, /'Add to the queue, then answer ' \+ _nrWords/);
  assert.match(f, /nrWarnEl\.style\.display = 'none'/, 'the count no longer sits beside the button');
});

test('5. a room listed twice in the same words is one row; different words are still asked about', async () => {
  const box = { console };
  vm.createContext(box);
  vm.runInContext(fn('importRowWords') + fn('importDuplicateGroups') + fn('importCollapseEntries'), box);
  const e = (room, text) => ({ room, parsed: { rawText: text } });
  const raw = [e('3910', 'Halal, No Pork'), e('3911', 'Vegan'), e('3910', 'halal,  no pork'), e('3912', 'GF'), e('3912', 'Diabetic')];
  const groups = out(vm.runInContext('importDuplicateGroups(' + JSON.stringify(raw) + ')', box));
  assert.deepEqual(groups.map((g) => g.room), ['3912'], 'only the room whose rows differ is asked about');
  box.IMPORT_STATE = { rawEntries: raw, duplicates: groups, dupChoice: { 3912: 0 } };
  const rows = out(vm.runInContext('importCollapseEntries()', box));
  assert.deepEqual(rows.map((r) => r.room), ['3910', '3911', '3912'], 'one row per room');
  assert.equal(rows[2].parsed.rawText, 'GF', 'the choice still decides a room asked about');
  const three = out(vm.runInContext('importDuplicateGroups(' + JSON.stringify([e('3913', 'A'), e('3913', 'B'), e('3913', 'a')]) + ')', box));
  assert.equal(three[0].options.length, 2, 'each wording once');
});

test('6. Review never says Auto for a change whose meal list says anaphylactic', async () => {
  const b = fn('buildReview');
  assert.match(b, /c\.anaphCandidate && !c\.anaphAsked\) \? \(/);
  assert.match(b, /Anaphylactic\? Generate asks/);
});

test('7. a card names three or fewer allergens; the soft badge says set or not named', async () => {
  assert.match(html, /_rest\.length && _rest\.length <= 3 \? _rest\.map\(f => _chip\(f\.label, f\.label, '#6b7280'\)\)/);
  assert.match(html, /soft plate set<\/span>/);
  assert.match(html, /soft plate not named<\/span>/);
});

test('8. the Active swaps banner shows Revert first, with the same weight', async () => {
  const s = between("const orphanMark = orphans.has(k)", '</div>`;');
  const rev = s.indexOf("'revertSwapFromBanner'"), perm = s.indexOf("'makeSwapPermanentFromBanner'");
  assert.ok(rev > 0 && perm > rev, 'Revert comes first');
  assert.ok(!/background:#be185d/.test(s), 'Make Permanent is not the loud one');
});

test('9. the build stamp moved', async () => {
  assert.match(html, /const DOOR_APP_VERSION = 'v31-standard\.(159|1[6-9]\d|[2-9]\d\d)';/);
});
