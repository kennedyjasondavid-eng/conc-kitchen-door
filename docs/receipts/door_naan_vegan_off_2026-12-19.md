# DRAFT — NOT PUBLISHED. Receipt: the naan comes off the vegan plate and stays unverified (Wk1 SAT lunch, data, publication ___, 2026-12-__)

> **DRAFT — NOT PUBLISHED.** Prepared 2026-12-19 for Jason's review. No publication has run. The publication number,
> commits, dates and the counts in the A8 check are blanks to fill when the publication runs. Gate:
> `tests/naan_vegan_off_bc_gate.mjs` (3 tests, red 3/3 on `main` `5078ee8`, green on the dry-run menu files).

## The ruling

Jason, 2026-12-19: "The naan probably contains dairy. Label verification is outstanding. Keep this separate from the
recipe correction and ensure the vegan plate isn't inadvertently represented as dairy-free or suitable for vegans without
verification." Then: "Vd pending label verification. Please also ensure the unverified naan is appropriately handled for
dairy-restricted residents on the other plates." Then: "Vd+BC pending physical label verification. Keep the unverified
status explicit. Account for A8 before service if applicable. The DOOR change goes first."

- **Vd:** the naan comes off the vegan plate. The shared starch box gets a vegan version of "none", and the vegan line
  words no longer name it.
- **B:** the naan box carries Dairy, and so do the meal ticks, so every plate that still gets the naan warns DAIRY.
- **C:** the naan box carries the "label not checked" mark (`labelUnchecked`, as A5 marked the typed halal beef sausages),
  so the unverified status stays explicit until someone reads the label.

This is separate from the CODEX correction of Butter Chicken and Butter Chickpeas (Milk removed with its confirmation,
the 8 lb reserve). That correction goes to the shared Library after this one.

## The meal

Wk1 SAT lunch (found by the gate wherever the dish is served: the typed "Naan" in the shared starch box of the meal whose
vegan box is Butter Chickpeas). Before: starch `{ manual: "Naan", flags: { hasGluten: true } }`, no vegan version, no
label mark; `lunch_veg` "Butter Chickpeas, Naan, Green Beans"; meal `hasDairy: false`; `allergens_lunch` "gluten, tree nuts".

## How (the W6 method, as A5 publication 64)

1. DOOR's own `index.html` from this branch runs in headless Chromium. It is seeded as a computer that took publication
   ___ and reads the kitchen files through DOOR's test transport (`RecoveryRemote`). The CODEX feed is `main`'s
   `DOOR_RECIPE_DATA.json` and `library_public.json` as Pages serves it then (record which: before or after the CODEX
   Butter Chickpeas correction).
2. A **control run** with no edit rebuilds publication ___. Only stamps may differ.
3. The meal is opened in Edit Menu and changed with the editor's own controls:
   - `openMenuEdit(1, 'SATURDAY', 'lunch')`
   - `slotLineMode('starch', 'vegan', 'none')`: the vegan plate doesn't get it (Vd).
   - `slotToggleFlag('starch', 'hasDairy')`: Dairy on the naan (B). Pressing a tick on a typed dish also records it as
     answered (`declared: true`, rule S3). The label mark below keeps it unverified on every plate.
   - `MEAL_SLOT_STATE.starch.labelUnchecked = true`: label not checked (C). No editor control sets this mark. A5 set it
     the same way. The box then shows the amber "label not checked" tag and the **Label read** button.
   - `saveMenuEdit()`. Save asks "Anaphylactic residents affected", answered "I understand, save", and rebuilds the vegan
     line words from the boxes (`buildVegAlt`).
4. One `publishToGitHub(true)` publishes it.

No other meal is opened.

## What moves (expected from the 2026-12-19 dry run; replace with the real diff)

- **`menu_current.json`** and **`menu_overlay.json`**, Wk1 SAT:
  - `lunch_veg`: "Butter Chickpeas, Naan, Green Beans" → "Butter Chickpeas, Green Beans"
  - `lunch_flags.hasDairy`: false → true
  - `allergens_lunch`: "gluten, tree nuts" → "gluten, dairy, tree nuts"
  - `lunch_slots.starch`: gains `flags.hasDairy: true`, `declared: true`, `labelUnchecked: true` and
    `lines: { vegan: { mode: "none" } }`
  - the overlay's `_meta.dayEditedAt` / `dayEditedBy` for `1|SATURDAY`
  - the kept original from the 2026-12-17 edit stays
- **`routing_by_meal.json`**: Wk1 SAT lunch only.
  - The No Dairy residents (not anaphylactic) join the vegan plate: the No Dairy rule merges into the vegan plate on a
    dairy meal (`ROUTING_RULES` no_dairy).
  - Anaphylactic-dairy residents go to the Anaphylactic Alternative.
  - `_components`: Naan and Butter Chicken drop by those residents, and Butter Chickpeas rises by the No Dairy residents.
  - `_meta.builtFromMenu`.
  - Counts: ___ (from the real roster).
- **`door_flow_publication.json`**: sequence ___ → ___. Never touch `DOOR_FLOW_ACTIVATION_EPOCH` /
  `DOOR_FLOW_ACTIVATION_BASE`.
- **`door_state.json`**, **`registry_summary.json`**: stamps only.
- **`recent_log.json`**: one line, "Edited Wk1 Sat lunch — Butter Chicken, Naan, Green Beans". The label is the meal
  name, which is the regular line. It is cosmetic.
