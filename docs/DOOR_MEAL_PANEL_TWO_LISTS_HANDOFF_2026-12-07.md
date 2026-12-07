# Handoff: build the meal editor's two-lists plan (2026-12-07)

For the session that builds it. A frozen snapshot: the plan owns the rulings and the status, not this file.

## Read first, in this order
1. `docs/DOOR_MEAL_PANEL_TWO_LISTS_PLAN_2026-12-07.md`: the plan. §2 rulings T1 to T13, §4 rules, §5 slices, §6 house
   plates, §9 status, §10 the independent review, §11 the later amendments.
2. The mockups Jason approved: https://claude.ai/artifact/JJe8psijHKy3DABSZLW5vn (real "Today" screenshots beside the
   proposed panel; its "where each control goes" table is the no-loss list).
3. `CLAUDE.md` Recent entries of 2026-12-06 (calmer meal panel slices a to g, rise to meet slices h to l) and
   2026-11-30 (F8 alternative plates, F1 plate lists). This plan is built on that code.
4. `docs/DOOR_MEAL_PANEL_RISE_PLAN_2026-12-06.md` rules R1 to R6, which still hold except where T1 amends them.

## Where things stand
- Jason, 2026-12-07: "OK we'll commit to this plan." Nothing is built. PR #354 holds the plan and this handoff.
- App build at handoff: `v31-standard.194`.
- Order: m, m2, n, o, p, q, r, s1, s2, s3, t. One PR per slice.

## How Jason wants this run (T12)
- "I want the panel to make sense to me before I give it to others. We're iterating." He is the judge. Do not plan or
  suggest a staff trial.
- After each slice merges and deploys, he walks it on the deployed build and says go. Do not start the next slice
  before that. Tell him exactly which meal to open and what to press to see the change.
- His test for every screen: simple, accessible and powerful enough to show people without frustrating them. If a slice
  adds a second way to do something, or a sentence a cook would not say, it is not done.
- He runs DOOR in dark mode in a window about 2000 px wide. Check both themes; show him dark.

## Lessons from this session (do not repeat them)
- **"Today" pictures must be the deployed site with live data**, his meal, dark mode, a real window, no focus box on
  the title. A local copy with the recipe book offline and a frozen menu looked wrong to him at once. The way that
  worked: Playwright on `https://kennedyjasondavid-eng.github.io/conc-kitchen-door/` with every GET fulfilled by `curl`
  through the session proxy, `localStorage 'kdo-dark' = '1'`, a 2000 px viewport, then `showScreen('menu-config')` and
  `openMenuEdit(week, DAY, period)`. Mask room numbers in any picture.
- **Counts come from the plating engine** (`doorSeatsForFacts` on the draft), never from a tally of resident tags
  (rule 7). The report's add-plate counts were a tag tally and are labelled approximate; do not copy them.
- **Measure before proposing.** "Answer once, apply everywhere" looked right and saves about a dozen answers of 89.
- The reviewer's findings in §10 were each re-checked in `index.html` before folding. Do the same with any review.

## Slice m, the first PR (words and duplicates; no behaviour change)
The renames (report section "Words"; plan §5 m):
| Today | After |
|---|---|
| Show every box (and "Every box" at 420 px and under) | Show all details |
| Side (starch) | Side |
| Vegetable side | Vegetable |
| Shown on menu as (recipe: “X”; its allergens stay) | Name on the menu (keep the fact that the recipe's allergens stay, in one short line under it) |
| On the plate, not in the name / + On the plate, not in the name | Part of the dish (not on the menu) |
| The whole meal | Meal marks |
| Other plates the kitchen makes | Who gets what (the heading only in this slice; the list itself is slice q) |
| Required / None needed | Needs a plate / They can eat the regular plate |
| Choose a plain plate… | A house plate… (the picker's first option; the nine stay as they are until s2) |
Duplicates: "Regular plate contains…" is drawn three times in an open panel (the plate summary under "The menu will
read", the footer, and once more below "Who gets which plate"); keep the footer and the per-plate summary block, drop the
third. Each count under "Who gets which plate" is drawn twice ("Regular 92" and "92"); draw it once.
Anchors: `DOOR_SLOT_KITCHEN_LABEL`, `DOOR_PLATE_CARDS`, `doorToggleEveryBox` / `#mc-show-every-box`,
`doorWholeMealWords`, `renderAltMealsSection`, `doorFillKitchenAltInputs`, `doorPlainPlatePickerHTML`,
`doorFooterSummaryText`, `updateSlotSummary`, the routing preview under `#mc-check`.
Expect re-pins (dated notes) in the gates that read these words: browser `every_box_h`, `when_meal_k`,
`words_type_f`, `other_plates_s8`, `other_plates_list_e`, `plate_cards_s4b`, `empty_boxes_i`, `plain_plate_options`,
`check_view_g`, `save_asks_b4`, `save_questions_s5c`; node `plate_cards_s4b_gate`, `other_plates_s8_gate`. Grep each
old string across `tests/` before changing it.

## Standing rules for every slice (DOOR's own, from CLAUDE.md and the plan §4)
- Opening a meal changes nothing; hide with the `hidden` attribute, never remove an input Save reads; no warning lost
  (`doorPlateWarnings()` equals what is drawn or counted); nothing saved, published or printed changes shape beyond
  the plan's named additive fields.
- A gate authored red on `main` first. Browser gates start from the frozen publication (`tests/helpers/published.mjs`),
  at 2000, 820, 390 and 320 px, with made-up residents. `tests/browser_published_fixture_gate.mjs` fails on a live read.
- Every new inline handler goes on `DOOR_INLINE_HANDLER_ALLOWLIST`; escape at every sink (`_esc`, `_escJsAttrCall`).
- Bump `DOOR_APP_VERSION` and the build date; add a Recent entry to `CLAUDE.md`; update the plan's §9 row in the same
  change set.
- Run the full node suite and every CI browser gate locally before the PR; put the counts in the PR.
- An independent review per slice; a food-safety review on m2, n, q, s2 and t. Fold findings before merge.
- Merges are Jason's.

## Open points the build must settle (each named in its slice's PR)
- **m2:** how many of the 77 unanswered dish names the recipe book already has (`doorRecipeSuggestionFor` on each) was
  not measured. Measure it first; it decides how much of the pass is one tap.
- **n, p, q:** the keyboard target after opening a row, adding a plate and stopping one (rise plan R6).
- **s1:** the house-plate record in CODEX has had no independent review and its editor in CODEX is not designed. Write
  s1's own plan in `conc-recipe-hub` (read its `CLAUDE.md` and `docs/CODEX_SHARED_LIBRARY_CONTRACT.md` first), get it
  reviewed, and get Jason's go on the nine entries as one batch before saving them.
- **s2:** check EXPO's board for one meal with a stored house plate before merge (stored items become EXPO jobs by
  name; today's nine make none).
- **`[]` allergens:** `doorNamedPlateFacts` reads a recipe that is checked with no allergens as missing. The plan keeps
  that; ask Jason before changing it.

## Not in this line
Whole meals added or removed; breakfast plates; portion sizes; any routing rule, plate priority or anaphylactic
containment change. If a slice seems to need one, stop and ask.
