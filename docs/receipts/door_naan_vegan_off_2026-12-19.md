# Receipt: the naan comes off the vegan plate and stays unverified (Wk1 SAT lunch, data, publication 120, 2026-12-19)

**Published when DOOR #400 merges.** The files on that branch are publication 120 as DOOR's own publisher wrote it (the
W6 method, below). Merging the PR is the publication. Gate: `tests/naan_vegan_off_bc_gate.mjs` (3 tests), red 3/3 on
`main` `5078ee8` and green with publication 120.

## The ruling

Jason, 2026-12-19: "The naan probably contains dairy. Label verification is outstanding. Keep this separate from the
recipe correction and ensure the vegan plate isn't inadvertently represented as dairy-free or suitable for vegans without
verification." Then: "Vd pending label verification. Please also ensure the unverified naan is appropriately handled for
dairy-restricted residents on the other plates." Then: "Vd+BC pending physical label verification. Keep the unverified
status explicit. Account for A8 before service if applicable. The DOOR change goes first." And: "Approve Vd+BC as the
first publication, conditional on the safety checks showing only the expected new gate failures and the A8 checks being
satisfied."

- **Vd:** the naan comes off the vegan plate. The shared starch box gets a vegan version of "none", and the vegan line
  words no longer name it.
- **B:** the naan box carries Dairy, and so do the meal ticks, so every plate that still gets the naan warns DAIRY.
- **C:** the naan box carries the "label not checked" mark (`labelUnchecked`, as A5 marked the typed halal beef sausages),
  so the unverified status stays explicit until someone reads the label.

This is separate from the CODEX correction of Butter Chicken and Butter Chickpeas (Milk removed with its confirmation,
the 8 lb reserve), which goes to the shared Library right after this publication.

## The meal

Wk1 SAT lunch. The gate finds it wherever the dish is served: the typed "Naan" in the shared starch box of the meal whose
vegan box is Butter Chickpeas.

Before (publication 119):
- starch `{ manual: "Naan", flags: { hasGluten: true } }`, with no vegan version and no label mark;
- `lunch_veg` "Butter Chickpeas, Naan, Green Beans";
- meal `hasDairy: false`;
- `allergens_lunch` "gluten, tree nuts".

## How (the W6 method, as A5 publication 64 and P4 publication 74)

