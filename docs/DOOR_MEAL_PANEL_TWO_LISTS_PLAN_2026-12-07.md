# DOOR meal editor: two lists, one plate editor, house plates (plan), 2026-12-07

Owner of this line's status: §9 below. **The line is complete** (2026-12-08): every slice, m to t, is built and merged (DOOR #355 to #364, `v31-standard.195` to `.204`; s1 in conc-recipe-hub #459 and #461). Independent review (FIX FIRST) folded 2026-12-07: §10. Amended the same day on Jason's two further rulings (T10 to T12, §11): house plates are CODEX records, the menu's unanswered dishes get a walk-through, and Jason judges each slice before anyone else sees it (T12 amended 2026-12-08, §12: no walk-through at each slice).

## 1. Why
Jason, 2026-12-07: "I want to do another pass on dish editing, it's still feeling a bit complicated … simplify it as much
as we can while retaining control and granularity. We should also allow control over alt meals like soft/plain and allow
adding/removing meals." Then: "please consider completely revamping the plain/alt meals editing process. Now Soft/Plain
are their own thing and then diabetic and others in another section. There is a pre-figured list of meals (plain
chicken, rice, carrot, etc) but no way to change or edit the offerings." Then, on the nine calls: "Follow leans, put a
plan together".

Report and mockups (approved to plan from): https://claude.ai/artifact/JJe8psijHKy3DABSZLW5vn

Measured on the deployed site (`v31-standard.194`, live menu, live CODEX, 163 residents, 1600 px), all 84 meals:
- 72 of 84 meals open with at least one full grid of 21 allergen buttons; 134 dish boxes open in full, 42 folded.
- Median 43 controls on open, most 100. Wk3 MON lunch: 67.
- 87 typed dishes have no allergen answer, and an unanswered dish opens itself (rise plan rule 2, slice j R3), so the
  folded view the rise plan built is rarely seen.
