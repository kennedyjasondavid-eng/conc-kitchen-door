# Receipt: the five halal plates named only in words get their dish (A5 data, publication 64, 2026-11-29)

HOUSE walkthrough fix plan §3 A5, the data part. A5's code (`v31-standard.148`, #300) showed the red line "Allergens not
recorded: check before serving" on exactly the five halal plates named only in words. Jason, 2026-11-29: "follow leans",
with two facts:
- The pulled chicken is seasoned with salt, granulated garlic, onion and pepper, then smoked and pulled.
- The adobo is split in CODEX into the pot and its proteins (conc-recipe-hub, edition `2026-11-29-adobo-split`).

## The five halal boxes

| Meal | Halal box | Allergens on the halal plate now |
| --- | --- | --- |
| Wk1 FRI dinner | linked: CODEX **Halal Chicken Adobo (Adobo Marinade & Sauce)** (new record), shown as "Halal Chicken Adobo" | TREE NUTS, SOY, SULPHITES, COCONUT, CORN, BEANS (beans from the shared Garlic Green Bean) |
| Wk2 TUE dinner | linked: CODEX **Vindaloo Sauce**, shown as "Chicken Vindaloo" (the chicken adds no allergen) | MUSTARD, NIGHTSHADES, SPICY, BRASSICAS (brassicas from the shared broccoli) |
| Wk4 SUN lunch | linked: CODEX **Chicken Souvlaki**, shown as "Halal chicken Souvlaki" | SULPHITES, WHEAT, DAIRY (naan, tzatziki) |
| Wk3 MON lunch | typed **Pulled Chicken Sandwich**, Gluten (the bun), answered | WHEAT, SULPHITES, DAIRY, EGGS, BRASSICAS (the shared creamy coleslaw) |
| Wk2 THU dinner | typed **Halal beef sausages**, Beef and Processed Meat, **label not checked** | the red "not recorded" line, and "check label: Halal beef sausages" on each allergic resident's line, until someone reads the label |

## Code with it (`v31-standard.149`)

A typed dish can carry C2's "label not checked" mark (`labelUnchecked`), which until now only linked recipes carried.
- `doorSlotLabelState` reads the mark on a typed dish, so the plate lists the dish for a label check.
- `_buildSlotSnapshot` saves the mark.
- `doorPlateFacts` reads the halal plate as not recorded while the mark is on.
- In Edit Menu the box shows the amber "label not checked" tag with a **Label read** button (`slotLabelRead`). The button takes the mark off and keeps the ticks as the answer.

## How (the W6 method)

1. DOOR's own `index.html` (this branch) ran in headless Chromium. It was seeded as a computer that took publication 63 (2026-11-27 14:10), and read the kitchen files through DOOR's test transport (`RecoveryRemote`). The CODEX feed was the adobo split edition's `DOOR_RECIPE_DATA.json`; `library_public.json` and the HOUSE sites came live.
2. A **control run** with no edit rebuilt publication 63, with only stamps differing. The routing file's recipe block also gained the two new CODEX records.
3. Each meal was opened in Edit Menu. The halal box was set: a recipe picked with `slotSelect`, keeping the halal line words as what the menu shows, or a typed dish with its ticks. Edit Menu's own `saveMenuEdit` saved it, and the halal question was answered yes, as the kitchen answers it.
4. One `publishToGitHub(true)` published all five, and reported ok.

## What moved

- `menu_current.json` / `menu_overlay.json`: each meal's `<period>_slots.mainalt` and `<period>_mainAlt`, as above.
- Edit Menu's Save also did what any Save of these meals does:
  - The meal ticks gain the halal dish's meat: Chicken on Wk1 FRI, Wk2 TUE, Wk3 MON and Wk4 SUN; Beef on Wk2 THU. That follows ruling W1b: a meal's ticks cover the halal dish. Wk2 THU's allergen line reads "pork, beef".
  - Wk2 THU gains Carb-swap from its roasted potatoes.
  - Wk1 FRI's main box carries the meal's Beans tick.
  - Empty kitchen-alternative keys are written.
  - Wk3 MON lunch gets dish boxes read from its words.
  - Wk2 TUE and Wk3 MON keep their originals, so Put back the original still works.
