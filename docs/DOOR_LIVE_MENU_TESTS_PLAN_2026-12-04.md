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

> A check on DOOR's live menu protects a **dish**, not a day. It finds the dish wherever it is served now (by recipe ID,
> else its exact words) and checks what was confirmed for it: its allergen ticks (at least those; more only
> over-warns), its recipe link, its plate, and the label mark's effect on the plates. If the dish is no longer served,
> the check says so in its output ("not on the menu now; nothing checked") and passes. A dish still served that has lost
> a confirmed warning or link fails. Exact words, full tick sets, counts, kept originals and stamps are recorded in a
> dated note, not re-checked against today's files.

A staff removal of a confirmed tick (Save asks, and the answer was "take it off") also fails the check. That is
intended: a warning coming off a served dish is the one menu change worth an email, and the re-pin records who decided.

## 3. Slices (one test-only PR)

### M1. A shared finder
`tests/helpers/served_dish.mjs`:
- `servedSlots(menu, match)` walks every week, day and meal, and every box of `<meal>_slots`, list boxes included (an
  array or `{items}`). It returns each item `match` accepts, with where it is.
- Matchers: `byRecipeId(id)`, and `byWords(words)`, which compares `manual`, `displayText` and `recipeName` exactly,
  ignoring case and repeated spaces.
- `whileServed(t, label, hits, check)` runs `check` on each hit, or writes the diagnostic when there are none. It never
  skips silently.
- `datedMealOnSlot` (`tests/helpers/live_data.mjs`) still covers routing checks. The menu files hold the rotation, so the
  finder needs no swap logic.

### M2. The safety receipts become "while served" checks
For each dish the 14 data receipts confirmed:
- **ticks:** the box's ticks include the confirmed ones;
- **link:** the recipe ID (and name) is the confirmed one;
- **plate:** list items stay in their box (`platextras`, `vegextras`, `halalextras`), and line versions (`none`) stay;
- **the meal:** a regular-plate dish's meal ticks include its confirmed ticks (the W1b rule; a vegan- or halal-only dish
  adds nothing to the meal);
- **halal:** a halal box dish is never pork, and a pork meal is never halal-certified (already an invariant; kept).

Exact full tick sets become "at least". Words, originals, stamps, slot key lists and routing numbers move to each
file's dated note.

Files: `a5_halal_dishes_data`, `sausage_labels_ticks`, `veg_chili_mushroom`, `u1_side_answers`, `u1_split_boxes`,
`vegan_pot_relink`, `wk1_thu_chili_dogs`, `wk4_sun_pasta`, `link_legs_green_beans` (LGB-1 to 3),
`plate_items_p4_data` (P4D-1, 2 and 4), `halal_dish_box`, `anaph_recipe_bindings` (each coconut dinner found by its
dish: the coconut tick and a named anaphylactic plate), `wk1_thu_halal_dog`, and `tue_vegan_oat_milk`:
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
fixture, `tests/fixtures/menu_seeds_2026-12-04.json` (Wk3 SAT lunch and the Wk3 TUE overlay day, as published today).

Two more need attention:
- `declared_free_vegan` tests a behaviour (a soy-free vegan line keeps its floor). It reads Wk3 FRI dinner from the
  frozen fixture instead.
- `plate_items_p1` P1-8 names the meals that hold an "Also on the plate" item. It works that list out from the data
  (W1 THU lunch has held a list since publication 78 and is missing from it). Why the check still passes without it
  is looked at during the build, and fixed or reported.

`special_meal_flags`' last test requires `special_meals.json` to be empty, so it goes red the day staff save a special
meal. It checks the file's shape instead: dated keys and readable entries.

### M5. A menu rehearsal
`tests/menu_churn_gate.mjs`, beside `tests/resident_churn_gate.mjs`. It works on a temporary copy and never writes the
repository:
- every meal holding a receipt dish trades days with another meal of its week and period, as Swap Slots and Rex's
  sheet do;
- one receipt dish's meal is replaced by another meal, so that dish leaves the menu;
- a swap and a special meal are saved for future dates.

The publication is rebuilt as DOOR publishes it: the menu exporter, the plating engine's routing, the summary and the
`builtFromMenu` stamps (the code C2a's probe `tests/checks/c2a_variation.mjs` runs, moved into a shared helper the
probe and the rehearsal both use). It then runs every test file that reads the menu files, and expects them all
green. With `main`'s versions of the 22 files put back, it must report red.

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
