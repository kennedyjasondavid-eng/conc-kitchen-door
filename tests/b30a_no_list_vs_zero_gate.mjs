// B30a (HOUSE service workplan, G00 item 5): every plating output tells "no list" from a verified zero, and a failed
// download says why in kitchen words, never a raw program message.
//
// Before B30a: with no resident list on the computer, Download Week gave sheets reading "Total Meals 0" with nothing
// saying the list was missing; a saved list with no residents read the same as no list on screen ("No resident list on
// this computer"); and Download All with no restricted resident stopped on a raw "Bad range (0): A1:H0" alert, because
// the Labels sheet was written with an empty range.
//
// Checked in a browser (file://, every network request refused but the two spreadsheet libraries): Download All now
// downloads with no list and with a saved empty list; each sheet carries the one sentence; offline it says the
// spreadsheet tools did not load.
//
// Authored to fail on main 099a60f.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(process.env.DOOR_B30A_SOURCE || path.join(root, 'index.html'), 'utf8');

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
function sandbox(list, provenance, savedState) {
  const store = { concRegistryState: savedState === undefined ? JSON.stringify({ residents: list }) : savedState };
  const sb = { console, REGISTRY_LIST: list, getRegistryProvenanceTs: () => provenance, localStorage: { getItem: k => (k in store && store[k] !== null ? store[k] : null) } };
  vm.createContext(sb);
  vm.runInContext(['doorResidentListState', 'doorResidentListWhenText', 'doorResidentListSheetWords', 'doorPlatingErrorWords'].map(fnBlock).join('\n'), sb);
  return sb;
}

test('1. no list, a saved empty list and a list with residents are three states', () => {
  assert.equal(vm.runInContext('doorResidentListState().state', sandbox([], 0)), 'none');
  assert.equal(vm.runInContext('doorResidentListState().state', sandbox([], Date.parse('2026-12-15T10:19:00Z'))), 'zero');
  assert.equal(vm.runInContext('doorResidentListState().state', sandbox([{ room: 'T201' }], 0)), 'list');
});

test('2. the sheets carry one sentence for each: not real, or no residents, or nothing', () => {
  assert.match(vm.runInContext('doorResidentListSheetWords()', sandbox([], 0)), /^NO RESIDENT LIST ON THIS COMPUTER: these counts are not real\. Do not plate from this sheet\.$/);
  assert.match(vm.runInContext('doorResidentListSheetWords()', sandbox([], Date.parse('2026-12-15T10:19:00Z'))), /^The resident list saved .*2026.* has no residents\.$/);
  assert.equal(vm.runInContext('doorResidentListSheetWords()', sandbox([{ room: 'T201' }], 0)), '');
});

test('3. every downloaded plating output reads that sentence (day sheets, the three lists, labels)', () => {
  assert.match(fnBlock('buildDaySheet'), /doorResidentListSheetWords\(\)[\s\S]{0,120}addMerged\(lw, F\.redB/);
  for (const fn of ['buildRestrictionListXlsx', 'buildDiabeticListXlsx', 'buildAnaphListXlsx']) assert.match(fnBlock(fn), /doorResidentListSheetWords\(\)/, fn);
  assert.match(fnBlock('buildLabelsXlsx'), /if \(!restricted\.length\) \{[\s\S]{0,300}No resident needs a label today\./);
});

test('4. Labels never writes an empty range (the Bad range stop)', () => {
  const b = fnBlock('buildLabelsXlsx');
  const guard = b.indexOf('if (!restricted.length)'), ref = b.indexOf("ws['!ref']");
  assert.ok(guard > 0 && guard < ref, 'the no-label row is added before the range is written');
});

test('5. on screen, a saved empty list is not called "no resident list"', () => {
  const n = fnBlock('doorNoResidentListNoticeHTML');
  assert.match(n, /st\.state === 'zero'/);
  assert.match(n, /has no residents, so these sheets show none/);
});

test('6. a failed download says why in kitchen words', () => {
  const sb = sandbox([], 0);
  assert.match(vm.runInContext("doorPlatingErrorWords(new Error('JSZip is not defined'))", sb), /spreadsheet tools did not load/);
  assert.match(vm.runInContext("doorPlatingErrorWords(new Error('XLSX is not defined'))", sb), /spreadsheet tools did not load/);
  assert.doesNotMatch(vm.runInContext("doorPlatingErrorWords(new Error('Bad range (0): A1:H0'))", sb), /Bad range/);
  assert.equal(vm.runInContext("doorPlatingErrorWords(new Error('Plating NOT READY — separate anaphylactic meal is not named.'))", sb), 'Plating NOT READY — separate anaphylactic meal is not named.');
  assert.match(fnBlock('doorReportPlatingError'), /doorPlatingErrorWords\(e\)/);
  assert.match(fnBlock('doorDownloadAllStopText'), /doorPlatingErrorWords\(e\)/);
});

// Review fold (2026-12-15)
test('7. a reset registry or an unreadable saved list is no list, never a verified zero', () => {
  const at = Date.parse('2026-12-15T10:19:00Z');
  assert.equal(vm.runInContext('doorResidentListState().state', sandbox([], at, null)), 'none', 'reset: saved list removed, time kept');
  assert.equal(vm.runInContext('doorResidentListState().state', sandbox([], at, '{not json')), 'none', 'unreadable saved list');
  assert.equal(vm.runInContext('doorResidentListState().state', sandbox([], at, JSON.stringify({ residents: [] }))), 'zero');
});

test('8. a not-ready alert keeps every line (the meal, the rooms, the reason)', () => {
  const sb = sandbox([], 0);
  const msg = 'Print NOT READY.\nW2 TUESDAY dinner \u2014 Rooms T201: Separate anaphylactic meal is not named';
  assert.equal(vm.runInContext('doorPlatingErrorWords(new Error(' + JSON.stringify(msg) + '))', sb), msg);
});
