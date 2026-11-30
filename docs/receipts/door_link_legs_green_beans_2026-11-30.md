# Receipt: four typed boxes linked so EXPO's F2b keeps planning them (publication 75, 2026-11-30)

Jason, 2026-11-30 ("follow lean"). EXPO's F2b (conc-kitchen-expo #704) plans a typed DOOR box only by its exact name,
else a needs-a-plan card. Four typed boxes are linked to their CODEX records, keeping the menu's words as `displayText`.

## What moved

`menu_current.json` and `menu_overlay.json`, dinner only:

| Meal | Box | Before | After |
| --- | --- | --- | --- |
| Wk1 THU | `main` | typed "Spiced Roast Chicken Legs" (Chicken, Sulphites, Carb, Halal-certified, Nightshades) | **Roast Chicken Legs** (`roast-chicken-legs`), shows "Spiced Roast Chicken Legs", no ticks (CODEX lists None) |
| Wk1 WED | `vegside` | typed "Green Beans", no ticks | **Garlic Green Beans** (`garlic-green-beans`, the shared Library's), shows "Green Beans", Beans |
| Wk2 MON | `vegside` | same | same |
| Wk3 MON | `vegside` | same | same |

**Meal ticks:** Wk1 WED, Wk2 MON and Wk3 MON dinner gain **Beans** (the recipe lists "Beans (Green Beans)"). Wk1 THU
dinner's ticks are unchanged: Chicken stays (the words name it), Sulphites and Nightshades (Vegetable Cacciatore), Carb
(Couscous). No vegan or halal line version exists on any of these boxes, so none was touched.

Also, as any Save writes: `change_log.json` / `recent_log.json` entries, the kept originals and empty kitchen-plate fields
in the overlay, `dayEditedAt` / `dayEditedBy`; publication 74 → 75 on every stamped file.

## What did not move

- **Words:** every meal name, `_veg`, `_sides`, halal and no-pork line.
- **Routing:** every count and `_components` (Wk1 THU 153 Regular, "Spiced Roast Chicken Legs" 153; Green Beans 162,
  164, 167). `routing_by_meal.json` changes only its stamps.
- **Every other meal.**

## Found: the halal-certified meal mark came off with no question

Linking the Wk1 THU main replaces its box ticks with the recipe's (None). The halal-certified mark lived on that box, and
Save took it off the meal without asking (the removal question covers allergens; the halal question asks only when the
meat changed). That would have opened a Halal plate with no halal dish named on a meal ruled halal-certified. In the run
the meal-mark box `#mc-edit-flag-halalCertifiedMeat` was ticked again in the editor before Save, so the meal keeps it. A
code fix (a link keeps the meal marks, or Save asks) is left for its own slice.

## How (the W6 method, as in `door_p4_plate_items_2026-11-30.md`)

1. DOOR's own `index.html` (`main` `6d46259`, v31-standard.170) in headless Chromium on Toronto time, seeded as a
   computer that took publication 74, through `tests/helpers/door_publish_recovery_box.mjs` `RecoveryRemote`. CODEX's
   `DOOR_RECIPE_DATA.json` and `library_public.json` built with CODEX's `scripts/build-pages.mjs` from `main` `1b9a553`
   and `shared-library` `db5260b`.
2. A control run with no edit: the publish reported unchanged.
3. For each meal: `openMenuEdit(w, day, 'dinner')`, `slotSelect(box, recipe)` (the typed words share a word with the
   recipe, so they stay as `displayText`, A6), on Wk1 THU the halal-certified meal mark re-ticked, `saveMenuEdit()` with
   every question answered on its default. No question was asked on any of the four.
4. One `publishToGitHub(true)`, ok, publication 75.

## Plating

Two residents on the published list hold No Beans; on these three meals they now get the beans note (the regular plate
holds the green beans). No resident changes plate.

## Checks

`tests/link_legs_green_beans_gate.mjs` (4), red 2/4 on `main` `6d46259` (LGB-2, the words, and LGB-4, the routing
counts, are locks). Node suite 1369 of 1371 pass, 1 skipped; the one failure (`recipe_changed_badge_gate`, reads the
sibling CODEX clone) fails the same on `main`.

After merge: republish EXPO once (Review DOOR menu → Apply).
