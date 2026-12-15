// B31c (HOUSE service workplan, G00 item 6 and the relief walk 2026-12-15): DOOR's restriction, allergen and
// accommodation tiles and its two allergy switches work by keyboard and say their state to a screen reader, and the
// floating menu button no longer covers the delivery strip on a phone or at 200% zoom.
//
// Before B31c a tile was a div with an onclick and a hidden checkbox: no tab stop, no role, no state. The moderate
// switch had no name or state. At 768 px and below the fixed menu button sat over the first words of the strip.
//
// Authored to fail on main 26a932e.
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

function fakeEl(tag, classes, label, inputChecked) {
  const attrs = {};
  const input = inputChecked === undefined ? null : { checked: inputChecked };
  const set = new Set(classes);
  return {
    tagName: tag, tabIndex: -1,
    classList: { contains: c => set.has(c), add: c => set.add(c), remove: c => set.delete(c) },
    getAttribute: k => (k in attrs ? attrs[k] : null), setAttribute: (k, v) => { attrs[k] = String(v); },
    hasAttribute: k => k in attrs,
    querySelector: sel => (sel === '.cb-label' && label ? { textContent: '  ' + label + ' ' } : /^input/.test(sel) ? input : null),
    attrs, set, input
  };
}
function sandbox() {
  const sb = { console };
  vm.createContext(sb);
  vm.runInContext(fnBlock('doorTileAria') + ';this.aria = doorTileAria;', sb);
  return sb;
}

test('1. a tile is a named checkbox with a tab stop, and says whether it is ticked', () => {
  const sb = sandbox();
  const el = fakeEl('DIV', ['cb-item'], 'No Peanuts');
  sb.aria(el);
  assert.equal(el.attrs.role, 'checkbox');
  assert.equal(el.tabIndex, 0);
  assert.equal(el.attrs['aria-label'], 'No Peanuts');
  assert.equal(el.attrs['aria-checked'], 'false');
  el.set.add('checked'); sb.aria(el);
  assert.equal(el.attrs['aria-checked'], 'true');
});

test('2. a switch says whether it is on', () => {
  const sb = sandbox();
  const b = fakeEl('BUTTON', ['toggle']);
  sb.aria(b); assert.equal(b.attrs['aria-pressed'], 'false');
  b.set.add('on'); sb.aria(b); assert.equal(b.attrs['aria-pressed'], 'true');
});

test('3. Space and Enter tick a focused tile; one observer keeps every path in step', () => {
  const init = fnBlock('doorFormA11yInit');
  assert.match(init, /e\.key === ' ' \|\| e\.key === 'Enter'/);
  assert.match(init, /t\.click\(\)/);
  assert.match(init, /new MutationObserver/);
  assert.match(init, /attributeFilter: \['class'\]/);
  assert.match(init, /childList: true/, 'tiles drawn later (the queue editor) are covered too');
  assert.match(html, /window\.addEventListener\('DOMContentLoaded', doorFormA11yInit\)/);
});

test('4. the moderate switch has a name and a state, as the anaphylactic one does', () => {
  assert.match(html, /id="moderate-toggle"[^>]*aria-label="Moderate allergy \(no epi-pen\)"[^>]*aria-pressed="false"/);
  assert.match(html, /id="anaph-toggle"[^>]*aria-label="Confirmed anaphylactic \(epi-pen\)"/);
});

test('5. on a phone or at 200% zoom the delivery strip leaves room for the menu button', () => {
  const m = /@media screen and \(max-width: 768px\) \{[\s\S]*?#door-delivery-strip \{ padding-left: 62px;/.exec(html);
  assert.ok(m, 'the strip reserves the 62 px the topbar head reserves for #mobile-menu-btn');
});

// Review fold (2026-12-15)
test('6. the two Settings tiles say the state of the input the app reads, whatever the class says', () => {
  for (const key of ['notif_immediate', 'gh_auto_publish']) assert.match(html, new RegExp('class="cb-item" data-state-from="input" onclick="toggleCb\\(this,\'' + key + '\'\\)"'));
  const sb = sandbox();
  const el = fakeEl('DIV', ['cb-item'], 'Send changes to the kitchen automatically', true);
  el.attrs['data-state-from'] = 'input';
  sb.aria(el);
  assert.equal(el.attrs['aria-checked'], 'true', 'on while the class is missing (clearForm strips it)');
  el.input.checked = false; sb.aria(el);
  assert.equal(el.attrs['aria-checked'], 'false');
});

test('7. a held Space or Enter ticks a tile once, as a checkbox does', () => {
  assert.match(fnBlock('doorFormA11yInit'), /if \(!e\.repeat\) t\.click\(\)/);
});
