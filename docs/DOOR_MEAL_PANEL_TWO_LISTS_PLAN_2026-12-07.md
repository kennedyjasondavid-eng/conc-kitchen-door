# DOOR meal editor: two lists, one plate editor, house plates (plan), 2026-12-07

Owner of this line's status: §9 below. Nothing here is built yet. Independent review (FIX FIRST) folded 2026-12-07: §10.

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
| T7 | Who may change the house plates list | Jason and the named leads (`doorRulesWhoHere`, the D2a rule). Anyone may still build a one-off plate inside a meal. |
| T8 | Editing a house plate | Never rewrites a saved meal. A meal keeps the plate as saved and offers "Update to the new plate" when opened. |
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
  Start from, then per regular dish Same / Swap for / Left off, then added items, then what it contains and who it is
  for, then Stop making this plate where T4 allows. "Add a plate for" is a row of buttons, one per plate not made, each
  with the number of residents who would get it.
- **Footer**: "N to look at" and Save, as today. Meal marks sit beside "On the plate" and open on a press. "More" in the
  head holds Show all details (today's Show every box), Undo the last save and Put back the first version. The when row
  is the "Every week" button in the head. What changes shows above the footer once something changed; with nothing
  changed the check section is not drawn (its facts are on the rows).
- **House plates**: Menu Config → More → House plates. A list the kitchen owns: name, items, which plates it suits,
  retired or not. Offered under Start from in the plate editor, each checked against the residents who would eat it.

## 4. Rules every slice is held to
The standing ones from the calmer panel and the rise plan stay:
1. Opening a meal changes nothing (`doorMenuDraftIsDirty` false on all 84 meals, every width).
2. Hide, never remove (R1): every input Save, the summary or the draft signature reads stays in the page.
3. Nothing is a change that changes nothing (R2): opening a row, Done, + then ×, the switch.
4. No warning is lost: `doorPlateWarnings()` equals what is drawn or counted on a closed row, box by box.
5. Nothing saved, published or printed changes shape, except §6's additive fields and the new kitchen file.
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
  plate / a ready plate (today's nine, still from code in this slice) / Empty. What Save writes is unchanged
  (`_altMeals`, `_altMealsNone`, `_slots.alts.soft`).
- **s, house plates (T7, T8, T9).** §6, in four PRs: **s1** the file, its merge, the starting list and a read-only list
  screen (every meal byte-identical); **s2** leads edit the list, with Undo (the D2a two-computer harness); **s3** Start
  from in a meal, the one stored-plate reader of rule 10, the fit line and the save gate (food-safety review); **s4** the
  T8 update offer.
- **t, vegan and halal in the plate editor (T3).** The Vegan and Halal rows open the same editor, drawn over the same
  state (`mainalt` / vegan main, `lines.vegan` / `lines.halal`, `vegextras` / `halalextras`, the no-pork main as "+ A
  plate for No Pork residents who are not halal"). The line refusals (S1: `doorLineRefusal`) and #314's defaults apply
  to every swap and added item exactly as today. Last, with a food-safety review; the gate saves a change on every
  published meal through the old controls (Show all details) and the new editor and compares every stored field.

Order: m, n, o, p, q, r, s1, s2, s3, s4, t. n alone removes most of the grids, so it ships first after the words.

## 6. House plates (slice s)
**The file.** `house_plates.json`, a kitchen file (`DOOR_KITCHEN_FILES`: not on Pages, not read by EXPO, HUB or CODEX),
in `ALLOW_SHRINK_PATHS`:
`{ _meta: { version: 1, exported, site }, plates: [ { id, name, items: [ { recipeId, recipeName } | { text, flags, declared } ], suits: [plateKey…], retired, at, by } ], log }`.
Shared as `door_rules.json` is (D2a): read at boot and each sync through `doorReadKitchenFile`, merged in each publish
attempt at that attempt's revision, per plate the newer record wins by raw time, a retire is a dated record and never a
delete, a record this build cannot read rides verbatim, a `_meta.version` other than the number 1 is refused out loud,
and a send never holds fewer plates than the kitchen's copy unless this computer retired them. Kept on this computer in
`concHousePlates` through `doorSetItemSafe`; never an expendable key.

**The starting list.** Until a kitchen copy exists, the list is today's nine, built by `doorPlainPlateRoster` (so a
computer on this build with no file offers exactly what `.194` offers). The first save by a lead writes them as records.

**Items.** A recipe item names one `recipeId` on today's CODEX list; its facts are read live from that recipe each time.
A recipe gone or a label not checked makes the plate "not available". (`doorNamedPlateFacts` also reads a recipe whose
allergens are `[]`, checked and none, as missing; s3 keeps that until Jason rules otherwise, and the list says "not
available: no allergen record".) A typed item carries its own ticks and `declared`, as F8's items do.

**What a meal stores (review P1-1, P1-2).** The meal carries the plate's identity itself, so nothing printed depends on
the list afterwards. Using a house plate writes the plate text (the item words joined, as the picker does today) and
`_slots.alts.<plate> = { items: [...], housePlate: { id, sig } }`, where a recipe item is
`{ mode: 'own', manual: <recipe name>, recipeId }` (additive to F8's item; no copied flags) and `sig` is a signature of
the list record's items when it was used. For the soft row the same block sits under `_slots.alts.soft`. No time is
stored in the meal, so two computers choosing the same plate never clash in A10's merge. `doorAltPlatesSnapshot`
writes this block for a house plate whether or not an item was edited, and keeps `housePlate` only while the stored
plate text still equals what the items write (so a Rex import's Clear, or words typed over it, drops it).
`doorAltPlateAnswer` and `doorAltTypedAnswered` read a recipe item's facts live by `recipeId`; a missing recipe or an
unchecked label is unanswered. One reader, `doorRecipePlateParts(dayData, period, plate)`, returns the recipe items of
a plate whose every item is a recipe item; it is true for the nine fixed texts too (so every saved meal reads as it does
today) and replaces `doorTurnkeyPlateParts` in the four places rule 10 names.

**In a meal.** Start from lists the plates whose `suits` names this plate first, then the rest, each with Contains and a
fit line from a dry run: the residents the plate would seat (rule 7) checked against the plate's facts
(`checkResidentMealConflicts`, the anaphylactic tags), "Fits all N" / "1 is No Fish" (refused) / "1 to answer". For the anaphylactic plate the fit check reads the contained
residents' anaphylactic tags (as `doorAltEditorOutcomes` does). Use this plate writes the block above. **Save as a house plate** (leads only) is offered on a plate built in a meal.

**T8.** A meal whose `housePlate.sig` differs from the signature of the list's record for that id, and whose stored
items still give `sig` (nobody changed them in the meal), shows "The house plate changed on <date>: Update to the new plate / Keep this one". Never by itself, never at
Save. A retired plate stays on the meals that hold it and is not offered.

**The list screen.** Menu Config → More → House plates: rows with name, Contains, suits and how many meals use it
(counted from the menu on this computer); a lead can add, edit (name, items, suits), copy and retire, each through
`doorAsk`; one Undo for the last change; anyone else reads it. Refused with the site guard on another site (G1).

**What does not change.** `menu_current.json` gains only the additive `housePlate` field inside `_slots` (EXPO ignores
`_slots.alts` contents it does not know; HUB reads only named boxes; CODEX keeps only linked boxes). `_meta.version`
stays 32. EXPO never plans from a plate's text field; it plans F8 `own` and `swap` items by their words. So a house plate's items
become EXPO jobs by name once stored as items, where today's nine (text only) get none. s3 is paired with a check on
EXPO's board for one meal before it merges, and the s3 PR says what appears.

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
- s: two stand-in computers on one kitchen file (the D2a harness): add, edit, retire, a slow clock, an unreadable
  record carried, a refused version; each of the nine chosen from the list plates and routes as the same choice does in
  `.194`; a tenth plate with a No Fish resident is refused at Save and prints its CONTAINS; editing or retiring a list
  record leaves the CONTAINS, routing and save gate of meals that use it byte-identical; `housePlate` survives a re-save
  and an A10 merge of two computers, and goes on a Rex import's Clear; a typed-item plate never prints "nothing to
  declare" while unanswered; the fit line agrees with the save gate.
- t: every published meal saved through both editors stores the same fields.
`tests/menu_churn_gate.mjs` and `tests/resident_churn_gate.mjs` run every new reader.

## 8. Not in this line
Whole meals added or removed (T5). Breakfast plates (U3/C1; breakfast keeps today's fields, and the plate rows show
only what breakfast has; a breakfast with no dish boxes reads its dishes in from the menu words on open, as today, and
writes nothing until edited). Portion sizes. Any change to routing rules, plate priorities or anaphylactic containment.

## 9. Status
| Slice | What | State |
|---|---|---|
| m | Words and duplicates | not started |
| n | An old unanswered dish is one line; Confirm | not started |
| o | Contains shows what is ticked | not started |
| p | One list of dishes, one Add | not started |
| q | Who gets what; add with counts; Stop making this plate | not started |
| r | Soft and plain in the plate editor | not started |
| s1 | House plates: file, merge, starting list, read-only screen | not started |
| s2 | House plates: leads edit the list | not started |
| s3 | House plates in a meal: Start from, one stored-plate reader, fit and save gate | not started |
| s4 | House plates: the update offer (T8) | not started |
| t | Vegan and halal in the plate editor | not started |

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
- **P2-7** Slice s was too big. Folded: s1 to s4.
- **P3s folded:** EXPO plans no job from a plate's text, and will from stored items (§6, paired check in s3); `[]`
  allergens read as missing; counts by the engine's own split; the anaphylactic row never offers a stop; breakfast reads
  in and writes nothing; the anaphylactic fit check reads anaphylactic tags.
- **Open for the build, each in its slice:** the keyboard target after opening a row, adding a plate and stopping one
  (rise plan R6) is named in each slice's PR and checked by its gate.
