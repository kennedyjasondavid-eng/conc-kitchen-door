# Receipt: the Wk1 WED breakfast halal plate says halal beef sausage (data, publication 106, 2026-12-10)

Jason, 2026-12-10: "Make the Wednesday halal sausage say halal beef sausage". Raised by the breakfast rows b1a review:
Wk1 WED breakfast had no halal line, so the plating sheet made one from the pork line and printed
"Halal Scrambled eggs & sausage, fruit & yoghurt, roll".

Asked about the same sausage breakfast on Wk2 TUE, Wk3 THU and Wk4 THU, Jason answered "just leave as halal": those
three keep no halal line and print "Halal Scrambled eggs & sausage, …" as before.

## What changed
| Meal | Halal plate before | Halal plate after |
|---|---|---|
| Wk1 WED breakfast | Halal Scrambled eggs & sausage, fruit & yoghurt, roll (made from the pork line) | Scrambled eggs & halal beef sausage, fruit & yoghurt, roll |

- `menu_current.json`: `menu.1.WEDNESDAY.breakfast_halal` added. Nothing else on the menu moves: no tick, part, slot or
  other meal.
- `menu_overlay.json`: the same field, and the day's edit stamp. The meal already had a kept original
  (`breakfast_original`), which stays, so Put back the original still works.
- `routing_by_meal.json`: section counts unchanged (Halal 57). Wk1 WED breakfast's `_components` renames the halal
  dish: "Halal Scrambled eggs & sausage" 57 becomes "Scrambled eggs & halal beef sausage" 57.
- `change_log.json` and `recent_log.json`: one entry each, by Jason Kennedy. Under the newest-10 rule one older
  change-log entry loses its before-copy.
- `door_state.json`, `registry_summary.json`: stamps only. `door_flow_publication.json`: sequence 105 → 106.
- EXPO plans no breakfast, so its board does not move.

## How (the W6 method)
1. DOOR's own `index.html` (`main` `74dec0c`) ran in headless Chromium, seeded as a computer that took publication 105,
   reading the kitchen files through DOOR's test transport (`RecoveryRemote`), with today's CODEX feed and
   `library_public.json` from Pages and `sites.json` from conc-kitchen-house.
2. A control run with no edit rebuilt publication 105, with only stamps differing.
3. The edit was written as DOOR's overlay writers write a permanent change: the meal as it was (`doorMealCopy`), only
   `breakfast_halal` set in the overlay day, `doorNoteMealChange`, `saveMenuBaseOverlay`, and the change-log entry Edit
   Menu appends. Edit Menu's Save was not used: breakfast has no halal box to type it in.
4. One `publishToGitHub(true)`.
5. The test transport answers a raw read as base64, so DOOR read the kitchen change log as empty and sent only this
   computer's 90 days (the real app reads it as the file). `change_log.json` was rebuilt as `doorPushChangeLog` merges:
   the kitchen copy at `74dec0c` with the new entry first, this computer's copy winning an id both hold, before-copies
   on the newest 10 only.

## What the sheet prints
DOOR's plating engine on Wk1 WED breakfast: the halal section (Halal, incl. No Processed and Soft Meals) reads
"Scrambled eggs & halal beef sausage, fruit & yoghurt, roll". No resident changes plate.

## Raised, not changed
Room 901 (No Beef, No Pork) eats from this halal plate. The sheet prints no "no beef" note for it, before or after:
DOOR reads no allergen line for a breakfast halal plate (it reads none from the words). That was true while the
sausage was beef and unnamed; the plate now names the beef.

## Checks
- `tests/halal_beef_sausage_breakfast_gate.mjs` (3), red 1/3 on `main` `74dec0c`.
- Node suite 1429 pass, 0 fail, 1 skipped. Browser gates that read the live files (`halal_plate_a5`,
  `a3a_dish_owns_allergens`, `a4_sort_allergens`) pass.
