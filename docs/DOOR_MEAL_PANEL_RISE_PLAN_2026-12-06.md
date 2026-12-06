# DOOR meal editor: the panel rises to meet the need (plan, slices h–l), 2026-12-06

Owner of status once it lands: DOOR CLAUDE.md Recent entries (as slices a–g).

## Why
Jason, 2026-12-06: "I want all the control and granularity in the older version, but with a simplified interface that is
only present when needed" and "UI must make it clear to user how to access advanced editing; HOUSE principle that apps
rise to meet the need." Mockups (approved to plan from): https://claude.ai/artifact/3U1wjLegyK4nc8pyxEY45k

Measured on the real page (1600 px), before the calmer-panel slices (`64290ce`) vs `main` after slice g (`29786eb`):
every control the old editor had is still reachable with every card opened (e.g. Wk3 SUN lunch 352 → 365 controls);
on open, 40–58 % fewer controls and 52–70 % fewer words. Still shown before they are needed:
1. every empty dish box with its quick-pick chips (starch, vegside, xtra, platextras, extras/Event name);
2. "The whole meal" grid, 25 ticks (meal marks + "on the plate, no dish names it");
3. the Every week / Just on / pick-a-date row;
4. a typed box holding several dishes is only asked about at Save (V7 `doorRunOnSlots`), never offered a split.
   Live: Wk3 SUN lunch has no `_slots`; `parseMealNameIntoSlots` glues "Fruit and Chips" into the main box. Three Wk2
   breakfasts hold the whole breakfast in the main box.

## Guidance (what every slice is held to)
1. Nothing hides without a sign: a closed card/row says what it holds and how many need a look, and its way in is a
   button that names what it does (Open, Change, + Side, Change when). No icon-only controls, nothing on hover only.
2. Something wrong opens itself (red warnings already do; a run-on box offers Split; an unanswered dish shows its question).
3. Empty means absent: an empty box and its quick picks are not drawn; "+ Side" etc. add it.
4. Settled means one line: a linked or answered dish is one line with Change.
5. One switch gives back everything: "Show every box" at the top opens the full editor.
Plus the standing ones: opening a meal changes nothing; nothing saved, published or printed changes; no warning is lost
(slice b's collector counts must equal what is drawn or counted on a closed thing).

## Slices (one PR each, each with a browser gate authored red on main, an independent review, the full suite locally)
- **h — Show every box.** A switch at the top right of the meal panel (`#mc-show-every-box`, a real checkbox with a
  label). On: every plate card open, every alternative plate card open (Change items), every dish's allergen buttons
  open (slotExpandFlags), every vegan/halal line choice open, the whole-meal grid open, and (from slice i) every empty
  box drawn with its quick picks. Off: today's behaviour. Remembered per computer (`concMenuShowEveryBox`, through
  `doorSetItemSafe`). Its state never enters the draft signature (not a change).
- **i — Empty boxes are absent.** Starch, vegside, xtra, platextras, extras (Event name) are drawn only when they hold
  something, when the switch is on, or after the cook presses "+ Side / + Vegetable / + Also served / + On the plate,
  not in the name / + Event name" (an "Add to this plate" row at the end of the Regular plate card). Same for vegan and
  halal also-gets boxes (vegextras, halalextras) on their cards. An added empty box gets the cursor; emptying it again
  (×) leaves it drawn until the meal closes. Quick picks show only inside a drawn empty box. Box ids, `MEAL_SLOT_STATE`
  and what Save writes are unchanged.
- **j — A dish is one line.** A box holding a dish is drawn folded: label, dish words, one quiet line on where its
  allergens come from ("Recipe book: X · Mustard, Eggs" / "Typed · Gluten" / "Typed · allergens not answered" in amber),
  and Change. Change opens the box as it is today (search, Shown on menu as, line choices, allergen buttons, ×, Link
  offers), with Done. Several may be open at once; a box holding the cursor never folds on a redraw (slice c's rule).
  Opens by itself (stays drawn open) when it has any tagged warning other than an offer (binding, codex-lists, label,
  held, typed not answered); offers (link / menu words / replaced words / served-with / plate-item question) are counted
  on the folded line and also open it. Slice d's answered fold becomes part of this (one fold, not two).
- **k — When, and the whole meal, are one line each.** "Every week · Change when" (or "Just on Sun, Dec 6 · Change when");
  Change when shows today's row. "The whole meal: Halal-certified meat · Gluten on the plate, no dish names it · Change";
  Change opens the 25-tick grid. A meal mark Save will ask about (A3a/W3a questions) is unaffected.
- **l — Split a box that holds several dishes.** A typed (unlinked) box that `doorRunOnSlots` would ask about, or whose
  "A and B" parts are each a recipe or a dish of DOOR's week (D3's `standsAsDish` rule), shows an amber line "This box
  holds 2 dishes: A · B" with **Split into 2 dishes** / **Keep as one** (Keep remembered for that open only). Split puts
  each part into the next free box by kind (the placement `parseMealNameIntoSlots` uses: starch / vegside / xtra), typed,
  carrying no allergen ticks it can't attribute (the original box's ticks stay on the first part; the cook is asked about
  the rest by S3's typed-dish question), and each part then gets the existing "Link to …?" offer. Menu words stay as
  written (D4 `doorKeepMenuWords`): splitting rewords nothing. Opening a meal never splits by itself.

