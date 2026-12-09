# The meal panel at breakfast: plate rows (plan, 2026-12-09)

Owner of this line's status: §8 below. It follows the plate rows line (`DOOR_MEAL_PANEL_PLATE_ROWS_PLAN_2026-12-09.md`,
#366 to #369), which drew lunch and dinner only. Jason, 2026-12-09: "Yes, Plan the breakfast rows".

## 1. What and why
At lunch and dinner every other plate (soft or plain, gluten free, diabetic, no dairy, no egg / mustard, bland, no
processed food, anaphylactic) is one quiet row. Each row has a count from the plating engine and one chip, and it asks "What do they get?" when opened.
A plate not made says where its residents eat. At breakfast the panel still shows the older layout:
- a labelled box per plate, and "+ Add a plate for" buttons;
- a soft and plain panel holding every control at once.

The goal is the same at breakfast: the panel reads like the breakfast plating sheet, with one quiet line per plate
until something needs a look. On screen only: Save writes the same fields. The plating sheets, routing, EXPO and HUB see no
change, and no `_meta.version` moves.

## 2. Breakfast today (measured on the frozen publication, 2026-12-06, 163 residents)
- **Stored:** gluten free is named on all 28 breakfasts. The soft plate is named on 2 (Wk1 FRI, Wk4 SUN), one breakfast is
  marked "no soft plate needed", and no breakfast names a diabetic, no dairy, no egg, bland, anaphylactic or no
  processed food plate. 5 of 28 breakfasts have dish boxes (`breakfast_slots`); 23 are menu words only.
- **The engine already runs:** Who gets what has counts at breakfast (`doorWhoGetsWhatModel` is not period-bound). On
  an ordinary breakfast it would seat 8 to 16 residents on a diabetic plate, 2 on a no dairy plate, and 0 or 1 on the
  no egg and no processed food plates.
- **What the sheet prints:**
  - soft: on 15 of the 17 breakfasts with Soft Meals residents (4 on the frozen list), the sheet prints
    "[Supervisor: specify alternative meal]";
  - gluten free: the typed words, with no CONTAINS line. There is no breakfast house plate: with nothing named the sheet
    refuses a final print (`doorBreakfastDefinitionGap`);
  - halal (pork breakfasts): "Halal " + the main words (A5 left breakfast as it was), with no CONTAINS line;
  - diabetic: every Diabetic or Low Carb resident is a green row on the regular plate (.191).
- **What the panel does that is wrong at breakfast:**
  - the halal card reads "Halal main not named" where the sheet prints "Halal Breakfast sandwich…";
  - the soft panel's ready-plate list offers lunch and dinner plates (Plain Chicken Leg…, Baked Basa…, Mashed Potato &
    Gravy) beside the breakfast ones;
  - the gluten free line, read from `DOOR_KITCHEN_ALT_NOT_MADE`, names the lunch house plate (Plain Roasted Chicken…),
    which breakfast does not have.
- **Not available at breakfast, by design:**
  - the plain plate picker and the item cards (F8: `doorAltPlatesActive` excludes breakfast);
  - house plates (the nine `door.plateFor` recipes are lunch and dinner plates).

## 3. Calls for Jason (each with a lean)
| # | Call | Lean |
|---|---|---|
| B1 | Breakfast gets the same rows: one row per plate with its count and chip, plates not made as rows or on the Not needed line, Make one anyway, Show all details opening everything. | Yes. |
| B2 | Gluten free with nothing named at breakfast | Red **Not named: sheet not ready**, the row opens by itself. No "Keep the house default" answer at breakfast (there is no breakfast house plate). Today no breakfast is affected. |
| B3 | Soft with no plate at breakfast | Red **Needs a plate**, as at lunch: the sheet prints the supervisor prompt. On today's data this opens the soft row on 15 breakfasts until each has a plate or "They can eat the regular plate" (one Save each). Alternative: amber at breakfast only. |
| B4 | "What do they get?" at breakfast | **Something else** (the typed words) and the not-made answer; on the soft row also **A ready plate** (B5). Not offered at breakfast: "The regular plate, changed" (no item cards; 23 of 28 breakfasts have no dish boxes) and CODEX house plates (none is a breakfast plate). |
| B5 | The soft row's ready plates at breakfast | Breakfast plates only: Plain English Muffin, Scrambled Eggs, DF Yoghurt & Fruit; Soft Scrambled Eggs, DF Yoghurt & Fruit; Soft Egg & Toast; Rice Porridge; Congee; Yogurt & Fruit. Lunch and dinner keep today's list. |
| B6 | Chip on a named breakfast plate whose allergens the sheet cannot print (every typed breakfast plate today) | Amber **Check allergens**, folded (amber rows do not open). It is the lunch rule (review P2-7): green Ready only when the sheet can say what the plate contains. Every named breakfast plate reads amber until breakfast plates carry allergen ticks. Alternative: grey **Named**, no claim. |
| B7 | The halal card at breakfast | Says what the sheet prints ("Halal Breakfast sandwich, fruit & yoghurt"), not "Halal main not named". |

