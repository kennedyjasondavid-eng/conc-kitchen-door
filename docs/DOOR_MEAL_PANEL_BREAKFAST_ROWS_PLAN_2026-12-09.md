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
- **Found by the review (§9), wrong at breakfast today:**
  - the gluten-free line offers "Use the house default"; pressed, it empties the box, and once saved the sheet refuses to
    print;
  - a contained anaphylactic resident with no separate meal named leaves that row hidden and grey (the sheet is NOT
    READY);
  - the row chips read green Ready, though no breakfast section prints a CONTAINS line;
  - the soft "needs a plate" flag counts the 10 pork breakfasts, where soft residents eat the halal plate.
- **Not available at breakfast, by design:**
  - the plain plate picker and the item cards (F8: `doorAltPlatesActive` excludes breakfast);
  - house plates (the nine `door.plateFor` recipes are lunch and dinner plates).

## 3. Calls for Jason (each with a lean; folded after the plan review, §9)
**Ruled 2026-12-09 (Jason): "Follow leans on all nine, build the slices".** B3 is one fact at every meal: a pork meal
with no soft plate seats its soft residents on the halal plate (`computeSections`), so the soft row asks for nothing
there at lunch and dinner too (six such meals on today's menu read red before b1a).

| # | Call | Lean |
|---|---|---|
| B1 | Breakfast gets the same rows: one row per plate with its count and chip, plates not made as rows or on the Not needed line, Make one anyway, Show all details opening everything. | Yes. |
| B2 | Gluten free at breakfast | There is no breakfast house plate, so nothing offers or performs "Use the house default" at breakfast (today the line does, and it empties the box: review P1-3). Empty reads red **Not named: sheet not ready** and opens. Today no breakfast is empty. |
| B3 | Soft at breakfast | The chip reads the sheet: red **Needs a plate** only where the sheet prints the supervisor prompt (15 breakfasts on today's list). On the 10 pork breakfasts soft residents eat the halal plate and the chip is grey **Halal plate, noted soft** (review P1-4: the flag the panel uses today would turn 25 breakfasts red). Settling the 15 is menu data: name a plate or "They can eat the regular plate". |
| B4 | "What do they get?" at breakfast | **Something else** (the typed words) and the not-made answer; the soft row also **A ready plate** (B5). Not offered at breakfast: "The regular plate, changed" (no item cards; 23 of 28 breakfasts have no dish boxes) and CODEX house plates (none is a breakfast plate). Breakfast answers write through the boxes the breakfast panel already uses (`setAltMealQP`, the typed box), never `doorSoftStart` (dead at breakfast: review P2-1). |
| B5 | The soft row's ready plates at breakfast | Breakfast plates only, each with the allergen families it holds and a fit line for the residents on the row, as the lunch roster has (review P2-5): Plain English Muffin, Scrambled Eggs, DF Yoghurt & Fruit; Soft Scrambled Eggs, DF Yoghurt & Fruit; Soft Egg & Toast; Rice Porridge; Congee; Yogurt & Fruit. A plate a seated resident cannot eat is refused. Lunch and dinner keep today's list. |
| B6 | Chip on a named breakfast plate | No breakfast plate can carry allergen ticks today, so the sheet prints no CONTAINS for any of them. Grey **Named: no allergen list**, folded; never green (review P1-2: today it reads green Ready on every breakfast) and not a permanent amber (P2-4). Green only once a plate can say what it contains. |
| B7 | The halal card at breakfast | Says what the sheet prints ("Halal Breakfast sandwich, fruit & yoghurt"), keeping "Not made: the meat is halal-certified" where that is true. When those words name pork (Friday's "Halal Ham, Cheese and Eggs", 58 residents) the card is red and names the dish (review P2-3), until the menu says what halal residents get. |
| B8 | The anaphylactic plate at breakfast | As at lunch: when the engine contains a resident and no separate meal is named, the row shows red **Not named: sheet not ready** and opens (review P1-1: today it is hidden and grey at breakfast; egg, dairy and gluten are on nearly every breakfast). |
| B9 | The two named soft breakfast plates are stored as `plain` (Wk1 FRI, Wk4 SUN), so the sheet prints "PLAIN: Soft Scrambled Eggs…" only with two plates and the soft row reads them as plain. | Leave the data; the row reads them as they are. The Soft / Plain switch and Split stay lunch and dinner only (review P2-2). Correcting the type is menu data, if Jason wants it. |

**Found, outside this line:** the Friday halal words (B7) are menu data: a halal line for breakfast, as A5 did for lunch and
dinner, is Jason's and the kitchen's to write. No Pork residents on pork breakfasts sit on the halal plate, as at lunch.

## 4. Rules (the plate rows line's, unchanged)
- R1 every input stays in the page while a row is folded; Save, the draft signature and the warnings are unchanged.
- On screen only: no field written on open; no answer writes until pressed; the not-made answer writes nothing new.
- One chip per row, from the same status function as lunch (`doorProwStatus`), with breakfast cases added there, never
  in a second function.
- New inline handlers go through `_escJsAttrCall` and `DOOR_INLINE_HANDLER_ALLOWLIST`; all words escaped.

## 5. Slices (re-cut after the review: safety first)
### b1a: breakfast safety (B2, B3, B6, B7, B8) — fixes what breakfast shows wrongly today
- Split `doorRenderAltEditorFeedback`'s breakfast early return so it skips only the plate picker and item cards: the
  anaphylactic outcome and warning (`anaph-missing`, red) run at breakfast too, and the anaphylactic row shows whenever
  the engine contains anyone (B8).
- `doorWgwLineHTML` and `doorStopPlate` neither offer nor perform the gluten-free default action at breakfast (B2).
- `doorProwStatus` breakfast cases, in that one function: gluten free empty red (B2); soft from the sheet (B3: red only
  where the section prints the supervisor prompt; grey on pork days); a named breakfast plate grey "Named: no allergen
  list" (B6), on both `ready()` paths; never green unless the section's CONTAINS line is known.
- The halal card reads the sheet's halal words, red when they name pork (`doorRecipeNamesPork` over the built words; B7).
- **Gate** `tests/browser/plate_rows_b1a.mjs`, every breakfast, made-up residents including one anaphylactic to eggs,
  each check red on `main`: the anaphylactic row red and shown where contained; no gluten-free default button or action
  at breakfast; no chip green unless its section has a CONTAINS line (today none); the soft chip equal to the sheet on all
  28 including the 10 pork days; the halal card equal to the sheet's words and red on the Friday ham breakfasts; nothing
  saved changes.

### b1b: rows at breakfast (B1)
- `doorFillKitchenAltInputs` and the soft panel draw the row head and body at breakfast; the body keeps today's breakfast
  controls. u4's not-made rows, the Not needed line and Make one anyway follow; `doorNotMadeRowHTML` gets a breakfast
  answer list (B4). A diabetic not-made row says "the regular plate, a green row" (.191).
- **Gate** `tests/browser/plate_rows_b1b.mjs` at 2000, 820, 390 and 320 px: each row's chip and count equal the
  collector and the engine; opening changes nothing; the Save snapshot, signature and warnings equal those with Show all
  details on; nothing past the screen edge.
- **Re-pins** (decided after a full browser run on the b1b build, each with a dated note): at least `plate_rows_u1` 1g,
  `plate_rows_u4` 2, `other_plates_s8`, `two_lists_q`, `plate_warnings_b`, `every_box_h`, `empty_boxes_i`,
  `words_type_f`, `readable_themes_gate`, `menu_edit_no_silent_change`.

### b2: the question at breakfast (B4, B5)
- `doorProwQuestionHTML` and `doorProwAnswer` at breakfast offer **Something else** and the not-made answer, writing
  through the breakfast boxes; the soft row also **A ready plate** from the breakfast list (B5), through `setAltMealQP`,
  each plate with its families and a fit line, a plate a seated resident cannot eat refused.
- **Gate** `tests/browser/plate_rows_b2.mjs`: each answer leaves the meal as its old control does on every breakfast; the
  ready list at breakfast holds only breakfast plates and refuses a misfit; lunch and dinner unchanged; nothing written on
  open.

### Independent reviews
Each slice gets an independent food-safety review before merge, folded into the PR.

## 6. What stays
- Breakfast keeps no item cards, no plain plate picker and no house plates.
- No breakfast halal or vegan box (A5's call) and no breakfast resolver (back-on-track R-c).
- No data changes. Settling the 15 soft breakfasts and the Friday halal words is menu data for Jason and the kitchen.

## 7. Done when
All 28 breakfasts open with one row per plate, each chip true to what the breakfast sheet prints, and nothing saved or
printed changes.

## 8. Status (line done, 2026-12-10)
| Slice | What | PR | State |
|---|---|---|---|
| plan | this plan, reviewed (FIX FIRST, folded §9); B1–B9 ruled on the leans | #371, with b1a | ruled |
| b1a | breakfast safety (§5) | #371 | merged, `v31-standard.209` |
| b1b | rows at breakfast (§5) | #372 | merged, `v31-standard.210`; review SHIP WITH FIXES, folded (B6 amended on the safe side: a named breakfast diabetic, no-dairy or no-egg plate reads amber Check allergens, its CONTAINS line coming from the main meal) |
| b2 | the question at breakfast (§5) | #373 | merged, `v31-standard.211`; review SHIP WITH FIXES, folded (one fit check for the ready list, the old quick picks and typed words, with a red warning and a Save hold; the fit line names who to check the labels for) |

## 9. Review (independent, 2026-12-09: FIX FIRST), folded
- **P1-1** the anaphylactic plate at breakfast was missing from the plan and today reads hidden and grey while the sheet is
  NOT READY (measured with an egg-anaphylactic made-up resident on four breakfasts): B8, slice b1a.
- **P1-2** every breakfast chip read green Ready (`DOOR_PROW_FACTS` is never set at breakfast) while no breakfast section
  prints a CONTAINS line: B6, both `ready()` paths, gate "no false green".
- **P1-3** the gluten-free line offers "Use the house default" at breakfast today; pressed, it empties the box and the
  sheet refuses to print: B2, slice b1a.
- **P1-4** the soft flag the panel uses ignores pork days, so red would show on 25 breakfasts, not 15; the chip reads the
  sheet: B3.
- **P2-1** `doorSoftStart` does nothing at breakfast; breakfast answers write through the breakfast boxes: B4, b2.
- **P2-2** Split and the kind switch stay lunch and dinner; the two stored soft breakfast plates are `plain`: B9.
- **P2-3** the halal card would confirm "Halal Ham…" quietly; red when the built words name pork: B7.
- **P2-4** a permanent amber cries wolf; grey "Named: no allergen list": B6.
- **P2-5** the ready list carries families and a fit line, and refuses a misfit: B5.
- **P2-6** the re-pin list grows; decided after a full browser run: b1b.
- **P3** No Pork on pork breakfasts named (§3); a breakfast answer list for not-made rows and diabetic words (b1b);
  b1 split into b1a (safety) and b1b (rows).