## Forks and leans (Jason: "Follow leans")
F1 switch per computer, not per meal → per computer. F2 switch on opens everything incl. empty boxes → yes. F3 several
dishes open at once → yes. F4 quick picks only inside a drawn empty box → yes. F5 auto-split on open → no (opening changes
nothing); offer only. F6 split carries the original ticks on the first part, asks about the rest → yes. F7 phones get the
same panel → yes (44 px targets, S7). F8 Special Meal editor untouched (it was retired in A8; nothing to do).

## Tests per slice
A browser gate at 2000 / 820 / 390 / 320 px: on all 84 published meals, not dirty on open; with the switch on, the set of
controls and inline handlers is a superset of `64290ce`'s with every card open (the no-loss census); with it off, every
tagged warning is drawn or counted on a closed line; slice-specific cases. Full node suite + all browser gates locally.

## Independent review (REWORK), folded 2026-12-06
Plan-wide rules added:
- **R1 Hide, never remove.** Every collapsed or "absent" control stays in the page, hidden with the `hidden` attribute (slice
  c's rule). No slice stops drawing an input that Save, the summary or the draft signature reads (`saveMenuEdit`,
  `doorEditorTickUnion`, `doorEditorPlateBoxFlags` read `mc-edit-flag-*` from the page) unless that reader moves to state
  first. Slice k's gate folds the grid, changes a side, saves, and compares every stored tick.
- **R2 Nothing is a change that changes nothing.** The switch is a `<button aria-pressed>`, not an input, so it is never in
  `doorMenuDraftSignature`. Every gate checks, on all 84 meals: toggle the switch, open and close every fold, "+ Side"
  then ×, Change then Done: not dirty.
- **R3 Any slot warning opens its box** (`doorSlotWarnings(id)` non-empty), not a list. A folded dish line says when its
  vegan or halal version differs and lists the box's own ticks, hand-added ones marked.
- **R4 "Holds something"** = words, a link, held words (`SLOT_HELD`), an open plate-item question, or line versions.
- **R5** The when row stays open in date mode, with a refusal, or with a lead-time line.
- **R6 Census baseline** is `29786eb` with every card and fold opened; controls include `[onclick]` spans; plus the reverse
  check (switch off: every control reachable through a visible named button). Quick picks and allergen pills become
  `<button>`s (keyboard).
- **Split (slice l) is rewritten before it is built and goes last, with its own food-safety review:** each moved part runs
  through `doorSharedSideOnChange` (the vegan/halal default and its line, open); words are kept by a dedicated path or
  What changes names each word change, checked on all four lines; " & " uses D3's `standsAsDish` test (Mac & Cheese, Peas
  & Carrots, Rice & Peas, Fish & Chips stay one); "Keep as one" is saved (`_slots.<id>.oneDish`, additive); never placed
  in platextras; no fitting box says so.
- P3s: a box just filled stays open until Done; the switch fits the 320 px head; the whole-meal line redraws from
  `updateSlotSummary` and shows the halal-certified default.

## Status (owner of this line's status)
| Slice | What | State |
|---|---|---|
| h | Show every box | merged, #341 |
| i | Empty boxes absent, "+ Side" adds them | merged, #342 |
| j | A dish is one line with Change | merged, #343 |
| k | When and the whole meal as one line each | merged, #344 (`v31-standard.188`, gate `when_meal_k`) |
| l | Split a box holding several dishes | merged, #345 (`v31-standard.189`, gate `split_box_l`); spec food-safety review folded below. The line is complete. |

## Slice l, rewritten (2026-12-06, before it is built)
**What the census found.** On the 84 published meals, 66 boxes read like several dishes (`doorRunOnSlots`): 56 are
breakfast main and vegan main boxes read from the menu words ("Pancakes & turkey bacon & fruit & yoghurt"), 7 are side
mixes that are one dish ("Peas & Carrots", "Zucchini & Carrot", "Cauliflower & Green Bean", "Garlic corn & Bean"), 2 are
linked recipes (a wrap with its tortilla, the BBQ vegan meatloaf plate), and one is the case Jason raised: Wk3 SUN lunch,
main "Coronation Chicken Salad Sandwich & Fruit and Chips" (vegan main "Roasted Vegetable Sandwich, Fruit and Chips").