- **`change_log.json`**: no new entry in the dry run (check the real run).
- **No other meal moves.** Check against the control run.

## What the sheets print (dry run, invented residents)

Two states, because the DOOR change goes first.

| | DOOR first (Library still lists Milk on Butter Chickpeas) | After the CODEX correction (Milk removed, confirmed) |
|---|---|---|
| Regular CONTAINS | TREE NUTS, WHEAT, DAIRY, BEANS, COCONUT, NIGHTSHADES | same |
| Regular check line | CHECK BEFORE SERVING: Butter Chicken — allergens not verified | same |
| Vegan header | Special Meal 1 (Vegan / Vegetarian) · Butter Chickpeas, Green Beans | same |
| Vegan CONTAINS | NIGHTSHADES, TREE NUTS, BEANS, **MILK**, COCONUT · CHECK BEFORE SERVING: WHEAT — not confirmed | NIGHTSHADES, TREE NUTS, BEANS, COCONUT · CHECK BEFORE SERVING: WHEAT, DAIRY — not confirmed |
| Vegan, no other restriction | vegan plate, no note | same |
| Vegan + No Dairy | vegan plate, "No dairy" | same |
| Regular / halal / no-pork + No Dairy (not anaphylactic) | moved to the vegan plate, "No dairy" | same |
| Anaphylactic to dairy (any plate) | Anaphylactic Alternative: "Plain Chicken Leg with Rice and Vegetables — prepared separately" (see A8) | same |
| No Eggs | regular plate, "Check label: Naan" | same |
| No restriction | regular plate | same |

Read with the table:
- **Halal and no-pork plates.** This meal is halal-certified chicken with no pork, so halal and no-pork residents eat the
  regular plate.
- **Every plate but the vegan one lists the naan as label not checked.** That covers regular, halal, no-pork, GF,
  diabetic, no-dairy, no-egg, bland and soft (`doorPlatesLabelUnchecked`). Allergen-restricted residents left on those
  plates get "check label: Naan", in red for an anaphylactic resident.
- **The vegan plate's DAIRY after the correction is DOOR's word reader.** It reads "Butter" in "Butter Chickpeas" as
  dairy, on the copied floor. It is an over-warning, and it means the vegan plate never reads dairy-free.
- **Between the two publications, a No Dairy resident sits on a vegan plate that says MILK.** The MILK comes from the
  Library's Butter Chickpeas record, which still lists it until the CODEX correction lands. Lift the CODEX correction
  promptly after this publication.

**Not verified stays explicit.** The naan's `declared: true` (from pressing the Dairy tick) does not answer it while the
mark is on: a typed dish counts as answered only with `labelUnchecked !== true` (`doorPlateDishAnswered`). Edit Menu
shows the amber "label not checked" tag, the **Label read** button and the to-do "Label not checked". Label read asks
"Does the label list only this?" before the mark goes. HUB and EXPO do not read `declared`, and neither does Compliance
Review, which reads residents.

## A8 before service

A8: an anaphylactic resident held by the meal ticks gets the meal's one named separate meal, "Plain Chicken Leg with
Rice and Vegetables". DOOR does not check the resident's diet: not vegan, and not halal (the separate meal names no halal
chicken, and `doorAssessAnaphAlternative` reads no diet). With Dairy on the meal, every resident anaphylactic to dairy is
held this way.

Count at publication (counts only, from `door_state.json` / `registry_summary.json` as published):

| | At draft (door_state exported 2026-12-18T15:05:41Z) | At publication |
|---|---|---|
| Residents anaphylactic to anything | 3 | ___ |
| Anaphylactic to dairy | 0 | ___ |
| of whom vegan | 0 | ___ |
| of whom halal | 0 | ___ |

**Pre-service check.** Before publishing, and again before Wk1 SAT lunch is served, re-check these counts. If any
resident anaphylactic to dairy is vegan or halal, the sheet would name "Plain Chicken Leg with Rice and Vegetables" for
them. The supervisor confirms a suitable alternative before service ("UNRESOLVED — Supervisor to confirm an alternative
before service", the O24 wording), and the case is raised for A8's own fix.

## After the merge

Republish EXPO once: Menu & Board → Review DOOR menu → Apply. Until then HUB keeps "Butter Chickpeas, Naan, Green Beans"
on the vegan line and shows its menu-drift banner. HUB's vegan line keeps "Allergens — check the plating sheet before
serving" (H10m).

## When the label is read

Edit Menu → the naan box → tick everything the label lists → **Label read**. The mark goes and the ticks stand as the
answer. If the naan has no dairy, untick Dairy first (a person's removal). Whether the naan goes back on the vegan plate is
a menu decision then. The gate's NB-3 accepts a read label, and NB-1 and NB-2 stop asserting once it is read.

## Checks

- `tests/naan_vegan_off_bc_gate.mjs` (3): red 3/3 on `main` `5078ee8`. Green on the dry run's `menu_current.json`.
  `menu_churn_gate` M-1 then stays green: the gate protects the dish, not the day.
- On `main` before the publication, the new gate is red, and so is `menu_churn_gate` M-1, which runs every check. The
  gate ships with the publication, as A5's did.
- Full node lane on the real publication: ___ / ___.
