// The "Stale Allergen Flags" banner is retired (2026-10-08, v31-standard.16).
//
// The banner listed every overlay meal without a `<period>_slots` snapshot and told the
// operator to open Edit Menu, click each meal and save "to refresh". That instruction was
// a no-op for allergens:
//   1. The editor's flag grid opens with the meal's SAVED flags checked (saved value wins)
//      and saveMenuEdit ORs the checkboxes into the slot union, so a re-save only ever
//      ADDS flags — it never clears an alt-slot flag.
//   2. The cleanup (`sweepAltFlagPollution`, non-dry) is one-shot per device behind
//      `concAltFlagSweepV1`; after that it only dry-runs to count meals for the banner, so a
//      re-saved meal is never cleaned either.
//   3. The residual risk it named is OVER-flagging — the safe direction, and the standard
//      cutover's union-of-streams policy ("never under-flag") makes it intended.
// The only real consequence of a missing snapshot — no recipe link for EXPO — already has
// its own per-meal editor notice (`doorLegacySlotNoticeHTML`, "save to link").
//
// This gate pins: the banner and its state are gone; saving the overlay no longer dry-runs
// the sweep; the one-shot cleanup itself is untouched and still wired to load; and running
// it never mutates a slot-less meal's flags.
//
// Authored-to-fail against pre-slice index.html: tests 1–3 red, 4–5 green (characterize the
// cleanup this slice deliberately keeps).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

function fnBlock(name) {
  const start = html.indexOf('function ' + name + '(');
  assert.ok(start >= 0, 'could not find function ' + name);
  let depth = 0, i = html.indexOf('{', start);
  for (; i < html.length; i++) {
    if (html[i] === '{') depth++;
    else if (html[i] === '}') { depth--; if (depth === 0) { i++; break; } }
  }
  return html.slice(start, i);
}

test('1. the banner, its element and its state are gone', () => {
  assert.ok(!html.includes('Stale Allergen Flags'), 'banner copy is gone');
  assert.ok(!html.includes('mc-stale-flags-banner'), 'banner element is gone');
  assert.ok(!html.includes('renderStaleFlagsBanner'), 'banner renderer is gone');
  assert.ok(!html.includes('_STALE_FLAG_MEALS'), 'banner state is gone');
});

test('2. saving the overlay no longer dry-runs the sweep to feed a banner', () => {
  const body = fnBlock('saveMenuBaseOverlay');
  assert.ok(!/sweepAltFlagPollution/.test(body), 'saveMenuBaseOverlay does not call the sweep');
  assert.ok(/localStorage\.setItem\('concMenuBase'/.test(body), 'it still writes the overlay');
  assert.ok(/sidePublish\('menu_overlay\.json'/.test(body), 'it still side-publishes the overlay');
});

// Re-pinned 2026-11-29 (A3a, HOUSE walkthrough fix plan §3): the one-shot alt-flag sweep is retired; a fresh computer runs no cleanup, so it takes no tick off.
// Tests 3 to 5 pinned the sweep itself; they now pin that it is gone and that Save still records the slot snapshot.
test('3. the one-shot runner is gone', () => {
  assert.ok(!/function runAltFlagSweepOnce\(/.test(html), 'no runner');
  assert.ok(!/addEventListener\('load', runAltFlagSweepOnce\)/.test(html), 'nothing runs at load');
});

test('4. the cleanup is gone; Save still records the per-slot snapshot', () => {
  assert.ok(!/function sweepAltFlagPollution\(/.test(html), 'no sweep');
  assert.ok(/target\[period \+ '_slots'\] = _buildSlotSnapshot\(\)/.test(fnBlock('doorWriteEditorMeal')));
  assert.ok(/doorWriteEditorMeal\(overlay\[week\]\[day\], period, name, veg, flags\)/.test(fnBlock('_finishMenuSave')));
});

test('5. nothing at load writes the overlay for a slot-less meal', () => {
  assert.ok(!/concAltFlagSweepV1/.test(html.replace(/\/\/[^\n]*/g, '')), 'the sweep key is read nowhere');
});