- A typed main carries the meal's ticks (`_carried`), so it shows lit ticks under "Allergens not answered yet".
- Five mechanisms say "this plate differs from the regular plate": the regular boxes; the vegan and halal mains plus a
  fold under each shared side plus the only-on-this-plate boxes; the soft and plain block (`renderAltMealsSection`: a
  type list, a text box, the plain-plate picker, "What it contains"); the kitchen plate rows (a text box, the same
  picker, F8's item card).
- A plate is added from a list at the foot of Other plates and removed by emptying its text box.
- The ready-made plain plates are built in code (`doorPlainPlateRoster`: chicken, basa or tofu × rice, yams or no
  starch, + carrot and zucchini, from six CODEX recipes). The kitchen cannot add, rename or change one.

## 2. Rulings (Jason, 2026-12-07: "Follow leans")
| # | Call | Ruling |
|---|---|---|
| T1 | An unanswered dish that was already unanswered when the meal opened stays one line | Yes. It shows an amber button and is counted on the footer. A dish typed or changed now still opens its question. This amends rise plan rule 2 and slice j's R3 for the `typed` warning with `quiet` only (`SLOT_TYPED_AT_OPEN`). Every other warning kind still opens its box. |
| T2 | "Is this right?" for ticks DOOR already holds on a typed dish | Yes, with the review's limits (§10 P2-2): the question says where each tick came from ("from the dish it replaced", "from the whole meal"); **Yes, that is all** records `declared: true` with those ticks as the dish's own; **Not sure yet** leaves it unanswered. It is not offered on a main box while Sort the allergens (A4, `doorSortMeal`) still lists items on it: that row says "Sort this meal's allergens first" and links there. |
| T3 | Vegan and halal use the same plate editor as the kitchen's plates | Yes, on screen only. Save writes the vegan main, halal main, no-pork main, line versions and only-on-this-plate items exactly as today. |
| T4 | Which plates can be stopped | As the review found (§10 P2-1), "stop" is three different things, and each row says which. **Never:** Regular, Vegan, Anaphylactic (no button; the row says why). **Halal:** no button either. The plate is made or not by the meal's meat and its halal-certified mark, which is a fact about the meat and is never set from a plate row; the row reads "Not made: the meat is halal-certified" when that is so. **Stop making this plate** (the section goes): soft or plain (`_altMealsNone`), diabetic, bland, no dairy. **Use the house default** (the section stays, the kitchen's own dish goes): gluten free, no egg / mustard, no processed food, whose sections the meal's ticks open (`computeSections`) and whose empty field prints the default (`getAltMeal`). |
| T5 | "Adding and removing meals" | Read as adding and removing alternative plates. Whole meals (a day with no lunch, an extra meal) are out of scope; they change what EXPO and HUB receive and need their own plan. |
| T6 | One "Add a dish" | Yes. DOOR infers Side or Vegetable from the words and recipe (the kind words `parseMealNameIntoSlots` uses, the recipe category), else Also served. The kind is changed under "More for this dish". |
| T7 | Who may change the house plates list | Superseded by T11: house plates are CODEX records, so whoever can Save to the CONC Library (a computer with CODEX's connection key) changes them, in CODEX. Anyone may still build a one-off plate inside a meal. |
| T8 | Editing a house plate | Never rewrites a saved meal. A meal keeps the plate as saved and offers "Update to the new plate" when opened. |
| T10 | The menu's unanswered dishes (Jason, 2026-12-07: "Follow leans on 1") | A slice right after the words: one guided pass that answers them, so the calm panel is the real one. Measured on the published menu: about 89 unanswered typed dish boxes under 77 different names; only 7 names repeat (Rice on 5 meals, Broccoli on 4). So "answer once, apply everywhere" saves about a dozen answers and is not the lever; a one-dish-at-a-time walk-through is (slice m2). |
| T11 | House plates live in CODEX (Jason, 2026-12-07: "Follow leans on … 2 … we'll need to create codex entries for the House plates") | A house plate is a CODEX record DOOR reads. DOOR keeps no list, file, merge or editing screen of its own (CODEX owns recipe and allergen facts). §6. |
| T12 | Who judges it (Jason, 2026-12-07: "I want the panel to make sense to me before I give it to others. We're iterating.") | No staff trial is planned until he says the process is simple enough to show. Amended 2026-12-08 (Jason: "Proceed. We don't need walk throughs at each slice."): slices follow one another without a walk-through on the deployed build between them; each still gets its own PR, gate and review. |
| T13 | A simple plate needs no CODEX entry (Jason, 2026-12-07: "I do want simple alt plates to still be able to entered without a codex entry") | Yes. Typing a plate is a first choice in every plate row, beside the house plates, never behind them: one box ("Plain chicken, rice, steamed carrots"), then what it contains. It is the meal's own plate, stored as F8 stores typed items today; nothing is written to CODEX and no CODEX entry is ever required to name, change or stop a plate. |
| T9 | House plate items may link the recipe book | Yes. This amends C8 (2026-11-30, "no CODEX recipes" on alternative plate items) for house plates only; an item added inside one meal stays typed. The stored form of a recipe item is §6's. |

## 3. The shape
The meal panel becomes two lists and a footer.
- **On the plate**: one row per dish of the regular plate (the main, starch, vegside, xtra, platextras items, Event
  name). A row is one line: the dish, its kind, what it contains, and at most one next step (Confirm, Answer, Link,
  Split, Place it). One row is open at a time unless Show all details is on. An open row asks four things: Dish,
  Contains (ticked ones, with "+ Add an allergen" opening all 21), Who gets it, and "More for this dish" (name on the
  menu, part of the dish not on the menu, kind, move, remove). One "+ Add a dish". A meal tick no dish holds
  (`_slots.plate`, A3a) is a row of its own, "Not on any dish", with Place it.
- **Who gets what**: one row per plate. Regular, Vegan, Halal, then every other plate the meal makes, soft and plain
  included. A row is one line: the plate, how many residents get it (`doorSeatsForFacts`; "counts not available" with no
  resident list), and how it differs from the regular plate in words. Every plate but Regular opens the same editor:
  Start from (the regular plate, a house plate, or **Type the plate**, T13), then per regular dish Same / Swap for / Left off, then added items, then what it contains and who it is
  for, then Stop making this plate where T4 allows. "Add a plate for" is a row of buttons, one per plate not made, each
  with the number of residents who would get it.
- **Footer**: "N to look at" and Save, as today. Meal marks sit beside "On the plate" and open on a press. "More" in the
  head holds Show all details (today's Show every box), Undo the last save and Put back the first version. The when row
  is the "Every week" button in the head. What changes shows above the footer once something changed; with nothing
  changed the check section is not drawn (its facts are on the rows).
- **House plates**: ready-made plates the kitchen owns, each a CODEX record: name, items, which plates it suits,
  kept in CODEX (T11). Offered under Start from in the plate editor, each checked against the residents who would eat it.

## 4. Rules every slice is held to
The standing ones from the calmer panel and the rise plan stay:
1. Opening a meal changes nothing (`doorMenuDraftIsDirty` false on all 84 meals, every width).
2. Hide, never remove (R1): every input Save, the summary or the draft signature reads stays in the page.
3. Nothing is a change that changes nothing (R2): opening a row, Done, + then ×, the switch.
4. No warning is lost: `doorPlateWarnings()` equals what is drawn or counted on a closed row, box by box.
5. Nothing saved, published or printed changes shape, except §6's additive fields.
6. Every control today keeps a named way in (the report's "where each control goes" table is the census list); with
   Show all details on, the set of controls and handlers is a superset of `.194` with every fold open.

New for this line:
7. **A plate's seats come from the plating engine.** Any count on a row or an add button is `doorSeatsForFacts` on the
   draft facts (or the dry run of the plate added), never a tally of tags.
8. **Stopping a plate says where its residents go** before it is pressed, worked out by a dry run of the plating engine
   on the draft with the plate stopped (not from a table of sentences). On a pork meal the two soft answers differ: "They
   can eat the regular plate" (`_altMealsNone`) turns the soft section off, so soft-only residents eat the regular pork
   plate, while an empty soft plate seats them on the halal plate. The sentence names the plate they will get.
9. **A house plate is never safer on screen than on the sheet.** Its Contains line and its fit check use the facts
   plating will print for it. An item not answered, a recipe gone or a label not checked makes the plate "not answered",
   never "nothing to declare". (`doorDishContainsWords` says "Nothing to declare" for any unticked typed dish; no new
   one-line row is drawn through it for an unanswered dish.)
10. **The save gate covers every ready plate.** `doorCheckNewPlainChoices` refuses a newly chosen plate that conflicts
    with a resident who would get it. Today it, the CONTAINS line (`doorSectionAllergenStr`), the soft and plain split
    (`doorTurnkeySectionAllocations`) and the editor's "Plate:" line all recognise a ready plate only by
    `doorTurnkeyPlateParts`, which matches the nine fixed texts. Slice s3 replaces that test in all four with one reader
    of what the meal itself stores (§6), so a tenth plate is gated and printed like the nine.
11. **An unanswered dish is never quiet on a meal with a contained resident.** Where the meal seats or contains an
    anaphylactic room (`getAnaphConflictRooms` on the draft, or any anaphylactic room when no dish is answered), an
    unanswered dish's row is red and stays open.

## 5. Slices
One PR each: a browser gate authored red on `main` at 2000 / 820 / 390 / 320 px on the frozen publication, the full
suite locally, an independent review; a food-safety review where marked.

- **m, words and duplicates.** The report's renames (Show all details; Side; Name on the menu; Part of the dish (not on
  the menu); Meal marks; Who gets what; Needs a plate / They eat the regular plate). "Regular plate contains" once (the
  footer); the per-plate counts once. No behaviour change. Re-pins: the gates that read these words.
- **m2, answer the menu's dishes, one at a time (T10).** Menu Config's allergen to-do line opens a walk-through: one
  dish per screen, the meal it is on, and three answers in this order: **Use the recipe “X”** when the recipe book has
  the dish (the existing `doorRecipeSuggestionFor` offer; its allergens come with it), **Nothing to declare**, or
  **Tick what it contains**; then Next. Skip leaves it. A name on several meals is asked once and the other meals are
  listed with a tick each (on by default only where the box holds the same words and no ticks of its own). Each answer
  is written the way an answers-only Save writes it (`doorWriteAnswersOnly`: the markers and ticks, never the menu
  words) and sent; the walk-through shows "12 of 77" and can be left and resumed. A main dish that Sort the allergens
  still lists goes to that question instead (T2). Lunch and dinner only. Food-safety review: yes.
- **n, an old unanswered dish is one line (T1, T2).** `doorDishCanFold` folds a box whose only warnings are `typed` with
  `quiet`, except under rule 11. Its line reads "Allergens not answered yet" with **Answer**, or, when it carries ticks, the ticks with "not
  confirmed yet" and **Confirm**. Confirm opens "Is this everything it contains?" with the ticked ones, + Add an
  allergen, **Yes, that is all**, **Not sure yet**. The footer counts them ("N to look at"), and Menu Config's allergen
  to-do line is unchanged. A dish typed or changed since open (its words differ from `DOOR_DISH_AT_OPEN`, or it is not in `SLOT_TYPED_AT_OPEN`)
  stays open as today. Confirm follows T2's limits. The gate confirms a shared side and checks the vegan and halal
  CONTAINS move only as A3b allows (Egg and Mustard kept).
  Food-safety review: yes.
- **o, Contains shows what is ticked.** In an open row the 21 buttons are replaced by the ticked ones plus "+ Add an
  allergen", which shows all 21 (the buttons stay in the page, R1). Nothing to declare stays the first answer for a dish
  with no ticks.
- **p, On the plate is one list with one Add (T6).** The three add buttons become "+ Add a dish"; the new row asks for
  the dish, places it by kind, and offers "Part of the dish (not on the menu)" and "Event name" as choices. The plate
  box ticks become the "Not on any dish" row, with **It belongs to a dish…** and **Keep it on the meal**. Inside the open meal this is an ordinary draft edit (the
  tick moves from the plate box to the dish box, saved by Save with its usual questions), open to anyone who can edit the
  meal; A4's own screen keeps its leads-only rule.
  The dish boxes keep their ids and `MEAL_SLOT_STATE`.
- **q, Who gets what (T4, T5).** The plate cards (Vegan, Halal, Other plates) become rows of one list under the dishes,
  each with its count and difference sentence. "+ Add a plate for" becomes buttons with counts (rule 7). Each made plate
  gets T4's action (**Stop making this plate**, **Use the house default**, or none), with rule 8's sentence. The soft and plain block is drawn as the "Soft or
  plain" row: **Needs a plate** (was Required) with **Name their plate** / **They can eat the regular plate** (was No
  soft or plain plate needed), or the plate. A second plain plate is "+ A second plain plate" inside it (`ALT_MEALS`
  as today). Food-safety review: yes.
