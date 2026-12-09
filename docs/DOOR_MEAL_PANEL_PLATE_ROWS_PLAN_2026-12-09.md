# DOOR meal editor: every plate one row, one question (plan), 2026-12-09

Owner of this line's status: §9 below. Follows the two-lists line (`DOOR_MEAL_PANEL_TWO_LISTS_PLAN_2026-12-07.md`,
complete). Proposal and mockups: https://claude.ai/artifact/ (the "Meal panel plates rethink" page, 2026-12-09; its
source is not in the repo).

## 1. Why
Jason, 2026-12-09, with a screenshot of Wk3 TUE lunch zoomed out: "It still feels a bit overcomplicated, with plain/soft
having a dropdown, then gluten free having its own area, then an 'add plate' button area for other types of alt meals.
Plus the '+ A second plain plate They can eat the regular plate' in the plain/soft that isn't immediately clear which
category we're talking about. … create a simple and clear but still powerful edit panel that unfolds as it's needed in an
intuitive way." Then, on the proposal: "This looks really promising. Follow leans on all six, build the slices; create
implementation plan, review it and review per slice."

What the proposal found on Wk3 TUE lunch (`v31-standard.204`):
1. Six ways set one plate: Start from, the ready plate list, Type the plate, the house plate list, the words box and
   Change items. Nothing says which one wins.
2. "Soft" in the type list looks like the plate's name; it is its type.
3. "+ A second plain plate" and "They can eat the regular plate" have no subject.
4. Gluten free is built differently: a bare box, its own house plate list and a card, no Start from and no Stop.
5. Plates nobody needs get buttons ("+ No dairy (0)"); the two that matter (Diabetic 16, Bland 4) look the same.
6. Facts said twice: the count in the Stop line and under the list; Contains three times.

Vision: each plate reads the way the plating sheet reads: who gets it, what is on it, what it contains. It is one
quiet line until something needs a look or someone asks. Opened, it asks one question, "What do they get?", and every
answer says what happens to the residents before Save.

## 2. Rulings (Jason, 2026-12-09: "Follow leans on all six")
| # | Call | Ruling |
|---|---|---|
| P1 | Plates nobody on the list needs | One grey line, "Not needed on this meal: …", with **Make one anyway** (which shows the add buttons as today). |
| P2 | Plates not made but needed (Diabetic 16, Bland 4) | Rows of their own, answered "The regular plate, noted", with the note the sheet prints. |
| P3 | Soft and plain | One "Soft or plain" row; inside, a switch on the plate: **This plate is: Soft (texture) / Plain (no seasoning)**. |
| P4 | A second plain plate | In the row's **⋯**: "Split: some residents get another plate", saying who would move. |
| P5 | Gluten free with nothing named | Amber **House default** chip; opened, **Keep the house default** is offered first. |
| P6 | Regular, Vegan and Halal | In the same list: one "Who gets what" from Regular down. |

## 3. Rules every slice keeps
- **On screen only.** Save writes the same fields as today: the kitchen plate fields (`<period>_gfAlt` … `_noProcessedAlt`),
  `_altMeals`, `_altMealsNone`, `_softAlt`, `_slots.alts`, the vegan and halal boxes and line versions. Plating sheets,
  `routing_by_meal.json`, EXPO and HUB see no change. Every new control calls an existing writer
  (`doorUsePlainPlate`, `doorSoftStart`, `doorStopPlate`, `doorAddPlateRow`, `setAltMealsNone`, `updateAltMealType`,
  `addAltMeal`, `doorAltPlateTyped`); none writes a field itself.
- **R1:** every input stays in the page while folded (`hidden`, never removed), so the draft signature, the Save snapshot
  and the warnings read the same boxes. New controls are buttons (never inputs), so they are not in the signature.
- **A warning is never hidden.** A folded row carries its chip with the count from the warning collector
  (`doorPlateWarnings().other` filtered by plate, which already counts boxes hidden by `hidden`). A row holding a red
  (`danger`) warning, or the soft row while it needs a plate, opens by itself and cannot fold while it does.
- **Show all details** opens every row and every old control, as today (`doorApplyEveryBox`).
- **Counts come from the engine** (`DOOR_LAST_WGW`, `doorRenderAltEditorFeedback`); with no resident list a row says
  "counts not available", never 0. The Stop, house default, never-stopped and no-list sentences are kept word for word.
- **Breakfast** keeps today's kitchen plate boxes (S8): rows, chips and the question are lunch and dinner only.
- Plain words, escaped at every sink (`escapeHtml`, `_escAttr`, `_escJsAttrCall`); new handlers on
  `DOOR_INLINE_HANDLER_ALLOWLIST`; no apostrophes in new comments.

