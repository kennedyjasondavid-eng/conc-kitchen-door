# Wk1 THU lunch: the chili cheese dogs' parts on DOOR's plate (F4 data, publication 78), 2026-11-30

HOUSE plate final-state plan (`conc-kitchen-house/docs/HOUSE_PLATE_FINAL_STATE_PLAN_2026-11-30.md`) §5 F4, with Jason's
ruling on C3 (2026-11-30): "Not sure on toppings, keep vague for now and categorical, and don't worry about allergens for
now".

## What changed
Wk1 THU lunch ("Chili Cheese Hot Dog, Seasonal Side"; the dinner is the roast chicken legs) gains two "Also on the plate"
items (`lunch_slots.platextras`, stored as a list, the first published list):
- **Vegan Chili**, linked to CODEX `vegan-chili`, ticks from the CODEX record (Nightshades, Spicy, Beans). One batch for
  every plate (dish-parts R1, R9).
- **Toppings**, typed, no recipe, no ticks, not answered (no "Nothing to declare"). Toppings stays vague per Jason's C3
  ruling and is marked label not checked (C2's `labelUnchecked`, as A5 marked the typed halal sausages), so allergic
  residents are told to check it: DOOR's plates list "check label: Toppings" on every plate, and HUB's regular, vegan and
  halal lines for the meal read "Information unavailable" (HUB `menuLineFlags`, `origin/main` `3d8d3a1`). Without the mark
  a typed item with no ticks read as nothing (independent review of #327, P2).

Neither has a line version, so the regular, vegan and halal plates all get both. `inName: false`: the menu words don't
move.

| Plate | Holds |
| --- | --- |
| Regular | Chili Cheese Hot Dog (typed, Rex's words), Seasonal Side, Vegan Chili, Toppings |
| Vegan | Vegan Chili Cheese Hotdog (typed, Rex's words), Seasonal Side, Vegan Chili, Toppings |
| Halal | Halal Beef Hot Dog (typed, Rex's words), Vegan Chili, Toppings |

- Buns are stock (R5): no item. The meal keeps its Gluten tick.
- Words unchanged: `lunch`, `lunch_veg`, `lunch_halal`, `lunch_mainItem`, `lunch_sides`.
- **Meal ticks:** every tick kept; the linked chili adds **Spicy** and **Beans** (CODEX's list; a link brings its
  allergens, never quieter). Nothing comes off. `halalCertifiedMeat` stays false (a pork meal).
- **Routing:** Wk1 THU lunch identical (Vegan 12, Halal 57, Gluten Free 3, Soft 2, Regular 93; `_components` the same).
  The meal has no bland plate, so No Spicy residents stay on the regular plate, warned as on any spicy meal; No Beans
  residents are warned as on any Beans meal.

## How
Through Edit Menu in DOOR's own page (headless Chromium, the W6 method, against an in-memory GitHub holding the kitchen
files at `main` `1045df8`, CODEX feed and shared Library of 2026-11-30): open Wk1 THU lunch, pick Vegan Chili in Also on
the plate, + Add another item, type Toppings and mark it label not checked, Save, then one publish (sequence 78). Save asked one question, the red
anaphylactic one ("The label of Toppings is not checked … Check it before serving rooms 213, 1213, 607a"), answered
"I understand, save"; the label mark is the point. Files moved:
`menu_current`, `menu_overlay` (the day stamped, the meal's original kept), `routing_by_meal`, `door_state`,
`registry_summary` (stamps only), `change_log`, `recent_log`, `door_flow_publication`.

## The dogs (why the main, vegan and halal boxes keep Rex's words)
The plan names Pork Sausages, Halal Beef Sausages and Vegan Hotdog; CODEX has no records for them, so nothing is linked.
EXPO judges a typed main, vegan or halal box by the menu words' first dish, not by the box's own text, so writing EXPO's
names into the boxes would change nothing for EXPO and would rewrite the menu words (D4). The boxes keep Rex's words.

EXPO's §4 reading of those words today (`_doorBoxWordsVerdict`, EXPO `origin/main` `cb3da7f`): "Chili Cheese Hot Dog",
"Halal Beef Hot Dog" and "Vegan Chili Cheese Hotdog" are **needs-plan**; "Pork Sausages" (alias), "Halal Beef Sausages"
(alias of Beef/Halal Sausages), "Vegan Hotdog" (alias), "Toppings" (exact) and "Vegan Chili" (exact) are known. The dogs
plan today through EXPO's hard-coded `COMPOUND_SPLITS` rows for the three meal words. **For F5:** when those rows retire,
EXPO needs a `NAME_ALIASES` spelling for each of the three meal words (to Pork Sausages, Beef/Halal Sausages, Vegan
Hotdog), or the dogs become needs-a-plan cards; the chili and toppings then plan from DOOR's plate.

## EXPO on the new menu
EXPO `origin/main` `cb3da7f` (read only, a worktree), its real engine on DOOR's menu before and after, CODEX's
`recipe_production.json` and shared Library, clock 2026-11-30: **the board is identical (543 jobs, 0 moved)**, rerun after the label mark too. Wk1 THU
lunch:
- Vegan Chili: one Bloor COOK on Wk1 MON (the pin, 80 lbs), Bag TUE, COLD send on the AM van WED, Rex reheat THU.
- One dog job per plate: Pork Sausages (regular, 105), Beef/Halal Sausages (halal, 155), Vegan Hotdog (vegan).
- Toppings: a Rex STAGE card, suppressed. Seasonal Side as before.
- No needs-a-plan card; no unknown slot id. EXPO's plate-items receipt reads both items as `already` (the words plan
  them), so nothing doubles.

## Gates
- `tests/wk1_thu_chili_dogs_gate.mjs` (4, F4-1 includes the Toppings mark), red 2/4 on `main` `1045df8` (F4-2 and F4-4 lock what must not change).
- Re-pinned with dated notes (census of published meals; the first stored list): `plate_list_guard_f1a_gate` F1a-10 and
  `plate_lists_f1_gate` F1-7 (the sheet line names every item; a list saves as the same list), browser
  `plate_cards_s4b` (a list item sits in its box's card), browser `a4_sort_allergens` (reads the boxes flat), `label_unchecked_gate` (the published marks gain Wk1 THU
  lunch's Toppings, listed on the regular, vegan and halal plates; its harness loads the list helpers).
- Node suite 1,399 of 1,401, 1 skipped; the one failure, `recipe_changed_badge_gate` (Olive Oil Mashed Potato (Vegan),
  read from the sibling CODEX clone), fails the same on `main`.
- Browser (local Chromium): menu_edit_no_silent_change, plate_summary_s2b, typed_dish_s3, menu_words_kept_s4a,
  line_words_kept, plate_cards_s4b, a3a, a3b, a4, library_recipe_lookup_boundary, plate_lists_f1, alt_plates_f8,
  served_with_suggest_f6, meal_marks_kept, what_changes_s5b pass. `plain_plate_options` failed its last check twice when
  run beside other gates, then passed three runs alone (and on `main`); a timing flake, noted.

## For Jason
- The meal now carries Spicy and Beans from the chili. Say if the chili on the dogs should read otherwise in CODEX.
- Toppings stays vague and unanswered, on all three plates (the vegan plate's toppings are its own; nothing in DOOR says
  which).
- The plan's F4 text (Toppings as a CODEX record; a gate on the bun's Gluten in the plate box) predates the C3 ruling;
  the meal's Gluten is still the main box's.
- The offline recipe list built into DOOR has Vegan Chili without Beans (CODEX added it later), so offline the sort list
  reads the meal's Beans as held by the chili box; the advisory drift check reports this.
- After merge: republish EXPO once (its board does not change).