- **r, soft and plain in the plate editor.** The soft or plain row opens F8's item editor (it has one today when it has
  words); the type list, the loose text box and "What it contains" move behind Show all details. Start from: Regular
  plate / a ready plate (today's nine, still from code in this slice) / **Type the plate** (T13). Type the plate is one
  box; its words are read into items as F8 reads a plate's text today (`doorAltPlateReadIn`), and the row then asks what
  it contains once: **Nothing to declare**, or tick per item. Until answered the row says "1 to answer" and the sheet
  reads the plate as it does today (rule 9); it never needs a recipe. What Save writes is unchanged
  (`_altMeals`, `_altMealsNone`, `_slots.alts.soft`).
- **s, house plates (T8, T9, T11).** §6, in three PRs: **s1** (in `conc-recipe-hub`) the plate record, its contract
  and the nine as CODEX entries; **s2** DOOR reads them: Start from in a meal, the one stored-plate reader of rule 10,
  the fit line and the save gate (food-safety review, paired EXPO check); **s3** the T8 update offer.
- **t, vegan and halal in the plate editor (T3).** The Vegan and Halal rows open the same editor, drawn over the same
  state (`mainalt` / vegan main, `lines.vegan` / `lines.halal`, `vegextras` / `halalextras`, the no-pork main as "+ A
  plate for No Pork residents who are not halal"). The line refusals (S1: `doorLineRefusal`) and #314's defaults apply
  to every swap and added item exactly as today. Last, with a food-safety review; the gate saves a change on every
  published meal through the old controls (Show all details) and the new editor and compares every stored field.

Order: m, m2, n, o, p, q, r, s1, s2, s3, t. Since 2026-12-08 the slices follow one another without a walk-through between them (T12 amended). n alone removes most of the grids, so it ships first after the words.

## 6. House plates (slice s), as CODEX records (T11)
**Why CODEX.** A house plate is a named set of recipes with their allergens. CODEX owns those facts, Save to the CONC
Library is already canon on every device, and DOOR already reads the Library (`library_public.json`) live, then its kept
copy, then a built-in copy. So there is no DOOR file, merge, leads list or editing screen to build; the plan's first
cut of this section (a `house_plates.json` kitchen file) is dropped.

**The record (s1, conc-recipe-hub; contract owner `docs/CODEX_SHARED_LIBRARY_CONTRACT.md`).** A house plate is a
Library record of its own, named as the kitchen names it ("Plain chicken, rice, carrot and zucchini"). Its `door` block
gains an optional, additive `plate: { items: [{ name, recipeId }], suits: [plateKey…] }`: the recipes on the plate, each
by recipe ID, and the plates it suits (`soft`, `plain`, `gf`, `diabetic`, `noDairy`, `noEgg`, `bland`, `anaph`,
`noProcessed`). The record's own allergens are worked out by CODEX from its items (never typed), so its card in CODEX
reads true. Every item must be a CODEX recipe: a bought item is a recipe with its label read, as everywhere else in
CODEX. The public projection allowlists the block field by field (as F6's `door.servedWith`). The exact shape, where a
plate is made and edited in CODEX (a "Plate" kind built on the existing served-with parts editor is the lean), and how
CODEX keeps a plate out of EXPO's and DOOR's ordinary recipe lists are settled in s1's own plan in that repo, with its
gate authored red first. Either PR may merge first: a DOOR that does not know `door.plate` ignores it, and a DOOR that
knows it finds none until the entries exist.

**The entries.** Today's nine are created in CODEX as nine records from the six plain recipes the Library already holds
(`plain-chicken-leg`, `plain-basa`, `plain-tofu`, `plain-rice-no-added-salt`, `plain-roasted-yams`,
`plain-carrot-and-zucchini`), each suiting the plates the picker offers them for today. They are made through CODEX's
own Save to the CONC Library (one reviewed batch, on Jason's go), not by a hand edit of the shared file. After that the
kitchen adds a plate by saving one in CODEX.

**DOOR's reader (s2).** `doorHousePlates()` lists the Library records that carry `door.plate`, each with its items
resolved by recipe ID on today's list. A plate with an item that is gone, ambiguous or label not checked is listed "not
available" and cannot be chosen. (`doorNamedPlateFacts` also reads a recipe whose allergens are `[]`, checked and none,
as missing; s2 keeps that until Jason rules otherwise and says "not available: no allergen record".) With no Library
read and no kept copy, DOOR offers today's nine from `doorPlainPlateRoster`, the reader's built-in copy, exactly as
`.194` does. Once the Library lists the nine, the built-in ones with the same items are not shown twice.

**What a meal stores (review P1-1, P1-2).** The meal carries the plate's identity itself, so nothing printed depends on
CODEX's plate record afterwards. Using a house plate writes the plate text (the item names joined, as the picker does
today) and `_slots.alts.<plate> = { items: [...], housePlate: { id, sig } }`, where `id` is the plate's `recipeId`, a
recipe item is `{ mode: 'own', manual: <recipe name>, recipeId }` (additive to F8's item; no copied flags) and `sig` is
a signature of the plate's items when it was used. For the soft row the same block sits under `_slots.alts.soft`. No
time is stored in the meal, so two computers choosing the same plate never clash in A10's merge.
`doorAltPlatesSnapshot` writes this block for a house plate whether or not an item was edited, and keeps `housePlate`
only while the stored plate text still equals what the items write (so a Rex import's Clear, or words typed over it,
drops it). `doorAltPlateAnswer` and `doorAltTypedAnswered` read a recipe item's facts live by `recipeId` (the item's own
recipe, as any linked dish); a missing recipe or an unchecked label is unanswered. One reader,
`doorRecipePlateParts(dayData, period, plate)`, returns the recipe items of a plate whose every item is a recipe item;
it is true for the nine fixed texts too (so every saved meal reads as it does today) and replaces
`doorTurnkeyPlateParts` in the four places rule 10 names.

**In a meal.** Start from lists the plates whose `suits` names this plate first, then the rest, each with Contains and a
fit line from a dry run: the residents the plate would seat (rule 7) checked against the plate's facts
(`checkResidentMealConflicts`), "Fits all N" / "1 is No Fish" (refused) / "not available". For the anaphylactic plate
the fit check reads the contained residents' anaphylactic tags (as `doorAltEditorOutcomes` does). **Use this plate**
writes the block above; **Type the plate** (T13) sits beside the list at every width, and works with no Library read at all. **Use and change items** opens it in the plate editor, where a changed or added item is typed
(T9) and the plate is then the meal's own (no `housePlate`). The list ends with "Add or change house plates in CODEX",
a link to CODEX. Saving a meal's one-off plate into CODEX from DOOR is not built: DOOR never writes the Library.

**T8 (s3).** A meal whose `housePlate.sig` differs from the signature of CODEX's record for that id today, and whose
stored items still give `sig` (nobody changed them in the meal), shows "The house plate changed in the recipe book:
Update to the new plate / Keep this one". Never by itself, never at Save. A plate removed from the Library stays on the
meals that hold it (its items are the meal's own) and is not offered.

**What does not change.** `menu_current.json` gains only the additive `housePlate` and item `recipeId` inside `_slots`
(HUB reads only named boxes; CODEX keeps only linked boxes). `_meta.version` stays 32. EXPO never plans from a plate's
text field; it plans F8 `own` and `swap` items by their words. So a house plate's items become EXPO jobs by name once
stored as items, where today's nine (text only) get none. s2 is paired with a check on EXPO's board for one meal before
it merges, and its PR says what appears. A cross-app change updates its consumer in the same change set: s1 carries
CODEX's contract and gate; s2 carries DOOR's reader gate on a frozen CODEX Library fixture holding the nine.

## 7. Tests
Per slice, on the frozen publication (`tests/helpers/published.mjs`), made-up residents:
- all 84 meals, four widths: not dirty on open; rule 4's warning equality; rule 6's census with Show all details on;
  nothing past the screen edge; a 44 px target on touch.
- n: a meal's old unanswered dishes are one line each and counted; Confirm then Yes writes `declared` and the same ticks
  an every-tick answer writes; Not sure writes nothing; a dish typed now stays open.
- q: each add button's count equals the plating engine's seats after the plate is added (soft and plain by
  `doorTurnkeySectionAllocations`' split; halal with its pork-day merges, No Pork apart); T4's action on every made plate
  of every meal leaves exactly the seats the sentence named, the house default for gluten free, no egg / mustard and no
  processed food, and both soft answers on every pork meal; the regular, vegan, halal and anaphylactic rows offer no stop.
- m2: every unanswered dish of the frozen menu is offered once; each answer writes only markers and ticks (menu words
  and every other field byte-identical); a repeat is written only where ticked; Skip and leaving write nothing; a main
  that Sort lists is not offered a confirm.
- s: with a frozen Library fixture holding the nine as plate records, each of the nine chosen from the list plates and
  routes as the same choice does in `.194`; with no Library the built-in nine are offered; a tenth plate with a No Fish
  resident is refused at Save and prints its CONTAINS; a plate with an item gone or a label not checked cannot be
  chosen; changing or removing the CODEX record leaves the CONTAINS, routing and save gate of meals that use it byte-identical; `housePlate` survives a re-save
  and an A10 merge of two computers, and goes on a Rex import's Clear; a typed-item plate never prints "nothing to
  declare" while unanswered; the fit line agrees with the save gate.
- t: every published meal saved through both editors stores the same fields.
`tests/menu_churn_gate.mjs` and `tests/resident_churn_gate.mjs` run every new reader.

## 8. Not in this line
Whole meals added or removed (T5). Breakfast plates (U3/C1; breakfast keeps today's fields, and the plate rows show
only what breakfast has; a breakfast with no dish boxes reads its dishes in from the menu words on open, as today, and
writes nothing until edited). Portion sizes. Any change to routing rules, plate priorities or anaphylactic containment.

## 9. Status
Complete, 2026-12-08: every slice is merged to `main`.

| Slice | What | State |
|---|---|---|
| m | Words and duplicates | built (#355, `v31-standard.195`): gate `tests/browser/two_lists_m.mjs`, review folded in its PR |
| m2 | Answer the menu's dishes, one at a time | built (#356, `v31-standard.196`): gate `tests/browser/two_lists_m2.mjs`, review folded in its PR |
| n | An old unanswered dish is one line; Confirm | built (#357, `v31-standard.197`): gate `tests/browser/two_lists_n.mjs`, review folded in its PR |
| o | Contains shows what is ticked | built (#358, `v31-standard.198`): gate `tests/browser/two_lists_o.mjs`, review folded in its PR |
| p | One list of dishes, one Add | built (#359, `v31-standard.199`): gate `tests/browser/two_lists_p.mjs`, review folded in its PR |
| q | Who gets what; add with counts; Stop making this plate | built (#360, `v31-standard.200`): gate `tests/browser/two_lists_q.mjs`, review folded in its PR |
| r | Soft and plain in the plate editor | built (#361, `v31-standard.201`): gate `tests/browser/two_lists_r.mjs`, review folded in its PR |
| s1 | House plates in CODEX: the plate record, its contract, the nine entries (conc-recipe-hub) | done: whole-plate recipes marked `plateFor` (conc-recipe-hub #459, #461); the nine in the Library (2026-12-08) |
| s2 | House plates in a DOOR meal: Start from, one stored-plate reader, fit and save gate | built (#362, `v31-standard.202`): gate `tests/browser/house_plates_s2.mjs`, food-safety review in its PR |
| s3 | House plates: the update offer (T8) | built (#363, `v31-standard.203`): gate `tests/browser/house_plates_s3.mjs`, independent review SHIP WITH FIXES, folded |
| t | Vegan and halal in the plate editor | built (#364, `v31-standard.204`): gate `tests/browser/two_lists_t.mjs`, food-safety review SHIP WITH FIXES, folded |

## 10. Independent review (FIX FIRST), folded 2026-12-07
Reviewed against the code before any slice was built. Its three main code claims were re-checked here
(`doorTurnkeyPlateParts` matches nine fixed texts; `doorAltPlatesSnapshot` rebuilds `{ items }` only;
`doorDishContainsWords` says "Nothing to declare" for an unanswered typed dish).
- **P1-1** A ready plate is recognised only by its exact text, so a tenth plate would skip the save gate and print no
  CONTAINS, and recognising it by the list would let a list edit change saved meals. Folded: the meal stores the plate's
  recipe identity; one reader replaces the text test in four places (rule 10, §6, slice s3).
- **P1-2** A recipe item had no stored form among F8's items. Folded: `{ mode: 'own', manual, recipeId }`, facts read
  live (§6).
- **P2-1** "Stop making" does three different things, and nothing for halal. Folded: T4 rewritten; rule 8 is a dry run
  and names the soft answers on a pork meal.
- **P2-2** "Yes, that is all" is a completeness claim that lets A3b take copied warnings off other plates, and carried
  ticks are often not the dish's own. Folded: T2's limits and slice n's test.
- **P2-3** The fold named the wrong state and could read "Nothing to declare"; anaphylactic meals. Folded: slice n,
  rules 9 and 11.
- **P2-4** `housePlate` would be dropped at the next save, had nowhere to live on a recipe-only plate, and its time
  would clash in A10. Folded: §6 "What a meal stores" (no time, kept only while the text matches).
- **P2-5** T8 had no old record to compare with. Folded: a stored signature.
- **P2-6** Place it reused a leads-only action. Folded: an ordinary draft edit (slice p).
- **P2-7** Slice s was too big. Folded: split; since T11 it is s1 (CODEX), s2, s3.
- **P3s folded:** EXPO plans no job from a plate's text, and will from stored items (§6, paired check in s3); `[]`
  allergens read as missing; counts by the engine's own split; the anaphylactic row never offers a stop; breakfast reads
  in and writes nothing; the anaphylactic fit check reads anaphylactic tags.
- **Open for the build, each in its slice:** the keyboard target after opening a row, adding a plate and stopping one
  (rise plan R6) is named in each slice's PR and checked by its gate.

## 11. Amended 2026-12-07 (after the review)
Jason: "Follow leans on 1 and 2, amend the plan; we'll need to create codex entries for the House plates. I want the
panel to make sense to me before I give it to others. We're iterating. I need a simple, accessible and powerful process
to show people or they'll just get frustrated and their feedback will not be constructive."
- **T10** added, with slice m2. The count changed the slice from the lean as first put ("answer once, apply to every
  meal"): 77 different names, 7 repeats, so the slice is a walk-through and the repeat handling is a small part of it.
- **T11** replaces §6's kitchen file with CODEX records; T7 is superseded; s1 moves to `conc-recipe-hub`; the leads-edit
  slice and the DOOR list screen are dropped. This part has not had an independent review; s1's and s2's own reviews
  cover it before either is built.
- **T12** recorded: the earlier suggestion to trial two slices with a cook is withdrawn.
- **T13** added the same day: a typed plate is a first choice everywhere a house plate is offered (slice r builds it,
  before any CODEX work), and the gate for s2 checks a plate can be typed, answered, saved and plated with the Library
  unreachable.

## 12. Amended 2026-12-08
- **T12** amended: Jason, 2026-12-08: "Proceed. We don't need walk throughs at each slice." The slices follow one another;
  each keeps its own PR, gate authored red on `main`, full suite and independent review.
- **m2 as built.** On the frozen publication the walk asks 35 dish names (48 boxes); 30 more names are main dishes
  that Sort the allergens lists first, or a bought dish whose label is not read, and are not asked: the walk says how many
  and links to the sort, instead of a screen each. The plan's "77" counted every unanswered box name, these included.
  An answer moves on to the next dish by itself (no Next button). The walk never adds a meat to a meal and never feeds a
  vegan or halal box into the meal ticks (its review, P1-1); a linked recipe keeps every tick the box held, where Edit
  Menu takes the recipe ticks, because the walk shows no box and asks no question.
- **n as built.** With no resident list on the computer, the frozen publication opens 81 old unanswered dishes as one line
  (54 Answer, 1 Confirm, 26 Sort first: a box holding ticks that Sort the allergens lists goes there first, T2). With the
  frozen resident list (three anaphylactic rooms, one anaphylactic to peanuts with no anaphylactic tags), rule 11 keeps
  the unanswered dishes of 54 of the 84 meals red and open: the meal holds a resident allergen, or no dish on its regular
  plate is answered. Answer opens the box as Change does (Nothing to declare and the allergen buttons, with Done); Confirm
  asks in the line; Yes records `declared` and nothing else, so Save takes the answers-only path. The footer adds "N dishes
  to answer" (every typed question, quiet or not). With Show all details on, the open box offers the same Confirm or Sort
  first in its note (rule 6). A box held open for another reason (words held back, a plate-item question, a split offer)
  stays open.
- **n's review (SHIP WITH FIXES), folded.** P2: with no resident list on the computer rule 11 cannot run, so each line
  says "Anaphylactic check not run: no resident list on this computer". P3: a split-off part is red under rule 11; Yes
  re-checks that the dish still waits for a confirm; the answers-only Save declares a confirmed dish only when its stored
  ticks are the ones shown, else the full Save runs; dishes carried to another slot (Just on) never fold; the main box
  ticks read "on the main box, which may hold ticks from the whole meal". Noted, not changed: rule 11 fires on ticked
  allergens, so an unanswered typed side with no ticks on a meal whose main is linked folds even with a peanut-anaphylactic
  resident (it was a quiet grey note before this slice); a later lean may keep every unanswered dish open while any
  anaphylactic resident is listed.
- **o as built.** An open allergen row shows the ticked buttons (head "Contains:") or, with none ticked, "Add what it contains:", then **+ Add an allergen**, which shows all of them with the cursor on the first that was out of sight. The
  others stay in the page with `hidden` (R1). A button pressed while the meal is open stays in sight after it is unticked
  (`DOOR_PILL_SHOWN`), so a slip can be put right in place; Done puts the full list away; opening a meal starts fresh. With
  Show all details on every button is in sight (rule 6). Nothing to declare stays above the row in the typed question.
- **o's review (SHIP WITH FIXES), folded.** P2: on phones and touch screens a size rule showed every hidden allergen
  button (`.slot-pill[hidden]` now stays hidden there); the gate judges what is drawn, not the attribute (red 12/25 on the
  pre-fold build); the typed questions say "Use + Add an allergen to tick what it contains" (they said "Tick each allergen
  below" over a row that shows none). P3: the shown state moves with a renumbered list item and goes when a box is cleared;
  + Add an allergen no longer claims `aria-expanded`; an unused variable removed.
- **p as built.** On the regular plate the five add buttons (Side, Vegetable, Also served, Part of the dish, Event name)
  are one **+ Add a dish**, shown while one of those boxes is out of sight. Its row asks for the dish and where: On the
  menu (DOOR places it by kind: a recipe of the same name by its category, else the kind words, else Also served; a full
  box falls to Also served, then the other free box), Part of the dish (not on the menu), or Event name. The words go
  through the box own path as Enter does (`slotAutoSave(..., 'enter')`), so a recipe of the same name links; On the menu
  is the answer to the part-of-the-dish question, so it is not asked again. With every menu box full it says so and writes
  nothing. The plate box ticks are "Not on any dish" rows under the dishes: **It belongs to a dish…** lists the regular
  dishes and moves the tick there (a typed dish takes it as moved, not as an answer), **Keep it on the meal** writes
  nothing. The vegan and halal plates keep their own add buttons until slice q. With Show all details on every box
  shows, so there is no + Add a dish.
- **p's review (SHIP WITH FIXES), folded.** P2: an Event name named like a recipe was linked to it, its allergens joining
  the meal behind a typed-only box; it is now typed words (`slotSetManual`). P3: a box holding words not saved yet is not
  free; a dish that did not land keeps the row and its words; the part-of-the-dish answer is for that dish only, and a
  linked recipe shown in other words is not asked; the row has a legend and a live note; no `aria-expanded` on the
  button; the gate checks the recipe link, a recipe-named event name, and that Keep it on the meal changes nothing (the
  fold's checks red on the pre-fold build). Noted, not changed: the kind words can guess wrong ("Carrot Cake" reads as a
  vegetable), which changes only the box label and the word placement; Keep it on the meal is kept per allergen while
  the meal is open; an unticked grid box keeps its tint until the grid is drawn again.

- **q as built.** Under the regular plate dishes, **Who gets what**: a Regular row (its count, "Every meal makes it"), the
  Vegan and Halal rows (the plate cards, their heads always saying the count and "X instead of Y"; a halal plate not made
  says why: the meat is halal-certified, or the meal has no meat), then the soft or plain row and each kitchen plate, no
  longer inside a folded Other plates card. Every count is the plating engine on the draft (`doorWhoGetsWhatModel`:
  `doorSeatsForFacts` on `doorPlateFacts` of the meal as Save would write it). Each made plate gets T4's action with the
  rule 8 sentence beside it, from a dry run of the same engine with the plate stopped (`doorWgwVariant`): **Stop making
  this plate** (soft or plain, diabetic, bland, no dairy) or **Use the house default** (gluten free, no egg / mustard, no
  processed food); the anaphylactic row says it is never stopped. The soft row, while it needs a plate, says who needs one,
  where they are until it is named and where They can eat the regular plate puts them (on a pork meal, the halal plate and
  the regular plate), with **Name their plate**; "+ Add another plate" reads "+ A second plain plate". "+ Add a plate for"
  is one button per plate not made, each with the residents the engine would seat on it (`doorRenderAddPlate`). After a
  stop the cursor goes to that plate's add button; a live note says what happened. With no resident list the rows say
  counts are not available and the buttons carry no number.
- **q's review (SHIP WITH FIXES, no P1 or P2), folded.** P3:
  - a meat meal with no halal-certified mark reads as `computeSections` reads it (certified, so no halal plate), and the
    row says so;
  - when a swap or special meal is on the next date, the Regular row says the counts are for the every-week meal;
  - the stop note says the dish words are cleared (Close without saving brings them back) and goes when the plate is
    added back;
  - the soft row with nobody on the list needing a plate says the plate is still asked for;
  - No processed food's house default button says that on a pork meal it is the halal plate.

  Noted, not changed: Stop keeps no copy of the dish words (the plan's T4 empties the box).
- **r as built.** The soft or plain row (lunch and dinner) opens with **Start from: The regular plate / A ready plate
  (the nine, from code) / Type the plate**. Type the plate is one box; its words become the plate items as F8 reads a
  plate text (`doorAltPlateReadIn`; a piece that is a regular dish is kept as that dish), the soft entry text is written
  from the items (so Save stores them), and the row asks once: "N to answer: what does this plate contain?" with
  **Nothing to declare** or **Tick per item** (opens the items). Until every item is answered the sheet reads the plate as
  it does today (rule 9); a kept regular dish answers on the regular plate. The old type, words and What it contains
  controls stay in the page and are out of sight when the item editor covers the plate (one soft plate with words, or
  none named yet); with a plain plate or a second plate, or Show all details, they show. Each plate count and warning
  stays in sight. Breakfast keeps today's controls. Save writes the same fields (`_altMeals`, `_altMealsNone`,
  `_slots.alts.soft`).
- **r's review (FIX FIRST), folded.**
  - P1: a stored soft plate whose entry records an allergen (Wk3 WED lunch and Wk4 MON dinner: Fish) could be
    declared Nothing to declare in one press, with its old What it contains out of sight, so the sheet's FISH became
    NOTHING TO DECLARE. Now:
    - what the soft entry records joins the floor of the plate answer, on the sheet (`doorAltPlateAnswers`) and in the
      editor, so an answered plate is never quieter than the stored one;
    - such a plate keeps its old controls in sight;
    - the question names the recorded allergens instead of offering Nothing to declare.
  - P2: on a meal with one plain plate, Start from added a second plate (soft residents moved, and the card claimed a
    CONTAINS line the sheet never prints with two plates). Start from now replaces the lone plate and says what it
    replaced; with two plates it is not offered.
  - P3:
    - a ready plate is not asked about (it reads the recipe book);
    - the question shows the plate words;
    - Nothing to declare keeps a meat tick;
    - "Replaces …" names the words replaced.
  - The gate's check 9 is red on the pre-fold build.
- **§6 amended, house plates are whole-plate recipes** (Jason, 2026-12-08: "Whole-plate recipes"; conc-recipe-hub plan
  `docs/plans/CODEX_HOUSE_PLATES_S1_PLAN_2026-12-08.md`, whose first cut, a plate kind built from items, was reviewed
  RETHINK before any code). A house plate is an ordinary CODEX recipe of the whole plate (its own ingredients, method and
  allergens from CODEX's one reader), marked with the DOOR plates it suits: `production.plateFor`, carried to DOOR as
  `door.plateFor` (keys `soft`, `plain`, `gf`, `diabetic`, `noDairy`, `noEgg`, `bland`, `anaph`, `noProcessed`). There
  is no `door.plate.items` block and nothing is worked out from parts. The nine (chicken leg, basa or tofu × rice, roasted
  yams or no starch, with carrot and zucchini; each `soft` and `plain`) are named with their parts in brackets, "Plain
  Basa Plate (Rice, Carrot and Zucchini)", so DOOR's comma split keeps each one dish (Jason: "Bracketed names"). The
  Library's three stir-fry whole plates stay unmarked (Jason: "Leave the stir-fry three unmarked … Stir fry veg is common
  on plain alts").
- **s2 as built.** DOOR reads `door.plateFor` (`doorPlateForList` in `doorSharedDoorRecord`); `doorHousePlates()` lists
  the recipes that carry it (a name or ID two records hold is never one). The one ready-plate reader stays
  `doorTurnkeyPlateParts`: it reads the built-in nine texts as before and now a house plate's exact name as one dish, so
  the plating sheet's Contains line, the soft and plain allocations, the routing components, the editor label and the save
  gate read a house plate as they read the nine. The picker on every plate row and the soft row's A ready plate list the
  house plates when the recipe list holds any (those suiting the row first, under "Suits this plate"), each with what it
  contains and a fit line from the residents the row seats (`doorPlateFitConflicts`, the same check the row feedback
  uses); a plate one of them cannot eat is disabled, named ("not for room … (No Fish)") and refused by `doorUsePlainPlate`
  and Start from. A plate whose recipe cannot be read (label not checked, no allergen record) is "not available". With
  no house plate on the list (no Library read and no kept copy) the built-in nine are offered exactly as before, and a meal
  saved with one of their texts reads as it always has. The list ends with "Add or change house plates in CODEX".
- **What a meal stores, as built.** Using a house plate writes its recipe name as the plate words (and, on the soft row,
  its ticks), as the built-in nine do; no `housePlate` block and no plate items are stored, so EXPO, which plans an
  alternative plate only from its items (F8), plans nothing new for it, as for the nine today (the paired EXPO check;
  gate 4e). The identity and signature block for the T8 update offer (s3) are s3's.
- **s2's food-safety review (FIX FIRST), folded.** P1: on the anaphylactic row the fit check read residents with the
  general conflict map, so a shellfish-anaphylactic resident read "fits all" on a basa plate (containment reads No
  Shellfish as fish too); the anaphylactic row now reads each resident as containment does (`getAnaphDisplayAllergens`,
  `anaphTagMealFlags`), refuses a room with no allergen recorded, and never says "fits all" ("check the anaphylactic
  list"). P2: a recipe whose label is marked not checked read as known (`doorNamedPlateFacts` now reads it as missing,
  for the built-in nine too); a saved house plate the recipe list no longer holds (the Library not read yet, a rename,
  a removal) stays a ready plate and reads UNVERIFIED, never nothing (the nine names, and every house plate name this
  computer has seen, `concHousePlateNames`, `doorHousePlateKnownName`); a ready plate typed by hand (its exact name) is
  held at Save like one picked (`doorPlateTextAtOpen`: any row whose ready plate differs from what the meal held). P3:
  one outcome run per draw for the kitchen rows' fit lines, and the house plate list worked out once per recipe list; a
  fit check that cannot run says so on the console. Noted, not changed: the soft row's Start from list is drawn with the
  soft row and can be one summary behind (Use reads the residents again, so the refusal holds). Gate 26 (checks 9a to 9e
  red on the pre-fold build `48ad04b`).
- **s3 as built (T8 amended; Jason, 2026-12-08: "Say so, follow CODEX").** A house plate is one whole-plate recipe, so a
  meal already prints that recipe's allergens as CODEX has them today; "Keep this one" would have meant freezing old
  allergens in the meal, which could miss one CODEX added. So the meal keeps, for each plate row naming a house plate,
  `_slots.alts.<plate>.housePlate = { id, name, contains }` (the recipe ID, its name, and its allergen words when the
  meal last took it; `null` when its label is not checked), with no plate items, so EXPO plans nothing new. On open,
  when the recipe changed (`doorHousePlateChange`): "The house plate changed in the recipe book: it now contains … (it
  contained …)" with **Got it**; a rename (same recipe ID) offers **Use the new name**, and until then the sheet reads
  the plate as not verified (s2's known names); a plate gone from the recipe book is named, with no button. Nothing is
  said when no recipe list is read. An unanswered change keeps the old record across any other Save; an answer is a
  change to save. On the soft row an answer also brings the plate ticks up to date. Gate 26, red on the s2 build.
- **s3's independent review (SHIP WITH FIXES, no P1), folded.** P2-1: the line said the sheet reads a renamed or
  removed plate as not verified, true only where the old name was known; the names the saved menu keeps as house plates
  now count as known on every computer (`doorHousePlateNamesInMenu`). P2-2: a plain entry of the soft or plain row got
  no record; each plain entry is now `plain_0`, `plain_1` … (`doorHousePlateRowKey`). P3: the alternative plates merge
  plate by plate and field by field in A10 (`doorMergeMeal3`), so a record on one plate never clashes with items on
  another; a recipe still on the list but no longer marked is "no longer marked as a house plate", not gone; allergens
  compare as DOOR reads them (Milk and Dairy are one); a renamed or removed plate is red, with its own warning text.
  Noted, not changed: a meal saved before s3 has no record, so it says nothing until its next Save. Gate 32 (the six
  fold checks red on the pre-fold build `92a7b2f`); s2's check 4e re-pinned (dated: the soft row keeps its record).
- **t as built (T3).** The Vegan and Halal plate cards each hold "The vegan (halal) plate, dish by dish", folded to how
  many dishes differ from the regular plate, with **Change dish by dish** (`doorLineEditorHTML`, `DOOR_LINE_ED_OPEN`,
  reset when a meal opens). Open: the main and what the plate gets instead (**Name it** / **Change it** opens the vegan
  or halal main box itself, with its recipe search, links and refusals); each shared side **Same as the regular plate /
  Swap for… / Left off** (`doorLineEdMode`, `doorLineEdText` call `slotLineMode` and `slotLineText`, so a recipe the
  line refuses is refused as before); the items only on this plate and **+ Add an item** (the vegan or halal extras
  box); on the halal plate **+ A plate for No Pork residents who are not halal** (the no-pork main box); and what the
  sheet prints for the plate. On screen only: the editor controls are left out of the draft signature (they mirror the
  boxes). Found and fixed: showing the empty no-pork box (with the old button too) counted as a change. Gate 24 at
  2000, 820, 390 and 320 px; every published lunch and dinner with a shared side stores the same fields through the old
  controls and the new editor.
- **t's food-safety review (SHIP WITH FIXES, no P1), folded.** P2-1: words typed in the editor swap box were left out
  of the draft signature, so Save stayed grey (its first click lost) and leaving asked nothing; an editor control is
  now left out only while it holds what it was drawn with. P2-2: the Contains line read the draft before the summary
  ran, so it trailed a change made in another box; it is drawn again after each summary (`doorLineEdRefreshContains`,
  `doorLineEdContainsHTML`). P3: a plate the sheet prints as not recorded says so in red; a halal plate not made says
  so on the editor; the line reads "The plate contains", not "The sheet prints"; Done keeps its press and commits
  typed words first. The gate checks the stored day holds both line versions, real typing before Save, and the Contains
  line after a change in another box. Gate 28.
