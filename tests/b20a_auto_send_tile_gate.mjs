// B20a (HOUSE service workplan, B20; found in the B31c review 2026-12-15): DOOR's "Send changes to the kitchen
// automatically" tile shows the state the app reads and obeys the first click.
//
// Before B20a the tile's tick was drawn by inline style, so it showed ticked whether auto-send was on or off. Its class
// started unset while its input started checked, so the first click set the input to checked again and changed
// nothing; only the second click turned auto-send off. Enter Changes' form helpers strip the class from every tile, so
// after any cleared form the next click was dead again. What is sent always followed the input; the tile misled.
//
// B20c (2026-12-16, Decisions 32) now keeps the choice across a reload; tests/browser/auto_send_kept_b20c.mjs owns that.
// Before B20c: the setting was not saved, so a reload turned auto-send back on. A menu or list save that
// waited is sent by the boot drain; a Generate is not queued, and the red line offers Try again. The tile says so in
// words when it is off (HOUSE Decisions 32: keep it across a reload?). The Notifications card and its "Send
// immediately" tile are on hold (Jason, 2026-12-15) and are unchanged.
//
// Authored to fail on main a10a296.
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
function tileMarkup(key) {
  const at = html.indexOf("onclick=\"toggleCb(this,'" + key + "')\"");
  assert.ok(at > 0, 'missing tile ' + key);
  const start = html.lastIndexOf('<div', at);
  return html.slice(start, html.indexOf('</div>', html.indexOf('cb-label', at)) + 6);
}

function sandbox() {
  const note = { hidden: true };
  const sb = { console, checkedBoxes: {}, prompts: 0 };
  sb.document = { getElementById: (id) => (id === 'gh-auto-publish-off-note' ? note : null) };
  sb.updateDailyImportPrompt = () => { sb.prompts++; };
  vm.createContext(sb);
  vm.runInContext(fnBlock('doorTileAria') + ';' + fnBlock('toggleCb') + ';this.toggle = toggleCb;', sb);
  sb.note = note;
  return sb;
}
function autoSendTile() {
  const attrs = { 'data-state-from': 'input', 'data-tick': 'input' };
  const set = new Set(['cb-item']);
  const input = { checked: true };   // the markup starts it checked
  return {
    tagName: 'DIV', tabIndex: -1, attrs, set, input,
    classList: { contains: c => set.has(c), add: c => set.add(c), remove: c => set.delete(c), toggle: c => (set.has(c) ? set.delete(c) : set.add(c)) },
    getAttribute: k => (k in attrs ? attrs[k] : null), setAttribute: (k, v) => { attrs[k] = String(v); }, hasAttribute: k => k in attrs,
    querySelector: sel => (/^input/.test(sel) ? input : sel === '.cb-label' ? { textContent: 'Send changes to the kitchen automatically' } : null)
  };
}