**The rule.**
1. **Only a main box is offered a split:** the main, the vegan main and the halal main, typed (never linked), not marked
   "Keep as one". A side box holding "A & B" is a mix the kitchen makes as one (Peas & Carrots) and is never offered.
2. **Parts:** the words split on DOOR's separators between dishes (", ", " & ", "; ", " + "), never on "and" (Cereal and
   milk, Fruit and Chips stay one), and a part that is not a dish on its own (D3 `standsAsDish`: a recipe name, any
   wording `doorRexSameDish` reads as one, or a whole piece of any line of the week) joins the part before it. Mac &
   Cheese, Rice & Peas, Fish & Chips stay one. Fewer than two parts left: nothing is offered.
3. **Where each part goes** (the first part stays in its box with every tick it had):
   - from the main box: the box of its kind when it is free (starch, vegetable side, Also served: the kind words
     `parseMealNameIntoSlots` uses), else Also served when free. Never Also on the plate (a plate item is asked about
     separately) and never the Event name.
   - from the vegan main: "Only on the vegan plate" (`vegextras`, a list); from the halal main: "Only on the halal plate"
     (`halalextras`). Each part was only on that plate before, and stays only on it.
   - a part with no free box: the offer says which part has no box and offers no Split (split by hand).
4. **Each moved part** is a typed dish with no ticks (a tick DOOR cannot attribute stays on the first part), so it shows
   S3's "What does … contain?" question and, when its words are a recipe, the existing "Link to …?" offer. A part moved to
   a shared side goes through `doorSharedSideOnChange` (the vegan and halal defaults, with their line) like any dish added
   there.
5. **The menu words never change.** Split is offered only when a dry run of it on a copy leaves the regular line, the
   vegan line, the halal line and the sides text exactly as they read (the D4 / 2026-11-20 word keeping, with the word
   baseline moved with the parts). When a line would read differently the offer says so in one line and offers no Split.
6. **Keep as one** is saved on the box (`_slots.<id>.oneDish: true`, additive; EXPO, HUB and CODEX never read it): the
   offer and Save's run-on line no longer ask about it. Clearing or retyping the box drops it.
7. **Opening a meal never splits** and never shows the offer as a change; the offer is amber, sits in the box (which then
   stays open, rule R3), and Split is a draft change like any edit (Save asks its usual questions).

**What it must never do (the food-safety review checks these):** take an allergen, a meat mark or a line version off any
plate; put a dish on a plate that did not have it before, except a shared side reaching the vegan or halal plate through
the same defaults and line choice as any added side; change what a plating sheet prints for any resident on the day the
split is saved without Save's usual questions; move a part into Also on the plate.

**Gate (when built):** on all 84 published meals at four widths, the offer shows on exactly the boxes the rule names, never
on a side, linked or kept box; opening changes nothing. Split on every offered box: the four lines read the same, every
plate keeps every allergen and meat mark (the Save snapshot of each plate is a superset), each moved part is unanswered,
nothing lands in Also on the plate. Keep as one saves and reopens without the offer. Wk3 SUN lunch: the sandwich stays in
the main box, Fruit and Chips goes to Also served and "Only on the vegan plate", the words unchanged.

### Food-safety review of the spec (SPEC OK WITH CHANGES), folded 2026-12-06
- P1-1 / P2-1: until a moved part is changed, Save reads the main as the main plus its parts (`doorSplitPartsText`,
  `doorWithSplitParts`: the meat reader, the old-dish warnings question, the other-plates question), so no meat or
  routing mark is offered off by default and the halal question reads all the meat; a main box alone matching the stored
  main item counts as the same dish too.
- P1-2: a part moved from the main to a shared side reaches the vegan or halal plate only when that line already names
  it (`lines.<line>.mode: 'none'` otherwise, a default the cook can change); the spec exception is withdrawn.
- P2-2: the dry run checks six fields (meal, vegan, halal, sides, main item, halal main item): each must read as stored or
  as before the split; it restores the slot state in place, the word baseline and the line defaults.
- P2-3: a vegan main part the vegan plate already gets through a shared side comes out of the box, never added twice.
- P2-4: a moved part asks what it contains naming the box it came from and the ticks that stay there.
- P2-5 / P3: Keep as one lasts while the meal is open (nothing saved); halal mains are not offered; no offer at all when
  a part has no box or a word would change (the census: 44 offers on 84 meals, Wk3 SUN lunch and breakfasts; the
  pancake and bagel mains get none).

