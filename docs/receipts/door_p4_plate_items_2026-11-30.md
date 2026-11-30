# Receipt: Wk3 SAT lunch's Fajita Chicken Strips go in "Also on the plate" (plate-items P4, publication 74, 2026-11-30)

HOUSE plate-items plan `conc-kitchen-house/docs/HOUSE_PLATE_ITEMS_PLAN_2026-11-30.md` §P4, the trigger case's data.
Wk3 SAT lunch reads "Chicken a la King, Sweet Potato Biscuit" (Rex's words), but the plate also holds bought Fajita
Chicken Strips. Until now nothing on DOOR's menu said so: the chicken rested on a loose Chicken tick in the plate box
("On the plate but no dish names it", A3a), and EXPO planned the strips from a hand-added job.

Order: P1 (DOOR v31-standard.167, #315) is on `main`; P2a + P2b (EXPO v9.49.179, conc-kitchen-expo #701) is on EXPO's
`main`; P3 (CODEX #442, data edition `2026-11-30-fajita-strips-p3`, and the shared Library copy `571b144`) is in.

## What moved

Wk3 SATURDAY lunch, in `menu_current.json` and `menu_overlay.json` (`lunch_slots` only):

| Box | Before | After |
| --- | --- | --- |
| `platextras` ("Also on the plate") | none | **Fajita Chicken Strips**, linked to CODEX `fajita-chicken-strips`, `inName: false`, `lines.vegan {mode: 'none'}` (off the vegan plate, #314's default), ticks Chicken and Halal-certified meat (typed facts), `labelUnchecked: true` (C2: CODEX's label is not read yet) |
| `plate` ("On the plate but no dish names it") | `{ flags: { hasChicken: true } }` | gone: the Chicken tick is now the strips' |

Also, as any Save writes: `change_log.json` and `recent_log.json` gain one entry each (by Jason Kennedy); the overlay's
`dayEditedAt` / `dayEditedBy` for `3|SATURDAY`; publication 73 → 74 on every stamped file.

## What did not move

- **Words:** the meal name, `lunch_veg`, `lunch_mainItem`, `lunch_sides`, the halal and no-pork lines and every
  alternative. Nothing anywhere names the strips.
- **The main:** still linked to Garden a la King, shown as "Chicken a la King" (call C2).
- **Meal ticks:** `lunch_flags` is unchanged, Chicken and Halal-certified included. The meal is not a pork meal, so halal
  residents still eat the regular plate, which now holds the strips.
- **Routing:** every count, and `_components`, unchanged (Regular 151, Vegan / Vegetarian 12, Gluten Free 4). The
  strips are not a component: `_components` comes from the plating engine's plate text, which is Rex's words.
- **Every other meal.**

The routing file's recipe block also reads the strips as `allergenState: "unknown"` (CODEX #442); the control run below
moves that too, so it is the edition's, not this change's.

## How (the W6 method)

1. DOOR's own `index.html` (`main` `8dcb6f9`, v31-standard.167) ran in headless Chromium on Toronto time, seeded as a
   computer that took publication 73, reading and writing the kitchen files through DOOR's test transport
   (`tests/helpers/door_publish_recovery_box.mjs` `RecoveryRemote`). CODEX's `DOOR_RECIPE_DATA.json` and
   `library_public.json` were built with CODEX's own `scripts/build-pages.mjs` from `main` `0360aec` and
   `shared-library` `571b144` (the strips: `allergens: null`, halal, `fajita-chicken-strips`). HOUSE `sites.json` live.
2. A **control run** with no edit published publication 74 with stamps only (plus the edition's recipe block, above).
3. The change, through Edit Menu's own path:
   - `openMenuEdit(3, 'SATURDAY', 'lunch')`;
   - `slotSelect('xtra', 'Fajita Chicken Strips')`: the pick in Also served. DOOR linked it with no flags and the label
     mark (C2), took it off the vegan plate (#314: the words name chicken), and asked P1's question;
   - a click on **It's part of the dish (keep Rex's words)**, which moved the item record as it was to Also on the plate;
   - Chicken and Halal-certified ticked on the item (`slotToggleFlag`);
   - the loose Chicken box in "On the plate but no dish names it" unticked;
   - `saveMenuEdit()`. It asked one question, the red anaphylactic one ("The label of Fajita Chicken Strips is not
     checked, so its allergens are unknown. Check it before serving …", three anaphylactic rooms), answered Save. No
     removal question (the Chicken tick stays on the meal through the strips); the halal check, where shown, was
     answered yes, as the meal already stands (halal-certified).
4. One `publishToGitHub(true)`, ok, publication 74.

## On the plating sheet

With the label not read, every resident with an allergen restriction on a plate holding the strips reads
"check label: Fajita Chicken Strips" (an anaphylactic resident in red, ANAPHYLACTIC); the vegan plate does not hold
them. On the published resident list that is 33 of 167 residents at this meal, 2 of them anaphylactic; no vegan-plate
resident. The sheet also prints "Also on the plate: Fajita Chicken Strips" under the meal (P1). Once someone reads the
box, CODEX records the allergens and DOOR's label check clears the mark.

## EXPO (checked, not changed here)

EXPO `main` `b42cdb4` (v9.49.179), run on this `menu_current.json` with its P2 gate's frozen CODEX feed: one
"Fajita Chicken Strips" job, a COOK at Rex on Wk3 SAT, serving Wk3 SAT LUNCH, `_plateItem`, no thaw, bag, van or Bloor
step, no needs-a-plan card (`__PLATE_ITEMS__.planned` has it once). No identity-shadow row for `platextras`. On the
kitchen computer the hand-added strips job stands in for it until removed; EXPO says "DOOR now lists this on the plate.
You can remove the hand-added job." (plan P4: remove it, then republish EXPO once).

## Checks

- `tests/plate_items_p4_data_gate.mjs` (4), red 3/4 on `main` `8dcb6f9` (P4D-3, the routing counts, is the lock):
  the item and where the tick went; the main, words and meal ticks unchanged; routing counts unchanged; made-up
  residents and the published list (counted, never named) on the plating check.
- Re-pinned with dated notes:
  - `label_unchecked_gate`: two marks today (Wk2 THU dinner's sausages and these strips); this meal lists the strips on
    the regular plate, never the vegan plate.
  - `plate_items_p1_gate`: its frozen case starts from the meal as it was before P4; P1-8 expects the published strips
    to save as they are, and no other meal with the box.
  - browser `library_recipe_lookup_boundary` and `plain_plate_options`: they compare with an older baseline build, which
    does not know the box, so it is set aside for their identity checks (as A5 set aside the typed label mark).
- Node suite: 1333 pass, 1 skipped; the one failure, `recipe_changed_badge_gate` 5 ("Olive Oil Mashed Potato (Vegan)"
  against the sibling CODEX checkout), fails the same on `main` and skips in CI (no CODEX copy beside DOOR).
- CI browser gates: 57/58. `menu_flow_f6_delivery` failed different timing checks on two runs (V4 on the second), the
  known local flake, also on `main`.

## After merge

1. In EXPO, remove the hand-added strips job (EXPO offers it), then republish EXPO once (Menu & Board → Review DOOR
   menu → Apply), so EXPO and HUB read the strips from DOOR.
2. Read the strips' box label; record it in CODEX (and the shared Library copy).
