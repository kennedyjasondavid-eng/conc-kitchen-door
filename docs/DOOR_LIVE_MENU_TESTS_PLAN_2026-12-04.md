# DOOR live-menu tests: a menu change is not a code fault (plan, 2026-12-04)

Jason, 2026-12-04, on call C1 of `docs/DOOR_LIVE_DATA_TESTS_PLAN_2026-12-04.md`: "Follow lean" (C1a to C1e). The C1b
ruling: when a dish a receipt confirmed leaves the menu, the check notes it and passes; a dish still served that has
lost a confirmed warning fails. Status owner for this line: §7 of this file.

## 1. What is happening

Staff change the menu through Edit Menu, Rex's week sheet, swaps and special meals, and each change publishes straight
to `main`. It rewrites `menu_current.json`, `menu_overlay.json`, `meal_swaps.json`, `special_meals.json` and
`routing_by_meal.json`.

The Nov 6 slice C2a (`docs/C2A_COVERAGE_MAP_2026-11-06.md`) moved the receipts written before it onto a frozen copy of
the menu (`tests/fixtures/menu_regressions_2026-11-06.json`). Every menu receipt written since has been pinned to the
live files again. A survey on 2026-12-04 found 22 test files that pin a dish to a week, day and meal of today's menu.
All 22 pass today. Each will go red the first time staff move, rename or replace that meal, though nothing is broken.

What has already happened:
- the Corn check after the Oct 31 edit;
- the swap checks once the Nov 3 date passed;
- the oat milk check after Rex's Nov 29 sheet moved the cereal breakfast to Wednesday.

Each time someone wrote a dated put-back or re-pin by hand.

The 22 files: `a5_halal_dishes_data`, `sausage_labels_ticks`, `veg_chili_mushroom`, `u1_side_answers`,
`u1_split_boxes`, `vegan_pot_relink`, `wk1_thu_chili_dogs`, `wk4_sun_pasta`, `tue_vegan_oat_milk`,
`link_legs_green_beans`, `plate_items_p4_data`, `halal_dish_box`, `declared_free_vegan`, `label_unchecked` (the
"today" test), `anaph_recipe_bindings`, `special_meal_flags` (its last test), `plate_items_p1`, `plate_lists_f1`,
`plate_list_guard_f1a`, `make_permanent_whole_dish` (test 5), `restore_original` (test 6), and `wk1_thu_halal_dog`.

Unlike resident counts, some menu receipts protect people: "the pork sausage carries Corn" matters for as long as that
sausage is served. Those can't simply become records.

## 2. The rule