**Found, not part of this line (a separate call):** the halal plate on Friday breakfasts reads "Halal Ham, Cheese and
Eggs …" (58 residents on the frozen list), because the sheet puts "Halal" in front of the regular words. Ham is pork. What halal residents
actually get on those mornings should be written in the menu (a halal line for breakfast, as A5 did for lunch and
dinner).

## 4. Rules (the plate rows line's, unchanged)
- R1 every input stays in the page while a row is folded; Save, the draft signature and the warnings are unchanged.
- On screen only: no field written on open; no answer writes until pressed; the not-made answer writes nothing new.
- One chip per row, from the same status function as lunch (`doorProwStatus`), with breakfast cases added there, never
  in a second function.
- New inline handlers go through `_escJsAttrCall` and `DOOR_INLINE_HANDLER_ALLOWLIST`; all words escaped.

## 5. Slices
### b1: rows and chips at breakfast (B1, B2, B3, B6, B7)
- `doorFillKitchenAltInputs` and the soft panel draw the row head and body at breakfast (the `_prow` test drops the
  breakfast exclusion). The breakfast body keeps today's controls; F8 cards and the plate picker stay lunch and dinner
  only.
- `doorProwStatus`:
  - gluten free empty at breakfast reads red **Not named: sheet not ready** (B2), the reason the readiness check gives;
  - a named breakfast plate reads amber **Check allergens** unless the sheet's CONTAINS line for that section is known
    (B6; read from `doorSectionAllergenStr` on the draft, never guessed);
  - soft follows lunch (B3).
- `doorProwGetsWords` and the gluten free not-made words at breakfast read the breakfast sheet (no house plate).
- The halal card head at breakfast reads the sheet's halal words (`getAltMeal('halal_alt', ctx)`; B7).
- u4's not-made rows and the Not needed line appear at breakfast once the rows exist (`doorNotMadeModel.on`); Make one
  anyway as at lunch.
- **Gate** `tests/browser/plate_rows_b1.mjs`, on all 28 breakfasts at 2000, 820, 390 and 320 px with made-up
  residents. It fails on `main`. It checks:
  - each row's chip and count equal the collector and the engine;
  - gluten free empty is red, and no breakfast row names the lunch house plate;
  - each soft chip agrees with what the sheet prints;
  - every halal card equals the sheet's halal words;
  - opening changes nothing, and the Save snapshot, signature and warnings equal those with Show all details on;
  - nothing runs past the screen edge.
- **Re-pinned, with dated notes:**
  - `plate_rows_u1` 1g (breakfast now has rows);
  - `plate_rows_u4` 2 (breakfast add buttons become rows and the line);
  - `other_plates_s8` and `two_lists_q` where they read breakfast.

### b2: the question at breakfast (B4, B5)
- `doorProwQuestionHTML` at breakfast offers **Something else** and the not-made answer. The soft row also offers
  **A ready plate**, through Start from `doorSoftStart('ready')` as at lunch, from the breakfast list (B5,
  `doorReadyPlatesFor(period)`). The lunch and dinner list is unchanged.
- The not-made answer's label reads the breakfast sheet (`DOOR_PROW_NOTMADE` with a breakfast case for gluten free: none
  offered, B2).
- **Gate** `tests/browser/plate_rows_b2.mjs`: each answer leaves the meal as its old control does on every breakfast;
  the ready list at breakfast holds only breakfast plates and at lunch is unchanged; nothing is written on open.

### Independent reviews
Each slice gets an independent food-safety review before merge, folded into the PR.

## 6. What stays
- Breakfast keeps no item cards, no plain plate picker and no house plates.
- No breakfast halal or vegan box (A5's call) and no breakfast resolver (back-on-track R-c).
- No data changes. Settling the 15 soft breakfasts and the Friday halal words is menu data for Jason and the kitchen.

## 7. Done when
All 28 breakfasts open with one row per plate, each chip true to what the breakfast sheet prints, and nothing saved or
printed changes.

## 8. Status
| Slice | What | PR | State |
|---|---|---|---|
| plan | this plan | with b1 | drafted; calls B1–B7 for Jason |
| b1 | rows and chips at breakfast (§5) | | not started |
| b2 | the question at breakfast (§5) | | not started |
