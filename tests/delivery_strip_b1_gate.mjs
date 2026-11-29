// B1 (HOUSE walkthrough fix plan 2026-11-28 §4 B1; friction log 29, 30, 108): one delivery strip on every screen,
// Try again on a connected computer (Connect only when not connected), one Save is one outbox entry, an offline Save
// says so, and the Save footer resolves to "In the kitchen hh:mm" or "Not sent: Try again".
//
// Authored-to-fail: on main (8f0e68f) a connected computer whose last send failed is offered Connect, a Save adds two
// or three outbox entries, nothing knows it is offline, the footer stays on "the status bar says when it arrives", and
// there is no strip outside Enter Changes.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { statusWordsSource } from './helpers/status_words_src.mjs';   // C4 (2026-11-29): send paths read the one status shape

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
function constBlock(name) {
  const start = html.indexOf('const ' + name + ' =');
  assert.ok(start >= 0, 'missing const ' + name);
  const brace = html.indexOf('{', start), semi = html.indexOf(';', start);
  if (brace < 0 || semi < brace) return html.slice(start, semi + 1);
  let depth = 0, i = brace;
  for (; i < html.length; i++) {
    if (html[i] === '{') depth++;
    else if (html[i] === '}') { depth--; if (depth === 0) break; }
  }
  return html.slice(start, html.indexOf(';', i) + 1);
}
const GOOD = { hasToken: true, tokenExpired: false, operatorName: 'Joan', autoPublishOn: true, tabStale: false,
  lastSkip: null, lastError: null, lastGeneratedAt: '2026-11-29T10:00:00Z', lastPublishOkAt: '2026-11-29T10:00:05Z' };
function pure() {
  const sb = { console };
  vm.createContext(sb);
  vm.runInContext(constBlock('DOOR_PUBLISH_SKIP_REASONS') + '\n' + fnBlock('doorDeviceCapability'), sb);
  return sb;
}
const cap = (sb, o) => vm.runInContext('doorDeviceCapability(' + JSON.stringify({ ...GOOD, ...o }) + ')', sb);

test('B1-1: a connected computer whose last send failed is offered Try again, never Connect', () => {
  const sb = pure();
  for (const reason of ['error', 'missing_auth']) {
    const c = cap(sb, { lastSkip: { reason, message: 'x', at: '2026-11-29T10:01:00Z' }, outbox: [{ ts: '2026-11-29T10:01:00Z' }] });
    assert.ok(!c.reasons.some(r => r.action === 'connect'), reason + ': a connected computer shows no Connect');
    const r = c.reasons.find(x => x.code === 'last-skip');
    assert.ok(r, reason + ': the failed send is named');
    assert.equal(r.action, 'retry');
  }
  // Not connected: Connect stays.
  const off = cap(sb, { hasToken: false, lastSkip: { reason: 'error', message: 'x' } });
  assert.ok(off.reasons.some(r => r.action === 'connect'), 'a computer with no key is still offered Connect');
  const expired = cap(sb, { tokenExpired: true, lastSkip: { reason: 'error', message: 'x' } });
  assert.ok(expired.reasons.some(r => r.action === 'connect'), 'an expired key is still offered Connect');
});

test('B1-2: offline is a reason of its own, offered Try again, in plain words', () => {
  const sb = pure();
  const c = cap(sb, { lastSkip: { reason: 'offline', message: 'offline' }, outbox: [{ ts: '2026-11-29T10:01:00Z' }] });
  const r = c.reasons.find(x => x.code === 'last-skip');
  assert.ok(r, 'offline reason');
  assert.equal(r.action, 'retry');
  assert.match(r.label, /offline: it will send when the connection is back/);
  assert.match(html, /const DOOR_OFFLINE_COPY = 'Offline: it will send when the connection is back\.';/);
});

test('B1-3: the banner says Try again (not Generate again), and its buttons know retry', () => {
  const sb = pure();
  vm.runInContext(fnBlock('doorText') + '\n' + fnBlock('escapeHtml') + '\n' + fnBlock('_escAttr') + '\n' + fnBlock('_doorDeviceBannerHTML'), sb);
  const c = cap(sb, { lastGeneratedAt: '2026-11-29T11:00:00Z', lastPublishOkAt: '2026-11-29T10:00:00Z' });
  assert.equal(c.reasons.length, 0);
  const out = vm.runInContext('_doorDeviceBannerHTML(' + JSON.stringify(c) + ')', sb);
  assert.match(out, /Try again/);
  assert.match(out, /doorDeviceBannerFix\(&quot;retry&quot;\)/);
  assert.ok(!/Generate again/.test(out), 'no Generate again');
  assert.match(fnBlock('doorDeviceBannerFix'), /action === 'retry'[\s\S]*?doorRetrySend\(\)/);
});