## 4. The row (u1)
Every plate under Regular, Vegan and Halal (the soft or plain row `#mc-alt-meals`, and each shown `.mc-kalt-row`) gets a
head and a body:
- **Head** (`.door-prow-head`, a button with `aria-expanded`, `aria-controls` the body): the plate's name, its count
  (engine), what they get in words, and one chip. Pressing it opens or closes the body (`doorProwToggle`, allowlisted;
  `DOOR_PROW_OPEN`, reset when a meal opens, kept after Save).
- **Body** (`.door-prow-body`, `hidden` when folded): everything the row holds today, unchanged in u1.
- `.mc-kalt-row` keeps `style.display` `contents` / `none` (every reader of it is unchanged); its children become the
  head and the body, each spanning the grid.

**What they get** (`doorProwGetsWords(k)`): the plate words (house plate name, typed words, or the item card's words);
for an empty gluten-free box "House default: Plain Roasted Chicken, Plain Rice & Stir-fried Veg"; for the soft row with
"none needed", "The regular plate, noted “soft”".

**The chip** (`doorProwStatus(k)`, pure on the collector, the row's words and the WGW model):
| Chip | Level | When |
|---|---|---|
| Not named: sheet not ready | red | the anaphylactic plate not named while a room is contained; the soft row needs a plate (`DOOR_ALT_REQUIRED`) |
| N to look at | red | any `danger` warning in the row (a room to check, a house plate removed or renamed) |
| N to answer | amber | any `todo` warning (an item not answered, a house plate changed, no resident list on the anaphylactic row) |
| House default | amber | gluten free, nothing named, residents seated on the house plate (P5) |
| Ready | green | a plate named, nothing to look at |
| Noted | grey | soft or plain "none needed" |
Red rows open by themselves and stay pinned open once they have (as slice c's cards; review P2-6); folding a row that
holds the cursor moves it to the head. "Ready" only when the plate's allergens are known (`o.facts.known`); a named plate
whose facts are unknown reads amber **Check allergens** (review P2-7). Only the item card's "not every item says what it
contains" reads "N to answer"; every other amber count reads "N to look at". The soft row's chip is red though the
collector files it `todo`, because the sheet prints a supervisor prompt in its place (review P3). Its "what they get" in
"none needed" comes from the model's `r.where` (a pork meal, the vegan and halal lines; review P2-2). Chips carry
`data-door-chip`, never `data-door-warn`, except the soft row's chip, which is the one element carrying `alt-required`
(the old badge goes; review P2-3). Regular, Vegan and Halal keep their cards and badges (slice c), which already say
"N to look at"; no second chip is added there.

## 5. The one question (u2)
An open row (not Regular, not the anaphylactic row) leads with **What do they get?** and four answers
(`.door-prow-answers`, buttons with `aria-pressed` on the current answer, `doorProwAnswer(k, kind)`, allowlisted):
| Answer | Does | Current when |
|---|---|---|
| **A house plate** | shows the existing house plate list (`doorPlainPlatePickerHTML`, with its fit lines) under the question | the words are a house or built-in plate (`doorTurnkeyPlateParts`) |
| **The regular plate, changed** | soft: `doorSoftStart('regular')`; a kitchen row: opens its item card (`DOOR_ALT_CARD_OPEN`), as Change items does | the plate has an edited item card |
| **Something else** | soft: `doorSoftStart('type')`; a kitchen row: shows its words box with the cursor in it | typed words that are not a house plate |
| the **not made** answer | `doorStopPlate(k)`. Its label is where the residents then eat, from the model (`r.to`) and `DOOR_KITCHEN_ALT_NOT_MADE`, never a fixed phrase: soft, diabetic, bland "The regular plate, noted"; **no dairy "The vegan plate"** (review P2-1); gluten free "Keep the house default"; no egg / mustard and no processed food "The house default", with the sheet's sentence under it | kitchen rows: the box empty; **soft: only `ALT_MEALS_NONE`** (an empty soft plate is unanswered; review P2-2) |
Under the answers, one line says what the current answer does to the residents, from the WGW model (`r.to`, `r.until`,
the house default sentence). Gluten free offers **The house default** first and labels it "Keep the house default"
(P5). The anaphylactic row has no fourth answer (never stopped; its sentence stays). Answering never writes on open.

The old entry points move into the body's **More ways** fold (`.door-prow-classic`, `hidden` unless Show all details):
the Start from row, the Stop / Use the house default button and "They can eat the regular plate". They stay in the page
(R1) and keep working. The typing box, the "N to answer" question (Nothing to declare / Tick per item) and the
"Replaces …" line stay outside the fold (review P2-4). CSS gives `[hidden]` `display:none !important` on every new class.

Built (u2): the soft row's house plate answer goes through Start from (`doorSoftStart('ready')`), as the old visible
control did; with two plates the soft row offers no question and keeps each plate's own controls (simpler than per-plate
answers, and nothing can add a third plate). The soft not-made answer reads "The plate their line gets, noted".

**Two soft or plain plates** (review P1-1): `doorSoftStart` would add a third (`doorSoftEntryIndex(true)`), so with two
plates each plate gets its own answers, each through `doorUsePlainPlate(i)` or `updateAltMealText(i)` on that index,
never `doorSoftStart`. The gate presses each answer with two plates and checks `_altMeals` stays two long.

Outcome lines say what happens before the press: "The regular plate, changed" on a kitchen row "writes nothing until an
item changes"; on the soft row it replaces the plate words, so "Replaces …" shows. The house plate answer goes through
`doorUsePlainPlate` on the soft row too (never `doorSoftStart('ready')`, which also switches a lone plain plate to soft),
so the u3 switch stays truthful. Focus after `doorStopPlate` goes to the row head (review P3).

## 6. Soft or plain, and Split (u3)
Amended at build (the u3 review, SHIP WITH FIXES, folded): the soft section seats only Soft Meals residents, so a
plate's kind alone never moves anyone; it decides who gets which plate only when there are two.
- **The switch** (`.door-prow-kind`, `doorProwKindsHTML`, `doorProwSetKind`, two buttons with `aria-pressed` per plate)
  shows only with two plates. One press sets that plate and the other to the opposite kind, so the two never read the
  same. The note says "Soft Meals residents get the soft plate. Each plate below says which residents get it." The type
  lists (`.door-soft-kind-sel`) and "+ A second plain plate" stay in the page, out of sight unless Show all details is
  on (`door-prow-quiet`, R1). A switch while a house plate change waits for an answer, or after items were edited, asks
  first (`doorAsk`); Go back changes nothing.
- **⋯** on the soft row's head (`details.door-prow-more`, Escape and a click outside close it), only when the row has a
  plate: **Split: some residents get another plate** (`doorProwSplit`). Before it is pressed it says what the plating
  engine would do (`doorProwSplitPlan` runs `doorAltEditorOutcomes` with stand-in plates): "Adds a plain plate: N
  residents would move to it; M keep this plate." It is greyed with the reason when the plate is not named or nobody
  would move, and Split then writes nothing. Drawn again on every refresh (`doorProwMoreRefresh`). With two plates, ⋯
  offers **Remove the last plate** (`removeAltMeal`).
- Resident preparation instructions sit under the count (the existing `<details>`), so Contains is said once.

## 7. Plates not made (u4)
`doorRenderAddPlate` draws new elements outside `.mc-kalt-row` (review P2-5), which stays `display:none` until
`doorAddPlateRow`, so every reader of it is unchanged. Gluten free and the anaphylactic plate are never drawn here, nor
named on the Not needed line (u4 review fold): the feedback shows their rows when residents need them, and otherwise
their add buttons show as before. With Show all details on, the hidden rows show as today and the not-made rows step
aside, so no plate is drawn twice:
- **One row per plate not made that residents need** (`doorNotMadeModel`: the WGW model's `would > 0`; diabetic, bland,
  no dairy, no egg / mustard, no processed food; lunch and dinner): a folded row (`.door-notmade-row`,
  `doorNotMadeRowHTML`, `doorNotMadeToggle`, own open state `DOOR_PROW_NM_OPEN`) with the plate's name, the count, what
  they get today in the sheet's words (`DOOR_KITCHEN_ALT_NOT_MADE`) and a grey chip (`DOOR_PROW_NM_CHIP`: "Noted" for
  diabetic and bland, "Not made" for no dairy, "House default" for no egg / mustard and no processed food). Opened, it
  asks What do they get?, says where the engine seats them on this meal ("Now on this meal they get: the halal plate
  (1)", `doorWgwWhere` of the row's `until`), and the not-made answer is pressed; pressing it writes nothing and folds
  the row. Any making answer (`doorNotMadeAnswer`) calls `doorAddPlateRow(k)`, then asks as the row does (§5).
- **One grey line for the rest** (`.door-not-needed`): "Not needed on this meal: No dairy, Bland … (no resident on the list
  needs one on this meal)", naming only plates the engine seats nobody on, with **Make one anyway** (`doorMakeOneAnyway`),
  which shows their add buttons (kept in the page, R1).
- With no resident list, and at breakfast, every plate not made stays an add button, as today. After Stop, the cursor
  goes to the plate's not-made row head, else its add button, else Make one anyway.

## 8. Gates and review
Each slice: `DOOR_APP_VERSION` up one (`.205` on); a browser gate in `tests/browser/` (on the frozen publication, at
2000, 820, 390 and 320 px, every published lunch and dinner), authored to fail on `main`, added to
`.github/workflows/door-tests.yml`; the node suite; the full local browser run; an independent food-safety review,
folded before merge; a CLAUDE.md Recent entry; this plan's §9.

Every slice's gate checks, on all 84 meals:
1. the meal opens with nothing changed, and opening and folding every row changes nothing (`doorMenuDraftIsDirty`);
2. the Save snapshot, draft signature and `doorPlateWarnings()` equal those with Show all details on;
3. a folded row's chip count equals its collector count; a row with a red warning is open;
4. nothing runs past the screen edge; no page errors.
And per slice: u1 the row shape and chip on every row; u2 each answer writes what its old control writes (stored day
equal, as two_lists_t did for the line editor), the outcome line, P5's order; u3 the switch and Split equal the type
list and "+ A second plain plate"; u4 the not-made rows and not-needed line follow the model, Make one anyway shows the
add buttons, and adding through a row equals adding through the old button.

Gates re-pinned with a dated note where they read the soft row's old text, its controls or the add buttons, or count
drawn warnings (open every row first, as for slice c's cards): browser `other_plates_s8`, `two_lists_q`, `two_lists_r`,
`plate_warnings_b`, `other_plates_list_e`, `words_type_f`, `alt_plates_f8`, `every_box_h`, `house_plates_s2`,
`house_plates_s3`, `plain_plate_options`, `plate_cards_c`, `save_asks_b4`, `meal_panel_small_fixes`, `two_lists_m`;
node `no_processed_plate_gate`, `other_plates_s8_gate`, `rex_week_moves_d1_gate` (the review's list; each is re-run, and
re-pinned only if it fails).

## 9. Status
| Slice | What | PR | State |
|---|---|---|---|
| plan | this plan, reviewed (FIX FIRST, folded §10) | with u1 | done |
| u1 | one row shape and chip (§4) | #366 | merged, `v31-standard.205` |
| u2 | the one question (§5); review FIX FIRST folded (a typed soft plate read changed) | #367 | merged, `v31-standard.206` |
| u3 | soft or plain switch, Split in ⋯ (§6, amended); review SHIP WITH FIXES folded (Split promised moves the engine never makes) | #368 | merged, `v31-standard.207` |
| u4 | plates not made (§7); review SHIP WITH FIXES folded (GF and anaphylactic named as not needed) | #369 | merged, `v31-standard.208` |

The line is complete (#366 to #369).

## 10. Review (independent, 2026-12-09: FIX FIRST), folded
- **P1-1** the soft row's answers could add a third plate with two plates (`doorSoftStart` → `doorSoftEntryIndex(true)`):
  per-plate answers through `doorUsePlainPlate(i)` / `updateAltMealText(i)`, gated (§5).
- **P2-1** No dairy residents get the vegan plate, not "the regular plate, noted": the not-made answer is labelled from
  the model and `DOOR_KITCHEN_ALT_NOT_MADE` (§5).
- **P2-2** an empty soft plate is unanswered, never "noted"; its "what they get" reads `r.where` (§4, §5).
- **P2-3** one element carries `alt-required`; chips use `data-door-chip`; gates open every row before comparing drawn
  warnings; `[hidden]` rules on every class (§4, §5, §8).
- **P2-4** the typing box, the to-answer question and "Replaces" stay out of More ways (§5).
- **P2-5** the not-made rows are new elements; `.mc-kalt-row` readers unchanged; gluten free and anaphylactic not drawn
  there; Show all details draws no plate twice (§7).
- **P2-6** red rows stay pinned open; folding moves focus to the head (§4).
- **P2-7** "Ready" only with known allergens, else amber "Check allergens" (§4).
- **P3** no egg / mustard sentence under the answer; outcome lines for "changed"; house plate on the soft row through
  `doorUsePlainPlate`; focus targets; the switch redraws; the soft chip's level explained; breakfast stays as today; the
  re-pin list (§4 to §8).