1. DOOR's own `index.html` (`5078ee8`) ran in headless Chromium.
   - It was seeded as a computer that took publication 119 (`main` `5078ee8`, "Publish DOOR artifacts —
     2026-12-18T15:05"), with the published files of the repository: residents, the anaphylactic list, the import
     stamps, the logs and the learned answers.
   - It read and wrote the kitchen files through DOOR's test transport (`RecoveryRemote`, in memory). No other host was
     written to.
   - CODEX inputs were what Pages served on 2026-12-19: `DOOR_RECIPE_DATA.json` (sha256 `8693e4dd…`, CODEX `main`
     `436cbeb`) and `library_public.json` (sha256 `a93c1a29…`, shared-library `638c469`). This is before the Butter
     Chickpeas correction.
   - The clock was set to 2026-12-19 12:00 UTC.
2. **Control run (no edit):** it rebuilt publication 119 with only its stamps different.
   - `_meta.exported` and `builtFromMenu.exported` were 2026-12-19T12:00:00.000Z.
   - The publication sequence went 119 → 120.
   - `door_state.json` `lastModifiedBy` read the operator, Jason Kennedy.
   - No menu, routing count, resident or recipe hash moved.
3. **The edit**, with the editor's own controls:
   - `openMenuEdit(1, 'SATURDAY', 'lunch')`
   - `slotLineMode('starch', 'vegan', 'none')`: the vegan plate doesn't get it (Vd).
   - `slotToggleFlag('starch', 'hasDairy')`: Dairy on the naan (B). Pressing a tick on a typed dish also records it as
     answered (`declared: true`, rule S3). The label mark below keeps it unverified on every plate.
   - `MEAL_SLOT_STATE.starch.labelUnchecked = true`: label not checked (C). No editor control sets this mark; A5 set it
     the same way. The box shows the amber "label not checked" tag and the **Label read** button.
   - `saveMenuEdit()`. Save asked one question, "Anaphylactic residents affected", answered "I understand, save". It
     rebuilt the vegan line words from the boxes (`buildVegAlt`).
4. One `publishToGitHub(true)` published it as one atomic write. The operator was Jason Kennedy.

No other meal was opened.

## What moved

- **`menu_current.json`** and **`menu_overlay.json`**, Wk1 SAT:
  - `lunch_veg`: "Butter Chickpeas, Naan, Green Beans" → "Butter Chickpeas, Green Beans"
  - `lunch_flags.hasDairy`: false → true
  - `allergens_lunch`: "gluten, tree nuts" → "gluten, dairy, tree nuts"
  - `lunch_slots.starch` gained `flags.hasDairy: true`, `declared: true`, `labelUnchecked: true` and
    `lines: { vegan: { mode: "none" } }`
  - The overlay's `_meta.dayEditedAt` and `dayEditedBy` for `1|SATURDAY` (now "Jason Kennedy").
  - The kept original from the 2026-12-17 edit stays.
- **`routing_by_meal.json`**, Wk1 SAT lunch only:

  | | Publication 119 | Publication 120 |
  |---|---|---|
  | Vegan / Vegetarian | 10 | 12 |
  | Regular | 151 | 149 |
  | Gluten Free | 4 | 4 |
  | Anaphylactic Alternative | 1 | 1 |
  | `_components` Butter Chickpeas | 10 | 12 |
  | `_components` Butter Chicken | 151 | 149 |
  | `_components` Naan | 161 | 149 |
  | `_components` Green Beans | unchanged | unchanged |

  The two residents who move are No Dairy and not anaphylactic. On a dairy meal, the No Dairy rule
  (`ROUTING_RULES` no_dairy) seats them on the vegan plate, which no longer gets the naan. The flow rotation counts carry
  the same numbers.
- **Stamps:**
  - `door_flow_publication.json`: sequence 119 → 120 (epoch `rexdale-f4-2026-11-09`; `DOOR_FLOW_ACTIVATION_*` untouched).
  - `door_state.json`, `registry_summary.json`: stamps only. Every file's `_meta.flow` carries the new menu component and
    input revision.
- **`recent_log.json`**: one line, "Edited Wk1 Sat lunch — Butter Chicken, Naan, Green Beans", by Jason Kennedy. The label
  is the meal name, which is the regular line. It is cosmetic.

## What did not move

- Every other meal, swap, special meal and kept original.
- Every resident, the anaphylactic list and the import stamps.
- `change_log.json` (Save added no entry), `learned_nr.json`, `custom_tag_rules.json`, `door_rules.json` and the recipe
  hash.
- Every other routing count.

## What the sheets print

Two states, because the DOOR change goes first.

| | Publication 120, with the Library as it is (Butter Chickpeas still lists Milk) | After the CODEX correction (Milk removed, confirmed) |
|---|---|---|
| Regular CONTAINS | TREE NUTS, WHEAT, DAIRY, BEANS, COCONUT, NIGHTSHADES | same |
| Regular check line | CHECK BEFORE SERVING: Butter Chicken — allergens not verified | same |
| Vegan header | Special Meal 1 (Vegan / Vegetarian) · Butter Chickpeas, Green Beans | same |
| Vegan CONTAINS | NIGHTSHADES, TREE NUTS, BEANS, **MILK**, COCONUT · CHECK BEFORE SERVING: WHEAT — not confirmed | NIGHTSHADES, TREE NUTS, BEANS, COCONUT · CHECK BEFORE SERVING: WHEAT, DAIRY — not confirmed |
| Vegan, no other restriction | vegan plate, no note | same |
| Vegan + No Dairy | vegan plate, "No dairy" | same |
| Regular / halal / no-pork + No Dairy (not anaphylactic) | moved to the vegan plate, "No dairy" | same |
| Anaphylactic to dairy (any plate) | Anaphylactic Alternative, "Plain Chicken Leg with Rice and Vegetables — prepared separately" (see A8) | same |
| No Eggs | regular plate, "Check label: Naan" | same |
| No restriction | regular plate | same |

The table was taken from DOOR's plating code with invented residents, one per row. The real counts are above.

Read with the table:
- **Halal and no-pork plates.** This meal is halal-certified chicken with no pork, so halal and no-pork residents eat the
  regular plate.
- **Every plate but the vegan one lists the naan as label not checked.** That covers regular, halal, no-pork, GF,
  diabetic, no-dairy, no-egg, bland and soft (`doorPlatesLabelUnchecked`). Allergen-restricted residents left on those
  plates get "check label: Naan", in red for an anaphylactic resident.
- **The vegan plate's DAIRY after the correction is DOOR's word reader.** It reads "Butter" in "Butter Chickpeas" as
  dairy, on the copied floor. It is an over-warning, and it means the vegan plate never reads dairy-free.
- **Between this publication and the CODEX correction, the two No Dairy residents sit on a vegan plate that says MILK.**
  The MILK comes from the Library's Butter Chickpeas record. Each row says "No dairy". The CODEX correction follows this
  publication immediately (Jason, 2026-12-19: "coordinate both changes so staff do not work from contradictory interim
  instructions").

**Not verified stays explicit.**
- The naan's `declared: true` (from pressing the Dairy tick) does not answer it while the mark is on: a typed dish counts
  as answered only with `labelUnchecked !== true` (`doorPlateDishAnswered`).
- Edit Menu shows the amber "label not checked" tag, the **Label read** button and the to-do "Label not checked". Label
  read asks "Does the label list only this?" before the mark goes.
- HUB and EXPO do not read `declared`, and neither does Compliance Review, which reads residents.

## A8 before service

A8: an anaphylactic resident held by the meal ticks gets the meal's one named separate meal, "Plain Chicken Leg with
Rice and Vegetables". DOOR does not check the resident's diet: not vegan, and not halal (the separate meal names no halal
chicken, and `doorAssessAnaphAlternative` reads no diet). With Dairy on the meal, every resident anaphylactic to dairy is
held this way.

Counts at publication 120, from `door_state.json` (exported 2026-12-18T15:05:41Z, unchanged by this publication):

| | Count |
|---|---|
| Residents anaphylactic to anything | 3 |
| Anaphylactic to dairy | 0 |
| of whom vegan | 0 |
| of whom halal | 0 |

The meal's Anaphylactic Alternative stays at 1, a resident held for another allergen before and after.

**A8 is not triggered by publication 120.** Pre-service check: before Wk1 SAT lunch is served, re-check these counts on
DOOR's current files. If any resident anaphylactic to dairy is vegan or halal, the sheet would name "Plain Chicken Leg
with Rice and Vegetables" for them. The supervisor confirms a suitable alternative before service ("UNRESOLVED —
Supervisor to confirm an alternative before service", the O24 wording), and the case is raised for A8's own fix.

## After the merge

Republish EXPO once: Menu & Board → Review DOOR menu → Apply. Until then HUB keeps "Butter Chickpeas, Naan, Green Beans"
on the vegan line and shows its menu-drift banner. HUB's vegan line keeps "Allergens — check the plating sheet before
serving" (H10m).

## When the label is read

Edit Menu → the naan box → tick everything the label lists → **Label read**. The mark goes and the ticks stand as the
answer. If the naan has no dairy, untick Dairy first (a person's removal). Whether the naan goes back on the vegan plate is
a menu decision then. The gate's NB-3 accepts a read label, and NB-1 and NB-2 stop asserting once it is read.

## Checks

- `tests/naan_vegan_off_bc_gate.mjs` (3): red 3/3 on `main` `5078ee8`, green with publication 120. It protects the dish,
  not the day, so `menu_churn_gate` M-1 stays green with it.
- Before the publication files, PR #400's CI showed exactly NB-1/2/3 and `menu_churn_gate` M-1 red, with 1485 passing.
- With publication 120 (2026-12-19, a cloud container):
  - Node lane `node --test tests/*.mjs`: 1498 tests, 1489 pass, 0 fail.
  - CI's browser contract list, one at a time: 107 of 109 pass first time.
  - `two_lists_m` closed its browser mid-run, then passed on a re-run, here and on `main`.
  - `menu_flow_f6_delivery` (A29a, the known container timing failure) fails V4 and V11b, with the same three failures
    on `main` `5078ee8`.