test('B1-4: one Save reads as one Save; entries stay separate in storage (the publisher acknowledges each)', () => {
  const sb = pure();
  vm.runInContext(constBlock('DOOR_OUTBOX_SAVE_GAP_MS') + '\n' + fnBlock('doorOutboxSaveCount'), sb);
  const t0 = Date.parse('2026-11-29T17:30:00Z');
  const at = ms => new Date(t0 + ms).toISOString();
  // The walkthrough Save: the overlay side send is queued, its own skip is recorded, then the meal send fails.
  const oneSave = [{ ts: at(0), context: 'Menu overlay' }, { ts: at(40), context: 'Menu overlay' }, { ts: at(900), context: 'menu edit saved' }];
  assert.equal(vm.runInContext('doorOutboxSaveCount(' + JSON.stringify(oneSave) + ')', sb), 1, 'one Save (was 3 sets of changes)');
  const twoSaves = oneSave.concat([{ ts: at(60000), context: 'menu edit saved' }]);
  assert.equal(vm.runInContext('doorOutboxSaveCount(' + JSON.stringify(twoSaves) + ')', sb), 2, 'a Save a minute later is a second');
  assert.equal(vm.runInContext('doorOutboxSaveCount([{ts:"garbage"},{}])', sb), 2, 'unreadable times each count');
  const c = cap(sb, { outbox: oneSave });
  assert.equal(c.unpublished.count, 3, 'storage keeps every owed request');
  assert.equal(c.unpublished.saves, 1);
  vm.runInContext(fnBlock('doorText') + '\n' + fnBlock('escapeHtml') + '\n' + fnBlock('_escAttr') + '\n' + fnBlock('_doorDeviceBannerHTML') + '\n' + fnBlock('doorDeliveryStripHTML'), sb);
  const banner = vm.runInContext('_doorDeviceBannerHTML(' + JSON.stringify(c) + ')', sb);
  assert.ok(!/3 sets of changes/.test(banner), 'the banner does not count requests');
  assert.match(vm.runInContext('doorDeliveryStripHTML(' + JSON.stringify(c) + ')', sb), /A save on this computer has not reached the kitchen/);
  // Never merged in storage: doorOutboxAppend still pushes one entry per call.
  assert.match(fnBlock('doorOutboxAppend'), /list\.push\(\{ operationId/);
});

test('B1-5: an offline Save sends nothing, keeps the save owed and says so (only a computer that could send)', async () => {
  const src = fnBlock('publishAndSync');
  assert.match(src, /doorIsOffline\(\)[\s\S]*?doorOutboxAppend\(context, 'offline'\)/);
  const run = async (auth, priorSkip) => {
    const calls = [], outbox = [], resolved = [];
    const store = priorSkip ? { concLastPublishSkip: JSON.stringify(priorSkip) } : {};
    const sb = { console, Date, JSON, Promise, navigator: { onLine: false }, PublishAuth: auth, DOOR_PUBLISH_SKIP_REASONS: {},
      localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } },
      getOperatorName: () => 'Joan', updateSyncBar: (m) => calls.push(['bar', m]), updateDailyImportPrompt: () => {},
      publishToGitHub: () => { calls.push(['publish']); return Promise.resolve({ skipped: true, reason: 'missing_auth' }); },
      doorOutboxAppend: (c, r) => outbox.push([c, r]), doorResolveSaveStatus: (o) => resolved.push(o), showToast: () => {} };
    vm.createContext(sb);
    vm.runInContext(statusWordsSource(html) + constBlock('DOOR_OFFLINE_COPY') + '\n' + fnBlock('doorIsOffline') + '\nvar _doorPublishInFlight=false; var _doorSendSeq=0,_doorSendSeqAt=0,_doorSendsActive=0;\n' + src, sb);
    const res = await vm.runInContext("publishAndSync('menu edit saved')", sb);
    return { res, calls, outbox, resolved, store, inflight: sb._doorPublishInFlight };
  };
  const sending = { getSavedToken: () => 'k', isExpired: () => false, isViewingKey: () => false };
  const a = await run(sending);
  assert.equal(a.res.reason, 'offline');
  assert.ok(!a.calls.some(c => c[0] === 'publish'), 'nothing is tried offline');
  assert.deepEqual(a.outbox, [['menu edit saved', 'offline']]);
  assert.ok(a.calls.some(c => c[0] === 'bar' && /Offline: it will send when the connection is back/.test(c[1])));
  assert.equal(a.resolved[0].offline, true);
  assert.equal(a.resolved[0].seq, 1, 'the outcome carries its send number');
  assert.equal(JSON.parse(a.store.concLastPublishSkip).reason, 'offline');
  assert.equal(a.inflight, false, 'an offline Save never marks a send in flight');
  // Review P3-2: a more specific reason already recorded stays.
  const b = await run(sending, { reason: 'stale-tab', message: 'x' });
  assert.equal(JSON.parse(b.store.concLastPublishSkip).reason, 'stale-tab');
  // A viewing key or no key is not told it will send later: the usual path runs.
  for (const auth of [{ getSavedToken: () => 'k', isExpired: () => false, isViewingKey: () => true }, { getSavedToken: () => '' }]) {
    const c = await run(auth);
    assert.ok(c.calls.some(x => x[0] === 'publish'), 'the usual send path runs');
    assert.ok(!c.calls.some(x => x[0] === 'bar' && /Offline/.test(x[1])), 'no offline words');
  }
  // Back online, the owed Save is sent by itself.
  assert.match(html, /addEventListener\('online'[\s\S]{0,200}doorOutboxDrain\('back online'\)/);
});

test('B1-6: the Save footer resolves on its own send: In the kitchen, Sent pending, Held, or Not sent with the right fix', () => {
  assert.ok(!/the status bar says when it arrives/.test(html), 'the footer no longer points at a status bar');
  const mk = (held) => {
    const kids = [];
    const el = { textContent: '', style: {}, dataset: {}, appendChild: c => kids.push(c), kids };
    const doc = { getElementById: id => id === 'mc-footer-status' ? el : null, createElement: () => ({ setAttribute(k, v) { this[k] = v; } }) };
    const sb = { console, Date, document: doc, navigator: { onLine: true }, mcMenuEditKey: '1-SATURDAY-lunch', _doorSendSeq: 5,
      doorLoadHeldDays: () => held || [] };
    vm.createContext(sb);
    vm.runInContext(statusWordsSource(html) + constBlock('DOOR_OFFLINE_COPY') + '\nvar _doorLastSendOutcome=null;\n' + fnBlock('doorSetSaveStatus') + '\n' + fnBlock('doorFooterMealHeld') + '\n' + fnBlock('doorResolveSaveStatus'), sb);
    vm.runInContext("doorSetSaveStatus('Saved: Wk1 Sat lunch, every cycle. Sending to the kitchen\\u2026 · 12:30', false)", sb);
    return { sb, el };
  };
  let { sb, el } = mk();
  assert.equal(el.dataset.sending, '1'); assert.equal(el.dataset.awaitSeq, '5');
  // Review P2-1: an earlier send (seq 4) finishing leaves the line waiting; its own send resolves it.
  assert.equal(vm.runInContext('doorResolveSaveStatus({ ok: true, seq: 4 })', sb), false);
  assert.equal(el.dataset.sending, '1');
  assert.equal(vm.runInContext('doorResolveSaveStatus({ ok: true, seq: 5, at: Date.UTC(2026,10,29,17,38) })', sb), true);
  assert.match(el.textContent, /^Saved: Wk1 Sat lunch, every cycle\. In the kitchen \d{1,2}:\d{2}/);
  // A later failing send after a first good one: Not sent, Try again.
  ({ sb, el } = mk());
  vm.runInContext("doorResolveSaveStatus({ ok: false, seq: 6, why: 'the last send didn\\u2019t go through', fix: 'retry' })", sb);
  assert.match(el.textContent, /Not sent: the last send didn’t go through/);
  assert.equal(el.kids[0].textContent, 'Try again'); assert.equal(el.kids[0].onclick, 'doorRetrySend()');
  // Review P3-1: an out-of-date page offers Reload; a viewing key offers nothing.
  ({ sb, el } = mk());
  vm.runInContext("doorResolveSaveStatus({ ok: false, seq: 5, why: 'this page is out of date', fix: 'reload' })", sb);
  assert.equal(el.kids[0].textContent, 'Reload');
  ({ sb, el } = mk());
  vm.runInContext("doorResolveSaveStatus({ ok: false, seq: 5, why: 'viewing key', fix: null })", sb);
  assert.equal(el.kids.length, 0, 'no button the strip does not offer');
  // Review P3-3: committed but unconfirmed reads Sent, confirmation pending.
  ({ sb, el } = mk());
  vm.runInContext('doorResolveSaveStatus({ ok: true, pending: true, seq: 5 })', sb);
  assert.match(el.textContent, /Sent, confirmation pending/); assert.ok(!/In the kitchen/.test(el.textContent));
  // Review P1-1: a change A10 held reads Held in red, from the send result or the held store, never In the kitchen.
  ({ sb, el } = mk());
  vm.runInContext("doorResolveSaveStatus({ ok: true, seq: 5, held: [{ week: '1', day: 'SATURDAY' }] })", sb);
  assert.match(el.textContent, /Held: another computer changed this meal — choose on the Menu page/);
  assert.match(el.style.color, /danger/);
  ({ sb, el } = mk([{ week: 1, day: 'SATURDAY' }]));
  vm.runInContext('doorResolveSaveStatus({ ok: true, seq: 5 })', sb);
  assert.match(el.textContent, /^Saved: Wk1 Sat lunch, every cycle\. Held:/);
  ({ sb, el } = mk([{ week: 2, day: 'SATURDAY' }]));
  vm.runInContext('doorResolveSaveStatus({ ok: true, seq: 5 })', sb);
  assert.match(el.textContent, /In the kitchen/, 'another day held is not this meal');
  // A footer that is not waiting on a send is left alone.
  vm.runInContext("doorSetSaveStatus('Saved on this computer only: Wk1 Sat lunch. Not sent to the kitchen: x.', true)", sb);
  assert.equal(vm.runInContext('doorResolveSaveStatus({ ok: true, seq: 9 })', sb), false);
  // The outcomes reach the footer from every end of publishAndSync, with the send held days and a fix.
  const src = fnBlock('publishAndSync');
  assert.ok((src.match(/_resolve\(\{ ok: true/g) || []).length >= 3, 'success and pending resolve the footer');
  assert.ok((src.match(/_resolve\(\{ ok: false/g) || []).length >= 3, 'skip, error and offline resolve the footer');
  assert.match(src, /held: result && result\.held/);
  assert.match(html, /return \{ ok:true, unchanged:!!_atomic\.unchanged, held: _heldDays \};/);
  assert.match(html, /const _heldDays = \(\(inputs\.overlayMerge && inputs\.overlayMerge\.held\) \|\| \[\]\)/);
  assert.match(fnBlock('doorMenuSavedMessage'), /Sending to the kitchen\\u2026/);
  // Review P3-4: every save that started a send says Sending, and resolves.
  assert.match(fnBlock('doorStayOnSavedMeal'), /_doorSendSeqAt[\s\S]*?Sending to the kitchen/);
});

test('B1-7: one strip on every screen but Enter Changes; it follows each outcome and screen', () => {
  assert.match(html, /<main class="main">\s*<div id="door-delivery-strip" role="status" aria-live="polite" hidden><\/div>/);
  assert.match(fnBlock('showScreen'), /doorRenderDeliveryStrip\(\)/);
  assert.match(fnBlock('updateDailyImportPrompt'), /doorRenderDeliveryStrip\(\)/);
  const sb = pure();
  vm.runInContext(fnBlock('doorText') + '\n' + fnBlock('escapeHtml') + '\n' + fnBlock('_escAttr') + '\n' + fnBlock('doorDeliveryStripHTML'), sb);
  const owed = cap(sb, { lastSkip: { reason: 'error', message: 'x' }, outbox: [{ ts: '2026-11-29T10:01:00Z' }] });
  const out = vm.runInContext('doorDeliveryStripHTML(' + JSON.stringify(owed) + ')', sb);
  assert.match(out, /A save on this computer has not reached the kitchen/);
  assert.match(out, /Try again/);
  assert.ok(!/Connect/.test(out), 'a connected computer is not offered Connect');
  const none = cap(sb, {});
  assert.equal(vm.runInContext('doorDeliveryStripHTML(' + JSON.stringify(none) + ')', sb), '', 'nothing to say, no strip');
  const flying = { ...none, sendInFlight: true };
  assert.match(vm.runInContext('doorDeliveryStripHTML(' + JSON.stringify(flying) + ')', sb), /Sending to the kitchen/);
  const nokey = cap(sb, { hasToken: false });
  assert.match(vm.runInContext('doorDeliveryStripHTML(' + JSON.stringify(nokey) + ')', sb), />Connect</);
  // Rendered: hidden on Enter Changes (its banner says it in full), shown elsewhere.
  const mkDoc = (active) => {
    const el = { innerHTML: '', hidden: true, className: '' };
    return { el, doc: { getElementById: id => id === 'door-delivery-strip' ? el : id === 'screen-enter' ? { classList: { contains: c => c === 'active' && active } } : null } };
  };
  for (const active of [true, false]) {
    const { el, doc } = mkDoc(active);
    sb.document = doc;
    sb.doorDeviceCapabilityInput = () => ({ ...GOOD, lastSkip: { reason: 'error', message: 'x' }, outbox: [{ ts: '2026-11-29T10:01:00Z' }] });
    vm.runInContext(fnBlock('doorRenderDeliveryStrip'), sb);
    vm.runInContext('doorRenderDeliveryStrip()', sb);
    assert.equal(el.hidden, active, active ? 'hidden on Enter Changes' : 'shown on another screen');
    if (!active) assert.equal(el.className, 'door-strip is-red');
  }
});
