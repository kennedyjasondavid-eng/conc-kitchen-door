// tests/helpers/published.mjs — 2026-12-07: one frozen copy of DOOR's published files for the browser scenario gates
// (docs/DOOR_LIVE_MENU_TESTS_PLAN_2026-12-04.md §7, "Left for its own slice").
//
// Staff menu changes and the day's resident changes publish straight to main and rewrite the root JSON files. The
// browser gates in tests/browser/ act out a scenario on a named meal (Wk2 THU dinner, Wk1 MON dinner, ...) and used to
// load those live files into the page, so the next app PR after a publish went red though nothing was broken
// (scripts/ci_door_scope.mjs skips browser gates on the data commit itself). A scenario gate now starts from the copy
// below, read through this helper, so a menu or resident change never moves its starting meal.
//
// The copy: every root .json of main at 9f5537d (publication 89, rexdale-f4-2026-11-09, menu exported
// 2026-12-06T13:11:38.809Z), written by scripts/freeze_published.mjs. The menu, overlay, routing, summary and dated
// files are byte for byte, so they stay one publication; the repository is public, so the resident files are reduced
// (rooms R001 to R163, no notes or history, no recent log or learned answers). Its README.md lists each file with its
// sha256. Never edit a file in it by hand; to move the gates to a newer publication, run the script with a new date,
// change PUBLISHED_AS_OF, and re-run the browser gates.
//
// A check over every published meal that is a true invariant (a rule, not a scenario) may keep reading the live files
// with live(), on a page of its own: halal_plate_a5 1a to 1c, a4_sort_allergens 1 and a3a_dish_owns_allergens 1a, 2a
// and 2b do. tests/browser_published_fixture_gate.mjs holds the browser gates to this: any other read fails there.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const PUBLISHED_AS_OF = '2026-12-06';
export const publishedDir = path.join(repoRoot, 'tests', 'fixtures', 'published_' + PUBLISHED_AS_OF);

// Every file of the frozen publication, by name.
export const publishedNames = () => fs.readdirSync(publishedDir).filter((n) => n.endsWith('.json')).sort();

// One file of the frozen publication, parsed. A name the copy does not hold is an error, never a fall back to live.
export function published(name) {
  const file = path.join(publishedDir, path.basename(String(name)));
  if (path.basename(String(name)) !== String(name) || !fs.existsSync(file)) {
    throw new Error('tests/helpers/published.mjs: ' + name + ' is not in the frozen publication ' + PUBLISHED_AS_OF);
  }
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

// Every file of the frozen publication, as { name: parsed } (the shape the publisher harness gates boot from).
export const publishedFiles = () => Object.fromEntries(publishedNames().map((n) => [n, published(n)]));

// A live root file, for an invariant over every published meal only (see above).
export function live(name) {
  return JSON.parse(fs.readFileSync(path.join(repoRoot, path.basename(String(name))), 'utf8'));
}