test('1. the tile draws its tick from the input, never from inline style', () => {
  const m = tileMarkup('gh_auto_publish');
  assert.match(m, /data-tick="input"/);
  assert.match(m, /<input type="checkbox" checked autocomplete="off"><div class="cb-box"><span class="cb-check">/, 'no inline tick; a browser never restores it off');
  assert.doesNotMatch(m, /background:var\(--forest\)|display:block/);
  assert.match(html, /\.cb-item\[data-tick="input"\] input:checked \+ \.cb-box \{ background: var\(--forest\)/);
  assert.match(html, /\.cb-item\[data-tick="input"\] input:checked \+ \.cb-box \.cb-check \{ display: block; \}/);
});

test('2. the first click turns auto-send off; the second turns it on; each is said at once', () => {
  const sb = sandbox(); const el = autoSendTile();
  sb.toggle(el, 'gh_auto_publish');
  assert.equal(el.input.checked, false, 'the first click turns it off');
  assert.equal(el.attrs['aria-checked'], 'false');
  assert.equal(sb.note.hidden, false, 'the off note shows');
  assert.equal(sb.prompts, 1, 'the banner and strip are redrawn');
  sb.toggle(el, 'gh_auto_publish');
  assert.equal(el.input.checked, true);
  assert.equal(el.attrs['aria-checked'], 'true');
  assert.equal(sb.note.hidden, true);
});

test('3. a cleared Enter Changes form cannot re-arm a dead click, and the tile stays out of the resident tags', () => {
  const sb = sandbox(); const el = autoSendTile();
  sb.toggle(el, 'gh_auto_publish');
  el.set.delete('checked');   // clearForm and prePopulateCheckboxes strip the class from every tile
  sb.toggle(el, 'gh_auto_publish');
  assert.equal(el.input.checked, true, 'the click after a cleared form turns it back on');
  el.set.add('checked');
  sb.toggle(el, 'gh_auto_publish');
  assert.equal(el.input.checked, false, 'whatever the class says');
  assert.deepEqual(Object.keys(sb.checkedBoxes), [], 'not a resident tag');
});

test('4. off, the tile says in words, aloud too, that it stays off and how to send what waits', () => {
  assert.match(html, /<div id="gh-auto-publish-off-note" hidden [^>]*><span id="gh-auto-publish-off-words" role="status">Off on this computer, and it stays off when DOOR is reopened\. Nothing goes to the kitchen by itself while it is off: changes wait here\./);
  assert.match(html, /onclick="doorAutoSendSendNow\(\)">Send waiting changes now<\/button>/);
  assert.match(html, /onclick="doorAutoSendTurnOn\(\)">Turn back on<\/button>/);
  assert.match(html, /next: 'Use Send waiting changes now, or turn it back on, in Settings\.'/, 'Generate says the same');
  assert.doesNotMatch(html, /Ask Jason to switch that on/);
});

test('4b. turned back on, a save held while it was off offers Try again, not Settings', () => {
  const sb = { console };
  vm.createContext(sb);
  vm.runInContext('const DOOR_PUBLISH_SKIP_REASONS = { auto_publish_off: { label: "x", action: "settings" } };' + fnBlock('doorDeviceCapability') + ';this.cap = doorDeviceCapability;', sb);
  const base = { hasToken: true, tokenExpired: false, operatorName: 'QA', tabStale: false, lastSkip: { reason: 'auto_publish_off', at: '2026-12-15T10:00:00Z' }, outbox: [{ operationId: 'a', ts: '2026-12-15T10:00:00Z', reason: 'auto_publish_off' }] };
  const on = sb.cap(Object.assign({}, base, { autoPublishOn: true }));
  const held = on.reasons.find(r => r.code === 'last-skip');
  assert.ok(held && held.action === 'retry' && /waited while sending was off/.test(held.label), JSON.stringify(on.reasons));
  assert.ok(!on.reasons.some(r => r.action === 'settings'));
  const off = sb.cap(Object.assign({}, base, { autoPublishOn: false }));
  assert.ok(off.reasons.some(r => r.code === 'auto-publish-off' && r.action === 'settings'));
  assert.ok(!off.reasons.some(r => r.code === 'last-skip'));
});

test('5. every sender still reads the input, and an ordinary tile still ticks by its class', () => {
  assert.match(fnBlock('doorDeviceCapabilityInput'), /\[onclick\*="gh_auto_publish"\] input/);
  assert.match(fnBlock('_doPublishToGitHub'), /if\(\(cb&&!cb\.querySelector\('input'\)\.checked\)\|\|\(typeof doorAutoSendStoredOff==='function'&&doorAutoSendStoredOff\(\)\)\) return \{ skipped:true, reason:'auto_publish_off'/);
  assert.match(html, /autoPublishCb\.querySelector\('input'\)\.checked/);
  const sb = sandbox();
  const set = new Set(['cb-item']); const input = { checked: false };
  const tile = { classList: { contains: c => set.has(c), toggle: c => (set.has(c) ? set.delete(c) : set.add(c)) }, getAttribute: () => null, querySelector: () => input };
  sb.toggle(tile, 'noPeanuts');
  assert.equal(sb.checkedBoxes.noPeanuts, true); assert.equal(input.checked, true);
});

test('6. the Notifications card is on hold: its tile is as it was', () => {
  const m = tileMarkup('notif_immediate');
  assert.match(m, /^<div class="cb-item" data-state-from="input" onclick="toggleCb\(this,'notif_immediate'\)" style="margin-top:4px;">/);
  assert.match(m, /<div class="cb-box" style="background:var\(--forest\);"><span class="cb-check" style="display:block;">/);
});