- `change_log.json` and `recent_log.json` gain five entries each, by Jason Kennedy.
- Publication 63 → 64 on every stamped file.

## What did not move

- **Routing:** every routing count; no resident changes plate. Every pork meal stays a pork meal and never halal-certified.
- **Words:** the meal words, the halal line words, the vegan lines and every other meal.
- **Vegan plate:** the Wk3 MON vegan pulled jackfruit (cooked like the vegan mushroom sandwich) is unchanged. Its typed box keeps its own ticks.

## For CODEX (requests)

- **A recipe for the pulled chicken.** It is seasoned with salt, granulated garlic, onion and pepper, then smoked and pulled. DOOR then links it instead of the typed box.
- **The halal beef sausage label.** Read it, and add the record (or tick the box and press Label read in Edit Menu). Until then, the halal plate on Wk2 THU reads "not recorded".

## Checks

- `tests/a5_halal_dishes_data_gate.mjs` (4): red 4/4 on `main` `b6e0a87`.
- Browser `halal_plate_a5`, 13/13, re-pinned with a dated note:
  - 1b: one plate reads not recorded, Wk2 THU.
  - 1c: its label check is listed.
  - 2d: strips the box back to words in the page.
  - 5 (new): Label read takes the mark off and keeps the ticks.
  - 1b, 1c and 5 are red without the code.
- `label_unchecked_gate`, re-pinned with dated notes: the tag line breaks before Label read, and the one mark today is Wk2 THU.
- Browser `plain_plate_options` and `library_recipe_lookup_boundary`, re-pinned with dated notes: they compare with an older baseline build, which does not know the typed mark, so it is set aside for their identity checks.
- CI browser gates, all 46: green (before the review fold; see below).

## After merge

Republish EXPO once (Menu & Board → Review DOOR menu → Apply), so EXPO and HUB read the halal dishes.

## Independent review (SHIP WITH FIXES), folded

- **P2.** Typing a different dish over the Halal beef sausages box ("Halal chicken sausages") made the plate look checked.
  - What happened: the box dropped the label mark but kept the old Beef, Save asked nothing, and the plate printed "BEEF, PROCESSED MEAT, …" as a recorded line.
  - Fix, part 1: meat and routing marks (Pork, Beef, Chicken, Turkey, Processed Meat, halal-certified, Spicy, Carb) no longer count as an answer on the halal plate (`DOOR_NOT_AN_ANSWER`).
  - Fix, part 2: words naming another halal meat drop the old meat from the halal and no-pork boxes, as A1 does for the main box. A respelling naming no meat ("Halal Turky Sausage") keeps every mark.
  - Result: the retyped dish now reads not recorded until someone answers.
- **P3.**
  - Label read asks first, naming what the ticks list: "Does the label list only this?"
  - The browser gate now saves after Label read and checks the plate (5b, 5c).
  - New case 6 covers the retype.
  - 5b and 6 are red on the pre-fold code.
- **Re-pinned with a dated note:** `typed_replacement_meat_a1_gate` 5 (a halal box now drops another meat).
- **Noted for later, not changed here:**
  - A Halal Chicken Vindaloo record in CODEX, split the way the adobo was. The Souvlaki marinade has the same question.
  - On Wk2 THU, the No Beef resident on the halal plate gets a "no beef" note, but the pork-day halal routing still seats them there. This predates this change and needs a ruling.
  - EXPO's published "Chicken Adobo — Halal" items carry `recipeId: chicken-al-pastor`, so HUB opens the wrong recipe. Check this when EXPO is republished.
- **Checks after the fold:**
  - Node suite: 1253 pass, 1 skipped.
  - CI browser gates: 45/46. `menu_flow_f6_delivery` failed different timing checks on each run; it is a known local flake, also seen on `main`.