> A check on DOOR's live menu protects a **dish**, not a day. It finds the dish wherever it is served now and checks
> the **warning where it acts**: the regular plate's meal ticks for a regular-plate dish, and the vegan or halal plate's
> CONTAINS (DOOR's own plating code) for a dish on those plates. Allergen and meat families are checked as "at least
> these" (more only over-warns). The meal marks are never "at least": a meal that names a halal dish is never
> halal-certified, on any meal. If the dish is no longer served, the check says so in its output ("not on the menu now;
> nothing checked") and passes. A served dish whose plate lost a confirmed warning fails. Its box ticks, recipe link,
> exact words, full tick sets, counts, kept originals and stamps are recorded in a dated note, not re-checked.

Why the plate and not the box (review P1-b): A3a and A4 move ticks between a dish's box, the plate box and the meal
while the plate stays the same, and one recipe can sit in two meals with different box ticks. A box check would go red
when a lead sorts allergens, with no warning lost. A relink to the dish's own record is ordinary work, so a link change
fails only if the plate loses a warning (review P2-b).

A staff removal of a confirmed warning (Save asks, the answer was "take it off") fails the check. That is intended: a
warning coming off a served dish is the one menu change worth an email, and the re-pin records who decided. The label
mark is treated the same way (review P2-c): while a dish confirmed as "label not checked" is served, it keeps the mark or
now has an answer (`declared`, or a link to a checked recipe); otherwise the check fails.

## 3. Slices (one test-only PR)

### M1. A shared finder
`tests/helpers/served_dish.mjs`:
- `servedSlots(menu, match)` walks every week, day and meal, and every box of `<meal>_slots`, list boxes included (an
  array or `{items}`). It returns each item `match` accepts, with where it is.
- Matchers: `byRecipeId(id)`, and `byWords(words)`, which compares `manual`, `displayText` and `recipeName` exactly,
  ignoring case and repeated spaces. A typed dish with generic words (Pasta, Toppings, Rice, Green Beans) is also
  matched by its box role and one other word of its meal's line (review P2-a): `byWords("Pasta")` alone also finds
  Wk3 SUN dinner's starch.
- `plateWarnings(menu)` runs DOOR's plating code (`tests/helpers/corn_gate_runtime.mjs` `engine`) over the live menu
  with no residents, and returns each meal's regular ticks and its vegan and halal CONTAINS. `warns(plate, flag)` reads
  the word DOOR prints for a flag from DOOR's own `flagsToAllergenStr`.
- `whileServed(t, label, hits, check)` runs `check` on each hit, or writes the diagnostic when there are none. It never
  skips silently.
- `datedMealOnSlot` (`tests/helpers/live_data.mjs`) still covers routing checks. The menu files hold the rotation, so the
  finder needs no swap logic.

### M2. The safety receipts become "while served" checks
For each dish a data receipt confirmed, wherever it is served:
- **a regular-plate dish:** its meal's ticks include its confirmed allergen and meat families;
- **a vegan or halal dish:** that plate's CONTAINS names them;
- **a list item** (`platextras`, `vegextras`, `halalextras`) and a line version (`none`) are part of where the dish is
  served: the item's plates are the ones checked;
- **the label mark:** as in §2.

Across every meal (invariants, not receipts):
- a meal that names a halal dish (`_slots.mainalt`, `_halal` or `_mainAlt`) is never halal-certified (review P1-a; it
  holds on all 56 lunches and dinners today);
- a pork meal is never halal-certified (kept);
- a meal that ticks coconut, or another anaphylactic trigger a listed resident's tags name, names an anaphylactic plate
  (review P3; replaces `anaph_recipe_bindings`' six named dinners).

Becomes a dated record in each file: exact words, full tick sets, box flags, recipe links and names, kept originals,
stamps, slot key lists and routing numbers. Each file's note says which of its assertions moved there.

Files: `a5_halal_dishes_data`, `sausage_labels_ticks`, `veg_chili_mushroom`, `u1_side_answers`, `u1_split_boxes`,
`vegan_pot_relink`, `wk1_thu_chili_dogs`, `wk4_sun_pasta`, `link_legs_green_beans` (LGB-1 to 3),
`plate_items_p4_data` (P4D-1, 2 and 4), `halal_dish_box`, `anaph_recipe_bindings`, `wk1_thu_halal_dog`, and
`tue_vegan_oat_milk`. The two breakfast receipts state their own text rule, because 22 breakfasts have no dish boxes:
- wherever a breakfast's regular line serves cereal and milk, its vegan line names oat milk;
- Wk2's moved breakfast keeps its gluten-free plate with no pork (TO-7);
- the kept originals become records.

### M3. The label mark is checked by its effect
`label_unchecked`'s "today" test pins the list of marked items. It becomes: every item marked `labelUnchecked` on
today's menu reads "check label: <dish>" on each plate that serves it, for an allergic resident (made-up residents),
and an unmarked plate reads as it would without the mark. Clearing a mark through "Label read" is a staff answer, not
a fault.

### M4. Tests that only use a live meal as a starting point
`plate_items_p1`, `plate_lists_f1`, `plate_list_guard_f1a`, `make_permanent_whole_dish` test 5 and
`restore_original` test 6 build on a live slot, and throw if it moves. Their starting meals move to a small frozen
fixture, `tests/fixtures/menu_seeds_2026-12-04.json` (Wk3 SAT lunch as published today). The two overlay tests validate
an overlay against the live menu, so a frozen overlay day beside a later menu would conflict (review P2-f): they take
any day the live overlay holds for that period instead.

Two more need attention:
- `declared_free_vegan` tests a behaviour (a soy-free vegan line keeps its floor). It reads Wk3 FRI dinner from the
  frozen fixture instead.
- `plate_items_p1` P1-8 names the meals that hold an "Also on the plate" item. It works that list out from the data
  (W1 THU lunch has held a list since publication 78 and is missing from it). Its sandbox reads
  `snap.platextras === undefined` for that meal (`plate_items_p1_gate.mjs:330`), so it doesn't open list boxes: a
  coverage gap, recorded in the file and left for its own slice.

`special_meal_flags`' last test requires `special_meals.json` to be empty, so it goes red the day staff save a special
meal. It checks the file's shape instead: dated keys and readable entries.

**Browser gates CI runs (review P2-e):** `tests/browser/halal_plate_a5.mjs` (:53, only Wk2 THU dinner reads "not
recorded"; :55 names Halal beef sausages) and `tests/browser/a4_sort_allergens.mjs` (:54, more than 50 allergens to
sort) pin live data. `ci_door_scope.mjs` skips browser gates on data commits, so they would go red on the next app PR.
They get the same treatment: every "not recorded" halal plate is one whose halal dish is typed with its label not
checked, and the sort list is whatever the rule gives (any size). `tests/browser/*` is surveyed the same way.

`tests/advisory/menu-decisions.mjs` pins days too. It doesn't block CI; it is left as it is and named here.

### M5. A menu rehearsal
`tests/menu_churn_gate.mjs`, beside `tests/resident_churn_gate.mjs`. It works on a temporary copy and never writes the
repository:
- every meal holding a receipt dish trades days with another meal of its week and period, as Swap Slots and Rex's
  sheet do;
- one receipt dish's meal is replaced by another meal, so that dish leaves the menu;
- a swap and a special meal are saved for future dates.

The files stay one coherent publication (review P2-d). When two meals trade days, their menu and overlay records
(kept originals included) and their `routing_by_meal.json` entries and `flow.rotation` counts trade too: the residents
are unchanged, so the routing for a meal is the same wherever it is served. The replaced meal takes the other meal's
routing. Every `_meta.flow` stays as it is; `builtFromMenu` is restamped with DOOR's own content hash, as C2a's probe
does. A full rebuild through `routingFor` is not used: it builds a fresh `_meta` with no flow, and it plates from the
built-in recipe list, so seats could move for reasons other than the swap.

It then runs every test file that reads the menu files (and the browser gates CI runs, where a browser is available),
and expects them all green. With `main`'s versions of the converted files put back, it must report red.

### M6. Tidy and confirm
- The four unused put-back files go: `tests/helpers/menu_changes_2026-10-31.mjs` and its fixture,
  `keyed_reads_putback_2026-11-01.json`, `served_privacy_takeout_2026-10-31.json` and
  `slot_swap_whole_meal_putback_2026-11-04.json`. Nothing reads them. `rex_menu_changes_2026-10-30` stays: it runs on
  the frozen menu.
- Fault checks: take Corn off the served pork sausage, unlink the legs, or move the Fajita strips out of "Also on the
  plate". Each must turn its check red.
- Node lane, the browser gates and the rehearsals (resident and menu) run locally. CI on the PR must be green.
- CLAUDE.md's live-data rule gains the menu half.

## 4. What a "while served" check can't see
- A dish replaced by a new dish that has a different recipe ID and different words leaves its check silent. That is
  the ruling (C1b). The new dish's own warnings come from CODEX and the editor's questions, not from a receipt.
- A dish served under a new name with the same recipe ID is still found, by its ID.

## 5. Out of scope
- No change to `index.html`, the publisher, the workflow or any published file.
- The flaky Edit Menu browser check (`menu_edit_no_silent_change`) is its own task.

## 6. Calls
None open: Jason ruled C1a to C1e on the lean on 2026-12-04. If the review finds a question only Jason can answer, it
goes here.

## 7. Status
- 2026-12-04: plan written from the 22-file survey.
- 2026-12-04: independent review (SHIP WITH FIXES) folded: P1-a (meal marks are never "at least"; a meal naming a halal
  dish is never halal-certified), P1-b (check the plate, not the box), P2-a (generic words matched with their box and
  meal), P2-b (a link change is a record), P2-c (the label mark kept or answered), P2-d (the rehearsal trades routing
  and flow with the meal), P2-e (two browser gates), P2-f (overlay tests take a live overlay day), P3s (the
  anaphylactic plate as a rule over all meals; the P1-8 gap named; the advisory check named).
- 2026-12-04: built (M1 to M6), test-only:
  - M1: `tests/helpers/served_dish.mjs` (finder, plate reader; a vegan or halal CONTAINS names gluten as WHEAT or GLUTEN).
  - M2 and M3: 20 receipt files find their dish wherever it is served and check its plate. New invariants: a meal naming
    a halal dish is never halal-certified (12 meals today); every meal ticking a listed resident's trigger (coconut,
    tree nuts, peanuts: 10 meals) names an anaphylactic plate. LGB-4 and P4D-3 read the routing of wherever the dish is.
    Each file's dated note lists what moved to the record.
  - M4: `tests/fixtures/menu_seeds_2026-12-04.json` (Wk3 as published 2026-12-04) for the three plate-item tests; the
    two overlay tests take a live overlay day. P1-8's list sandbox gap is recorded in the file.
  - M5: `tests/menu_churn_gate.mjs` with `tests/helpers/menu_churn.mjs`. It moves all 84 meals a day later with their
    overlay and routing, replaces the Vegetarian Chili lunch, adds a swap and a special meal ahead, and restamps the
    flow receipt with DOOR's flow core (DOOR's own `validatePublishedFlow` accepts the result). 63 files, 611 checks
    green; with `main`'s 22 files put back, 50 red.
  - M6: the four unused put-back files removed; CLAUDE.md's live-data rule gains the menu half.
  - Fault checks (per file, on scratch copies): taking a confirmed warning off where the dish is served, or clearing a
    confirmed label mark, turns its check red; moving the meal to another day keeps it green.
  - Node lane: 1,392 pass, 1 fails as on `main` (`recipe_changed_badge_gate` reads the CODEX clone; CI skips it).
  - **Left for its own slice:** about 119 places in `tests/browser/*` load the live menu into the page and act out a
    scenario on a named meal (e.g. `halal_plate_a5` 2a, 2d, 3, 5, 6; `a4_sort_allergens` 2 to 8). They don't run on a
    staff publish (`scripts/ci_door_scope.mjs` skips browser contracts on data commits), so they send no email, but a
    menu change turns them red on the next app PR. The fix is one frozen copy of the published files the browser gates
    load. `halal_plate_a5` 1b and 1c and `a4_sort_allergens` 1 are converted here.
- 2026-12-07: the browser half ("Left for its own slice" above), test-only (DOOR #347):
  - `tests/fixtures/published_2026-12-06/`, written by `scripts/freeze_published.mjs 9f5537d 2026-12-06`: every root
    `.json` of `main` at `9f5537d` (publication 89, menu exported 2026-12-06T13:11:38.809Z). The menu, overlay, routing,
    summary, dated files and flow receipt are byte for byte. The repository is public, so the resident files are reduced:
    rooms become R001 to R163 (anaphRooms follow), notes and history are dropped, a compliance record keeps its shape but
    not its words, and `recent_log.json` and `learned_nr.json` are empty. A README lists the digests.
  - `tests/helpers/published.mjs` reads it (`published(name)`, `publishedFiles()`) and refuses a name it does not hold;
    it never falls back to the live file. `live(name)` is for a rule over every published meal.
  - 54 files in `tests/browser/` read it instead of the root files. No assertion was loosened. Two gates pinned real
    rooms and now name the same residents' frozen rooms: `plain_plate_options` (613a is R115, 614b is R117) and
    `anaph_recipe_binding`'s staged breakfast capture (R139, R037, R039).
  - On the live files, each on a page of its own: `halal_plate_a5` 1a to 1c, `a4_sort_allergens` 1 and
    `a3a_dish_owns_allergens` 1a, 2a, 2b (1b, which names known additions by day, reads the frozen census).
    `flag_resident_census` and `routing_replay` (by-hand tools describing today's publication) read the live files.
  - **Moved to the frozen copy** (checks over every meal of the publication, which now see the 12-06 publication, not
    later staff edits): `plate_warnings_b` 1, `a3b_answered_plate_floor` 10, `alt_plates_f8`, `answered_fold_d` 1,
    `check_view_g` 1, `dish_line_j` 1, `empty_boxes_i` 1, `every_box_h` 1 and 2, `other_plates_list_e` 1, `plate_cards_c`
    1, `plate_cards_s4b`, `plate_summary_s2b`, `menu_words_kept_s4a`, `line_words_kept`, `what_changes_s5b`,
    `words_type_f` 1, `when_meal_k` 1, `split_box_l` 1 and `served_with_suggest_f6`. Most pin a count or day
    (`meals === 84`, a known list), so they could not run on live data. They test the code on one fixed publication;
    live menus are covered by the node lane's `served_dish` checks (§2) and the three live rules above.
  - `tests/browser_published_fixture_gate.mjs` (node lane, 6 checks): every filesystem read in the browser gates and the
    modules they import is on a reviewed list with its reason (BF-1), none reaches a root file through a generic reader,
    a JSON import or a readdir (BF-1b), `live()` only where named and its page runs one block (BF-2), the frozen files
    match their digests (BF-3) and are one publication by DOOR's own `validatePublishedFlow` (BF-4), the helper refuses
    unknown names (BF-5). Red on `main`'s `tests/browser/`, on a hand edit to a frozen file, and on each of the review's
    bypass probes (`new URL(...)`, `path.join(root, ...)`, `fs.promises.readFile`, a split line, `readdirSync(path.resolve
    ('.'))`, a JSON import, `live(x)`). `.gitattributes` keeps the folder byte for byte on a Windows checkout.
  - `scripts/browser_churn_rehearsal.mjs` (by hand): on a copy, `churnMenu` and `restampFlow` (every meal a day later,
    Wk2 SAT lunch replaced, a swap and a special meal ahead) plus the resident day of `resident_churn_gate` (moved to
    `tests/helpers/resident_churn.mjs`), then every browser gate CI lists. With `main`'s `tests/`: 23 of 76 red. With
    this branch: see the PR for the final run. The odd one, `menu_flow_f6_delivery` (synthetic files, five-second timing
    checks, untouched here), also fails in this container on `main` with no churn.
  - Independent review (FIX FIRST: P1 resident data in a public repository; P2 the whole-menu checks unnamed, BF-1
    bypassable, CRLF on Windows): folded as above.
