# DOOR CLAUDE.md as it stood on 2026-12-14 (full copy)

Archived 2026-12-14, before the Recent entries were trimmed out of `CLAUDE.md` (Jason: "archive the current Claude.md
before trimming"). Below this note is the whole file, byte for byte, from `main` `89a13e5`. It is a frozen snapshot:
read it for history, the reasons behind past changes, and the open questions those entries raised; never edit it.
The earlier history (2026-06-18 to 2026-09-25) is in `DOOR_CLAUDE_MD_HISTORY_2026-10-11.md`.

---

# DOOR — Kitchen DOOR

> **Cross-app status may be stale here — single source of truth for cross-app facts (versions, phases, schema seams) is the HOUSE status ledger, `conc-kitchen-house/HOUSE_STATUS_LEDGER.md` (moved there from `~/.claude/CLAUDE.md` on 2026-10-29 so cloud sessions can read it).**

## HOUSE context
DOOR is one app in **HOUSE** (CONC shelter-catering ops; Hospitality Operations Unified System Engine). It sits **upstream of everything**: the resident registry + the active menu source. Pipeline: **DOOR → EXPO → HUB**; MISE/CODEX feeds recipe + allergen data *into* DOOR.
- Siblings: **EXPO** (`conc-kitchen-expo`, consumes DOOR's menu) · **HUB** (`conc-kitchen-hub`, daily board) · **MISE/CODEX** (`conc-recipe-hub`, recipe + allergen + cost source).
- HOUSE map and cross-app status: `conc-kitchen-house/HOUSE_STATUS_LEDGER.md`. Ecosystem vision (the "why"): `…\OneDrive - CHRISTIE OSSINGTON NEIGHBOURHOOD CENTRE\~CONC Project Management Tool~\CURRENT\CONC_Kitchen_Operations_Vision_V42.html`.
- Design lessons (KNOWLEDGE owner): cross-HOUSE design wisdom + lessons live in `conc-kitchen-house/INSIGHTS.md` (the single owner) — read it before a design pass; point here, don't restate.
- Implementation seams: `conc-kitchen-house/HOUSE_PROVEN_SEAMS.md` — problem classes solved once somewhere in HOUSE (quota-safe writes, token handling, atomic multi-file publish, escaper families, …); **port the seam, don't reinvent — cite the row**. DOOR owns row 4 (`PublishAuth`). **Rows 1, 3 and 5 were DOOR's named gaps and are all closed:** row 5 `ghPushFilesAtomic` (2026-08-17, D1); row 3 `doorSanitizeConnectionKey` in `PublishAuth` (2026-09-11, publish-resilience P2, #91); row 1 `doorSetItemSafe` for the publish outbox (2026-09-11, P3, #92 — partial port: expendable-keys drop, no upkeep map). The registry cells are updated in the paired `conc-kitchen-house` changes.

## What this is
Daily operational interface for Rexdale shelter meal service. Staff enter resident changes once (intakes / discharges / restriction updates) and DOOR generates all plating sheets, dietary labels, and support files in one run. Allergen + anaphylactic routing checked **before** service.
- `index.html`, single-file HTML/CSS/JS, ~20K lines. **`DOOR_APP_VERSION`** + `DOOR_BUILD_DATE = '2026-11-20'` drive a staff-visible build stamp; `menu_current.json` `_meta.version` **32**, `menu_reno.json` 2. `DOOR_SCHEMA_VERSIONS.menu_current` = 32 (mirror, gate-checked).
- **Menu source truth:** Jason's July 2 workbook import, stored as `concUploadedMenu`, is the standard-menu base. `concMenuBase` is only a post-import delta layer. A standing `standardCutover` marker prunes pre-2026-07-13 overlay days at boot, daily sync, and publish pre-merge so old reno edits cannot resurrect from another device or the cloud.
- Live: https://kennedyjasondavid-eng.github.io/conc-kitchen-door/ — Pages serves only the app and the files other apps read (`.github/workflows/pages.yml`, since 2026-10-31; README "What GitHub Pages serves").

## Architecture
- Single-file HTML; all CSS/JS inline; no build step.
- **localStorage = live state** (residents, queue, registry). The repo's JSON files are *snapshots* the push writes for the rest of HOUSE to consume.
- Screens are **tabs toggled by `showScreen()`** (`data-screen`), not routes. All UI rendered up-front.
- Recipe + allergen data comes from CODEX, with its public shared recipe projection applied over the base feed and a baked-in offline fallback. Producer contract: CODEX `docs/CODEX_PUBLIC_LIBRARY_CONTRACT.md`; current cross-app release evidence: `conc-kitchen-house/HOUSE_STATUS_LEDGER.md`. **Allergen data is owned by CODEX — fix it there, never fork it into DOOR.**
- Compliance engine: **exclude-array** pattern. **Anaphylactic flags are sacred — never silently overridden; always surfaced in red with explicit acknowledgement.**

## Published data contracts (DOOR = menu + resident source)
| File | Consumer |
|---|---|
| `menu_current.json` `{_meta, weeks[]}` (`_meta.version` is a **schema constant, not a data revision** — see the version-contract note below). Each day's `_slots` are editor-internal but publish **verbatim**; a bound slot optionally carries `displayText` (S1) + `recipeId` (phase-2, 2026-08-18) — **additive/opt-in**, allergen-neutral (feed allergens regenerate from `_flags` only). | EXPO `loadMenuFromDOOR` (ignores `_slots`) · HUB reads `_slots.recipeId` for an exact `?recipe=` deep-link (consumer not yet wired) |
| `menu_reno.json` (reno 4-week, LAN routing) | EXPO when `scheduleMode = reno` |
| `menu_overlay.json` (post-import user deltas; cutover-stamped) | applied on top of `menu_current.json` |
| `routing_by_meal.json` `{ _meta:{…, builtFromMenu:{exported,hash}}, wk: { DAY: { meal: { SectionLabel: n, _components: {dish: portions} } } } }` (`_meta.builtFromMenu` = the menu revision this routing was built from — D2, 2026-08-17; also stamped on `registry_summary`/`door_state`) | EXPO portion math (section labels) · HUB portion-aware CODEX deep-links (`_components`) |
| `registry_summary` · `meal_swaps` · `recent_log` · `learned_nr` · `custom_tag_rules` · `special_meals` · `door_state` | snapshots / informational |

**Change a published schema → update the EXPO consumer in the same change set** (or stage via menu overlays).

**⚠ Cross-repo data-contract rule (HOUSE-wide, silent-drift plan §X2).** A **fail-closed assertion about another app's data may not ship in a change set that does not also update that app.** If it must ship alone, it fails **loud and visible** (an alarm the operator sees), never into a silent fallback. The reference implementation is the DOOR→EXPO→HUB required-key contract: EXPO's `hub_meals_contract_gate.mjs` (producer guarantee) and HUB's `stage_nocard_contract.mjs` (consumer backstop) assert the identical top-level key list, so a dropped key reddens the producer's CI first and the consumer's second — neither freezes a staff board. This is the durable form of the "update the consumer in the same change set" line above.

### ⚠ The version contract — `_meta.version` is NOT what it looks like (D7, 2026-07-27)
Every consumer that reads `_meta.version` must know three facts, each proven on live data:
1. **It is a hand-maintained SCHEMA constant** (`DOOR_SCHEMA_VERSIONS.<artifact>`), **not a data revision** — content changes do not bump it. Measured 2026-07-27: **23 menu fields changed 07-15→07-27, including an allergen flag flipping `hasPork` true→false, while it stayed `32`.**
2. **It is NOT monotonic** (31 → 30 → 32 across 06-30/07-12/07-13). Only ever test **inequality**; never order-compare, never treat a lower number as older.
3. **Each artifact keeps a SEPARATE counter** (2026-07-27: registry 30 / routing 31 / menu 32). Only `menu_current.json`'s counter is comparable to a consumer's `_doorMenu.version`; comparing any other pair is meaningless.

This is why HUB's freshness check compares menu **content**, never these numbers (versions are at most a fallback inequality test). Cross-app record: `conc-kitchen-hub/HOUSE_SILENT_DRIFT_ACTION_PLAN_2026-07-27.md` §5 D7.

### `_components` (added 2026-06-10, the Stage 2 portions pipe)
Each meal slot's `_components` maps every dish/side to its **total portions across all routing sections that receive it**, computed by the same engine as the plating sheets (`computePlatingData` + `getAltMeal` inside `buildRoutingByMealJSON`). HUB resolves its schedule items against this and appends `&portions=N` to CODEX recipe links, so a cook lands on the recipe pre-scaled. Notes baked into the design: `modified_main`/`bland_alt` sections eat the main meal's components; component keys merge case-insensitively; **anaphylactic residents are excluded** (they get a separate alternative) and the counts use the plating engine's smart flag defaults — so `_components` can legitimately disagree with the sibling section counts. **Never "reconcile" the two**; the plating engine is the authority. The block is try-guarded and additive — section counts stay byte-identical.

## Publish safety (hardened 2026-06-18 — PRs #48–#51)
The publish path is hardened end-to-end. `PublishAuth` centralizes credentials; the **embedded default token + shared-key fallbacks are removed** (no token resurrects on empty storage; persisting requires Test & Save; background/auto/side publishes use the saved token, and the unsaved-typed-token warning is manual-only so a value left in the field can't stall the cloud feed). All GitHub writes funnel through one serialized queue (`_ghWriteQueue`) so publishes can't race on file SHAs. Output is escaped at every display sink; localStorage + published JSON stay raw.
- **Gate-9 structural block (PR #50):** a Stop-level *structural* defect in the artifacts (missing menu day, non-integer/negative routing count, missing routing slot, malformed `_components`, missing artifact/`_meta.version`) now **blocks the publish** — auto-publish skips ("Blocked — N structural defects"), a manual publish prompts to override. Clinical/diagnostic flags stay advisory. Downstream EXPO/HUB fall back to last-good-valid via their cache rather than ingest corruption.
- **Stale-tab guard:** publishing from a tab opened before a deploy is detected (`checkForFreshDoorVersion`); auto-syncs skip, a manual publish confirms; the "publish anyway" override is scoped to manual publishes only.
- **`computeDoorComplianceDiagnostics`** is built + tested but **intentionally unwired** — the engine for a future consolidated compliance gate (the live anaphylactic net runs via `getAnaphConflictRooms`/routing lockout/plating ALERT).
- **No-build smoke harness:** `tests/door-smoke.mjs` (`node --test tests/*.mjs`) + a GitHub Actions check, 88 tests. `.gitattributes` forces `*.html`/`*.mjs` to LF (Windows edits CRLF-flipped `index.html` and broke the harness's marker extraction).

## Recent (2026-12-10) — the Wk1 WED breakfast halal plate says halal beef sausage (menu data, publication 106)
Jason, 2026-12-10: "Make the Wednesday halal sausage say halal beef sausage". Wk1 WED breakfast had no halal line, so the
sheet made "Halal Scrambled eggs & sausage, …" from the pork line; it now has its own, "Scrambled eggs & halal beef
sausage, fruit & yoghurt, roll" (`breakfast_halal`, original kept). Routing counts unchanged (Halal 57); only the
halal dish name in `_components` moves. Asked about the same breakfast on Wk2 TUE, Wk3 THU and Wk4 THU: "just leave as
halal", so those print "Halal …" as before. Written through the overlay writers and one publish (W6 method). Raised, not
changed: room 901 (No Beef, No Pork) eats this halal plate and the sheet prints no beef note (breakfast halal plates
carry no allergen line). Gate `tests/halal_beef_sausage_breakfast_gate.mjs` (3, red 1/3 on `main` `9566bf4`). Receipt
`docs/receipts/door_halal_beef_sausage_breakfast_2026-12-10.md`.

## Recent (2026-12-10) — breakfast asks What do they get? (breakfast rows, slice b2, `v31-standard.211`)
Slice b2 of `docs/DOOR_MEAL_PANEL_BREAKFAST_ROWS_PLAN_2026-12-09.md` (B4, B5; owner of the line, §8), the last slice of
the line (#371 to this). On screen only.
- Breakfast rows ask **What do they get?** (`doorProwQuestionHTML`, `doorProwAnswer`): the soft row **A ready plate**,
  **Something else** and the not-made answer; gluten free **Something else** only (no breakfast house plate); the other
  rows Something else and the not-made answer. Never A house plate or The regular plate, changed. Answers write through
  the breakfast boxes (`setAltMealQP`, the words box), never `doorSoftStart`.
- **The ready list** (`DOOR_BREAKFAST_READY_PLATES`, `doorBreakfastReadyRoster`): six breakfast plates, none a recipe.
  Each says what its words show it holds at least (`doorBreakfastPlateFloor`: eggs; gluten from muffin, toast, bread;
  dairy yoghurt) and names the seated residents to check its labels for; a plate a seated resident cannot eat for that
  (or, anaphylactic, as containment reads them) is disabled and refused (`doorBreakfastFitConflicts`). A pick writes the
  words only, with no ticks (the old plate ticks go), so its chip is never green. The old quick picks list the same six
  (lunch plates were mixed in, `ALT_MEAL_QP` is gone), go through the same refusal, and hide while the row asks.
- **Typed words** are read the same way: a red room warning in the row (breakfast now draws the soft feedback line), the
  chip red, and Save holds a plate changed since open that a seated resident cannot eat (`doorCheckBreakfastPlates`, as
  s2 holds a house plate at lunch).
- Breakfast words for the no-egg and no-processed plates not made (`DOOR_PROW_NOTMADE_BREAKFAST`).
- Gate browser `tests/browser/plate_rows_b2.mjs` (23, in CI), red 8/20 on the b1b build. Re-pinned with a dated note:
  `plate_rows_b1b` 2 (breakfast asks now).
- **Independent food-safety review (SHIP WITH FIXES, no P1), folded:**
  - P2: the refusal could be passed by the old quick picks (Show all details, two plates) and by typed words; now one
    check for all three, with the warning and the Save hold.
  - P2: the fit line read as checked ("no one is kept off it"); it names who to check the labels for.
  - P3: anaphylactic scoping; a pick drops the old plate ticks; the breakfast not-made words.
  - Found by the fold's checks:
    - a breakfast stored as no soft plate needed seated no one for the fit check, so an egg plate went to a No Eggs
      resident (`doorPlateRowResidents` now reads a plate being named as made);
    - the soft chip never read the collector's warnings for a numbered plate (keyed "0", lunch too).
  - Found by the full browser run: "GF bun", "GF bread" and "Gluten-free pancakes" read as gluten (a bread word after GF
    or gluten-free no longer counts); and reading every stored breakfast plate lit the gluten-free row red on 24
    breakfasts for a GF and No Dairy resident and its yoghurt, which the sheet's vegan yoghurt note already covers, so
    the row warning reads only plates changed since open (as the Save hold does).
  - Noted, not changed:
    - Something else on a none-needed breakfast turns none-needed off before words are typed (lunch does the same);
    - "Add a plate instead" hides while the row asks (the answers replace it).
  - Fold checks red 3/23 on the pre-fold build.

## Recent (2026-12-10) — breakfast draws its plates as rows (breakfast rows, slice b1b, `v31-standard.210`)
Slice b1b of `docs/DOOR_MEAL_PANEL_BREAKFAST_ROWS_PLAN_2026-12-09.md` (B1, B4; owner of the line, §8). On screen only.
- Breakfast's soft or plain row and each kitchen plate are rows as at lunch and dinner (`doorProwEnabled`): a head (name,
  the plating engine count, what they get, one chip; b1a's breakfast chips) and a body that folds, a red row open. The
  body keeps the breakfast controls (words boxes; the soft row its type list, words and quick picks) and asks no question
  yet (slice b2); no house plate picker, item card, Soft / Plain switch or ⋯ menu at breakfast (`door-prow-quiet` is
  lunch and dinner only).
- u4's not-made rows, the Not needed line and Make one anyway now show at breakfast; a breakfast not-made row answers
  only **Something else** and the not-made answer (`doorNotMadeRowHTML`, `doorNotMadeAnswer` refuses the others); the
  diabetic one says the regular plate, a green row.
- Gate browser `tests/browser/plate_rows_b1b.mjs` (41 at 2000, 820, 390 and 320 px, in CI), red 22/41 on `main`.
  Re-pinned with dated notes: `plate_rows_u1` 1g and `plate_rows_u4` 2 (breakfast draws rows and not-made rows). CI's job limit is 40 minutes (the browser
  gates passed 25 on #371).
- **Independent food-safety review (SHIP WITH FIXES, no P1), folded:** P2, a named breakfast diabetic, no-dairy or no-egg
  plate read grey "Named: no allergen list", but the sheet prints a CONTAINS line for it worked out from the main meal, not
  the plate named; it reads amber "Check allergens", as at lunch (amends B6 on the safe side). P3: `doorProwAnswer` refuses
  a house plate or changed answer at breakfast; the gate compares made rows with the plating sheet sections, types and
  clears words, covers every breakfast and the no-list case (41 checks). Noted for b2: the breakfast quick picks still
  list lunch plates; no-egg and no-processed not-made rows keep the lunch words (they match the breakfast sheet).

## Recent (2026-12-09) — breakfast safety in the meal panel (breakfast rows, slice b1a, `v31-standard.209`)
Slice b1a of `docs/DOOR_MEAL_PANEL_BREAKFAST_ROWS_PLAN_2026-12-09.md` (owner of the line, §8; Jason, 2026-12-09: "Follow
leans on all nine, build the slices"). On screen only: the plating sheets, routing and Save are unchanged.
- The anaphylactic outcome runs at breakfast too (`doorRenderAltEditorFeedback` no longer stops there; only the plate
  pickers and item cards stay lunch and dinner). A contained resident with no separate meal named shows the row, red (B8).
- No gluten-free "Use the house default" at breakfast (`doorWgwLineHTML`, `doorStopPlate`): there is no breakfast house
  plate. An empty box with gluten-free residents reads red (`gf-missing`), with no list an amber look line (B2).
- A named breakfast plate reads grey "Named: no allergen list", never green, until the sheet can print what it contains (B6).
- The soft row asks for a plate only where the sheet does (`doorAltRequiredNow`): on a pork meal with no soft plate soft
  residents eat the halal plate, at every meal, so the chip is grey "Halal plate, noted soft" and Save asks nothing (B3).
- The halal card at breakfast says what the sheet prints; words that name pork (Friday "Halal Ham, Cheese and Eggs") are
  a red warning (B7). Breakfast not-made words: `doorNotMadeWords`.
- Gate browser `tests/browser/plate_rows_b1a.mjs` (12, in CI), red 6/12 on `main`. Re-pinned with dated notes:
  `plate_rows_u1` 3a (a non-pork meal), `save_questions_s5c` 6 (a meal Save asks about), `two_lists_q` 1 and 3
  (breakfast gluten free has no action). Independent review SHIP WITH FIXES, folded: Save no longer asks for a soft plate
  on a pork meal; the soft question names the halal plate there; a pork meal soft row is no longer pinned open on its
  first draw. Raised for Jason: the Wednesday breakfast halal words keep a plain "sausage".

## Recent (2026-12-09) — a plate not made says where its residents eat (plate rows, slice u4, `v31-standard.208`)
Slice u4 of `docs/DOOR_MEAL_PANEL_PLATE_ROWS_PLAN_2026-12-09.md` (§7; owner of the line, §9), the last slice of the line
(#366 to this). On screen only. At lunch and dinner with a resident list, a kitchen plate not made (diabetic, bland, no
dairy, no egg / mustard, no processed food) that the plating engine would seat residents on is a folded row
(`doorNotMadeModel`, `doorNotMadeRowHTML`): its count, where they eat today, a grey chip ("Noted", "Not made", "House
default") and, opened, What do they get? with where the engine seats them on this meal; a making answer
(`doorNotMadeAnswer`, allowlisted with `doorNotMadeToggle` and `doorMakeOneAnyway`) adds the plate as + Add a plate did,
then asks as the row does; the not-made answer writes nothing. The plates nobody needs are one grey line, "Not needed on
this meal: … (no resident on the list needs one on this meal)", with **Make one anyway**. Gluten free and the
anaphylactic plate are never on that line. The add buttons stay in the page and show as before at breakfast, with no
resident list and with Show all details on. Gate browser `tests/browser/plate_rows_u4.mjs` (13 at 2000, 820, 390 and 320
px, in CI), stops at its first check on the u3 build. Re-pinned with a dated note: browser `two_lists_q` 5 (after Stop the
cursor is on the not-made row head, else Make one anyway). Independent food-safety review (SHIP WITH FIXES, no P1),
folded: P2, the Not needed line named Gluten free and Anaphylactic even with those residents on the list; it now names
only plates the engine seats nobody on, in new words; the gate adds an anaphylactic and a GF resident, a pork meal and an
edit (Spicy brings the bland row). P3: Now reads this meal's seating; the not-made answer folds the row; own open state.

## Recent (2026-12-09) — soft or plain is a switch; Split lives in ⋯ (plate rows, slice u3, `v31-standard.207`)
Slice u3 of `docs/DOOR_MEAL_PANEL_PLATE_ROWS_PLAN_2026-12-09.md` (§6, amended; owner of the line, §9). On screen only.
With two soft or plain plates, each says **Soft / Plain** on two buttons (`doorProwKindsHTML`, `doorProwSetKind`,
allowlisted); one press sets the other plate to the opposite kind, and a switch with a house plate change waiting or
edited items asks first. The type lists (`.door-soft-kind-sel`) and "+ A second plain plate" stay in the page, out of
sight unless Show all details is on (`door-prow-quiet`). The soft row's head has **⋯** (only with a plate): **Split:
some residents get another plate** (`doorProwSplit`), which says beforehand how many the plating engine would move
(`doorProwSplitPlan`, `doorAltEditorOutcomes`) and is greyed when the plate is not named or nobody would move; with two
plates, **Remove the last plate**. Gate browser `tests/browser/plate_rows_u3.mjs` (21 at 2000, 820, 390 and 320 px, in
CI), red on the u2 build: the switch leaves the meal as the two type lists do, Split's count equals the engine's, and
Remove puts the meal back. Independent food-safety review (SHIP WITH FIXES), folded: P2, Split promised moves the soft
section never makes (it seats only Soft Meals residents), a switch could hide a house plate change or drop item edits,
and two plates could read the same kind; P3, the menu follows typed words and closes on Escape or a click outside.
Found by `two_lists_r`: the first class name for the type lists was already Type the plate's wrapper, which the quiet
rule hid.

## Recent (2026-12-09) — an open plate row asks "What do they get?" (plate rows, slice u2, `v31-standard.206`)
Slice u2 of `docs/DOOR_MEAL_PANEL_PLATE_ROWS_PLAN_2026-12-09.md` (§5; owner of the line, §9). On screen only. An open
plate row (lunch and dinner; not the anaphylactic row, not a soft row holding two plates) asks **What do they get?**
(`doorProwQuestionHTML`, `doorProwAnswer`, allowlisted): **A house plate** (the house plate list; on the soft row through
Start from, `doorProwSoftPick` → `doorSoftStart('ready')`), **The regular plate, changed** (soft: `doorSoftStart('regular')`,
asking first when the plate holds words; a kitchen row: its item card, writing nothing until an item changes),
**Something else** (the words box) and the not-made answer, `doorStopPlate`, labelled with where the residents then eat
(`DOOR_PROW_NOTMADE`: "The plate their line gets, noted", "The regular plate, noted", No dairy "The vegan plate", gluten
free "Keep the house default", offered first, no egg / mustard and no processed food "The house default"). The current
answer is pressed (`doorProwCurrent`: an empty soft plate is unanswered; typed soft words are Something else, `via`), and
pressing it again writes nothing; one outcome line says what it does. The old Stop / Use the house default, Start from,
"They can eat the regular plate", "Add a plate instead" and the row's second house plate list stay in the page, out of
sight (`.door-prow-asks`) unless Show all details is on; the question list is left out of the draft signature. Gate
browser `tests/browser/plate_rows_u2.mjs` (27 at 2000, 820, 390 and 320 px, in CI), red on the u1 build: each answer
leaves the meal as its old control does on every published meal. Independent food-safety review (FIX FIRST), folded: P1,
a typed soft plate read "The regular plate, changed" and pressing it replaced the plate; now it reads Something else, a
pressed current answer writes nothing, and replacing words asks. P3: the soft house plate goes through Start from; a
pending answer goes when the words change; focus after Cancel and a house pick; one house plate list per row.

## Recent (2026-12-09) — every other plate is one row with a chip (plate rows, slice u1, `v31-standard.205`)
Slice u1 of `docs/DOOR_MEAL_PANEL_PLATE_ROWS_PLAN_2026-12-09.md` (owner of the line, §9; Jason, 2026-12-09: "Follow leans
on all six"; the plan's independent review, FIX FIRST, folded §10). On screen only. At lunch and dinner the soft or plain
row and each kitchen plate row (`.mc-kalt-row`) is a head and a body: the head (`doorProwHeadHTML`, `doorProwRefresh`)
names the plate, says how many residents get it (the plating engine, `DOOR_LAST_WGW`; "counts not available" with no
list), what they get (`doorProwGetsWords`) and one chip (`doorProwStatus`, `data-door-chip`): red "Needs a plate: the
sheet asks the supervisor" (the one element carrying `alt-required`), red "Not named: sheet not ready" or "N to look
at", amber "N to look at" / "N to answer" (counts from `doorPlateWarnings`), amber "House default" (gluten free, P5),
amber "Check allergens" (a named plate whose facts are unknown), green Ready, grey Noted / Not made yet. The body keeps
every control, folded (`hidden`, rule R1); a red row opens by itself and stays open (`DOOR_PROW_OPEN`, reset when a
meal opens, kept after Save); `doorProwToggle` (allowlisted) opens and folds, moving the cursor to the head; Show all
details opens every row; `doorOpenPlateCardFor` and `doorSetPlateCardOpen('other')` open rows. Breakfast unchanged.
Gate browser `tests/browser/plate_rows_u1.mjs` (37 at 2000, 820, 390 and 320 px, in CI), stops at its first check on
`main` `eec11e9`. Re-pinned with dated notes: browser `plate_warnings_b` (opens every row; a chip is not a stray),
`two_lists_q` 5 (after Stop on a row that stays, the cursor is on its head), `two_lists_r` 1 (opens the row first),
`two_lists_m` 2b (the badge is the chip).

## Recent (2026-12-08) — the vegan and halal plates, dish by dish (two lists, slice t, `v31-standard.204`)
Slice t of `docs/DOOR_MEAL_PANEL_TWO_LISTS_PLAN_2026-12-07.md` (T3; owner of the line, §9), the last slice of the line (#364; the line is complete: #355 to #364).
The Vegan and Halal plate cards each hold "The vegan (halal) plate, dish by dish" (`doorLineEditorHTML`), folded to how
many dishes differ, with **Change dish by dish**: the main and what the plate gets instead (Name it / Change it opens
the vegan or halal main box), each shared side Same as the regular plate / Swap for… / Left off (`doorLineEdMode`,
`doorLineEdText` through `slotLineMode` / `slotLineText`, so `doorLineRefusal` refuses as before), the items only on
this plate (+ Add an item), on the halal plate + A plate for No Pork residents who are not halal, and what the sheet
prints for the plate. On screen only: the same boxes and line versions are written, so Save stores the same fields; the
editor controls are left out of the draft signature. An empty no-pork box shown no longer counts as a change (older,
also by the old button). Gate browser `tests/browser/two_lists_t.mjs` (28 at 2000, 820, 390 and 320 px, in CI), red on
the s3 build: every published lunch and dinner with a shared side stores the same fields through both, and the
stored day holds them. Food-safety review SHIP WITH FIXES, folded: typed words count as a change before they are
committed; the Contains line follows every box (`doorLineEdRefreshContains`); a plate not recorded says so in red; a
halal plate not made says so. Also in #364 (test only): `import_answers_r1_r3_gate` read rooms in the live
`learned_nr.json` and was red on `main` after the Dec 8 16:32Z publishes; tests 1, 2 and 7 read
`tests/fixtures/learned_nr_2026-12-07_ad2f1d0.json` (the file as of #353), with a dated note.

## Recent (2026-12-08) — a house plate that changed in the recipe book says so (two lists, slice s3, `v31-standard.203`)
Slice s3 of `docs/DOOR_MEAL_PANEL_TWO_LISTS_PLAN_2026-12-07.md` (T8 amended, §12; owner of the line, §9). Jason,
2026-12-08: "Say so, follow CODEX". The plating sheet always prints a house plate's recipe as CODEX has it now. A meal
keeps, per plate row naming one, `_slots.alts.<plate>.housePlate = { id, name, contains }` (no items, so EXPO plans
nothing new; `doorHousePlateRecord`, `doorHousePlatesSnapshot`). On open a changed plate reads "The house plate changed
in the recipe book: it now contains … (it contained …)" with **Got it** (`doorHousePlateAck`); a renamed one (same ID)
offers **Use the new name** (`doorHousePlateUseNew`), the sheet reading it as not verified until then; a plate gone from
the recipe book is named. Nothing is said with no recipe list read; an unanswered change keeps the old record across
other Saves; on the soft row an answer brings the plate ticks up to date. The line is a tagged warning
(`house-plate-changed`; red for a renamed or removed plate). A plain entry is keyed `plain_0`, `plain_1` …; the
names the saved menu keeps count as known house plates (UNVERIFIED, never nothing, on any computer); A10 merges the
alternative plates plate by plate. Gate browser `tests/browser/house_plates_s3.mjs` (32, in CI), red on the s2 build;
re-pinned with a dated note: browser `house_plates_s2` 4e. Independent review SHIP WITH FIXES, folded.

## Recent (2026-12-08) — house plates in a meal: the CODEX Library's whole-plate recipes (two lists, slice s2, `v31-standard.202`)
Slice s2 of `docs/DOOR_MEAL_PANEL_TWO_LISTS_PLAN_2026-12-07.md` (§6 amended, §12; owner of the line, §9). Jason,
2026-12-08: "Whole-plate recipes", "Bracketed names". A house plate is a CODEX recipe of the whole plate whose `door`
block names the plates it suits (`door.plateFor`, conc-recipe-hub #459); the nine are in the Library ("Plain Basa Plate
(Rice, Carrot and Zucchini)" …, each soft and plain). DOOR reads the list (`doorPlateForList`, `doorHousePlates`,
`doorHousePlateNamed`); `doorTurnkeyPlateParts` reads a house plate's exact name as one ready dish, so the sheet's Contains,
the soft and plain allocations, routing components, the label and the save gate read it as they read the built-in nine.
Every plate row's picker and the soft row's A ready plate list the house plates (suiting this row first), each with what it
contains and a fit line from the residents the row seats (`doorPlateFitConflicts`, `doorPlateRowResidents`); one a seated
resident cannot eat is disabled and refused (`doorUsePlainPlate`, `doorSoftStart('ready')`); an unreadable one is "not
available"; the list links to CODEX. With no house plate on the list, the built-in nine as before
(`doorBuiltInPlateRoster`). Stored as the plate words and ticks only (no plate items), so EXPO plans nothing new.
Gate browser `tests/browser/house_plates_s2.mjs` (26, in CI, frozen Library `tests/fixtures/house_plates_library_2026-12-08.json`),
stops at its first check on `main` `423ca31`. **Independent food-safety review (FIX FIRST), folded:** P1, the anaphylactic
row read residents with the general conflict map (a shellfish-anaphylactic resident "fit" a basa plate); it reads them as
containment does, refuses a room with no allergen recorded and never says "fits all". P2: a label marked not checked is
never known; a saved house plate the list no longer holds reads UNVERIFIED (`concHousePlateNames`); a ready plate typed
by hand is held at Save like one picked. P3: one outcome run per draw; the house plate list once per recipe list.

## Recent (2026-12-08) — soft and plain in the plate editor: Start from, Type the plate (two lists, slice r, `v31-standard.201`)
Slice r of `docs/DOOR_MEAL_PANEL_TWO_LISTS_PLAN_2026-12-07.md` (T13, rule 9; owner of the line, §9). The soft or plain row
(lunch and dinner) offers **Start from: The regular plate / A ready plate / Type the plate** (`doorSoftStartHTML`,
`doorSoftStart`, allowlisted). Type the plate is one box (`#door-soft-type-input`, left out of the draft signature with
`#door-soft-ready`); its words become F8 items (`doorAltPlateReadIn`), the soft entry text is written from them
(`doorSoftSetItems`, a lone empty entry becomes the soft one, `doorSoftEntryIndex`), and the row asks once ("N to
answer", `doorSoftToAnswer`): **Nothing to declare** or **Tick per item**. Until answered the sheet reads the plate as
today. The old type, words and What it contains controls (`.door-soft-classic`) stay in the page, out of sight while the
item editor covers the plate (`doorSoftClassicShown`); each plate count and warning stays in sight. Name their plate
opens Type the plate when the old box is out of sight. Save writes the same fields. Gate browser
`tests/browser/two_lists_r.mjs` (20 at 2000, 820, 390 and 320 px, in CI), red on `main` `141af5d`.
**Independent review (FIX FIRST), folded:** P1, a stored soft plate recording Fish (Wk3 WED lunch, Wk4 MON dinner) could be
declared Nothing to declare with its old controls hidden, so the sheet lost FISH; the soft entry's own ticks now join the
plate floor (`doorAltPlateAnswers`, the editor card), such a plate keeps its controls and is never offered Nothing to
declare. P2: Start from replaces a lone plain plate (it added a second, moving soft residents); not offered with two
plates. P3: no question for a ready plate; the question shows the plate words; a meat tick stays; "Replaces …".

## Recent (2026-12-08) — Who gets what: counts from the plating engine; Stop making this plate (two lists, slice q, `v31-standard.200`)
Slice q of `docs/DOOR_MEAL_PANEL_TWO_LISTS_PLAN_2026-12-07.md` (T4, T5, rules 7 and 8; owner of the line, §9). Under the
regular plate dishes, **Who gets what** (`#door-wgw-head`): a Regular row, the Vegan and Halal cards (heads always say the
count and "X instead of Y"; a halal plate not made says why), then the soft or plain row and each kitchen plate, no longer
in a folded Other plates card (`door-plate-body-other` kept, never hidden; `DOOR_PLATE_CARD_KEYS` lost `other`). Every
count is the plating engine on the draft (`doorWhoGetsWhatModel`: `doorSeatsForFacts` on `doorPlateFacts` of the day
`doorDraftPlateFacts(..., { stash: true })` writes to `DOOR_LAST_DRAFT_DAY`). T4 per made plate (`doorStopPlate`,
`DOOR_WGW_ROWS`): **Stop making this plate** (soft or plain, diabetic, bland, no dairy) or **Use the house default**
(gluten free, no egg / mustard, no processed food); none on Regular, Vegan, Halal or the anaphylactic meal. Beside each,
rule 8's sentence from a dry run with the plate stopped (`doorWgwVariant`). The soft row while it needs a plate says
where its residents are until it is named and after They can eat the regular plate, with **Name their plate**; "+ A
second plain plate". "+ Add a plate for" is one button per plate not made with the engine's count. Gate browser
`tests/browser/two_lists_q.mjs` (16 at 2000, 820, 390 and 320 px, in CI), red on `main` `ee774e0`. Re-pinned with
dated notes: `other_plates_s8_gate` S8-1 and browser `other_plates_s8` (the add buttons), `plate_cards_c` (three cards), `words_type_f` (+ A second plain plate).
**Independent food-safety review (SHIP WITH FIXES, no P1 or P2), folded:** P3, a meat meal with no halal-certified mark reads certified as the engine reads it; a dated meal on the next date is said; the stop note names the cleared dish words and goes on add; the soft row with no one needing a plate says it is still asked for. Gate 16.

## Recent (2026-12-08) — one + Add a dish; loose plate ticks say Not on any dish (two lists, slice p, `v31-standard.199`)
Slice p of `docs/DOOR_MEAL_PANEL_TWO_LISTS_PLAN_2026-12-07.md` (T6; owner of the line, §9). On the regular plate the
five add buttons are one **+ Add a dish** (`doorAddDishRowHTML`, `doorAddDishOpen`, `doorAddDishPlace`, allowlisted):
the dish and where it goes. On the menu, DOOR places it by kind (`doorAddDishKind`: a recipe of the same name by its
category, else the kind words, else Also served; `doorAddDishTarget` falls to Also served, then the other free box).
Part of the dish and Event name go to their boxes. The words go through `slotAutoSave(..., 'enter')`, and On the menu
answers the part-of-the-dish question. With every menu box full it says so and writes nothing; Cancel writes nothing;
the row is left out of the draft signature. The plate box ticks are **Not on any dish** rows (`doorNotOnDishInner`,
refreshed with the meal marks line): **It belongs to a dish…** moves the tick to a dish (typed: as `moved`), **Keep it
on the meal** writes nothing. Gate browser `tests/browser/two_lists_p.mjs` (37 at 2000, 820, 390 and 320 px, in CI),
red on `main` `0d8ba93`. Re-pinned with dated notes: `every_box_h` (+ Add a dish goes while every box shows), `empty_boxes_i` (a regular-plate box is offered through + Add a dish; its checks show the box with `doorAddBox`).
**Independent review (SHIP WITH FIXES), folded:** P2, an Event name named like a recipe was linked to it (its allergens
joined the meal behind a typed-only box); it is typed words now. P3: held words keep their box; a dish that did not land
keeps the row; the part-of-the-dish answer is for that dish only; a legend and a live note.

## Recent (2026-12-08) — an open allergen row shows what is ticked (two lists, slice o, `v31-standard.198`)
Slice o of `docs/DOOR_MEAL_PANEL_TWO_LISTS_PLAN_2026-12-07.md` (owner of the line, §9). On screen only. An open row
(`slotManualFlagRow`) shows the ticked allergen buttons ("Contains:", or "Add what it contains:") and **+ Add an allergen**
(`doorShowAllAllergens`, allowlisted), which shows all of them with the cursor on the first that was hidden. The others
stay in the page with `hidden` (rule R1). A button pressed while the meal is open stays in sight (`DOOR_PILL_SHOWN`);
Done puts the full list away (`DOOR_PILLS_ALL`); both reset when a meal opens. Show all details shows every button.
Nothing to declare stays first in the typed question. Gate browser `tests/browser/two_lists_o.mjs` (25 at 2000, 820, 390
and 320 px, in CI), red 9/25 on `main` `e32a8bc`.
**Independent review (SHIP WITH FIXES), folded:** P2, the touch-size rule showed every hidden button on phones and
tablets (`.slot-pill[hidden]` stays hidden); the gate judges what is drawn (red 12/25 on the pre-fold build); the typed
questions point to + Add an allergen. P3: the shown state follows a renumbered item and clears with its box.

## Recent (2026-12-08) — an old unanswered dish is one line (two lists, slice n, `v31-standard.197`)
Slice n of `docs/DOOR_MEAL_PANEL_TWO_LISTS_PLAN_2026-12-07.md` (T1, T2, rule 11; owner of the line, §9).
- **One line** (`doorDishOldUnanswered`, `doorDishUnansweredLineHTML`): a typed dish whose only warning is the quiet
  typed one (unanswered when the meal opened) folds like a settled dish, its controls hidden in the page. It reads
  "Allergens not answered yet" with **Answer** (opens the box, as Change), or its ticks "not confirmed yet" with
  **Confirm**, or, when Sort the allergens lists the box (`DOOR_SORT_AT_OPEN`), "Sort this meal’s allergens first" with
  **Sort first** (`doorDishGoSort`: closes the meal, asking about unsaved changes, and opens the sort list). The line
  carries the `typed` quiet warning. A dish typed or changed since open, words held back, a plate-item question or a
  split offer keep the box open.
- **Confirm** (`doorDishConfirm`, `doorDishConfirmHTML`, `doorDishHeldTicks`): "Is this everything it contains?", each
  tick and where it came from (moved here from the meal, from the dish it replaced, from the whole meal on the main box);
  **Yes, that is all** sets `declared` only (the answers-only Save), **+ Add an allergen** opens the box, **Not sure yet**
  writes nothing.
- **Rule 11** (`doorAnaphHoldsUnanswered`): on a meal that seats or contains an anaphylactic room (the stored ticks, the
  dish ticks and the grid as drawn, `getAnaphConflictRooms`), or holds an anaphylactic resident list while no regular
  dish is answered, the typed question is red (`danger`), never quiet, and stays open.
- **Footer:** "N dishes to answer" (`doorDishesToAnswer`). With Show all details on, the box note offers the same
  Confirm or Sort first.
- **Gate:** browser `tests/browser/two_lists_n.mjs` (49 at 2000, 820, 390 and 320 px, in CI), red on `main` `983ff70`.
  Re-pinned with dated notes: `dish_line_j` (an old unanswered dish is a line), `empty_boxes_i` 4b and `save_in_view_s5a`
  (open the folded box first).
- **Independent food-safety review (SHIP WITH FIXES), folded:** P2, with no resident list the line says "Anaphylactic
  check not run"; P3, a split-off part red under rule 11, Yes re-checks, the answers-only Save only when the stored ticks
  are those shown, no fold for dishes carried by Just on, the main box wording.

## Recent (2026-12-08) — answer the menu's dishes, one at a time (two lists, slice m2, `v31-standard.196`)
Slice m2 of `docs/DOOR_MEAL_PANEL_TWO_LISTS_PLAN_2026-12-07.md` (T10; owner of the line, §9). Jason, 2026-12-08: "Proceed.
We don't need walk throughs at each slice" (T12 amended, plan §12).
- **Menu Config → Answer the dishes, one at a time** (`#mc-answer-walk-btn`, beside the allergen to-do line; panel
  `#mc-answer-walk`; `doorWalkOpen`). Every lunch and dinner typed dish box with no allergen answer
  (`doorTypedDishUnanswered`), grouped by name (`doorWalkGroups`, `doorNormDishName`), one name per screen, "Dish N of T":
  **Use the recipe “X”** (only when `doorRecipeSuggestionFor` finds it; its allergens come with it), **Nothing to declare**
  (or **Yes, that is all it contains** for a box that already holds ticks), **Tick what it contains** then **That is
  everything it contains**; **Skip** and **Leave (pick up later)** write nothing. The same name on other meals is listed
  with a tick each, on by default only for the same words and no ticks of its own; a choice survives the tick panel.
- **Not asked:** a box Sort the allergens lists (T2) or a typed bought dish whose label is not read; the walk says how many
  and links to the sort (on the frozen menu 35 names asked, 48 boxes; 30 names wait on the sort).
- **The writer** (`doorWalkWrite`, `doorWalkAnswerSlot`): per meal, as an answers-only Save: the stored box gets
  `declared: true` (and any ticks), or the recipe link as `slotSelect` writes it (words kept as `displayText`, its
  ticks plus every tick the box held); a tick it adds reaches the meal ticks and allergen line, none comes off; the menu
  words and every other field stay; the kept original, the change log (`via: 'answer_dishes'`) and one send. Refused
  while a meal is open in Edit Menu, on another site (G1) and on a newer DOOR's list (F1a).
- **Gate:** browser `tests/browser/two_lists_m2.mjs` (13 at 2000, 820, 390 and 320 px, in CI), red on `main`
  `7c9d2da`.
- **Independent food-safety review (FIX FIRST), folded:** P1-1, an answer on a vegan or halal box reached the regular
  meal ticks, and a meat tick cleared the halal-certified mark with no question; now only regular boxes feed the meal
  ticks (`doorWalkRegularBox`), no meat is offered as a tick (`DOOR_WALK_MEATS`), and an answer that would bring a meat
  to a meal (a linked recipe, ticks a box held) is not written there and is named, to answer in the meal. P1-2, "Yes,
  that is all" reached other meals without the first dish ticks (a bare Nothing to declare there); the first dish ticks
  now go with every answer. P2: a recipe name or ID two records hold is not offered; a link drops `moved`, `notIn` and
  `confirmed` and keeps every tick the box held (only adds, documented); a main box says its ticks may come from an
  older dish or the whole meal (T2); the count follows dishes answered elsewhere. P3: the status line is a live region,
  focus after Leave, one menu read per screen, grammar. Gate checks 3b, 4b, 6b red on the pre-fold build `e312191`.

## Recent (2026-12-07) — the meal editor in the kitchen's words; each fact said once (two lists, slice m, `v31-standard.195`)
Slice m of `docs/DOOR_MEAL_PANEL_TWO_LISTS_PLAN_2026-12-07.md` (owner of the line, §9). Words only; nothing saved,
published or printed changes. Show every box → **Show all details** ("All details" at 420 px and under); the starch and
vegetable boxes read **Side** and **Vegetable**; "Shown on menu as (recipe: …; its allergens stay)" → **Name on the menu**
and still names its recipe (and the held-words note that points to it); "+ On the plate, not in the name" and the box label → **Part of the dish
(not on the menu)** (What changes says the same; the plating sheet keeps "Also on the plate:"); The whole meal → **Meal
marks**; Other plates the kitchen makes → **Who gets what**; the soft and plain row's Required → **Needs a plate**, None
needed → **They eat the regular plate**, its button and Save's soft question → **They can eat the regular plate** (the
green line says soft residents eat the plate their line gets, noted "soft"). Duplicates: "Regular plate contains" is the
footer only (the plate summary keeps the vegan and halal lines); Who gets which plate shows one count per plate (it drew
a badge and the same number). Gate browser `tests/browser/two_lists_m.mjs` (13 at 2000, 820, 390 and 320 px, in CI),
red on `main` `059b151`. **Independent review (SHIP WITH FIXES), folded:** P2, a change that left the regular plate alone
(a vegan main) turned the footer into gains and losses and nothing showed the regular plate's contents; the summary's
regular line now shows exactly while the footer does not say it (`.door-sum-regular`, set by `doorRefreshFooterSummary`).
P2, Save's plate-item question and What changes' soft line still used the old words. P3: the soft line no longer promises
a "soft" note on the halal plate of a pork meal (`doorSectionLineNotes` writes none there); the Rex plate check, its
soft fallback and the differences list use the new words. Noted, not changed: "Who gets what" (the plates list) and "Who
gets which plate" (the check view's counts) sit in one panel until slice q makes them one list. Re-pinned with dated notes: browser `save_asks_b4` (the soft answer), `other_plates_s8` (the title), `words_type_f` (the soft words, Meal marks), `w3e_slot_pick` (not in CI), `plate_lists_f1` (an item box reads "…, item 3"), `rex_week_moves_d1_gate` 8, `browser_published_fixture_gate` (the gate's own read), `w3e_slot_commit_ticks_gate` 3, `two_computers_one_day_a10_gate`
A10-3, `other_plates_s8_gate` S8-1.

## Recent (2026-12-07) — a remembered import answer expires when the row changes (import answers Q1, `v31-standard.194`)
Jason, 2026-12-07: "Build Q1". Owner: `docs/DOOR_IMPORT_ANSWERS_PLAN_2026-12-07.md` §10. A Needs Review answer is used
only on the meal-list words it was given on (`doorLearnedRowChanged`, case and spacing aside; new entries record `_text`,
older ones are read by `_resolved_text`). When the room's row says something else, the answer adds nothing and answers no
word: the import line says so and names the old words (escaped), an allergen it gave is proposed off held, and the words
and the anaphylactic question are asked again. The store is untouched, so the answer applies again if the row goes back;
an older entry with no words recorded reads as before. Gate `tests/import_answers_q1_gate.mjs` (6, red 5/6 on `main`
`72c65dd`); re-pinned with dated notes: `import_answers_r1_r3_gate` 3 and 6.

## Recent (2026-12-07) — a dead Needs Review link removed; every fixed id the app looks up exists (`v31-standard.193`)
`goToNeedsReview` looked up `#upload-dialog`, an id the page never had (the import dialog is `#import-modal`), so a call
would have thrown. Its only caller, a button, left the page on 2026-04-27 (Needs Review now lives on Review & Generate),
so nothing reached it; the function is removed. Gate `tests/dom_ids_exist_gate.mjs` (2, red 2/2 on `main` `4b64cd6`):
every fixed `getElementById('x')` names an id written in the page or built from a prefix the page uses.

## Recent (2026-12-07) — words nobody read reach the cook; same words, different record (import answers R4 + R5, `v31-standard.192`)
Owner of the line: `docs/DOOR_IMPORT_ANSWERS_PLAN_2026-12-07.md` (§0; review fold §9).
- **R4:** in Needs Review, unread words no answer covers (a tag that doesn't cover them, Today only) become the room's
  service note, in the list words (`doorNrUncoveredPieces`, learned-answers core; `auto` decisions in `nrDoneReview`); only
  Not applicable drops words. A toast and the answered card ("Note: …") say so. Automatic notes are not remembered, so the
  words are asked again until someone answers them. A word a note part already opens with is not added again.
  `dedupeServiceNote` stays an exact match.
- **R5:** the import keeps each room's list words on this computer (`concImportWords`); Review & Generate → Needs a look
  names rooms with the same words and different records (`doorSameWordsDifferentRecord`, `doorSameWordsHTML`): tags differ,
  or unread words and the notes differ. Display only, rooms only, escaped.
- **Gate:** `tests/import_answers_r4_r5_gate.mjs` (6, red 6/6 on `main` `d355a7b`). Re-pinned with a dated note:
  `import_keeps_restrictions_gate` 4.

## Recent (2026-12-07) — every diabetic is a green row on the plating sheet (`v31-standard.191`)
Joan, 2026-12-07: "some diabetic clients are not marked Green as it should be. Can you ensure Door flags any diabetic to
be in green? Check week three breakfast, lunch and dinner as a sample." Since the kitchen alternatives (`.41`,
2026-10-19) most meals have no diabetic plate, so a Diabetic or Low Carb resident eats the regular plate. The sheet listed
them under Regular Meal — Notes only on a starchy meal ("extra veg less starch"), in blue, and not at all at breakfast or
on Wk3 SUN lunch; the printed copy coloured every diabetic row pale blue (`#e8f0ff`). On Week 3 (17 such residents),
only Wk3 SUN dinner, which has the kitchen diabetic plate, showed them all green.
- **Now** every Diabetic or Low Carb resident on the regular plate is listed under Regular Meal — Notes at every meal
  (`computePlatingData`: `hasCarbAccommodation`, row `diabetic`), as a green row (`.ps-diabetic`) on screen and in print
  (`#92d050`) and filled `92D050` in the Excel file. A red row (anaphylactic, check label) stays red. Display only:
  sections, counts and the routing file are unchanged.
- **Independent review (SHIP WITH FIXES), folded:** P2, in dark mode the notes row's grey beat the green; P3: an Excel
  breakfast row with an amber note keeps its green cells, an empty note cell reads "diabetic", and the Diabetics total
  counts Low Carb too (`hasCarbAccommodation`).
- **Gates:** `tests/diabetic_green_gate.mjs` (3) and browser `tests/browser/diabetic_green.mjs` (26: every Week 3
  breakfast, lunch and dinner from the frozen publication, in CI), red on `main` `7aa8092`.

## Recent (2026-12-07) — remembered import answers you can see and take back (import answers R1–R3, `v31-standard.190`)
Joan, 2026-12-07: rooms 405 and 709 read the same on the Dec 8 meal list but differently on the plating sheets. A Needs
Review answer given on Nov 16 to a broken cell ("No sp+B4:B23icy Meals") was Halal; DOOR remembered it for 405
(`learned_nr.json`) and added Halal on every import with nothing on screen, and the same answer marked "No Sauce …" as
answered, so it never reached the cook. **Owner of the line:** `docs/DOOR_IMPORT_ANSWERS_PLAN_2026-12-07.md` (§0; R4 and
R5 next).
- **R1, the line and Take back:** one reading of an entry, `doorLearnedEntryUse` (testable core `learned-answers`), read
  by `doorApplyLearnedTags` and the Needs Review check. The import review shows "Earlier answers DOOR remembers"
  (`#import-learned-lines`, `doorLearnedLinesHTML`): a tag an answer adds that the row does not give, red for an allergen,
  with **Take back** (`doorLearnedTakeBack`, allowlisted, asks first): a dated take-back record, sent, and the import read
  again, so the tag shows as a removal (held for an allergen or unread words). An entry is used only for a room on the
  resident list: a new resident never inherits one.
- **R1, one merge:** `doorMergeLearnedNR` (per room the newer entry wins, by `_at` else the newest piece `ts`) for boot,
  `pullSecondaryState` and the full publish; every side send reads the kitchen copy first (`doorSendLearnedNR`; an
  unreadable copy sends nothing), and a sync that keeps a newer entry sends it (`doorAdoptKitchenLearnedNR`). Undo with
  nothing before writes a take-back. New entries carry `_v: 2`, `_at`, `_by`.
- **R2, broken cells:** `doorLooksLikeSheetJunk` (a range, a `$` reference, `+`/`=` before a reference or function, an
  Excel error; never a bare B12 or D3). A row with one gets a red line and remembers nothing; an entry remembered from one
  is not used, so 405 reads as its words say: Halal proposed off (held) and its words asked again.
- **R3, words not rows:** a tag answer asks "Which words mean …?" (`doorAskLearnPieces`; `doorAsk` gains boxes):
  Remember for these words, Today only, Go back (writes nothing). Only unread words are remembered, each with its own
  answer (`doorLearnedEntryFromAnswer`); a note covers the rest. An earlier one-tag answer that cannot be what the words
  meant is asked again once (502, 1211, 701a on today's store). The Needs Review item keeps its `unmatched` pieces.
- **Gates:** `tests/import_answers_r1_r3_gate.mjs` (8, red 8/8 on `main` `0a5196c`) and browser
  `tests/browser/import_answers_r1_r3.mjs` (19 at 1280 and 390 px, made-up rooms, in CI; stops at boot on `main`).
  Re-pinned with dated notes (the answer functions are async; `tests/helpers/learned_answers_src.mjs` loads the core and
  stubs the question): `needs_review_reaches_a0_gate`, `c1_daily_update_words_gate`, `ambiguous_token_confirm_gate`,
  `import_keeps_restrictions_gate`, browser `c1_daily_update` (27; Go back, Today only, Undo writes a take-back).
- **Independent code review (SHIP WITH FIXES), folded:** P2-1, overlapping sends could lose an answer; they run one at
  a time on a fresh read. P2-2, an old answer applied again from the import after an intake; an intake or discharge now
  retires the room's entry (`doorRetireLearnedRooms`). P3: Forget it on the "Not used" line; a stable tie-break; one
  question at a time. Gate 9 (red on the pre-fold build).

## Recent (2026-12-06) — a box holding several dishes offers Split (rise to meet, slice l, `v31-standard.189`)
Slice l of `docs/DOOR_MEAL_PANEL_RISE_PLAN_2026-12-06.md` (owner of the line; rewritten before it was built, its spec
reviewed for food safety). On screen until Save; Save writes the boxes, never other words.
- **The offer** (`doorSplitOfferHTML`, `doorSplitOffer`, `doorSplitPlan`, `doorSplitParts`): a typed main or vegan main
  box that holds several dishes reads "This box holds 2 dishes: … Split keeps “A” here with its ticks; “B” goes to Also
  served. The menu words stay as they are." with **Split into 2 dishes** / **Keep as one** (`doorSplitBox`,
  `doorSplitKeep`, allowlisted). Commas split; " & " only between dishes DOOR knows whole (a recipe, a piece of a line of
  the week; Scrambled eggs & sausage, fruit & yoghurt stay one); "and" never. A main part goes to the box of its kind,
  else Also served (never Also on the plate); a vegan main part to Only on the vegan plate, or out of the box when a shared
  side already gives it to the vegan plate. Offered only when every part has a box and a dry run (`doorSplitTry`) leaves
  the meal, vegan, halal and sides lines and both main items as stored or as before. Halal mains, sides and linked boxes
  are never offered; a box with an offer stays open. Keep as one lasts while the meal is open (`DOOR_SPLIT_KEPT`) and
  takes Save's run-on line away for it.
- **Food safety:** the first part keeps every tick; a moved part is typed with no ticks and asks what it contains, naming
  the box it came from; from the main it reaches the vegan or halal plate only when that line names it. Until changed,
  Save reads the main with its parts (`doorWithSplitParts`), so no meat mark comes off and the halal question reads it all.
- **Gate:** browser `tests/browser/split_box_l.mjs` (10 at 2000 and 390 px, in CI), stops at its first check on slice k's
  build: on all 84 meals the offer only where the rule allows, and Split on every offer (44) keeps the six word fields,
  every plate allergen, the ticks and the main meat; Wk3 SUN lunch saved; Keep as one; a made-up main whose meat is only
  in its second part keeps Pork and Processed Meat with no question. Re-pinned with a dated note: `dish_line_j` (a box
  offered a split stays open).
- **Independent review (FIX FIRST), folded:** P1, the vegan and halal choice of a moved part was a default, so retyping
  it (Lechon Kawali over Pork Belly) put the new dish on both plates with no question; it is kept as chosen now. P2, a
  label not checked follows every part. P3: a main part the vegan or halal word rules refuse (#314: dairy yoghurt) never
  reaches that plate; a vegan main part is dropped only when the vegan line really gets it from a side (a swap counts);
  the known-dish list follows the recipe names and the week; the dry run puts back only the boxes it touched, as the same
  objects. Gate check 4b red on the pre-fold build.

## Recent (2026-12-06) — the When row and the whole meal are one line each (rise to meet, slice k, `v31-standard.188`)
Slice k of `docs/DOOR_MEAL_PANEL_RISE_PLAN_2026-12-06.md` (owner of the line). On screen only.
- **When:** in Every week mode the row reads "This change is for: Every week" (with the reason a one-date change is not
  offered, as at breakfast) and **Change when** (`doorToggleWhen`, allowlisted); the full row stays in the page inside a
  hidden `.door-when-body`. Just on always shows the full row with its lead-time and carried-dishes lines (rule R5).
- **The whole meal:** one line naming what its grid holds ("Marked Spicy, Halal-certified meat · On the plate, no dish
  names it: Sesame", or "No meal marks…", `doorWholeMealWords`) with **Change** (`doorToggleWholeMeal`); the grid stays
  in the page inside `#mc-whole-meal-body` (rule R1: Save reads its boxes), and the line redraws from `renderEditFlagGrid`
  and `updateSlotSummary` (`doorRefreshWholeMeal`). Both reset when a meal opens (kept after Save); Show every box opens both.
- **Gate:** browser `tests/browser/when_meal_k.mjs` (21 at 2000, 820, 390 and 320 px, in CI), stops at its first check on
  slice j's build: on all 84 published meals both lines, their controls kept, the line true to the ticks, and the Save
  snapshot, signature, warnings and ticks equal those with every box shown; Change when, Just on, Done; a tick on the line.
- **Independent review (SHIP WITH FIXES), folded:** P3, Done did nothing while Show every box was on; a section closed by
  hand now stays closed (`DOOR_WHEN_SHUT`, `DOOR_WHOLE_MEAL_SHUT`, `doorWhenIsOpen`, `doorWholeMealIsOpen`) and the switch
  opens both again; a press inside the When row keeps the cursor there after its redraw; the toggle names its body
  (`aria-controls`, `#mc-when-body`), and the open row no longer repeats "This change is for" or the refusal.
- **Found by the full run:** with the grid folded the meal is shorter, so at 1280 px its end (and Save) sat on screen,
  not pinned; typing in a dish box then pressing Save grew the box as it lost focus (35 px) and the click landed beside
  Save. Save now keeps the cursor in the box on press (`onmousedown` preventDefault) and commits the box words itself
  (`_commitLiveSlotInputs`, as before). Found by CI: a word typed in an alternative plate card then commits only on
  leaving its box, so Save first takes the cursor off a box in the meal, letting its own handlers commit, before it reads
  anything (`other_plates_list_e` 2). Re-pinned with a dated note: `save_in_view_s5a_gate` S5a-1.

## Recent (2026-12-06) — a settled dish is one line with Change (rise to meet, slice j, `v31-standard.187`)
Slice j of `docs/DOOR_MEAL_PANEL_RISE_PLAN_2026-12-06.md` (owner of the line). On screen only.
- **A dish box that holds a dish and has nothing to look at** (no tagged warning of any kind, rule R3; no words held back;
  no plate-item question; `doorDishCanFold`) and that has not changed since the meal opened (`DOOR_DISH_AT_OPEN`) reads
  as one line (`doorDishLineHTML`, `data-dish-folded`): its label, its words, where its allergens come from ("Recipe book"
  or "Recipe book: <recipe>" when the menu shows other words, or "Typed"), what it contains with ticks added here marked
  ("Contains: Eggs, Mustard; added here: Sesame", `doorDishContainsWords`), a vegan or halal version, and **Change**. Its
  controls stay in the page inside a hidden `.slot-dish-body` (rule R1), so Save, the draft signature and the warnings
  are unchanged. The Event name box (typed words only) is not folded.
- **Change** opens every control of the box, allergen buttons included, with **Done** (`doorDishToggle`, allowlisted; the
  cursor moves to Done, then back to Change). A dish picked or typed since the meal opened, or an allergen just ticked,
  keeps the box open until Done (`DOOR_DISH_OPEN`, `DOOR_DISH_DONE`, reset when a meal opens, kept after Save); Nothing
  to declare folds it. Slice d's allergen fold now shows only inside a box open for a warning (one fold, not two). Show
  every box opens every dish.
- **Gate:** browser `tests/browser/dish_line_j.mjs` (21 at 2000, 820, 390 and 320 px, in CI), red on slice i's build: on
  all 84 published meals a dish is one line exactly when nothing in it asks for a look, no tagged warning sits inside a
  folded box, its words and Change are drawn and its controls kept, and the Save snapshot, signature and warnings equal
  those with every box shown; Change and Done with focus; a dish picked later stays open until Done; a tick added here is
  marked. Re-pinned with dated notes: `answered_fold_d` (check 2 to 4 use the box Change and Done; the line carries the
  words), `every_box_h` (no dish line folds while every box shows), and four browser gates that type into a settled
  dish (`editor_dirty_draft`, `meal_close_offclick`, `plating_definition_feedback`, `unchanged_alt_metadata`) press its
  Change first.
- **Independent review (SHIP WITH FIXES), folded:** P2, the gate checks 3 and 4 passed without testing (the recipe they
  picked was never quiet); they now pick a fresh dish for the vegan main that is quiet after the pick and assert Done and
  "added here" outright. P3: a vegan or halal version whose label is not checked keeps its box open; "added here" reads
  the recipe as DOOR finds it today (`doorSlotRecipeToday`, by its ID); Spicy and Processed Meat ticked on a dish are
  named on its line ("marked Spicy"); the cursor goes to the box Change after Add them, and Done commits words typed in
  the box first (it keeps the cursor on press, so the click is never lost; `doorFocusDish`); the open and done sets move
  with renumbered list items; a recipe list that arrives while a meal is open redraws its boxes (not while words are being
  typed).

## Recent (2026-12-06) — an empty box is out of sight until it is added (rise to meet, slice i, `v31-standard.186`)
Slice i of `docs/DOOR_MEAL_PANEL_RISE_PLAN_2026-12-06.md` (owner of the line). On screen only.
- **Optional boxes** (`DOOR_OPTIONAL_BOXES`: side, vegetable, also served, on the plate, event name, only on the vegan /
  halal plate) that hold nothing are drawn inside a `hidden` wrapper (`data-box-absent`), so every input stays in the page
  (plan rule R1) and the Save snapshot, the draft signature and the warnings are unchanged. A box holds something with
  words or a link, words held back, a vegan or halal version, an open plate-item question or any warning
  (`doorBoxHolds`, rule R4). Each card ends with **Add to this plate:** one button per hidden box ("+ Side", "+ Vegetable",
  "+ Also served", "+ On the plate, not in the name", "+ Event name", "+ Only on the vegan plate", "+ Only on the halal
  plate"; `doorAddBox`, allowlisted), which shows it with the cursor in it. A box once shown stays shown while the meal
  is open (`DOOR_BOX_ADDED`, reset when a meal opens, kept after Save), so one emptied with × waits for new words. Show
  every box shows them all.
- **Quick picks and allergen buttons are `<button>`s** (`.slot-qp`; `.slot-pill` with `aria-pressed`): the keyboard
  reaches them (rule R6).
- **Found and fixed:** leaving a box that was already empty redrew every box (`slotAutoSave`), so the quick pick being
  pressed or tabbed to was replaced and the click or Enter went nowhere; with "+ Side" putting the cursor in the box,
  that would have lost the first click on a quick pick. Nothing is redrawn when nothing changed.
- **Gate:** browser `tests/browser/empty_boxes_i.mjs` (29 at 2000, 820, 390 and 320 px, in CI), red on slice h's build:
  on all 84 published meals an optional box is out of sight exactly when empty (493 boxes), kept with its inputs, offered
  by name, and the Save snapshot, signature and warnings equal those with every box shown; + Also served; emptied and
  held boxes stay; Enter on a quick pick; nothing past the screen edge; the review cases below. Re-pinned with dated
  notes: `every_box_h` (the add buttons go while every box shows), `phones_tablets_s7_gate` S7-3 (pills are buttons).
- **Independent review (SHIP WITH FIXES), folded:** P2, the node gate `phones_tablets_s7_gate` still read the pill as a
  span (re-pinned). P3: the cursor stays on an allergen button after it is pressed and goes back into a box after a quick
  pick (`doorFocusBox`, allowlisted); a box worked in while Show every box is on is remembered, so turning it off never
  hides it; quick picks have a hover and focus colour again; the gate adds + Side then leaving it empty (no change), a dish
  moved into the hidden Also on the plate box (shown), and Enter on a pill (cursor kept). Noted: a starch typed and then
  cleared still reads as a change, rightly: typing it ticked the meal Carb mark, which never comes off by itself.

## Recent (2026-12-06) — Show every box opens the full editor (rise to meet, slice h, `v31-standard.185`)
Jason, 2026-12-06: "I want all the control and granularity in the older version, but with a simplified interface that is
only present when needed" and "UI must make it clear to user how to access advanced editing" (guidance now in
conc-kitchen-house `INSIGHTS.md`, "A surface rises to meet the need"). **Owner of this line:**
`docs/DOOR_MEAL_PANEL_RISE_PLAN_2026-12-06.md` (slices h–l, the plan review's rules R1–R6, status table).
- **Show every box** (`#mc-show-every-box`, a `<button aria-pressed>` beside Close, so never in the draft signature;
  `doorToggleEveryBox`, allowlisted): on, every plate card, every answered dish's allergen list, every vegan and halal
  line choice and every alternative plate open at once (`doorApplyEveryBox` fills the same open-state the cook opens by
  hand; `renderSlots` keeps a dish picked later open, and an allergen list shows no Done while it is on). Off, as before.
  Remembered on this computer (`concMenuShowEveryBox`, through `doorSetItemSafe`); a meal opens with it applied before its
  draft baseline. Nothing saved, published or printed changes.
- **Gate:** browser `tests/browser/every_box_h.mjs` (25 at 2000, 820, 390 and 320 px, in CI), stops at its first check on
  `main` `29786eb`: on all 84 published meals the switch is a button in the head, on and off is no change, nothing stays
  folded, every control and handler reachable by opening each fold by hand is drawn, the warnings and the Save snapshot
  are the same on and off; remembered across meals and pages; a dish picked later opens; the head fits at 320 px; Enter
  toggles it; the review cases below.
- **Independent review (SHIP WITH FIXES), folded:** P2, the switch left the kitchen plates not made hidden; while it is
  on their boxes show (`doorEveryBoxShowRows`, marked `data-every-box`: not counted as a plate named, and a warning drawn
  in one is not counted), and they hide again after, if still empty. P3: the switch opens each dish once (a dish closed
  by hand stays closed; a new dish in the box opens); after Save the meal keeps what the cook left open; off puts back
  what was open before; the switch is held in the page (`DOOR_EVERY_BOX`, seeded at load), so a full storage never leaves
  it half on; at 420 px and under it reads "Every box".

## Recent (2026-12-06) — one check view; the footer names every plate a change moves (calmer meal panel, slice g, `v31-standard.184`)
Slice g, the last of the calmer meal panel (slice a's entry below; proposal item F). On screen only: what is saved and
what the plating sheets read are unchanged.
- **One check view** (`#mc-check`, "Check before saving"): What changes, then the plates as served ("The menu will read",
  was "Will save as"), then "Who gets which plate" (the routing preview, was "Section Preview"; its heading hides over an
  empty preview). Every id is kept; the live region is unchanged.
- **The footer line** (`doorFooterSummaryText`, `doorRefreshFooterSummary`, redrawn by `doorRenderWhatChanges` and
  `doorRefreshSaveBar`): with nothing changed, "Regular plate contains: …" as before; with a change, every plate that
  gains or loses an allergen ("Regular plate gains Eggs · Vegan plate loses Soy"), from the same model What changes draws.
  A new label not checked leads the line beside the plate changes; an added allergen, held words, a label not checked or
  an anaphylactic room moving turn the line amber, and anything waiting adds "N to look at in Check before saving", so
  "No plate gains or loses an allergen" is said only when nothing waits.
- **Check plates** (`#mc-check-btn`, `doorShowCheck`, allowlisted) brings the check view into the screen and gives it the
  cursor (on a phone it sits below every plate). Not built: opening it by itself when Save asks a question.
- **Gate:** browser `tests/browser/check_view_g.mjs` (29 at 2000, 820, 390 and 320 px, in CI), stops at Check plates on
  slice f's build: on all 84 published meals the check view in order, Check plates and the regular plate line, nothing
  changed on open; an egg, a vegan change, a label not checked, both together, held words; Check plates in view.
- **Independent review (SHIP WITH FIXES), folded:** P2, a new label not checked hid every plate change on the footer (the
  phone sees only the footer); both are on the line now. P3: no all-clear while something waits; a gain reads amber; no
  heading over an empty preview; the gate covers both together, held words and 320 px (the fold's checks red on the
  pre-fold build). Noted, not changed: the footer can grow to about 128 px on a phone with a long line
  (`doorWatchFooterRoom` keeps the meal clear of it).

## Recent (2026-12-06) — the meal panel reads in sentence case at readable sizes; quiet recipe badges (calmer meal panel, slice f, `v31-standard.183`)
Slice f of the calmer meal panel (slice a's entry below; proposal item G). On screen only: what is saved and what the
plating sheets read are unchanged.
- **Type** (one CSS block scoped to `#mc-menu-edit-panel`): no text in capitals; nothing under 13 px; every box and list a
  cook types in or picks from 14 px. The rules read the inline sizes the panel is drawn with (9 to 12 px), so text drawn
  later follows. A list or grid column may shrink below its longest option and a long button label wraps, so nothing
  runs past the screen edge; buttons keep their 44 px touch size (S7).
- **Badges:** a typed dish carries none (it said "Unlinked (manual)" in amber); a good link reads "From the recipe book"
  in grey (`doorSlotBinding` `ok:true`, was "Linked to CODEX"); every link that needs a look keeps its amber, tagged
  warning, and so do "label not checked" and "CODEX lists …, not ticked here".
- **Words:** "Allergens: tap each one this dish contains"; "Shown on menu as (recipe: “X”; its allergens stay)"; the soft
  and plain plates read "Required" / "None needed", "No soft or plain plate needed" (it clears plain plates too), "+ Add
  another plate", "Add a plate instead", and their allergen button "+ What it contains" / "Contains (n)"; Save's soft
  question answers "Save with “None needed”"; the amber "Meal Allergens & Flags" panel is a plain "The whole meal" box
  saying to tick only the meal marks and anything no dish names.
- **Gate:** browser `tests/browser/words_type_f.mjs` (25 at 2000, 820, 390 and 320 px, in CI), red on slice e's build: on
  all 84 published meals with every card and allergen row open, no capitals, nothing under 13 px, boxes 14 px, nothing
  past the screen edge, nothing changed on open; the badges; the soft words. Re-pinned with dated notes:
  `recipe_changed_badge_gate`, browser `plate_warnings_b` (no amber panel title or "Unlinked (manual)" to allow; "Contains
  (n)"), `editor_identity_picker` (the link words), `save_asks_b4` (the Save answer).
- **Independent review (FIX FIRST), folded:** P1, the 14 px lists widened the meal so it scrolled sideways on every phone
  (497 px at 390) and pushed the tablet preview off screen; fixed as above, and the gate now checks the edge at four widths
  (red on the pre-fold build). P2: "No soft plate needed" also clears plain plates, so it names both; the gate checks the
  label and CODEX warnings stay amber. P3: Save's soft question uses the new words; the "Shown on menu as" bracket keeps
  that the recipe allergens stay.

## Recent (2026-12-06) — Other plates is one list; each alternative plate folds (calmer meal panel, slice e, `v31-standard.182`)
Slice e of the calmer meal panel (slice a's entry below). On screen only: what is saved and what the plating sheets read
are unchanged.
- **One list.** The soft and plain panel (`#mc-alt-meals`, "Soft and plain plates") is the first row of the list of other
  plates (`#mc-kitchen-alts`), in the same look as the rows under it. It is no longer an amber panel: amber is for a thing
  to do, and its REQUIRED badge keeps the warning.
- **Each alternative plate card folds** (`doorRenderAltPlate`; `DOOR_ALT_CARD_OPEN`, reset by `initSlotState`, kept after
  Save). A folded card is one line: its name, how many changes it makes to the regular plate, how many suggestions,
  **Change items** (`doorAltCardToggle`, allowlisted; the cursor moves to Done and back). The line keeps every warning
  (an item not answered, a kept item holding the plate family), what the sheet prints, and the "Save writes" note. A plate
  someone adds (+ Add a plate for) opens its card at once.
- **The draft signature leaves out the card controls** (`doorMenuDraftSignature`): they show only while a card is open, and
  the items are in `doorAltPlatesSig`, so opening a card is no change and changing an item still is.
- **Gate:** browser `tests/browser/other_plates_list_e.mjs` (15 at 2000 and 390 px, in CI), red on slice d's build: on all
  84 published meals the soft row is in the list and every card (410) opens folded with its warnings and contains line,
  nothing changed; Change items and Done (Enter), focus, a change counts, reset; a plate just added opens. Re-pinned with a
  dated note: browser `plate_warnings_b` (the soft row, inside the list, is read once).
- **Independent review (SHIP WITH FIXES), folded:** P2, leaving the card controls out of the signature made Save stay grey
  while words were typed in a card (and leaving the page did not ask), so the first click on Save was lost; a card control
  that differs from how it was drawn counts again (gate check: type, then one real click on Save saves; red on the
  pre-fold build). Noted, not changed: a folded card counts its suggestions (they show on Change items); Done pressed
  while words are being typed commits them on the press, so it can take a second press.

## Recent (2026-12-06) — an answered dish folds its allergen buttons (calmer meal panel, slice d, `v31-standard.181`)
Slice d of the calmer meal panel (slice a's entry below). A dish box whose allergens are answered shows one line,
"Contains: Gluten, Dairy" (or "Nothing to declare" for a typed dish, "No allergens ticked" for a recipe), with **Change**
(`slotManualFlagRow`, `doorSlotAnswered`, `doorSlotContainsWords`). Answered means a recipe link that resolves with its
label checked (`doorSlotBinding` ok), or a typed dish someone answered (not `doorTypedDishUnanswered`). Change opens every
allergen button with **Done** (`slotExpandFlags`, allowlisted; the cursor moves to Done, then back to Change); a tick keeps
the buttons open until Done, so a typed dish never folds after its first tick. A dish not answered yet, a label not
checked and a link that does not resolve keep the buttons open. The choice resets when another meal opens and is kept
after Save (`initSlotState`). Every warning (link, CODEX lists, label, typed, held words) stays drawn beside the box;
nothing saved or published changes.
- **Gate:** browser `tests/browser/answered_fold_d.mjs` (23 at 2000 and 390 px, in CI), red on slice c's build
  `9b23583`: on all 84 published meals each box is folded exactly when answered (276 boxes: 90 folded, 186 open) with
  words naming its ticks, the rest show every button, and opening changes nothing; Change, a tick, Done and Enter; reset
  for the next meal; a typed dish; a link that does not resolve and a label not checked.
- **Independent review (FIX FIRST), folded:** P1, a link whose CODEX list names allergens the box has not ticked (U2's
  "CODEX lists …, not ticked here") folded and read "No allergens listed"; it now stays open (answered needs
  `!binding.changed`), and an empty linked box reads "No allergens ticked". P3: words held in the box keep the buttons
  open; Nothing to declare moves the cursor to Change; Change and Done name their dish for a screen reader. The fold's
  checks are red on the pre-fold build `83d01b6`.

## Recent (2026-12-06) — the plate cards open and close (calmer meal panel, slice c, `v31-standard.180`)
Slice c of the calmer meal panel (slice a's entry below). Regular, Vegan, Halal and **Other plates** (the plain / soft
panel and the kitchen plates, now one card) each open and close on their head (`.door-plate-head`, a button with
`aria-expanded`; `doorTogglePlateCard`, allowlisted). A meal opens with the regular plate open and the others closed,
except a card holding a red warning, which opens until someone closes it (`doorPlateCardIsOpen`). The choice is kept while
the meal is open (`DOOR_PLATE_OPEN`, reset by `openMenuEdit`). A closed card names its main dish ("Not named" when empty;
for Other plates, how many plates are named) and says "N to look at" in red or amber, else its suggestions or notes, read
from slice b's list (`doorRefreshPlateCards`, after every `renderSlots` and `updateSlotSummary`), so closing a card never
hides that a warning is there. The boxes stay drawn and keep their ids. Whatever points the cook at a box opens its card
first (`doorOpenPlateCardFor`: `doorRevealSlot`, Name their meal now, + Add a plate for, + Add another item, the vegan and
halal choice, the plate-item question, the save issue under the kitchen plates). Nothing saved or published changes.
- **Gate:** browser `tests/browser/plate_cards_c.mjs` (14 at 2000 and 390 px, in CI), red on `main` `a59ad8d`: on all 84
  published meals the cards open as above, each closed card's count equals the list, every box is drawn and opening
  changes nothing; click, Enter and Space; kept while the meal is open, reset for the next; a red warning opens its card;
  the openers. Re-pinned with a dated note: browser `plate_warnings_b` (opens every card before it compares).
- **Independent review (FIX FIRST), folded:** P1, a card a red warning opened shut again as soon as the warning cleared,
  so typing the anaphylactic meal into its box closed the card after one letter and lost the rest; such a card is now
  pinned open, a card holding the cursor is never closed by a redraw, and every opener records the card open. P3: after
  Save the meal opens again with the cards as they were (`_doorReopenAfterSave`); the soft question's Go back and add one
  opens Other plates at the plain / soft panel. Gate 14 (3b, 3c red on the pre-fold build).

## Recent (2026-12-06) — one list of what the meal panel asks about (calmer meal panel, slice b, `v31-standard.179`)
Slice b of the calmer meal panel (the entry below). Nothing on screen changes: the panel's text and height are identical
to `main` on all 84 published meals at 2000 and 390 px.
- **`doorPlateWarnings()`** returns `{ meal, regular, vegan, halal, other }`, each a list of `{ kind, level, text }`
  (level `danger`, `todo` or `offer`), so slice c can close a plate card and still count what it holds. Per box,
  `doorSlotWarnings(id)`: a recipe link that no longer resolves (`binding`), CODEX listing an allergen not ticked
  (`codex-lists`), `label` not checked, words not saved (`held`), a typed dish not answered (`typed`, `quiet` when it was
  saved before S3), the link, menu-words and replaced-words offers, the plate-item question, usually-served-with offers
  and notes. `meal`: an item off the recipe list. `other`: the Other plates rows (anaphylactic meal not named, a room to
  check, no resident list) and item cards (not every item answered, a kept item holding the plate's family), counted only
  while their row shows; recorded as each is drawn (`DOOR_ALT_FEEDBACK_WARN`, `DOOR_ALT_CARD_WARN`).
- The recipe link check moved, unchanged, into `doorSlotBinding(state)`, read by the card and the collector.
- Every warning the panel draws carries `data-door-warn="<kind>"`, and each box card `data-slot="<id>"` (invisible).
- **`doorRevealSlot(id)`** scrolls a box into view and gives it the cursor (slice c opens its plate card first).
- **Gate:** browser `tests/browser/plate_warnings_b.mjs` (7, in CI): on all 84 published meals the collector and the drawn
  warnings agree box by box, plate by plate and in total (373 warnings); every kind made on a made-up meal; answering a
  typed dish takes its warning away; the phone; `doorRevealSlot`. Red on `main` `fd4b3b8`. Re-pinned with a dated note:
  `recipe_changed_badge_gate` 4 (the link check is `doorSlotBinding`).
- **Independent review (SHIP WITH FIXES), folded:** the off-list line is drawn on every summary redraw, not only at open
  (P2); the plate summary lines (no allergen source, a pork dish on the halal plate, label not checked, typed dishes) are
  collected for their plate (`where: 'summary'`, `DOOR_SUMMARY_WARN`), and so are "a soft plate is required" and a line
  version note (P2); redrawing the plain / soft list no longer wipes its residents line (P2, older than this change; the
  feedback is drawn again from the last flags). The gate's hidden check reads a closed `<details>`, it forces six more
  kinds, and it fails any amber or red text in the panel that is not a tagged warning (a short allow-list: panel titles,
  "Unlinked (manual)", lines repeated elsewhere, and the check view, which is slice g). 373 warnings on the 84 meals.

## Recent (2026-12-06) — the meal editor's small fixes (calmer meal panel, slice a, `v31-standard.178`)
Jason, 2026-12-06, on the meal panel review (mockups: https://claude.ai/artifact/9d9q8XCwqCEh9zDHxb9AQP): "Follow leans
on all four, start with the small fixes. Review at each slice. Let's just ensure we aren't losing any important
functionality." Slices to follow: (b) one warning collector, (c) plate cards that open and close, (d) answered dishes fold
their allergen buttons, (e) Other plates as one list, (f) words and type size, (g) the check view and footer.
- The pinned footer says Gluten, not Wheat (`doorEditorAllergenWords`, as the rest of the editor).
- With no resident list on this computer, a plate in Other plates or the plain / soft panel says the counts are not
  available (`doorRenderAltEditorFeedback`), never "0 residents get this plate" (the U4 / S5b rule). With a list, as before.
- Other plates: each plate's name sits level with the top of its box, in sentence case (the global `label` rule had it in
  capitals at the foot of a tall row).
- The date chooser reads "Or pick a date:" in sentence case (was ANOTHER DATE).
- On a phone the meal head leaves room on its left for the ☰ button, which covered the meal title.
- Gate: browser `tests/browser/meal_panel_small_fixes.mjs` (16 at 2000 and 390 px, in CI), red 11/16 on `main` `64290ce`. Independent review: SHIP; P3s folded (an unnamed anaphylactic plate with no list says "Check the anaphylactic list before service.", in amber; the phone padding names the button it clears).

## Recent (2026-12-06) — the meal editor keeps Close in view and closes on a click off (`v31-standard.177`)
Jason, 2026-12-06: the meal editor needs a close X when scrolled down, and should close when you click off it, asking to
save changes. The meal name and **✕ Close** now stay at the top of the meal as it scrolls (`#mc-menu-edit-head`, sticky:
in its own panel on a phone or wide screen it is lifted over the panel padding; in the page, 769–1499 px, it sits under
the Menu page header, `--mc-head-top` from `doorPlaceMealPanel`). On a wide screen (the side panel) a click on the page
beside the meal closes it through `closeMenuEdit`, which asks "Save menu changes?" when it has unsaved changes
(`doorMealPanelClickOff`). A click on a meal card opens that meal, a click on any other button, link, box or menu does its
own job, and a press that starts inside the meal never closes it. In the page and on a phone a click off does nothing.
Browser gate `tests/browser/meal_close_offclick.mjs` (16 at 2000, 1280 and 390 px, in CI; stops at its first check on
`main` `2d599ae`).

## Recent (2026-11-30) — DOOR's recipe and Library copies live in HOUSE's shared store (K3, `v31-standard.176`)
HOUSE shared storage plan 2026-11-30 §4.4 (Jason: "Open and merge PRs as needed to complete the work"). DOOR kept its
copies of CODEX's recipe list and shared Library in the 5M browser storage DOOR, EXPO, HUB and CODEX share, the first
thing lost when it filled.
- **The block:** conc-kitchen-house `blocks/house_kept_copies.js` (#155), copied byte for byte between its `kept-copies`
  markers into its own classic `<script>` above DOOR's code; sha256 `a8befc56…4501` pinned. Never edit the copy.
- **Reads:** live → kept copy → built-in. A live `DOOR_RECIPE_DATA.json` or `library_public.json` is kept verbatim
  (`doorKeptKeep` → `houseKeptCopyPut(url, text, { app: 'DOOR' })`, DOOR's own last-accepted copy too); offline,
  `doorKeptRead` takes the shared copy if DOOR's check accepts it, else DOOR's last-accepted copy, else an old browser
  copy that hasn't moved, else the built-in list.
- **The move:** `doorKeptAdoptOnce` moves `door_recipe_data_cache` and `door_shared_library_cache` in with
  `houseKeptCopyAdoptAll` (put, read back, compare, remove), one item per call. They stay in `DOOR_EXPENDABLE_KEYS`,
  never in `DOOR_RETIRED_KEYS`. With IndexedDB unavailable they stay where they are and are still read offline, and
  nothing new is written to browser storage.
- **Stay in browser storage:** `door_house_sites_cache` (small; `doorHouseSitesNow` reads it synchronously before the
  first screen) and all working data (`concMenuBase`, `concUploadedMenu`, `concMenuChangeLog`, the registry).
- **No key stored:** both files are public Pages reads; the block drops queries from `source` and refuses text that
  carries a key. The browser gate boots with a saved key and scans every stored entry.
- **Gates:** `tests/house_kept_copies_k3_gate.mjs` (4, red 3/4 on `main` `aef5d8e`) and browser
  `tests/browser/kept_copies_k3.mjs` (15 checks, in CI's browser step; red on `main`): the move, offline from the
  store, live kept verbatim with nothing in browser storage, no IndexedDB, no key stored, DOOR's own last-accepted
  copy over a later shared copy it refuses. Re-pinned with dated notes: `storage_headroom_gate`,
  `shared_library_public_read_gate`, `kitchen_reader_gate` (d). Suite 1,396 pass, 9 skipped, 0 fail.

## Recent (2026-11-30) — Wk1 THU lunch's chili dogs: Vegan Chili and Toppings are Also on the plate (F4, menu data, publication 78)
HOUSE plate final-state plan §5 F4, with Jason's C3 ruling ("Not sure on toppings, keep vague for now and categorical, and
don't worry about allergens for now"). Through Edit Menu (Vegan Chili picked in Also on the plate, + Add another item,
Toppings typed, Save) and one publish (W6 method): `lunch_slots.platextras` holds a list, Vegan Chili linked to
`vegan-chili` and Toppings typed, no ticks, not answered, marked label not checked (review fold P2: allergic residents
read "check label: Toppings"; HUB's three lines read Information unavailable); no line versions, so the regular, vegan and halal plates all get
both; `inName:false`. The main, vegan and halal boxes keep Rex's words (EXPO reads a typed main by the menu words, so
EXPO's names in the boxes would only rewrite the words); buns are stock, Gluten stays. Words and routing unchanged; the
meal ticks gain the chili's Spicy and Beans (nothing comes off). EXPO (`origin/main` `cb3da7f`) on the new menu: board
identical (one Vegan Chili batch on the Wk1 MON pin, bagged, AM van; one dog job per plate; Toppings a suppressed STAGE;
no needs-a-plan card); the dogs still plan from EXPO's `COMPOUND_SPLITS`, so F5 needs EXPO spellings for the three meal
words. Gate `tests/wk1_thu_chili_dogs_gate.mjs` (4, red 2/4 on `main` `1045df8`). Re-pinned (dated, the first stored
list): `plate_list_guard_f1a_gate` F1a-10, `plate_lists_f1_gate` F1-7, browser `plate_cards_s4b`, `a4_sort_allergens`,
`label_unchecked_gate` (the Toppings mark). Receipt `docs/receipts/door_f4_chili_dogs_2026-11-30.md`. After merge: republish EXPO once.

## Recent (2026-11-30) — a linked main offers what it usually comes with (plate final-state F6 DOOR half, `v31-standard.175`)
HOUSE plate final-state plan `conc-kitchen-house/docs/HOUSE_PLATE_FINAL_STATE_PLAN_2026-11-30.md` §5 F6 (call C4 ruled Yes).
CODEX adds `servedWith: [{name, role, recipeId?}]` to a recipe's `door` block (its own PR; this one reads it when present).
- **The reader:** `doorSharedDoorRecord` carries `servedWith`, cleaned by `doorServedWithList` (each name once; anything
  else reads as none), in the `shared-recipes` core; a new or changed `servedWith` counts as a replaced record. A record
  without it offers nothing, so either PR can merge first.
- **The suggestion:** linking the main, vegan main or halal main (a pick, or Enter on an exact name: `slotSelect`,
  `slotAutoSave` → `doorServedWithOnLink`) to a recipe with `servedWith` shows one line per companion not already on the
  plate under that box (`doorServedWithHTML`, escaped): "Bolognese Sauce usually comes with Pasta. Add it to the plate?"
  **Add** / **Not this time**. On the plate already = any box, list item or line version holding its recipe ID or its
  words, any case (`doorServedWithMissing`). Opening a meal offers nothing; a re-confirm of the same recipe offers nothing
  again; the line lapses when the box no longer holds the recipe; Save asks nothing new.
- **Add** (`doorServedWithAdd`): from the main, a starch to an empty starch box, a vegetable to an empty vegetable box,
  anything else (or no free box of its role) to the next free item of Also on the plate; from the vegan or halal main, to
  that plate only (`vegextras` / `halalextras`) (`doorServedWithTarget`). Linked when one recipe holds its recipe ID
  (`doorServedWithRecipe`, through `slotSelect`), else typed; never a name guess (a typed one still gets W3c's "Link to …?").
  #314's line defaults and P1's part-of-the-dish question follow as for any added side (a companion the meal words name
  is placed with the words kept). **Not this time** drops that line for this open only.
- **Gates:** `tests/served_with_suggest_f6_gate.mjs` (7, red 7/7 on `main` `01f5ccd`) and browser
  `tests/browser/served_with_suggest_f6.mjs` (17 at 1280 and 390 px, in CI; stops at its first check on `main`): all 84
  published meals open with no suggestion and nothing changed; Bolognese Sauce offers Pasta; Not this time leaves nothing;
  Add puts Pasta in the starch box typed, and a recipe-ID companion linked; a meal already holding Pasta is offered
  nothing. Re-pinned with a dated note: `shared_side_lines_prompt_gate` SL-6 (`doorServedWithAdd` takes the defaults).
- **Independent review (FIX FIRST), folded:** a companion the target box refuses (a Milk recipe onto the vegan plate, a
  pork one onto the halal plate) or whose name more than one recipe holds adds nothing and says why under the box (P1;
  `doorServedWithResolve`), one recipe of its exact name links it (P2; typed only when no recipe matches, with a line to
  tick its allergens), presence is read on the plate it joins (`doorServedWithPlatePieces`) and a list key never collides
  with an item past a gap (P3). Node gate 10 (6 red on the first push `e2f2714`).

## Recent (2026-11-30) — Wk4 SUN dinner's pasta is Also on the plate (menu data, publication 77)
Jason, 2026-11-30, on the White Chilli: "Pasta is a separate cook that serves both, sauce is bagged, heated and mixed with
cooked hot pasta". HOUSE plate final-state plan §5 F6: EXPO's K6 added Rex's pasta from CODEX's served-with list for the
vegan line only, and DOOR's plate named none. Through Edit Menu (typed in Also served, "It's part of the dish (keep Rex's
words)", Gluten ticked, Save) and one publish (W6 method): `dinner_slots.platextras` holds typed "Pasta", Gluten,
`inName:false`, no line version, so the regular and vegan plates both get it. Words, meal ticks (Gluten already on) and
routing counts unchanged. EXPO plans one Rex pasta cook for both lines from it (conc-kitchen-expo #706, F6, merged first).
Gate `tests/wk4_sun_pasta_gate.mjs` (3, red 1/3 on `main` `388bf1b`). After merge: republish EXPO once.

## Recent (2026-11-30) — DOOR carries HOUSE's storage alarm (A1, `v31-standard.174`)
HOUSE shared storage plan 2026-11-30 §8, ruling Q-H (Jason: "Yes, all on leans"; "Open and merge PRs as needed to
complete the work"). DOOR, EXPO, HUB and CODEX share one browser allowance; on 2026-11-30 it filled with no warning and a
cook's Save was the first sign.
- **The block:** conc-kitchen-house `blocks/house_storage_alarm.js` (#155, `1197a3a`), copied byte for byte between its
  `storage-alarm` markers into its own classic `<script>` above DOOR's code; sha256 `55eb9da…6d3d` pinned. Never edit
  the copy: change it in conc-kitchen-house and every app together.
- **DOOR's wiring** (`doorStorageAlarm`, beside `showStaleVersionBanner`): `houseStorageCheck({ app: 'DOOR' })` 3 s after
  boot and whenever Settings opens (`loadSettings`). Numbers in characters, the same in all four apps. Under 70%
  nothing; from 70% the quiet line in Settings (`#settings-storage-note`, `role="status"`): "Browser storage on this
  computer is 78% full (…). Nothing is lost yet; tell Jason."; from 85% also a bar on the screen in use
  (`doorShowStorageBanner`, `role="alert"`, bottom of the page, Close), at most once a day per computer
  (`house_storage_alarm_shown`, shared by the four apps; never in a hidden tab), naming the three largest items.
  A refused save is still said as DOOR says it.
- **Independent review, folded** (no P1; the copy's digest re-computed): DOOR also checks when the tab comes back
  into view and once an hour (a kitchen tab stays open for days, and the boot check skips the on-screen line in a hidden
  tab); the bar sits at z-index 150, under DOOR's dialogs (200), so it never hides a question's buttons.
- **Owners:** the block's table puts HUB's `door_routing_cache`, `door_menu_<site>_current_cache` and the other HUB
  `door_*` copies under HUB (the 2026-11-19 correction).
- **Gate:** `tests/house_storage_alarm_a1_gate.mjs` (6), red 6/6 on `main` `4b4af17`: the pinned block above DOOR's
  code; 60% nothing, 78% the quiet line only, 90% the on-screen line once a day (again the next day); the owner table;
  the wiring. Suite 1,375 pass, 9 skipped, 0 fail.

## Recent (2026-11-30) — this computer keeps 90 days of the change log; the kitchen keeps all (Q4, `v31-standard.173`)
HOUSE shared storage plan 2026-11-30 §7.2, ruling Q-G (conc-kitchen-house#151; Jason: "Yes, all on leans"). DOOR, EXPO, HUB
and CODEX share one browser allowance; on 2026-11-30 Jason's Edge was full and CODEX said so. `concMenuChangeLog` had no
cap, and every sync merged the kitchen's whole `change_log.json` (351,514 characters, 214 entries) back into it.
- **One writer, `doorWriteChangeLog`:** keeps the newest 90 days (`DOOR_CHANGE_LOG_KEEP_DAYS`), always the newest
  `DOOR_CHANGE_LOG_COPIES` entries, and any entry whose time can't be read; entries are kept whole (`afterSig` and `before`
  for ↩ Undo Last). Written through `doorSetItemSafe`. Pure core `change-log` (`doorChangeLogTime`, `doorChangeLogMerge`,
  `doorChangeLogKeep`). Both sync merges (the boot sync and the secondary pull) call `doorMergeKitchenChangeLog`, so the
  trim applies on every write; no bare `setItem` of the key is left.
- **The repository keeps everything:** `saveChangeLog` sends through `doorPushChangeLog`, which reads the kitchen's copy
  first and merges this computer's entries over it, leaving out only ids that write took away (↩ Undo Last's entry, as
  before). An unreadable kitchen copy sends nothing (the next sync sends the entry); the boot sync's unread copy merges
  and sends nothing.
- **The Change log screen** says the computer keeps 90 days and offers **Show older changes** (`doorChangeLogShowOlder`),
  read from `change_log.json` for that page only, never written back; the CSV takes the same list.
- **Size:** today's `change_log.json` keeps 100 of 214 entries on a computer (271K of 351K; about 80K freed). The gate's
  fixed example: 56,033 → 25,143 characters.
- **Independent review, folded** (no P1): a write takes entries away only when its caller names them (↩ Undo Last), and
  merges over what this computer holds now, so another computer's entry synced in while Undo's question is open stays; a
  removal is remembered in `concChangeLogUndone` until the kitchen's copy lacks it, so an unread kitchen copy or a failed
  local write can't bring the undone entry back; "Show older changes" lists only entries older than 90 days and is read
  again after a sync; a no-key computer is told it isn't connected.
- **Gate:** `tests/change_log_90_days_q4_gate.mjs` (7), red 6/7 on `main` `68fd6fb` (4, Undo, is the lock). Kitchen
  failure: a menu edit's log write throws on a full allowance, or a cap shortens the shared history for every computer.
  Suite 1,369 pass, 9 skipped, 0 fail.

## Recent (2026-11-30) — an offline Save stays Offline on the strip (B1 CI race, `v31-standard.172`)
Browser `delivery_strip_b1`'s offline check failed now and then in CI: the footer said Offline while the strip said "the
last send didn’t go through · Try again". A send begun before the computer went offline (in CI, the boot outbox drain,
which fires 2 s or more after boot and landed on the gate's slow failing send) finished after the offline Save and wrote
its failure over the offline reason in `concLastPublishSkip`; the strip read that stale record.
- **One order:** each recorded skip carries its send's number (`_doorSkipSeq`); an older send finishing later records
  nothing over a newer one.
- **Offline is read live:** `doorDeviceCapabilityInput` passes `offline`, and a connected computer that owes work while
  offline says Offline in place of a recorded failure or offline line (a success that cleared the record no longer leaves
  "the last send didn’t go through"). A more specific recorded reason (an out-of-date page) stays.
- **Gate:** `delivery_strip_b1` check 7 (a send begun before going offline fails after the offline Save; 23 at 1280 and
  390 px), red on `main` `4203903`. Stress: about 35 runs at CPU throttle 1, 4 and 6, the offline checks never red; on
  `main` the new check is red every run. Noted, not changed: at 6x throttle check 4b (fixed 250 ms waits) is red on
  `main` and here alike.

## Recent (2026-11-30) — a meal mark never comes off when a box is linked; Save asks, keep by default (`v31-standard.171`)
Found linking Wk1 THU dinner's main to Roast Chicken Legs (#321): Save took the meal's Halal-certified meat mark off and
asked nothing. A link replaces the box ticks with the recipe ticks (`doorLinkFlags`), which hold no meal marks, and
`updateSlotSummary` unticked a grid mark once no box carried it; `doorAllergenRemovals` and `doorCarriedTicks` never list
`halalCertifiedMeat`, so nothing asked. A dropped halal mark on a meat meal opens a halal plate with no halal dish named.
- **In Edit Menu a meal mark** (`FLAG_DEFS` mealLevel: Halal-certified meat, Spicy, Carb-swap, Processed Meat) is never
  unticked because a box stopped carrying it; it stays until a person unticks it.
- **Save asks** (`doorMealMarkRemovals`, `doorMealMarkQuestion`: "Take these marks off the meal?", **Keep them** the main
  answer, Take them off, Go back) about any mark the stored meal carries that this save would take off. Not asked: a mark
  the W3a main-changed question already asked (Carb-swap and Processed Meat on a different dish keep its take-off
  default, Jason's W3a ruling), a halal mark on a pork meal (the pork rule), and a halal mark when the halal dialog asks
  about changed meat.
- **Gate:** browser `tests/browser/meal_marks_kept.mjs` (19 at 1280 and 390 px, in CI), red 12/19 on `main` `4203903`
  (on `main` linking keeps Spicy, Carb-swap and Processed Meat only through the same-dish question; halal goes silently).
  Re-pinned with a dated note: `save_dialog_styled_gate` (eight questions).
- **Independent review (SHIP WITH FIXES), folded:** P2, a kept halal mark hid the halal question when the meat changed
  (halal beef relinked to chicken saved still halal-certified); the halal dialog now asks whenever that meat changed,
  whatever the mark says, and its answer decides the mark. P2, a different main no longer asked about the old dish's
  Carb-swap (the grid kept it, so it never read as dropped); it is asked again (W3a, Take them off the default) when no box
  carries it. Gate 19 (cases 5 and 6 red on the pre-fold build); `ticks_follow_dish_gate` window re-pinned (dated, 3000).

## Recent (2026-11-30) — four typed boxes linked for EXPO's F2b (menu data, publication 75)
Jason, 2026-11-30 ("follow lean"): EXPO's F2b (#704) plans a typed box only by its exact name. Through Edit Menu's pick and
Save (defaults taken) and one publish (W6 method): Wk1 THU dinner's main links Roast Chicken Legs (shows "Spiced Roast
Chicken Legs"); the "Green Beans" veg side on Wk1 WED, Wk2 MON and Wk3 MON dinner links the Library's Garlic Green Beans
(shows "Green Beans"), so those three meals gain Beans. Words and routing counts unchanged. Found: linking the Wk1 THU main
took the halal-certified meal mark off with no question; it was re-ticked in the editor (a code fix is its own slice). Gate
`tests/link_legs_green_beans_gate.mjs` (4, red 2/4 on `main` `6d46259`). Receipt
`docs/receipts/door_link_legs_green_beans_2026-11-30.md`. After merge: republish EXPO once.

## Recent (2026-11-30) — the kitchen's alternative plates are plate cards of items (plate final-state F8, `v31-standard.170`)
HOUSE plate final-state plan `conc-kitchen-house/docs/HOUSE_PLATE_FINAL_STATE_PLAN_2026-11-30.md` §5 F8 (ruled C8, Jason
2026-11-30: "alt plates get the same look and feel just as optional subs with their own plate logic (suggestions) and no
CODEX recipes"). DOOR's half; EXPO plans the items and HUB shows them in their own slices.
- **The card** (`doorRenderAltPlate`, `.door-alt-plate`, under each plate row of "Other plates the kitchen makes", lunch
  and dinner; the soft plate under the plain / soft panel when it has words): the regular plate with each item **Same as
  the regular plate / Swap for… / Left off**, plus **+ Add an item**. Items are typed only, never a CODEX link; each typed
  item says what it contains (ticks or **Nothing to declare**; a meat tick alone is no answer, `DOOR_NOT_AN_ANSWER`).
- **Plate logic suggests, never applies** (`doorAltSuggestions`): a gluten-free swap for each item holding Gluten, dairy-free
  for Dairy, no egg or mustard, not spicy (bland), whole-wheat for the starch (diabetic), and for soft, no processed food
  and the anaphylactic plate a plain protein, plain rice and plain stir-fried vegetables (the anaphylactic one "prepared
  separately"); each names what it replaces and why, with **Use**.
- **What it writes:** the items with the meal boxes (`_slots.alts.<plate>.items`, additive, only for a plate someone
  changed: `doorAltPlatesSnapshot`) and the plate text field (`<period>_gfAlt` and the others, the soft entry of
  `_altMeals`) from the items, so plating, seating and EXPO read what they read today. A meal saved before opens with its
  text read in (`doorAltPlateReadIn`: a whole regular piece kept, any other typed, the rest left off), never saved unless
  edited; words typed straight into the box read the items again (`doorAltPlateTyped`, `doorAltPlatesRefresh`); a changed
  plate follows its kept regular items at Save (`doorAltPlatesSync`). Opening a meal changes nothing; adding a plate writes
  nothing until an item changes (a plate equal to the regular plate is never made by itself).
- **CONTAINS** (`doorAltPlateAnswers` in `computePlatingData`, read by `doorSectionAllergenStr` after the CODEX turnkey
  plate): a plate whose saved items still write its stored words and whose every item is answered prints what they
  contain ("NOTHING TO DECLARE" when none); any other plate reads as before (never quieter). A typed main never answers
  (its box carries the meal). The soft plate only when one alternative covers everyone; the anaphylactic meal prints no
  CONTAINS of its own, as before. Breakfast keeps its fields (S8).
- **Published output byte-identical:** no published meal holds `alts`; the menu and routing builders' output and every
  meal's plating sheet and section CONTAINS (84 meals, the published residents, offline recipe list) hash the same on this
  build and `main` `6ebb656`. EXPO's identity shadow lists an `alts` box as unknown (as `plate`) until EXPO's F8 half.
- **Independent review (FIX FIRST), folded:** P1, an answered plate printed only its items, losing the plate box and
  meal ticks no box holds (text-read brassicas): they are always on it now (`doorAltPlateFloor`); only a swapped or
  left-off item drops its own. P1, the anaphylactic plate offered plain basa on a fish meal: the plain plate is always
  plain chicken, and its reason says to check the room allergens. P2: Rex's import carries `alts`; only a `soft` entry
  is the soft plate; the follow-the-regular-dish sync runs at Save only (never in the preview). P3: a kept item holding
  the plate family is named on the card; What changes names a kept item following a renamed dish; an answered bland
  plate now prints a CONTAINS line (it printed none).
- **Gates:** `tests/alt_plates_f8_gate.mjs` (8, red 8/8 on `main` `6ebb656`) and browser `tests/browser/alt_plates_f8.mjs`
  (23 at 1280 and 390 px, in CI; stops at boot on `main`): every published lunch and dinner opens with its plates read in
  and nothing changed; add the gluten-free plate, take the Couscous suggestion, answer, Save, reopen; the sheet serves the
  plate and prints its answer. No re-pins.

## Recent (2026-11-30) — the list boxes hold lists (plate final-state F1, `v31-standard.169`)
HOUSE plate final-state plan `conc-kitchen-house/docs/HOUSE_PLATE_FINAL_STATE_PLAN_2026-11-30.md` §5 F1 (status owner §0;
Jason, 2026-11-30: "follow leans on all calls, implement"), one release after F1a; paired with HUB (`menuLineFlags`) and
EXPO (identity shadow, menu hash, menu review). CODEX's readers follow in their own PR.
- **The store:** `platextras`, `vegextras` and `halalextras` hold a list of item records. A single stored record reads as a
  list of one. Save writes every item: one item stays one record (every published meal holds it so, and CODEX's readers
  are not updated yet), two or more an array. One set of helpers in the publish-validation core: `doorSlotsFlat` (a list
  box as item keys: the first item under the box id, then `platextras_2`, `platextras_3`, ...), `doorIdsFor`,
  `doorSlotsAt`, `doorBoxItems`, `doorSlotsCollapse` (folds them back), `doorBaseSlotId`, `doorListItemKey`.
- **F1a's guard now means "this build cannot read it"** (`doorListBoxUnreadable`: a string, a number, a list holding
  something that is not an item record). A readable list opens, saves, sorts, merges and plates; the red plating line
  speaks only of an unreadable shape.
- **The editor:** each item is its own box under Also on the plate (and the vegan and halal also-gets boxes), with its own
  clear and "+ Add another item" after the last (`doorAddListItem`, allowlisted; `doorRenumberListBox` closes a gap;
  `doorSlotDef`, `doorEditorDefs`). The one-item refusal (`DOOR_PLATE_ITEM_FULL`) is gone: each item answered part of the
  dish goes to the next free item (`doorPlateItemNextKey`), asks P1's question once and takes #314's line defaults on its
  own. An empty added box is no change (`doorMenuDraftSignature`).
- **Readers, each item on its own:** `doorLinePieces` and `doorLineHasOwnSides` (vegan and halal plates, line versions per
  item), `buildUnionFlags`, `doorLineWordMap` / `doorEditedLine` / A10's word merge (`doorWordMapIds`), the label check,
  typed answers (Menu Config and the editor), the sort (`doorSortMeal`, `doorSortWrite`, Move/Keep/Off), A7's lead
  (`doorLeadDishes`), A2's owners, A3b's floor, A10's three-way merge (item by item), the label repair and answers-only
  save, the Save-ask snapshot, What changes, Rex's import (plate check, kept model, known links, a kept list stays a list),
  `doorPlateBoxFor` / `doorMainKeepsMealTicks`, and the plating sheet line. The stale-slots guard reads only word boxes,
  unchanged. A linked item whose recipe left today's list is named on the meal in red (`doorItemsOffList`).
- **Independent review (SHIP WITH FIXES), folded:** P2, A10 knew list items by their place, so two computers adding
  different items held a clash and lost one, and a removed item came back; items are now known by recipe ID, else words
  (`doorMergeListBox`): additions on both sides are a union, a removal stays, an item removed on one side and changed on
  the other is held. P2, only one plate-item question could be open, so a second side typed dropped the first; each box
  keeps its own (`DOOR_PLATE_ITEM_ASKS`, `doorPlateItemSync`), its buttons name their box, and Save asks each once. P2, a
  browser gate for the item boxes. P3, taking out one item kept no other item's held words, #314 defaults or open words:
  they move with their item (`doorRekeyItemState`); `doorIdsFor` reads every item key past a gap, and a list opens
  numbered with nothing between (`_restoreSlotSnapshot`).
- **Sandboxed gates:** every call to the new helpers outside the core is `typeof`-guarded with the old reading as its
  fallback, so the gates that load single functions run unchanged.
- **Published output byte-identical:** every published meal's plating data, vegan and halal line pieces and section
  CONTAINS lines (84 meals, the published residents, CODEX's feed) hash the same on this build and `main` `823800d`; the
  menu and routing builders are untouched.
- **Gates:** `tests/plate_lists_f1_gate.mjs` (11, red on `main` `823800d`) and browser `tests/browser/plate_lists_f1.mjs`
  (19 at 1280 and 390 px, in CI; stops at its first checks on `main`: + Add another item, a question per box, taking out a
  middle item, an empty added box no change, Save and reopen): the store and every published meal folding
  back to itself, two and three items each asked with their line versions and saved as a list, allergens on every plate,
  the readers, A10 item by item, the plating sheet and label check, every published meal plating and saving as it was,
  Rex. Re-pinned with dated notes: `plate_list_guard_f1a_gate` (its listed meal is now an unreadable shape; a readable list
  is no longer refused), `plate_items_p1_gate` P1-5c (a second item goes to the list). Suite: 1357 of 1359 pass, 1
  skipped; the one failure (`recipe_changed_badge_gate`, reads the sibling CODEX clone) fails the same on `main`. 18
  browser gates that open, edit, sort, merge and plate meals pass (Playwright, headless): plate_cards_s4b,
  menu_edit_no_silent_change, line_words_kept, a3a, a3b, a4, save_questions_s5c, typed_dish_s3, editor_dirty_draft,
  what_changes_s5b, readable_themes, menu_words_kept_s4a, plate_summary_s2b, rex_week_moves_d1, rex_import_polish_d5,
  save_in_view_s5a, library_recipe_lookup_boundary, plain_plate_options. All pass again after the review fold.

## Recent (2026-11-30) — a meal holding a list from a newer DOOR is left alone (plate final-state F1a, `v31-standard.168`)
HOUSE plate final-state plan `conc-kitchen-house/docs/HOUSE_PLATE_FINAL_STATE_PLAN_2026-11-30.md` §5 F1a (status owner §0;
Jason, 2026-11-30: "follow leans on all calls, implement"). From F1 on, the list boxes (`platextras`, `vegextras`,
`halalextras`) hold a list of items (an array, or `{items:[…]}`); a page on `.167` reads each box as one record and would
save the list away (the review's P1). F1a ships one release first.
- **One predicate** (publish-validation core): `doorMealHasListBox(slots)`, `doorDayMealHasList(day, period)`,
  `doorListBoxItems` (readers only), and `doorRefuseNewerMeal(pairs, what)`, which says "This meal was changed by a newer
  DOOR. Reload to edit it." (`doorNewerMealCopy`) and writes nothing.
- **Refused:** Edit Menu does not open the meal (`openMenuEdit`); Save and Just on refuse a list that arrived while it was
  open; `doorWriteEditorMeal` writes nothing over one (backstop); the label repair, the answers save, Sort the allergens
  (and its list skips the meal), Swap two meals, Make Permanent, Put back the first version, Undo the last save and Undo
  Last refuse before they copy. Rex's week sheet builds nothing for it (`doorRexBuildMeal` returns `newerList`), its review
  says so and its Save leaves it, counted in the toast. A10's merge keeps the kitchen copy of such a meal whole (a list
  this computer holds over a kitchen meal unchanged since the base stays as it is).
- **Read:** `doorLinePieces` and `doorPlateItemsLine` read each item, so a list's allergens reach the vegan and halal
  plates; the plating sheet (screen, print, XLSX) prints a red "Check this meal in a newer DOOR" line (`pd.newerMeal`,
  `doorNewerMealPlatingLine`).
- **No published meal holds a list:** every published meal's plating data, sheet HTML and vegan and halal line pieces
  (84 meals, the published residents) are byte-identical to `main` `781cdf0`; the menu and routing builders are untouched
  (routing reads the same plating data).
- **Independent review (FIX FIRST), folded:** P1, the label check (`doorPlatesLabelUnchecked`) read a list box as one
  record, so an unchecked item on a list lost "check label" on the regular and no-pork plates; it reads each item now. P3:
  the re-save list (`doorMealsToResave`) reads each item; resolving a held day (`doorResolveHeldDay`) puts a listed meal
  back from the kitchen copy before it writes.
- **Gate:** `tests/plate_list_guard_f1a_gate.mjs` (13, red 13/13 on `main` `781cdf0`; `F1A_HTML=<file>` runs it against
  another build: on main's own code 7, 11 and 12 fail in the merge and readers themselves, the rest on missing guards). No re-pins. Suite: the one failure
  (`recipe_changed_badge_gate`, reads the sibling CODEX clone) fails the same on `main`.

## Recent (2026-11-30) — Wk3 SAT lunch's strips are Also on the plate (plate-items P4, menu data, publication 74)
HOUSE plate-items plan P4 (after P1 here, EXPO P2 #701 and CODEX P3 #442). Through Edit Menu's own path (the pick in Also
served, "It's part of the dish (keep Rex's words)", Save) and one publish (W6 method; a control run moved stamps only):
Wk3 SAT lunch's `platextras` holds Fajita Chicken Strips, linked to `fajita-chicken-strips`, `inName:false`, off the vegan
plate, ticking Chicken and Halal-certified meat, `labelUnchecked` (C2). The loose Chicken tick leaves `_slots.plate`. The
main stays Garden a la King; no word field, meal tick or routing count moves. Allergic residents on a plate holding the
strips read "check label: Fajita Chicken Strips" until the label is read. EXPO plans one same-day Rex job from it.
Gate `tests/plate_items_p4_data_gate.mjs` (4, red 3/4 on `main` `8dcb6f9`). Re-pinned (dated): `label_unchecked_gate`
(two marks), `plate_items_p1_gate` (its frozen case is the meal before P4), browser `library_recipe_lookup_boundary` and
`plain_plate_options` (the box set aside for their baseline identity checks). Receipt
`docs/receipts/door_p4_plate_items_2026-11-30.md`. After merge: remove EXPO's hand-added strips job, republish EXPO once.

## Recent (2026-11-30) — "Also on the plate": an item on the plate but not in the menu name (plate-items P1, `v31-standard.167`)
HOUSE plate-items plan `conc-kitchen-house/docs/HOUSE_PLATE_ITEMS_PLAN_2026-11-30.md` P1, with its independent review fold
(status owner §0). Wk3 SAT lunch reads "Chicken a la King, Sweet Potato Biscuit" but the plate holds bought Fajita Chicken
Strips too; typed into a box, Save added them to Rex's words.
- **The box** `platextras`, "Also on the plate" (list box, like `vegextras`), on the Regular plate card. It is a line side
  (`DOOR_LINE_SIDE_IDS`; #314's vegan and halal defaults and the fold apply), counts in the meal ticks (`buildUnionFlags`,
  `DOOR_PLATE_BOX_IDS`), the sort, removal owners, typed-dish answers, lead times, the plate label check and the Save-ask
  snapshot; its words are never written: the name, `_mainItem`, `_sides` and the vegan and halal lines read
  `DOOR_LINE_WORD_SIDES` / `DOOR_WORD_SLOT_IDS`, which leave it out. Saved with `inName: false`.
- **The question** (`doorPlateItemOnAdd`, from `doorSharedSideOnChange`: a pick, a typed dish on blur or Enter, and the
  dropdown's New dish row, `slotSaveManual`, which also takes the #314 defaults now). **It shows only on an empty side box**
  (starch, veg side, Also served) and only when the dish words are not a whole piece of the name (`doorWordPieces` /
  `doorFindDishRun`, never the share-a-word test); a dish replacing another replaces its words, as before. Under the box:
  **It's part of the dish (keep Rex's words)** (primary, focused) / **Add it to the name**. Nothing moves until an answer.
  Part of the dish moves the item record as it is to `platextras` (`doorPlateItemMove`); Add it to the name leaves it, and
  Save adds its words (not asked again). A question still open at Save is asked once there, same answers, Go back saves
  nothing (`doorPlateItemSaveQuestion`); one opened from the New dish row is not re-asked at Save (`typed_dish_s3` saves
  such a dish as before), so unanswered it stays in its box and its words are added.
- **One item for now** (review fold): a second item is refused with one plain line ("Also on the plate holds one item for
  now; put the other in a side box or ask Jason.", `DOOR_PLATE_ITEM_FULL`); no item record is ever rebuilt (a rebuilt one
  lost its recipe link and label mark). A real list comes with the chili cheese dogs.
- **Plates:** the vegan and halal plating readers (`getVegAltSlotAllergenStr` default ids, `doorPlateFacts` halal) read
  the box, so an item vegan or halal version carries its allergens onto that plate CONTAINS and its residents' notes.
- **Kept:** the stale-slots guard reads only word boxes, so open and Save keep the item and the label repair still runs.
  Rex's import carries `platextras` unchanged and puts no side in it (`doorRexBuildMeal`); with a new main it is in the D1
  plate check (Keep by default, Clear leaves it off), never carried silently.
- **Shown:** the plating sheet (screen, print, XLSX) adds "Also on the plate: …" under the meal (`doorPlateItemsLine`,
  `pd.plateItems`, escaped); What changes and the meal card name it. No published meal carries the box until P4.
- **Gate:** `tests/plate_items_p1_gate.mjs` (11, red 11/11 on `main` `5f19171`): the trigger case and nothing moving before
  an answer, the answer moving it, allergens and plate facts, open and Save, Add it to the name, the Save question, the
  refused second item, a vegan version on the vegan CONTAINS, Rex's Wk3 sheet (unchanged, a new side, a new main asked
  with Keep), the sheet line, and a census of all 84 published meals (a dish of its own name never asks; the meals with
  boxes are opened and saved through the vm; the ones with no boxes need the DOM to open and are left to the browser
  census). The real `openMenuEdit` → `doorMenuDraftIsDirty` path is not driven in node (DOM). Re-pinned with dated notes:
  `line_sides_gate`, `recipe_attach_s1_decouple_gate` (`DOOR_LINE_WORD_SIDES`), `shared_side_lines_prompt_gate` SL-6
  (`slotSaveManual` is a caller), `label_unchecked_gate` (CODEX #442: Fajita Chicken Strips is the one unchecked recipe
  allowed). No browser check added (no Playwright here).

## Recent (2026-11-30) — a shared side that is not vegan leaves the vegan plate by default (`v31-standard.166`)
Jason, 2026-11-30: "we should prompt the user about that when adding also served items". A dish typed or picked in a
shared side box (starch, veg side, Also served) went to the vegan and halal plates too unless someone opened the fold
"Same on the vegan and halal plates · change" (W3b line versions, S4b fold), so a vegan plate could list chicken.
- **The default** (`doorSharedSideOnChange` → `doorSharedSideApply`, reasons from `doorSharedSideReasons`): a dish whose
  linked recipe the vegan line refuses (`doorLineRefusal`), or whose words name a meat (`DOOR_EDITOR_MEAT_DETECT`, through
  `doorDetectMeatInWords`, or the pork-name rule), fish, shellfish, dairy or egg (D4's `doorRexVeganWordRefusal`: never a
  plant milk or anything named vegan), sets that box's vegan line to `{ mode: 'none' }`. A dish named for pork does the
  same on the halal line; no other meat ever does. The fold opens with one amber line, escaped: "Fajita Chicken Strips
  names chicken, so the vegan plate doesn't get it." and **Change** (`doorOpenLineChoice`). Any other dish shows a quiet
  "The vegan and halal plates get this too." with Change. Nothing set for it.
- **A line version a person chose is kept** across a dish change (it used to be dropped with the old box); a default set
  this session (`DOOR_LINE_AUTO`, never saved) is worked out again, and picking the line makes it the person's.
- **Opening a meal sets nothing:** only `slotSelect` and `slotAutoSave` reach it, after their unchanged-words returns; a
  same-recipe re-confirm keeps the lines with no note; `openMenuEdit` clears the defaults and notes. Save, What changes and
  the plate summary read the line versions as before.
- **Gate:** `tests/shared_side_lines_prompt_gate.mjs` (6, red 6/6 on `main` `49fab32`). No re-pins. Not seen in a real
  browser (no Playwright here); the browser open census (`plate_cards_s4b`, `menu_edit_no_silent_change`) runs in CI.

## Recent (2026-11-29) — Rex's week sheet and Menu Config polish (D5, `v31-standard.165`)
HOUSE walkthrough fix plan §11 row D5, with its review fold §11.1 ("No breakfast This week only" overrides the row's first
clause). No menu data changes.
- **Breakfast:** no item offers This week only (the plan never did; the question now filters it too), and every breakfast
  item (a question, a moved group, one applied without a question) carries one line, `DOOR_REX_BREAKFAST_LINE`: breakfast
  changes are every cycle, since a one-week breakfast change prints nowhere.
- **What leaves:** a meal DOOR keeps no dish boxes for (most breakfasts) is compared by its words, line by line
  (`doorRexKeptByWords`, `doorRexKeptModel`'s `texts`), so Sun breakfast reads "− Vegan Breakfast Patty Sandwich; + Vegan
  Breakfast Sausage Sandwich" and keeps the regular dishes (it listed every dish as "+"). Meals with boxes compare boxes.
- **The picker:** a new dish starts on its best match only when `doorRexSameDish` reads it as plainly the same dish (on
  the vegan line "vegan" says nothing new); otherwise on "no recipe yet", the match still offered first. Save with no
  answer read, and the removals default (`unlinkedNew`), follow the same rule.
- **"N to look at" counts down** (`#rex-to-look`, `doorRexToLookWords`): each item counts once its answer is picked (the
  one it started on included), then "all N answered".
- **More opens on the press** (`_mcMorePressed`): the delivery strip shows and goes as a send runs, moving More between
  press and release, so the click was lost and More took two. A press toggles it and the click after is not counted again;
  a press outside closes it; Enter, Space and Escape as before.
- **One quiet allergen line:** `#mc-allergen-todo` ("Allergen to-dos: N on M meals (… typed dishes to answer, … to sort)",
  `doorSyncAllergenTodo`) holds `#mc-typed-unanswered` and `#mc-sort-allergens`, each as it was.
- **Gluten, not Wheat** in the editor (`doorEditorAllergenWords`: the plate summary, What changes, Other plates). The
  plating sheet keeps its word (`flagsToAllergenStr`, read back by `doorAllergenStrFlags`).
- **Gates:** `tests/rex_import_polish_d5_gate.mjs` (7, red 7/7 on `main` `6e72643`) and browser
  `tests/browser/rex_import_polish_d5.mjs` (22 at 1280 and 390 px, in CI; red 16/22 on `main`), on Rex's real Wk2 sheet
  against DOOR's Wk2 before the import. Re-pinned with a dated note: browser `typed_dish_s3` (opens the fold first).

## Recent (2026-11-29) — Rex's week sheet: the vegan line keeps to the vegan rules; steamed veg applies only when the sheet agrees (D4, `v31-standard.164`)
HOUSE walkthrough fix plan §11 row D4, with its review fold §11.1 ("D4 reads Rex's vegan words"). No menu data changes.
- **The vegan line** (`doorPlanRexWeek`): each piece of Rex's Vegetarian row is read against the vegan line's rules: a
  recipe it names exactly through `doorLineRefusal` (`ctx.refuse`), plain words through `doorRexVeganWordRefusal` (dairy
  milk, cheese, yoghurt, cream, butter, egg, fish and shellfish words; never oat, soy, coconut or almond milk, a plant
  butter, or anything named vegan). A refused piece keeps DOOR's vegan version (`plan.veganKept`), and the review says so
  in one amber line (`doorRexVeganKeptWords`, `doorRexVeganKeptHTML`): "Rex's sheet gives vegans “Cereal and milk”; DOOR
  keeps “Cereal and oat milk”, since “Cereal and milk” names milk". A refused piece with no DOOR version to keep is asked,
  never applied or dropped. Shown in a question, a moved group's row and an applied change.
- **Steamed veg** applies without a question only when the sheet's meal row and its Veg row agree (no conflict, and every
  veg the meal row changes is one the Veg row names, or there is no Veg row). Sat dinner (Steamed vegetables over a Veg
  row still saying Roasted Zucchini) is asked.
- **The summary names only what Save writes:** a DOOR side that the kept vegan main box still names stays (`mainHolds` in
  `doorRexAlignLine`), so Sat dinner no longer lists "− Butternut Squash"; the applied list reads `doorRexChangeList`.
- **Gate:** `tests/rex_vegan_words_d4_gate.mjs` (7, red 6/7 on `main` `2dd2c51`; 5 was already right through D1's move),
  on Rex's real Wk2 sheet against DOOR's Wk2 before the import: Wed breakfast keeps oat milk with no answer, Sat dinner is
  asked, every meal's listed changes equal `doorRexBuildMeal`'s result, and the word cases. Re-pinned with a dated note:
  `rex_wording_same_d2_gate` 5d (Sat dinner asked; the drift still applies when both rows agree).

## Recent (2026-11-29) — Rex's week sheet: "&" and "and" split only between whole dishes; a breakfast saves its boxes (D3, `v31-standard.163`)
HOUSE walkthrough fix plan §11 row D3, with its review fold §11.1 (Jason, 2026-11-29: "add to plan, review proposed action,
implement"). No menu data changes.
- **The split** (`doorRexAlignLine` `opts.dish`, `standsAsDish` in `doorPlanRexWeek`): "A & B" / "A and B" splits when each
  part is a dish on DOOR's line (D2) or one DOOR knows whole elsewhere (a recipe, a piece of any line of DOOR's week, as
  `doorRexSameDish` reads it; a single word must be that dish exactly). So "Tuna Salad Sandwich & Seasonal Soup" is two
  dishes even on a line without the soup, and Sweet and Sour Pork, Salt and Pepper Tofu, Rice and Peas, Peas & Carrots,
  Mac & Cheese and Cereal and milk stay one (D2's `opts.whole` and the Rice and Peas rule first).
- **A breakfast saves its dishes as boxes** (`doorRexBuildMeal`): the main box holds the main only, each side its own box,
  plus the plate box (A3a) and the vegan line's versions (W3b). Nov 29's editor read Wk2 TUE breakfast whole into its main
  box ("Scrambled eggs & sausage & fruit & yoghurt & roll"), so a gluten-free plate edit asked "Keep the meal's warnings?"
  about the other dishes. A breakfast box links only a recipe of the same words (Ham is not Glazed Ham with Pineapple).
- **Boxes:** a typed box holding more dishes than its piece is never kept (a linked one keeps its link); a side goes in
  its kind's box, else the next free one; past three sides the last box lists the rest (they were dropped).
- **Gate:** `tests/rex_split_whole_dishes_d3_gate.mjs` (4, red 2/4 on `main` `20f731d`; 3 and 4 lock the whole names and
  every published meal's recipe links when its own words are re-read). Re-pinned with a dated note:
  `rex_week_moves_d1_gate` 2 (a moved breakfast's boxes name its dishes; they were none).

## Recent (2026-11-29) — Rex's week sheet: only wording is the same dish (D2, `v31-standard.162`)
HOUSE walkthrough fix plan §11 row D2, with its review fold §11.1 (Jason, 2026-11-29: "yes add to plan, review proposed
action, implement"). No menu data changes.
- **Same dish** (`doorRexSameDish`): accents don't count (`doorRexTokens` strips them: Sauteed = Sautéed); two words of
  one name that are one word of the other are that word (`doorRexGlue`: Corn Bread = Cornbread); "mix" adds nothing to a
  name that already says its kind (Tuna Salad Sandwich = Tuna Salad Sandwich Mix); on the vegan line "vegan" says
  nothing new (side `'veg'`, `doorRexAlignLine(..., { vegan: true })`: Corn Bread = Vegan Cornbread).
- **"A and B" / "A & B" is "A, B"** (`doorRexAlignLine`) when each part is a dish DOOR's line already has, so "Fruit and
  chips" matches "Chips, Fruit"; a dish named with "and" stays one piece.
- **Two cooking words are two dishes** (`REX_COOK_WORDS`, `doorRexCookWords`, in `doorRexSameDish` and
  `doorRexRecipeFor`'s `same`): Sauteed Cabbage never takes Braised Cabbage's recipe or its Sulphites; it stays a
  labelled suggestion.
- **No Keep DOOR's default:** a meal with a real difference still starts on Every cycle; a wording-only meal is `same`.
- **On Rex's real Wk2 sheet:** Sun, Wed and Fri lunch now raise no question and keep DOOR's words and links. Tue lunch's
  main and soup match; it still asks because the sheet does not name Chips or Fruit Cup (a real difference, left for
  Jason). Sun and Mon vegan breakfast still ask: ruling 3 (2026-10-29) keeps a vegan breakfast sausage apart from the
  patty. Week 1, Week 4 and the D1 group plan as before.
- **Gate:** `tests/rex_wording_same_d2_gate.mjs` (4, red 3/4 on `main` `7c31ceb`; 4 locks a dish named with "and").
- **Independent review (SHIP WITH FIXES), folded 2026-11-29:** on the vegan line only the word "vegan" is dropped,
  before REX_SYN (so "Rice" is not "Vegetable Rice"); "mix" is wording only on a name of two words or more (Cake is not
  Cake Mix); "Rice and Peas" (kidney beans) and any name that is a recipe or a dish on any line of DOOR's week
  (`opts.whole`) never split; steamed-veg drift still applies without a question (locked). Gate checks 5a–5d (5a–5c red
  on `3bc59fd`).

## Recent (2026-11-29) — Rex's week sheet: meals that moved within the week travel whole (D1, `v31-standard.161`)
HOUSE walkthrough fix plan §11 row D1, with its review fold §11.1 (Jason, 2026-11-29: "yes add to plan, review proposed
action, implement"). On Nov 29 Rex's Week 2 sheet rotated the Tue, Wed and Thu breakfasts; the review asked about each on
its own, every answer on Every cycle, and moved only the words, so each gluten-free plate stayed behind (Thursday's
frittata day kept "GF roll, scrambled eggs, pork sausage") until moved by hand. No menu data changes.
- **Groups** (`doorPlanRexWeek`): a move is a meal whose new main is the old main of exactly one other day in the same
  period (breakfast included), each move unique; a main that repeats in the week, on the sheet or in DOOR, is never a move.
  Moves that close into a cycle are one group (`plan.group {key, members, rexSig}`; a pair keeps `swapWith`). Each member
  is planned again against the day its meal came from (`moveFrom`, `doorNow`), so nothing else reads as changed.
- **One item, one answer** (`doorRexGroupHTML`): DOOR now → Rex's sheet per day, "from Thursday, with its Gluten free";
  Every cycle / This week only (lunch and dinner only, as before) / Keep DOOR's. Breakfast says its changes are every
  cycle. Remembered as one (`concRexWeekAnswers` key `2-TUESDAY+WEDNESDAY+THURSDAY-breakfast`; `doorMergeRexAnswers` reads
  it; an older build drops it and asks again); an older answer on one member asks again.
- **The whole dish travels** (`doorRexMovedMeal`, `doorRexBuildDay`): Save writes the source day's `doorMealCopy` with
  Rex's words and the built ticks over it (`doorWriteMealCopy`), so `gfAlt`, `softAlt`, `_altMeals`, `_altMealsNone`, the
  kitchen plates and the halal and no-pork lines move with their main; a lunch or dinner group's "This week only" swap
  carries it as `_meal` (`.50`). Every source is copied before any meal is written.
- **A changed main with no group** (`plan.plateCheck`, `doorRexPlateCheckHTML`, breakfast too): the meal's kitchen plates
  (`REX_PLATE_FIELDS`: gluten-free, soft and the six kitchen plates; never the halal or no-pork lines) with Keep / Clear.
  A plate whose words name a meat the new main does not (`doorRexMeats`: a plain sausage is pork) starts on Clear, in red.
  Each says what its residents get once cleared, in the plating sheet's words (`doorRexPlateFallback`, from
  `DOOR_KITCHEN_ALT_NOT_MADE`). It replaces the editable alternatives box; a cleared plate is named after Save on the Menu
  page (S8's lines). `doorRexBuildMeal` writes answered plates for breakfast too.
- **Gates:** `tests/rex_week_moves_d1_gate.mjs` (7, red 6/7 on `main` `6990d24`; 3 locks a repeat) and browser
  `tests/browser/rex_week_moves_d1.mjs` (26 at 1280 and 390 px, in CI; stops before its first check on `main`). Frozen made-up
  sheet `tests/fixtures/rex_week/Week 2 made-up D1 rotation.rows.json` against DOOR's Wk2 before the import
  (`door_wk2_before_2026-11-29.json`, `menu_current.json` at `dd5a1b4^`); Rex's real file comes later as a receipt. Week 1
  and Week 4 plan exactly as before (frozen from `main`). Re-pinned with a dated note: `import_review_kept_u4_gate` U4-4
  (built from `doorRexBuildDay`); `tests/helpers/rex_week_box.mjs` exports `doorRexMeats`.
- **Rex's real Week 2 sheet** (`tests/fixtures/rex_week/Week 2 - Menu Nov 29- Dec 05.xlsx` and its `.rows.json`, read with
  SheetJS `header:1, defval:''` as the app reads it): gate check 7 runs it against the same DOOR Wk2. The three breakfasts
  are the only group, each plate moves, Thursday keeps no pork plate, and Wednesday's vegan cereal keeps its oat milk.
  The made-up sheet stays for the repeat, a changed main with no group, and the remembered group.
- **Re-pinned (dated):** `tue_vegan_oat_milk_gate` (red on `main` since the Nov 29 publish) reads the day that serves
  the cereal breakfast (Wk2: Wednesday), not Tuesday by name. TO-2 and TO-6 keep publication 43's record on the weeks
  still on Tuesday, and TO-7 checks that Wk2's cereal moved whole with its gluten-free plate.
- **Independent review (SHIP WITH FIXES), folded 2026-11-29:**
  - P2: a cleared soft plate now says what the sheet prints: "[Supervisor: specify alternative meal]" (on a pork meal,
    the halal plate), and "no soft plate needed" is the way to the regular plate, noted soft.
  - P3: Keep leaves a plate as stored (it rewrote `_altMeals` as one soft entry with no flags); Clear on the soft plate
    keeps the plain entries.
  - P3: a moved meal Rex also changed (`edited`) shows its questions inside the group, with no answer of its own.
  - P3: the anaphylactic plate never starts on Clear; a meat it names is shown in amber.
  - P3: the plate question says a one-week swap leaves the plates as they are.
  - Gate checks 8–12, red 5/5 on `91b9820` (gate 12 checks).
- **Found by CI on #309:** browser `phones_tablets_s7` (320 px: the end of the meal under the footer) is red on `main`
  too, since the Nov 29 publish gave Wk2's breakfasts a kept original. Their footer then shows the first-version menu
  beside Save and wraps to 117 px, against 112 of room. On a phone the meal's bottom room now follows the footer height
  (`doorWatchFooterRoom`, from `doorRefreshSaveBar`, a ResizeObserver); the check is unchanged and passes 22/22.

## Recent (2026-11-29) — C1 / C4 independent review (SHIP WITH FIXES), folded (DOOR #308)
- **P2-1:** the Needs Review tag list no longer answers on its own (a key press or a mis-pick on a closed list did):
  **Use this tag** answers, and "+ another tag" has its **Add**. A tag the change already has answers nothing ("already
  on this change. Pick what the words mean"; `nrTagAlreadyThere`).
- **P2-2:** Undo puts back the room's learned entry as it was before the answer (kept with the answer in `concNRApplied`
  as `learnedBefore`), sends `learned_nr.json` and logs "Import answer undone"; "+ another tag" undoes quietly
  (`nrUndoReview(room, { quiet })`) and answers again with `nrDoneReview(room, { learnedBefore, logOnly })`, so the
  learned file is written and sent once and only the new tag is logged.
- **P2-3:** a Menu Config card reads "soft plate set" when the soft plate is in the alternatives list (`_altMeals` type
  soft), and shows no soft badge on a meal marked none needed (`doorSoftBadgeState`; 26 meals read "not named" before).
- **P3:** labels for the routing-invalid, meal-unavailable and plating-unavailable skips (else "this computer didn't send
  it"); a viewing key or another site says it once; the menu-changed advisory reads "Sent, confirmation pending";
  a second import the same day starts its rooms fresh; "+ another tag" with no change queued says so and writes
  nothing; a per-word Not applicable stays when a tag is added.
- **Gates:** `c1_daily_update_words_gate` 12 (3b–3d new), browser `c1_daily_update` 21 (ArrowDown answers nothing; +
  another tag then Undo leaves the learned entry as before), `c4_status_shape_gate` (the advisory's old words).

## Recent (2026-11-29) — one status shape for sending (C4, `v31-standard.160`)
HOUSE walkthrough fix plan §5 C4 (Jason, 2026-11-29: approved). A change reads **Saved on this computer** until it
reaches the kitchen, then **In the kitchen hh:mm**, or **Not sent: why** (and, when it is still owed, "Saved on this
computer."); a commit not yet seen reads **Sent, confirmation pending (hh:mm)**. DOOR keeps its own verbs (Save, Send to
kitchen, Generate).
- **One owner:** `doorStatusWords(state, { what, why, at, kept, next })` with its words in `doorStatusTable()` (a
  function, so a line written while the page loads never meets it unset), inside the publish-validation core. Every
  send status line reads it: the sync bar after a send, a skip, a failure or offline; the Save footer (B1); side sends
  (`sidePublish`, `notePublishSkipped`); the publish status line (`_doPublishToGitHub`, the write guards); the delivery
  line (`doorDeliveryRender`: "In the kitchen hh:mm", EXPO accepted); Generate without a key; the menu Save message;
  the rules page's unsent changes. A blocked publish now reads "Not sent: a data check needs attention" (it said the
  kitchen update was pending, though nothing went). The old forms ("Not sent to the kitchen —", "Committed — kitchen
  delivery pending", "Available to the kitchen", "Saved on this computer only") are gone.
- **Gate:** `tests/c4_status_shape_gate.mjs` (5, red 5/5 on `main` `fd2472f`): the shapes, no old form left, no status
  phrase written outside the owner, the places that read it. Gates that run a send path in a narrow sandbox load the
  owner through `tests/helpers/status_words_src.mjs`. Re-pinned with dated notes: `door-smoke` (the publish flow, the
  publishAndSync and atomic harnesses, the plain-language list), `menu_save_message_gate`, and the sandboxes of
  `delivery_strip_b1_gate`, `kitchen_reader_gate`, `make_permanent_whole_dish_gate`, `slot_swap_whole_meal_gate`.

## Recent (2026-11-29) — the daily update answers on a pick; the import says what comes next (C1, `v31-standard.159`)
HOUSE walkthrough fix plan §5 C1 (friction log 95–97, 5, 35).
- **Needs Review answers on a pick** (`nrQuickAnswer`, `nrPickTag`): "It means:" a tag answers the item at once, and
  so do **Keep as a service note** and **Not applicable** (it took Known tag, a tag, + Add and Done). An answered item
  says **Undo** and offers "+ another tag" (`nrAddAnother`: the answer is put back and given again with both, so one
  Undo takes both off). Through `nrDoneReview`, so A0 holds: the answer lands on the queued change, never the old
  resident's record. Words read one by one ("Which did intake mean?") keep the Add / Done path. The unread list stays
  until Generate clears it, so the last answer keeps its Undo and its words; counts read `doorNrUnansweredCount`.
- **The import:** "You'll answer these on the next screen before the sheets are made" (it said "won't block you");
  one continue button, "Add to the queue, then answer N words →" (the count chip beside it is gone); a room listed
  twice in the same words is one row, not a question (`importRowWords`, `importDuplicateGroups`); a queued intake whose
  meal list says anaphylactic reads "Anaphylactic? Generate asks" in red on Review, never "Auto".
- **Menu Config:** a card names three or fewer allergens (more are counted); the soft badge reads "soft plate set" or
  "soft plate not named". The Active swaps banner shows Revert first, Make Permanent no longer the loud one.
- **Gates:** `tests/c1_daily_update_words_gate.mjs` (9, red 9/9 on `main` `fd2472f`) and browser
  `tests/browser/c1_daily_update.mjs` (13 at 1280 and 390 px, in CI; stops at boot on `main`).

## Recent (2026-11-29) — B1–B4 independent review (SHIP WITH FIXES), folded (DOOR #307)
- **P1-1:** a Save whose change A10 held (the publish merge kept the kitchen copy, the commit still landed) read "In the
  kitchen". The publish result now carries the held days (`_heldDays` from `inputs.overlayMerge.held`), and the footer reads
  "Held: another computer changed this meal — choose on the Menu page" in red when the open meal's day is held there or in
  `doorLoadHeldDays()` (`doorFooterMealHeld`).
- **P2-1:** the footer resolved on whichever send finished next. Each `publishAndSync` takes a number before it queues
  (`_doorSendSeq`); `doorSetSaveStatus` records the Save's own (`awaitSeq`) and the meal; an earlier send is ignored. A
  failed last send no longer makes the next Save read "this computer only" (it tries again, so it reads Sending).
- **P3:** Try again only where sending again can work, Reload for an out-of-date page, no button for a viewing key or
  another site; offline words only with a sending key, and a more specific recorded reason stays; committed but unconfirmed
  (degraded, advisory, receipt pending) reads "Sent, confirmation pending"; Just on, special meals, the first version and
  Undo the last save show Sending and resolve; Undo the last save names unsaved edits as lost and is renamed (it undoes
  the newest save, whoever made it; the question names who); the side panel follows the header as the page scrolls; sends
  in flight are counted (`_doorSendsActive`), so an offline Save never clears another send's flag. A one-date change undone
  from Undo Last already sends through `saveMealSwaps` (a publish dependency), routing included.
- **Gates:** `delivery_strip_b1_gate` B1-5 and B1-6 grow (seq, held, fixes, pending, the offline key rule); browser
  `delivery_strip_b1` 21 (two Saves in flight, a held Save); browser `undo_last_save_b3` (unsaved edits named).

## Recent (2026-11-29) — the anaphylactic question offers Name their meal now; the soft question counts soft residents (B4, `v31-standard.158`)
HOUSE walkthrough fix plan §4 B4 (friction log 26, 28).
- **Name their meal now** (`doorAnaphSaveQuestion`, `doorGoNameAnaphMeal`): when a Save puts residents on the
  Anaphylactic Alternative and the anaphylactic plate box is empty, the red question says the sheet stays a DRAFT until
  their meal is named and offers **Name their meal now** (resolves `'alt'`): nothing is saved, the anaphylactic plate box
  opens and takes the cursor, and the footer says to name it and press Save. Once named, the question asks without it.
  **Go back** stays the focused default; **I understand, save** is unchanged.
- **The soft question** (`doorSoftResidentCount`): with soft residents on the list it reads "No soft plate for 2
  residents?", says how many eat soft, and **Go back and add one** is the main, focused button (Escape goes back);
  **Save with "none required"** stays. `doorAsk` gains `cancelPrimary`. With no resident list it asks as before.
- **Gate:** browser `tests/browser/save_asks_b4.mjs` (15 at 1280 and 390 px, in CI), red 8/15 on `main` `8f0e68f`.
  Re-pinned with dated notes: browser `save_questions_s5c` (the soft question's count title).

## Recent (2026-11-29) — Undo the last save; ↩ Undo Last asks in DOOR's dialog (B3, `v31-standard.157`)
HOUSE walkthrough fix plan §4 B3 (friction log 36, 37).
- **Undo the last save** (`undoLastSave`, `doorLastSaveFor`; footer `#mc-menu-undo-save-btn`): puts back the meal as it was
  before its last save, from the change log's `before` copy, not as it was before its first change (Put back the original
  lost Mat's changes too). Shown when the newest change to the meal kept a copy; refuses, saying why, when the meal has
  changed since (`afterSig`, as ↩ Undo Last does) or no copy is kept (DOOR keeps copies for the newest 10). The entry is
  taken out of the log once undone and an `undo` entry is written; the meal stays open.
- **The first version** moves under the footer's ⋯ menu (`#mc-menu-more`): **Put back the first version** (`revertMenuEdit`,
  question "Put back the first version?").
- **↩ Undo Last** (`revertLastChange`) uses DOOR's dialog for every answer (no browser alert), and a one-date change is undone
  there with **Undo it** (`revertSwapFromBanner`, the Active Swaps Revert).
- **Gate:** browser `tests/browser/undo_last_save_b3.mjs` (16 at 1280 and 390 px, in CI); on `main` `8f0e68f` it stops at the
  first check (no Undo the last save). Re-pinned with dated notes: `restore_original_gate` (the question and the button's
  condition), `save_in_view_s5a_gate` (the footer buttons), `daily_entry_ask_gate` (five doorAsk answers), browser
  `just_on_date_s6a` (Undo it, not a pointer to Revert).

## Recent (2026-11-29) — what DOOR draws at load is drawn again after the kitchen's menu arrives (B2, `v31-standard.156`)
HOUSE walkthrough fix plan §4 B2 (friction log 1, 2). `MEAL_DATA` is worked out at load from this computer's copy of the
menu, before the boot sync brings the kitchen's, so a fresh computer showed an older lunch in the sidebar and today's
routing panel until a reload, and Menu Config showed a red "built-in fallback… Import the current menu workbook" banner
after the real menu had arrived.
- **After the boot menu sync** (`_doorBootMenuSync.then(doorRefreshAfterBootSync)`): today's meals are worked out again in
  place (`doorRefreshTodayMeal`: `MEAL` is the same object), today's sections (`doorRefreshBaseSections`), the sidebar Today
  lunch and dinner (`doorRenderSidebarMeal`, drawn at load too), today's meal panel, Menu Config when it shows and no meal is
  open (else just its source banner), and the plating preview when it shows. A boot that never reaches the sync stops
  waiting after 12 s.
- **The menu-source banner** waits quietly ("Getting the kitchen's menu…") until the sync has been tried, and then says
  "DOOR couldn't get the kitchen's menu… Check this computer's connection and reload. If it stays, ask Jason before
  sending": it never tells a novice to import a workbook first. The publish stop for the fallback is unchanged.
- **Gate:** browser `tests/browser/boot_sync_redraw_b2.mjs` (13 at 1280 and 390 px, in CI), red 11/13 on `main` `8f0e68f`
  (the two first-paint checks lock what must not change).

## Recent (2026-11-29) — one delivery strip; Try again; an offline Save says so; the footer says how the send ended (B1, `v31-standard.155`)
HOUSE walkthrough fix plan §4 B1 (friction log 29, 30, 108).
- **The strip** (`#door-delivery-strip`, `doorDeliveryStripHTML`, `doorRenderDeliveryStrip`): the device banner in one line at
  the top of every screen but Enter Changes (which keeps the full banner and its connection card); drawn on each screen
  change (`showScreen`) and each send outcome (`updateDailyImportPrompt`); hidden when nothing is owed; "Sending to the
  kitchen…" while a send runs. Its Connect and Set name buttons go to Enter Changes first (`doorDeliveryStripFix`).
- **Try again, Connect only when not connected:** a connected computer whose last send failed (or was skipped before its
  key was saved) is offered **Try again** (`doorRetrySend`: drain the outbox, else send), never Connect
  (`doorDeviceCapability`); the banner tail says Try again, not "Generate again".
- **One Save reads as one Save:** a Save sends its overlay and its meal moments apart; each owed request stays its own
  entry (the publisher acknowledges entries one by one), and what staff are told counts Saves
  (`doorOutboxSaveCount`, entries within `DOOR_OUTBOX_SAVE_GAP_MS` of the first of a run; `unpublished.saves`).
- **Offline** (`doorIsOffline`, `DOOR_OFFLINE_COPY`, skip reason `offline`): nothing is tried, the save is owed, and the
  bar, footer and strip say "Offline: it will send when the connection is back." Back online, the outbox drains by itself
  (`online` listener).
- **The Save footer resolves** (`doorResolveSaveStatus`, from every end of `publishAndSync`): "Sending to the kitchen…"
  becomes "In the kitchen hh:mm" or "Not sent: <why>" with **Try again**.
- **Gates:** `tests/delivery_strip_b1_gate.mjs` (7, red 7/7 on `main` `8f0e68f`) and browser
  `tests/browser/delivery_strip_b1.mjs` (17 at 1280 and 390 px, in CI; stops at boot on `main`). Re-pinned with a dated
  note: `save_in_view_s5a_gate` (an offline Save reads amber).
- **Found by the full browser run:** the strip is not sticky (a sticky strip covered Menu Config's sticky top bar, More and
  Send), and the wide-screen meal panel starts at the header's bottom edge, not its height (`doorPlaceMealPanel`), so the
  strip above it never puts the panel over the header; `wide_screen_scale_gate` WS-5 re-pinned (dated).

## Recent (2026-11-29) — a special meal is made in Edit Menu's "Just on <date>" (A8, `v31-standard.154`)
HOUSE walkthrough fix plan §3 A8 (W5; log 39). The Special Meal editor was a second meal editor with its own boxes, a
14-allergen grid and no plate questions, so a celebration meal lost flags the regular editor keeps.
- **Another date** (`#mc-when-date`, `doorJustOnPickDate`): beside Every week / Just on, any lunch or dinner date from
  today. A date belongs to its own rotation slot (`doorSlotOfDate`, `doorIsoNoon`): Dec 25 2026 is Wk1 FRI, and picking
  it from another meal opens that slot (unsaved changes asked about first). `doorJustOnTarget` uses the picked date
  (`_doorJustOnDate`), refusing one that is not the open slot or has passed; A7's lead panel and next turn still apply.
  Breakfast offers no other date.
- **Event name** (`#mc-event-name`, `doorSetEventName`, `_doorEventName`), in date mode: with one, `doorSaveJustOn`
  writes `special_meals.json` (`eventName` in its own field; `specialName` stays the meal line, so EXPO's `_datedMealFor`
  keeps the meal's parts through `_meal`) and takes the date off the removal list; without one, `meal_swaps.json` as a
  one-date change (`_oneDate`), as before. Both carry the full `_flagsRaw`; `allergens` now lists every flag that is on
  (it was the 14-box list).
- **Removed:** the Special Meal panel and More's Special meal item, `openSpecialMealPanel`, `saveSpecialMeal` (with
  DISPLACE: Swap two meals moves a meal), the `smSlot*` editor, `buildSm*`, `smMealFlagsRaw`, `doorMealFlagsOf`,
  `SM_SLOT_STATE`, their allowlist entries and the phone rule's `.mc-special-noauto` exception. **Kept:** the readers
  (`loadSpecialMeals`, `doorDatedMealFor`, the plating sheet), the Upcoming Special Meals banner (remove, clear expired),
  `REMOVED_SPECIAL_KEYS`, `SM_ALLERGENS` (the swap banner and Rex's import read it).
- The draft signature leaves out the date picker and the event name box; an event name counts as a change only in date
  mode, so picking a date is not an unsaved change, and an event name alone can be saved.
- **Independent review (SHIP WITH FIXES), folded:** P2-1, dishes written in Every week mode and then a date on another
  slot picked asked "Save menu changes?", and Save wrote them to the old slot every week; now the dish boxes are carried
  to the picked date (`doorJustOnPickDate`, `_doorCarriedFrom`, a line says so) and the old slot is untouched. P2-2, an
  event name typed and then another slot's date picked wrote a special meal for the old date; the name now goes with the
  pick and is left out of that dirty check. P2-3, Undo Last on a special meal records the removal
  (`REMOVED_SPECIAL_KEYS`) and sends, as Remove does, so the next sync cannot bring it back. P3: the banner and the change
  log name the event (escaped); a special meal from Edit Menu is not "allergens unverified" and shows no "(overwrite)"; a
  refused, past or cleared date clears the pick and says why; `doorRankedRecipeMatches` (no caller) removed.
- **Gate:** browser `tests/browser/a8_special_meal_just_on.mjs` (25, in CI; the fold's 9 checks red on the pre-fold
  build `ec2a42b`), red on `main` `64fd66d`: Dec 25 opens Wk1
  FRI; with an event name the entry is written whole and read by EXPO's real `_datedMealFor` when the EXPO repo is beside
  DOOR (a copy otherwise); without one it is a one-date change; More has no Special meal; an older special entry still
  plates and is listed; a past date and breakfast; the every-week meal unchanged; the review cases. Re-pinned with dated notes (checks of the removed editor retired,
  moved to `doorSaveJustOn` where the behaviour lives): `door-smoke`, `just_on_date_s6a`, `label_unchecked`,
  `legacy_slot_marker`, `menu_field_freetext`, `menu_page_s6c` (and browser), `other_plates_s8`, `phone_hidden_panels`,
  `recipe_binding_v7` and `recipe_search_s1` (and `doorRankedRecipeMatches` removed), `recipe_changed_badge`, `site_guard_g1` (and browser), `slot_editor_live_commit`,
  `slot_swap_whole_meal`, `special_meal_flags`, `swap_revert_reaches`, `w3c_edit_menu_import`, `w3e_slot_commit_ticks`,
  `yoghurt_swap`.
- **Found in CI and fixed:** a removal (Undo Last, the banner's remove) is stamped at least 1 ms after the entry it removes (`doorRemovalTimeAfter`), so a computer clock that steps back or runs slow can't leave the special to come back at the next sync. Gate check 8b.

## Recent (2026-11-29) — "Just on <date>" checks EXPO's lead time (A7 DOOR half, `v31-standard.153`)
HOUSE walkthrough fix plan §3 A7, W4. HUB's reader (conc-kitchen-hub #83) and EXPO's producer (conc-kitchen-expo #696,
`RECIPE_LEADS` and the Publish hold) come first. Within F1: DOOR warns and offers a date; how a dish is cooked stays EXPO's.
- **The read** (`doorLoadHubLeads`): at Just on, EXPO's last published board (`hub_schedule.json` on HUB Pages,
  anonymous, `doorDeliveryRead`, at most every 10 minutes): `RECIPE_LEADS { v: 1, leads: { recipeId: days } }`.
  - A board without it reads "no cook times yet".
  - A `v` other than 1 is refused out loud.
  - An unreadable board says so.

  In each of these cases the line is "EXPO plans it; if it is cooked ahead it may be too late", with no question asked.
- **The check** (`doorLeadCheck`, pure): each box's dish (main, vegan, halal, sides, extras) by its `recipeId` only (a
  wrong match is worse than none). A lead must be a whole number from 0 to 14. The first step is the date less the lead;
  before today is late.
- **The panel** (`doorLeadPanelHTML`, under the date choice) names the board's date and each dish:
  - late: "starts 5 days ahead, on Fri, Nov 27, which has passed", with **Use the next turn (Wed, Dec 30)** (`doorJustOnNextTurn`,
    `_doorJustOnLater`, 28 days on) and "or Save anyway: EXPO will hold it until it is planned";
  - in time: "in time";
  - no lead: the generic line.
- **Save asks once** when a dish is late (`doorSaveJustOn`, now async): Save anyway / Use the next turn / Go back.
- **Only what the change brings is checked:** a dish already in the every-week meal (by recipeId or words) is the
  rotation chain, already started, and EXPO holds nothing for it (independent review P2-1). With nothing new the panel
  says so. Save waits for a board still loading, and stops if another meal opened meanwhile (P2-2). Line versions and the
  no-pork main are read; the Event Name is not a dish; the panel follows the boxes.
- **Gate:** browser `tests/browser/a7_just_on_lead.mjs` (19, in CI), the walkthrough case (Butter Chicken Just on Wed Dec 2,
  today Sat Nov 28, lead 5), and the review cases. Red on `main` (the functions are new). Coverage is about half the linked dishes until more
  slots carry a `recipeId` (B7a).

## Recent (2026-11-29) — the copied floor comes off an answered plate (A3b, `v31-standard.152`)
HOUSE walkthrough fix plan §3 A3b, ruling W1. The vegan and halal plates have always carried a floor copied from the
regular meal's ticks (#63), so a vegan plate with egg-free dishes read EGGS from the chicken breading.
- **Answered, strictly** (`doorPlateAnswered(dayData, period, line)`). All of these must hold:
  - the meal has dish boxes and the plate box (A3a) holds nothing;
  - every dish the plate gets (`doorLinePieces`, line versions and extras included) is linked to exactly one recipe on
    today's list whose label is checked, or typed and marked `declared` (A4's "Yes, that is all"), with no label mark;
  - each box is one dish by its words;
  - every dish the line words name is a box's whole shown words.

  Never answered: from the built-in list, or on a swap or special meal.
- **Only what a regular dish plainly owns comes off** (`doorAnsweredPlateFloor`): an allergen a regular box names by its
  recipe or words (`doorSortBoxNames`) and no box holds beyond that. Kept:
  - the meal marks (Spicy, Processed Meat);
  - **on the vegan plate, Egg and Mustard**: they route No Egg / Mustard residents (`_vegAltSafe`), and a shared bun or
    sauce is often modelled on the regular dish only, so routing does not move until Jason rules;
  - a part the plates may share, read from its recipe detail (`DOOR_SHARED_PART_RE`: "Gluten (Bun)");
  - anything a box holds beyond what it names (the tortilla's Gluten);
  - what the plate's own dishes name or carry ("Vegetarian Tacos" names Gluten).

  The halal plate now reads its own side versions and extras (`getVegAltSlotAllergenStr(…, 'halal')`; it read the vegan
  ones). It never reads pork.
- **On today's menu** (frozen CODEX feed of the adobo split edition): five vegan plates are answered, and nothing printed
  changes yet. More plates answer, and drop what is not theirs, as A4's sort is done and dishes are declared.
- **Independent review (FIX FIRST), folded:**
  - P1-1: a box naming two dishes ("Vegan Burger & Chipotle Sauce") counted as answered.
  - P1-2: shared parts and the routing families (see Kept).
  - P1-3: the halal plate read the vegan versions and extras.
  - P2-1: Processed Meat is a meal mark.
  - P2-2: the gate.
  - P3: the built-in list; guards.
- **Gate:** browser `tests/browser/a3b_answered_plate_floor.mjs` (20, in CI). It covers made-up meals for each rule and a
  census on the published menu with the frozen feed: no gain, no flip, no move, and no Egg, Mustard, Spicy or Processed
  Meat lost. It is red on six mutants of the rules. Re-pinned with dated notes: browser `library_recipe_lookup_boundary`
  and `plain_plate_options` (set A3b and the halal reading aside; on today's menu the halal reading moves only the order of
  Wk4 SUN lunch's halal CONTAINS, its tzatziki Dairy now from its dish).

## Recent (2026-11-29) — Sort the allergens, once (A4 screen, `v31-standard.151`)
HOUSE walkthrough fix plan §3 A4, ruling W1. Until A3a the main box held the whole meal ticks, so a regular-plate box can
hold an allergen its own recipe or words do not name. Menu Config lists each one (`#mc-sort-allergens`, `doorSortList`,
`doorSortMeal`; what a box names is `doorSortBoxNames`: its words as DOOR reads a dish name, and its checked CODEX recipe),
lunches and dinners only (breakfasts have no dish boxes). Meal marks are never asked about (Spicy is one, Jason 2026-11-29).
- **Already on its dish** (the dish that names it holds it too): **Leave them on their dish** takes it off the main
  (`doorSortTidy`); nothing on the plate changes.
- **A dish names it:** **Move to <dish>** (`doorSortMove`), **Keep on <dish>** (`doorSortKeep`), or **Not on this plate**.
- **No dish names it:** one question per dish, "Are these Jerk Chicken's: …?" **Yes, they are its** (`doorSortKeepAll`,
  recorded as `_slots.<box>.confirmed`, additive), then "Is that everything it contains?" (**Yes, that is all** marks it
  `declared`; **Not sure** leaves it open, so A3b keeps the floor). A linked dish: **Keep them (CODEX to check)**. Or sort
  them one by one.
- **On the plate, no dish holds it:** **Move to <dish>** or **Not on this plate**.
- **Not on this plate** asks first, in red (`doorSortOff`); the allergen leaves the meal only when no other dish holds it.
- **Who:** Jason or a named lead (`doorRulesWhoHere`, as for the allergen rules); anyone else sees the list read-only with
  one line saying why. Each answer goes through one writer (`doorSortWrite`: the stored boxes, the meal ticks only when one
  comes off, the kept original, the change log, then a send). The list goes once it is empty.
- **On today's menu:** 205 to sort on 52 meals (22 already on their dish, 17 with a readable owner, 150 with none, 16 on
  the plate). The sorting itself is a lead's work in the app; this change moves no data.
- **Independent review (FIX FIRST), folded:** P1, Not on this plate on a tick another dish names (Wk3 TUE dinner: Gluten
  off the curry while Naan names it; 8 published meals) took it off the whole meal; now a dish that holds or names it takes
  it and the plate keeps it, and only with no such dish does the red "off the whole plate?" question come. P2: Is that
  everything is asked only when nothing else of that dish waits, naming every allergen it holds. P3: a dish said not to
  have it (A2 `notIn`) is never its owner by its words; the lead is checked before any question.
- **Gate:** browser `tests/browser/a4_sort_allergens.mjs` (10, in CI): the list follows the rule and names no meal mark;
  read-only without a lead; each answer on the published menu (the plates' allergens and seats stay, except Not on this
  plate); an Edit Menu save keeps an answer (`_buildSlotSnapshot` carries `confirmed`); a sorted meal opens unchanged.

## Recent (2026-11-29) — every dish owns its allergens (A3a, `v31-standard.150`)
HOUSE walkthrough fix plan §3 A3a, ruling W1; Jason, 2026-11-29: "Meal-level" (Spicy is a meal mark, like Carb-swap).
- **The meal line is worked out on Save** from the regular plate dish boxes, the words DOOR reads, the box **On the plate
  but no dish names it**, and the meal marks (Spicy, Carb-swap, Halal-certified meat, Processed Meat: `FLAG_DEFS`
  `mealLevel`). The old meal grid is now that box plus the marks (`renderEditFlagGrid(flags, plateFlags)`): it holds only
  what no dish names and never mirrors a dish tick (`updateSlotSummary` mirrors the marks only).
- **Stored** as an additive `_slots.plate: { flags }` entry, only when it holds something (`_buildSlotSnapshot`,
  `doorEditorPlateBoxFlags`). A meal saved before opens with the meal ticks no box holds (`doorPlateBoxFor`). EXPO
  (review and planner read fixed slot ids), HUB (`menuLineFlags` reads named boxes) and CODEX (`_cxDoorMenu` keeps only
  linked boxes) never read it; DOOR's generic slot loops need a name, which it has not.
- **The main stops holding the whole meal ticks** (the `.29` rule, three branches of `openMenuEdit`). The meal used to
  overwrite the box ticks on open, so a box drops an allergen the meal no longer carries (`doorMainKeepsMealTicks`).
- **Writers:** the editor (`doorWriteEditorMeal` via the snapshot), the label repair (same snapshot) and Rex's import
  (`doorRexBuildMeal`: the plate box from its flags, removed ticks off its boxes). Restore original and Make Permanent
  write a stored copy whole; the workbook import writes no slots (the editor opens it with every tick in the plate box).
- **The one-shot alt-flag sweep is retired** (`sweepAltFlagPollution`, `runAltFlagSweepOnce`, `concAltFlagSweepV1`): on a
  fresh computer it would take off a tick a vegan or halal box holds and no main box holds, plate box ticks included.
- `doorAllergenRemovals` stays the backstop: taking a tick out of the plate box asks, kept by default.
- **Independent review (SHIP WITH FIXES), folded:** P2-1, a stale meal mark on a box (Wk1 TUE dinner's main holds
  `halalCertifiedMeat`) reached the meal at Save with no question, so a box now drops a meal mark the meal does not carry
  too; P2-2, a saved plate box out of step with the meal (A10 merges ticks one by one, boxes whole) hid a meal tick, so the
  plate box opens with the saved box and every unheld meal tick. P3: the A10 clash banner names the box; a plate-only
  snapshot restores no dishes; the census covers breakfasts.
- **Gate:** browser `tests/browser/a3a_dish_owns_allergens.mjs` (11, in CI): on every published meal what Save would write
  loses no allergen and adds none but older ones (Wk2 SUN's Turkey from its halal box, the Saturday breakfasts' Carb-swap);
  a stale box mark stays off; a saved plate box out of step hides no tick; the plate box opens with exactly the unheld ticks; a plate tick round trip; a fresh computer loses
  no tick. Re-pinned with dated notes (the sweep is gone): `corn_recipe_alignment_gate`, `menu_overlay_newest_wins_gate`,
  `vegan_plate_dishes_gate`, `w1b_safe_side_ticks_gate`, `stale_flags_banner_retired_gate` 3–5, and browser
  `what_changes_s5b` (its expected meal keeps a removal by default, as Save does). No published data moves. Node suite
  1253 pass; browser gates 46/47 (`menu_flow_f6_delivery`, the known local timing flake).

## Recent (2026-11-29) — the five text-only halal plates name their dish (A5 data, publication 64, `v31-standard.149`)
HOUSE walkthrough fix plan §3 A5, data part (Jason, 2026-11-29: "follow leans"). The five halal plates that read "Allergens
not recorded" now hold a dish in the halal box, through Edit Menu's own Save and one publish (W6 method):
- **Linked:** Wk1 FRI dinner → CODEX's new Halal Chicken Adobo (the adobo split, conc-recipe-hub `2026-11-29-adobo-split`);
  Wk2 TUE dinner → Vindaloo Sauce; Wk4 SUN lunch → Chicken Souvlaki. Each keeps the halal line words as what it shows.
- **Typed:** Wk3 MON lunch → Pulled Chicken Sandwich, Gluten (salt, garlic, onion, pepper, smoked); Wk2 THU dinner →
  Halal beef sausages, Beef and Processed Meat, label not checked: it alone still reads not recorded, and allergic residents
  get "check label: Halal beef sausages".
- **Code:** a typed dish can carry C2's `labelUnchecked` mark (`doorSlotLabelState`, `_buildSlotSnapshot`, `doorPlateFacts`);
  Edit Menu shows the tag with **Label read** (`slotLabelRead`), which takes the mark off and keeps the ticks.
- Routing counts unchanged. The meal ticks gain the halal dish's meat (W1b), Wk2 THU gains Carb-swap.
- **Gates:** `tests/a5_halal_dishes_data_gate.mjs` (4, red 4/4 on `main` `b6e0a87`). Re-pinned with dated notes: browser
  `halal_plate_a5` (13; one not-recorded plate, Label read), `label_unchecked_gate` (one mark today), and browser
  `plain_plate_options` and `library_recipe_lookup_boundary` (the typed mark set aside for their identity checks). Receipt
  `docs/receipts/door_a5_halal_dishes_2026-11-29.md`. After merge: republish EXPO once.

## Recent (2026-11-28) — the halal plate is a dish (A5 code, `v31-standard.148`)
HOUSE walkthrough fix plan §3 A5 (log 12, 20, 33). On a pork night whose halal plate was named only in words (Wk2 TUE
dinner "Chicken Vindaloo") the halal box was empty and the plate printed no CONTAINS line; a new main asked nothing
about the halal dish; a chicken change with no halal dish made the sheet invent "Halal Butter Chicken".
- **Read in** (`doorReadInHalalMain`, before the line read-in and the draft baseline): the halal line's first dish goes
  into the halal main box when no box holds it; an exact recipe name links with its allergens, else a typed dish.
- **Always a line:** the vegan and halal plates print CONTAINS, or "Allergens not recorded: check before serving" in red
  (`doorSectionAllergenStr`, the sheet's `.ps-allergen-unknown`, a red XLSX cell). On today's data exactly the five
  text-only halal lines read it (Wk1 FRI dinner, Wk2 TUE and THU dinner, Wk3 MON lunch, Wk4 SUN lunch), until A5's data part.
- **No invented dish** (`getAltMeal` `halal_alt`): "[Halal dish not named: ask the supervisor before service]"; the
  brackets keep it out of the routing file's `_components`. No published meal hits it today, so routing is unchanged.
- **Save asks:** a new main asks once about the vegan and halal dishes it still lists (`doorOtherPlatesQuestion`: Keep
  them / Go back and change them), unless those boxes changed too; meat not halal-certified on a meal with no halal dish
  asks what halal residents get (`doorHalalUnnamedQuestion`, inside the halal dialog), every week or Just on.
- **Breakfast is unchanged:** it has no halal or vegan box yet, so it keeps "Halal <breakfast>" and today's line (a red
  line nobody can clear would train staff to ignore red). The plating context carries the period (`ctx._period`).
- **Independent review (FIX FIRST), folded:** P1, the read-in box became saved data on any later Save, so the halal plate
  then printed the main dish's allergens as its CONTAINS; P2, its meat (Beef from "Halal beef sausages") was added to the
  regular meal. A read-in box (`_readIn`) is never saved (`_buildSlotSnapshot`) and adds no meat (`_detectInSlot`) until
  someone edits it; a typed halal dish nobody answered reads "not recorded" (`doorPlateFacts`); a dish named halal is never
  read as pork (`doorEditorDetectMeat`); a respelled main asks nothing. Noted, not changed: a plate checked with no
  allergens cannot yet be told from one with no data; a resident on a "not recorded" plate gets no row note of its own.
- **Gate:** browser `tests/browser/halal_plate_a5.mjs` (11, in CI), red on `main` `040f288`. Re-pinned with dated notes:
  `save_dialog_styled_gate` (seven questions), browser `plain_plate_options` and `library_recipe_lookup_boundary` (the red
  line switched off for their identity checks), browser `save_questions_s5c` (its walk-through keeps the other plates).
  A read-in box also leaves the stored `_mainAlt` as it was and adds no meat to the draft summary.

## Recent (2026-11-28) — a different dish replaces the menu words (A6, `v31-standard.147`)
HOUSE walkthrough fix plan §3 A6 (log 16 to 18, 55). Picking Garlic Green Beans for a box that said Steamed Broccoli
linked the recipe but kept "Steamed Broccoli" as what the menu shows, so the menu, EXPO and HUB still said broccoli.
- **The pick** (`slotSelect`, `doorPickShownWords`): typed words are kept as the shown name only when they are the same dish
  (`doorDishesShareWord`, W3c). A different dish shows the recipe words, and the card says "Replaces “Steamed Broccoli” on
  the menu" with **Keep the old words** (`slotKeepOldWords`; the old words ride as `_replaced`, never saved). A linked slot
  re-pointed at another recipe drops its old shown words, as before. D4 then places the new words in the meal, the sides
  and the vegan line.
- **Bracketed notes** stay off the menu (`doorMenuWordsForRecipe`): "Potato Salad (for Honey BBQ Drums)" shows "Potato
  Salad", on a pick and on Enter.
- **The routing warning is an offer** (`_slotRouteWarnHTML`): "The menu shows “X”. Show it as “Y”?" (`slotShowRecipeWords`).
  EXPO plans a linked slot by its recipe, but a refused link falls back to the words, so the offer stays.
- **The search list** puts the recipes first and "Same dish, new name: show “…” on the menu" last.
- No published data moves: the six live slots whose shown words share no word with their recipe are the same dish in
  other words (Potato Hash for Home Fry Potatoes, Vegetarian Collard Stew for Vegan Gomen Be Siga…); they get the offer.
- **Gate:** browser `tests/browser/replace_words_a6.mjs` (7, in CI), red 4/7 on `main` `d6ae33f` (2 and 3 lock what must
  not change). Re-pinned with dated notes: `recipe_attach_s2_bind_ui_gate` (the offer escapes both words),
  `w3e_slot_commit_ticks_gate` (the rename row last, new words).

## Recent (2026-11-28) — two computers saving one menu day keep both changes (A10, `v31-standard.146`)
HOUSE walkthrough fix plan §3 A10 (live P1; friction log 107). Ana changed Wk1 SAT dinner's starch and saved; Ben, with
an older view, changed its main and saved. Menu days merged newest-edit-wins per day, so Ben's day replaced Ana's and
nobody was told.
- **The base** (`doorRecordDayBases`, called by `saveMenuBaseOverlay`): the first save of a day on a computer records the
  copy and stamp it started from in `concMenuDayBases` (localStorage only, never sent). It goes once the day is in step
  with the kitchen copy.
- **The merge** (`doorMergeMenuOverlayWithCloud(local, cloud, { bases })`, through `doorMergeOverlayWithKitchen` at boot,
  each sync and the publisher): a day both copies changed since the base is merged three ways (`doorMergeMenuDay3`,
  `doorMergeMeal3`, publish-validation core). A meal only one side changed takes that side. A meal both changed keeps
  both when they changed different boxes: ticks per tick, the allergen line from the merged ticks, the menu words, lines,
  sides and main items by placing this computer's box changes in the kitchen words (D4's `doorKeptLineWords`). The merge
  is stamped newest and sent; the person saving is told "Kept both changes to Wk1 Sat: yours and Ana's (10:42)".
- **The same box, or words that can't be placed:** the kitchen copy stays and this computer's change is held in
  `concMenuDayHeld`, not sent. A red banner on the Menu page (`#mc-two-computers-banner`, `renderHeldDaysBanner`) names
  who changed it and when, and each box both changed; **Keep mine** / **Keep Ana's** (`doorResolveHeldDay`) decide only
  what both changed, merged again against the copy this computer has now. No default.
- **Who:** `_meta.dayEditedBy` in `menu_overlay.json` (a kitchen file, not on Pages) names the newest edit of each day.
- The publisher merges with `keepBases: false`, so a publish that does not land finds the bases again.
- **Independent review (FIX FIRST), folded:** P1, the bases were never updated when this computer's own publish landed,
  so a second save of a day after a publish was held as a clash with itself, and a stale base could undo a tick another
  computer put back while saying "Kept both"; now the acknowledge step re-bases every day it sent
  (`doorRebaseAfterPublish`; a day this publish merged or held keeps its old base). P2: a day not yet in the overlay
  starts from the base menu day (`doorBaseMenuDay`); a merge the kitchen copy already holds is adopted as it is, with
  nothing said and no new stamp; a held change that cannot be kept (storage full) stops the merge out loud. P3: the
  buttons go through `_escJsAttrCall` and the allowlist; a week take-back drops the day's `dayEditedBy`. Noted, not
  changed: `preMergeOverlayWithCloud` has no caller in the app (gates stub it).
- **Gate:** `tests/two_computers_one_day_a10_gate.mjs` (12, two stand-in computers on one kitchen file), red 10/12 on
  `main` `aa06064` (5 and 12 lock what must not change); the fold's five cases red on the pre-fold build.

## Recent (2026-11-28) — the allergen-removal question names the dish that likely has it (A2, `v31-standard.145`)
HOUSE walkthrough fix plan §3 A2 (P1-1 interim; friction log 21, 32, 47, 48). A meal's allergens sat on its main dish,
so replacing or linking the main took off allergens a side still carried (Wk2 WED's Broccoli Brassicas, Wk3 MON's creamy
coleslaw Dairy), and the question offered only Keep or Take off, naming no dish.
- **The owner** (`doorRemovalOwners`): for each allergen Save would take off (`doorAllergenRemovals`), a dish still on
  the regular plate whose linked recipe lists it (`how: 'recipe'`) or whose words name it (DOOR's name readers via
  `doorRexPieceFlags`: "creamy" is Dairy, "slaw" and "broccoli" Brassicas). A typed owner is preferred.
- **The question** (`doorOwnerQuestion`, asked before the plain removal question): an owned allergen is never in the
  plain Take-off question. A typed owner takes the tick (**Move them**, the default), saved as `moved` so it does not
  count as answering what the dish contains (`doorTypedDishUnanswered`, S3). A linked owner keeps it on the meal and the
  question names the CODEX recipe (lists it, or does not and should be checked).
- **The way out** (independent review P1, FIX FIRST): a dish named as owner only by its words can be wrong ("Butternut
  Squash" reads as butter), so that question offers "“X” doesn't have it: take it off", which records `notIn` on the
  dish (saved in `_slots`); it is then never that allergen's owner by its words again (no loop). Words the menu reader
  itself reads on every meal (brassicas, a lead's added dish words: `doorApplyTextDetectedFlags`) own it outright, with
  no way out from here (it would come back), and the question says to change the dish.
- **Words:** "You linked “X” to its recipe" when the main is linked under the same words (was "changed from X to X").
- **The editor summary** (`updateSlotSummary`) draws the default answers: an allergen Save will ask about stays in the
  preview, routing and What changes, which says "Save will ask about Egg: kept unless you take it off then".
- **Gate:** `tests/removal_owner_a2_gate.mjs` (4, frozen Wk2 WED and Wk3 MON lunch, red 4/4 on `main` `deca215`).
  Re-pinned with dated notes: `save_dialog_styled_gate` (five questions), `w3e_slot_commit_ticks_gate` (`_removedAll`),
  browser `save_questions_s5c` (a dish whose words name Egg makes it the owner question). Real page (1280, 390): Brassicas
  moves to Broccoli; "doesn't have it" takes Dairy off Creamy Coleslaw and a second Save asks nothing.

## Recent (2026-11-28) — a dish typed over another drops the old dish's meat marks (A1, `v31-standard.144`)
HOUSE walkthrough fix plan §3 A1 (P1-2; friction log 23–25, 90). Wk3 MON lunch "Pulled Pork Sandwich" typed over as
"Suya Chicken Skewers" kept Pork twice: the main box carried every old tick (the S3 carry, `slotAutoSave`) and the meal
grid added every ticked box back at Save. So Pork never read as the old dish, Save asked nothing, and the meal stayed a
pork day (EXPO and HUB showed it unquestioned).
- **The box** (`doorDropOldMeatMarks`): another dish typed over the main drops the old dish's meat (Pork, Beef, Chicken,
  Turkey) unless the new words name it (`DOOR_EDITOR_MEAT_DETECT`, turkey
  bacon is not pork). Its allergens stay, for A2 to place.
- **The grid** (`doorClearGridMarks`): a mark no box carries any more is unticked, in `slotAutoSave` and the dropdown's
  new-dish row (`slotSaveManual`). Save's existing question (`doorTicksQuestion`) lists it, Take them off first.
- **Shared-word mains:** "Pulled Pork Sandwich" → "Pulled Chicken Sandwich" no longer reads as the same dish when the new
  main names a meat and not the one coming off, so its old meat comes off by default.
- **Words:** the Edit Menu dropdown says "New dish: “…”. You'll say what it contains next" (was "no allergen data").
- **Independent review (FIX FIRST), folded:** the first cut dropped marks on every box and on any new words, so a
  respelling of the vegan hot dog (Wk1 THU) or the halal turkey sausage (Wk2 SUN) lost Processed Meat with no question,
  and a new main lost Carb-swap by default. Now only the main box drops, only when the new words are another dish
  (`doorDishesShareWord`: no real word shared), and only the four meats (`DOOR_DROP_MEATS`), never Processed Meat or
  Carb-swap. The shared-word override never defaults off a meat the halal, no-pork or vegan box carries.
- **Gate:** `tests/typed_replacement_meat_a1_gate.mjs` (5, frozen Wk3 MON lunch, red 5/5 on `main` `d0bf522`). The new
  helpers are `typeof`-guarded where gates sandbox `slotAutoSave` without them.

## Recent (2026-11-28) — a Needs Review answer reaches the resident; an anaphylactic intake is offered the list (A0, `v31-standard.143`)
HOUSE walkthrough fix plan `conc-kitchen-house/docs/HOUSE_WALKTHROUGH_FIX_PLAN_2026-11-28.md` §3 A0 (status owner §0;
friction log 91–94). Jason, 2026-11-28: "go". Found with invented residents in the walkthrough deep dive: an import with a
new intake "Halal, Peanut allergy - ANAPHYLACTIC (epipen)" answered No Peanuts in Needs Review was saved as Halal only, and
an update's answered No Spicy was lost.
- **Where an answer lands** (`doorNrApplyAnswer`, `doorNrQueuedChange`): `nrDoneReview` wrote to `REGISTRY_MAP[room]`
  (`if (!r) return;` for an intake), then Generate applied the import's queued change over it
  (`doorRegistryQueueTransition` replaces the tags from `c.tags`). Now, with a change queued for the room, the answer goes
  only onto that change (its tags, `tagLabels`, the plate worked out again with `routeResident`, a note on `serviceNote`),
  never onto the record (for an intake into an occupied room it is the old resident's). With no queued change it goes onto
  the record, whose allergen, accommodation and routing lists and section now follow its tags (`doorNrSetRecordTags`).
  What was written is kept in `concNRApplied`, so Undo (`nrUndoReview`, which left writes in place before) puts it back.
  The import dialog's own answers also work out the plate again (`existing_q.route`). The bug was import-only: Enter
  Changes and the Intake Portal raise no Needs Review items.
- **The anaphylactic list** (`doorMarkAnaphCandidates`, `doorAnaphCandidatesToAsk`, `doorAskAnaphCandidates`): a queued
  change whose meal-list text says anaphylactic, allergic or EpiPen carries it (`c.anaphCandidate`). Generate asks once,
  before the other anaphylactic questions: "Put it on the list, for peanuts?" (**Put it on the list** sets `c.isAnaph`,
  which the intake and update read; **Not anaphylactic** is kept as `c.anaphAsked`; **Go back** stops Generate). With no
  allergen read it asks to go back and answer Needs Review first. Needs a look shows a red line until then. DOOR never adds
  a room by itself.
- **The parser** (`DOOR_ALLERGY_FOODS`, `DOOR_ANAPH_SIGNAL_RE`): "<food> allergy", "allergic to <food>", "anaphylactic to
  <food>" and "allergy to <food>" read for every family DOOR reads as a "No" restriction (seafood is fish and shellfish).
  "anaphylactic", "EpiPen", "severe" are signals, never foods: dropped once an allergen is read, else asked about (never
  "epipen / No epipen"). All 62 restriction texts in the repo (`door_state.json`, `learned_nr.json`) parse as before.
- **Receipt:** the 5 rooms with answered tags in `learned_nr.json` and the 3 "classified as" entries in `recent_log.json`
  all hold their answer on today's list, so no real resident lost one.
- **Independent review (FIX FIRST), folded:** P1, a reassign ignored "Put it on the list" (the reassign branch of
  `doorRegistryQueueTransition` now reads `c.isAnaph`) and dropped an answered note (P2-3, now applied). P2: EpiPen after a
  "No X," entry was still asked as a food (the signal reads an implied "No"); "severe" and "life-threatening" mark a row as
  possibly anaphylactic. P3: Undo takes off only the tags the answer added, keeping an edit made since; the plate is worked
  out with the anaphylactic state; an answer with nowhere to land (a reload empties the in-memory queue) says so; a plain
  "nut allergy" reads as peanuts and tree nuts; "oat/coconut/soy milk allergy" is not dairy. Noted, not changed: the record
  path is written in memory and saved at Generate, after Generate takes the kitchen's newer list (older behaviour).
- **Gate:** `tests/needs_review_reaches_a0_gate.mjs` (7, red 7/7 on `main` `1985fdb`). Re-pinned with dated notes:
  `ambiguous_token_confirm_gate` (loads the A0 helpers), `anaph_output_readiness_gate` (stubs the new question),
  `compliance_docs_c1_gate` 9 (the writer is `doorNrApplyAnswer`). Real page (invented residents, 1280 and 390 px): both
  answers survive Generate and 3725 lands on the list, no page errors.

## Recent (2026-11-25) — Wk2 FRI lunch's Vegetarian Chili carries Mushroom (menu data, publication 60)
Jason, 2026-11-25: "Yes, tick Mushroom". Vegetarian Chili is the Beef Chili pot's vegan batch, made with the house Vegan
Meat Replacement. CODEX's new Beef Chili record (conc-recipe-hub #418) lists Mushroom for the replacement's button
mushrooms, as every other CODEX dish made with it does. The typed vegan box had the card's six ticks but not Mushroom.
Written through `doorNoteMealChange` / `saveMenuBaseOverlay` / `appendChangeLog`, one publish (W6 method; a control run
rebuilt publication 59 exactly first). Only the vegan box's tick moves; routing counts, the meal ticks, the Beef Chili
box and the words are unchanged; no resident on the vegan plate has a mushroom restriction today. Gate
`tests/veg_chili_mushroom_gate.mjs` (3, red 2/3 on `main` `dfcfdcd`). Receipt
`docs/receipts/door_veg_chili_mushroom_2026-11-25.md`.

## Recent (2026-11-24) — the Pages deploy builds and deploys in two jobs, and tries the deploy twice (workflow only)
Jason, 2026-11-24: Rex's Week 1 sheet changed Wk1 FRI lunch from Potato Salad to Potato Hash, and EXPO showed no change.
DOOR's publish reached `main` (13:45), but every Pages run since went red: `upload-pages-artifact` finished and
`deploy-pages`, a second later, found no `github-pages` artifact. Pages kept serving the Nov 23 menu, and EXPO reads
DOOR's menu through Pages (6 of DOOR's last 10 runs, and about half of EXPO's one-job runs, failed this way; HUB's
two-job deploy never did). `.github/workflows/pages.yml` now has a `build` job and a `deploy` job (`needs: build`, as
HUB's `deploy.yml`), and a failed deploy waits 45 s and tries once more; a second failure keeps the run red. Served files
unchanged. Gate `tests/pages_deploy_retry_gate.mjs` (4, red 4/4 on `main` `95a69bb`); re-pinned with a dated note:
`c2b_ci_selection_gate` (`needs: build` is the one `needs:` allowed; delivery still depends on no test).

## Recent (2026-11-22) — every Compliance Review choice says what it does to meals (`v31-standard.141`)
Jason, 2026-11-22: "All choices should be clear about outcomes. If clicking just a preference means the plating sheet
won't take it seriously then that needs to be clear." It doesn't: an answer is paperwork (`r.docs`); no plate, label or
warning reads it. The question now has one line above its choices ("Meals already follow every restriction listed here.
Only Not needed any more changes them.") and each choice names its effect: Confirmed and It's a preference, meals don't
change (the plating sheet, labels and warnings keep following it); Not needed any more, **changes meals** once it comes
off the record (the record asks first); Still waiting, records nothing. The batch preference question and the nudge say
the same. Gate `tests/compliance_choice_outcomes_gate.mjs` (4, red 3/4 on `main` `396f0ef`; 4 locks that no plating,
routing or warning builder reads an answer); browser `compliance_worklist` (74) compares the plating sheets before and
after It's a preference. Plan §13.

## Recent (2026-11-22) — No Pork needs no note (`v31-standard.140`)
Jason, 2026-11-22: "we don't usually request docs for no pork". `COMPLIANCE_TIERS` files No Pork as self-declared (auto,
as Halal); the worklist's "Usually a preference" group is No Spicy only. On today's list 16 rooms whose only restriction
needing a note was No Pork read Confirmed and leave Compliance Review. An anaphylactic room whose restrictions name no
allergen (only Halal or No Pork, say) now reads "no allergen recorded" and stays listed, with or without picked
anaphylactic tags (`doorDocAnaphNoAllergen`); no anaphylactic room on today's list moves. Gate
`tests/compliance_anaph_allergen_gate.mjs` 8 (red on `main` `be3fe33`). Re-pinned with dated notes (No Spicy is the
preference example): `compliance_docs_c1_gate` 1, 7, 11; `compliance_nudges_c4_gate` 1, 4; `compliance_worklist_c2_gate`
3, 5; browser `compliance_worklist` (70); `tag_table_consistency_gate` census and rules doc §4 (No Pork auto); browser
`library_recipe_lookup_boundary`, `anaph_recipe_binding` and `plain_plate_options` put the No Pork rooms' stored status
back before comparing with their baseline build (as they do for 801).

## Recent (2026-11-22) — an anaphylactic allergen always needs a note (`v31-standard.139`)
Jason, 2026-11-22: "Fix the anaphylactic auto-tier gap too" (left open by the Compliance Review line, plan §11). A resident
anaphylactic to fish whose only restriction was No Fish (self-declared in `COMPLIANCE_TIERS`, as No Beef and No
Nightshades are) read Confirmed and never reached Compliance Review. Now, for a resident on the anaphylactic list
(`doorDocIsAnaph`: the flag or the list), each allergen they are anaphylactic to needs a note whatever its tier
(`doorDocNeededFor`, read by the status, the writer, the answers, the reader and the normaliser): the room's anaphylactic
tags when set, else every restriction that names a meal flag (`doorDocAnaphAllergens`, as `getAnaphDisplayAllergens`).
`COMPLIANCE_TIERS` is unchanged, and for everyone else nothing moves. Off the list, the note is no longer needed and
goes. An older build's Auto Confirmed is not read as documented (C1 review P2-1). On today's list no resident moves (the
three anaphylactic rooms already need their notes). Gate `tests/compliance_anaph_allergen_gate.mjs` (7, red on `main`
`6e662bc`; 2 and 4 lock what must not change). Independent review SHIP, folded: the writers (editor, direct save, Intake
Portal, revert) and the list's Add and Remove work the status out after the anaphylactic list changes (P2); a room whose
picked anaphylactic allergen is none of its restrictions is listed as "no allergen recorded" (`doorDocAnaphNoAllergen`).

## Recent (2026-11-22) — Compliance Review C4: nudges that rise to meet Fiona (`v31-standard.138`)
Plan `docs/DOOR_COMPLIANCE_REVIEW_PLAN_2026-11-22.md` §5 C4 (status §6). The last slice of the line.
- **The nudge** (`doorDocNudge` in the compliance-docs core, drawn by `cxRenderNudge` above the worklist): grey by
  default with one suggestion in the order to ask ("Start with the 3 anaphylactic rooms.", then allergies, medical diets,
  and "N rooms are only No Pork or No Spicy … select them and choose It's a preference"); rooms already asked and still
  inside their reminder are not suggested again ("Waiting on Health & Wellness" when that is all that is left). It rises
  to **amber** when a reminder has passed ("Room 312 is past its reminder … Email H&W again · Give it a week") and to
  **red** when that room is anaphylactic.
- **The badge** (`doorDocBadge`): counts only what needs Fiona now, every anaphylactic room still needing a note (plan
  review P3-10) and any room past its reminder; hidden otherwise, red when an anaphylactic room is in it. It was a
  permanent amber 52 (K3).
- **Ask H&W in the page** (`cxOpenAsk`, `cxAskText`, `cxAskCopy`, `cxMarkAsked`; `draftComplianceDigest` opens it): the
  popup window is gone. The email lists rooms only (no names), grouped (Anaphylactic, Allergies, Medical diets, Possible
  preferences), naming only the restrictions that need a note. **Mark as asked** records `r.docAsk = { at, by }` and a
  reminder a week out (a later one is kept); the row then says "Asked Nov 22 by Fiona · Reminder Nov 29". Undo puts it
  back. Asking documents nothing.
- **A new person:** a row whose newest history entry is an Intake overwrite within 14 days says "New resident since …".
- The nudge buttons act on the rooms the nudge keeps (`_cxNudgeRooms`, `cxNudgeAsk`, `cxNudgeWeek`): DOOR's handler
  escaper turns a list into one string, so no list goes through an inline handler.
- **Gates:** `tests/compliance_nudges_c4_gate.mjs` (6, red on the C2/C3 build `1896ea0` and on `main`) and the
  browser `compliance_worklist` (70: the nudge, the badge, the email, Mark as asked, red past a reminder).
- **Independent review (FIX FIRST), folded (plan §10):** a room listed only for a moderate allergy is not put in the email
  or marked asked (P2); the anaphylactic nudge never says a room with no allergen recorded is kept off its allergens, and
  asks which allergen (P2); a reminder is due on its day, as the row says; a reminder never asked says "Ask H&W", not
  "hasn't answered"; "Next: 3 rooms with allergies"; the email dialog takes focus and gives it back; the subject is the
  message's first line, and the copy fallback speaks to a phone.

## Recent (2026-11-22) — Compliance Review C2 + C3: a worklist and one question (`v31-standard.137`)
Plan `docs/DOOR_COMPLIANCE_REVIEW_PLAN_2026-11-22.md` §5 (C2 and C3 shipped together; status §6). Mockups:
https://claude.ai/artifact/QQce1KzNL7KBk4QQ4SfAGz. For Fiona: clean, simple, soft feedback.
- **The worklist** (`renderComplianceView`, `CX_GROUPS`, `cxRowHtml`): the nine-column table, filter, sort, summary bar
  and the amber "Saving…" banner are gone. Groups in order: **Anaphylactic · ask first**, **Allergies**, **Medical
  diets**, **Usually a preference** (only No Pork / No Spicy), from `doorDocState`'s group. Each row: room, chips (red
  anaphylactic, amber = needs a note, grey = fine, ✓ = documented), one main button ("Got the note…", "Answer…" for a
  preference), and ⋯ (history, edit restrictions, remind me in a week, the H&W note). Six rows per group, then "Show N
  more". A progress line ("11 of 52 documented"), an "Everything is documented" state, the Documented fold (newest
  first, who and when), and the sharing tools (Email to H&W, Print, Spreadsheet) at the bottom, not in the header.
- **The one question** (`openResolveModal`, `settleChoiceChanged`, `submitResolve`): "What did Health & Wellness say
  about No Eggs?": **Confirmed — keep it** · **It's a preference** · **Not needed any more** (opens the resident record,
  which asks) · **Still waiting** (remind me in 1 or 2 weeks, the resident's `complianceDeadline`). Several restrictions
  can be answered one by one. "It's a preference" is never offered or recorded for an anaphylactic room (plan review
  P2-5, lean followed). The name comes from the computer, shown on Save ("Save · by Fiona"); asked once when none is set.
- **Soft feedback:** a toast says what happened and what is left ("Room 410 documented. 40 to go, 2 anaphylactic.") with
  **Undo** for 10 s (`cxShowToast`, `cxUndoLast`: the change is saved and sent at once; Undo is a new change made on the
  kitchen's newer list). Typing a note saves quietly: "Saved ✓" beside the row. Selecting rooms raises a bar (Got the
  notes · It's a preference, hidden while an anaphylactic room is selected · Remind me in a week · Clear); the typed-date
  `prompt()` is gone. The topbar says "52 need a note · 3 anaphylactic".
- **Layout:** DOOR's main column shrinks to its content, so the worklist takes the window width (`.cx-page`, divided by
  `--door-zoom` on a wide screen). A `[hidden]` rule keeps the flex parts hidden when they should be.
- **Gates:** `tests/compliance_worklist_c2_gate.mjs` (7, red 7/7 on `main` `ed97d83`) and browser
  `tests/browser/compliance_worklist.mjs` (52 at 1280 and 390 px, in CI; it replaced `compliance_docs_c1.mjs`, keeping
  every check on the worklist). Re-pinned with dated notes: `resident_changes_reach` (Remind me, not a typed date; the
  toast helpers in its sandbox), `compliance_docs_c1_gate` (its sandbox has the dialog helpers),
  `tests/helpers/door_two_computers.mjs` (`querySelector` in the sandbox document).
- **Independent review (FIX FIRST), folded (plan §9):** with two or more restrictions and none ticked, Save is grey and
  nothing is recorded (it recorded every one, P2-1); focus moves into the question, Escape closes it and focus goes back;
  the ⋯ menu closes on Escape, a click outside or a choice; one row's reminder leaves the selection alone; the H&W note
  shows on its row; Undo puts back an ask the answer cleared; Print lists anaphylactic rooms first (the dead filter code
  is gone); one wording ("Got the notes"). Found by `readable_themes_gate`: "Show N more" threw, because its handler was
  not on `DOOR_INLINE_HANDLER_ALLOWLIST` (now it is; the browser gate covers a group of more than six). Gate 8 checks,
  browser 60.
## Recent (2026-11-22) — "Load everyone" sets up the resident list again (`v31-standard.136`)
The resident-list import's **Load everyone** button (`seedRegistryFromRoster`) read `tagLabels`, which it never defined,
so pressing it threw a ReferenceError and set up nothing. Each entry's labels now come from its parsed tags through
`importTagLabels`, as `commitImportToQueue` does, and each record goes through the compliance C1 writer as a new person
(`doorApplyDocTags(r, r.tags, { newPerson: true })`), so it starts with no answers. The site guard stays first. Gate
`tests/seed_registry_labels_gate.mjs` (5, red 3/4 on `main` `13e0aa2`, red 4/5 on `main` `ed97d83`).

## Recent (2026-11-22) — Compliance Review C1: documentation is kept per restriction (`v31-standard.135`)
Plan `docs/DOOR_COMPLIANCE_REVIEW_PLAN_2026-11-22.md` (status owner, §6); Jason, 2026-11-22: review, mockups, then "Put a
plan of action together and submit for review, then begin implementation". Fiona (the manager) uses the screen.
- **The model** (`DOOR_TESTABLE_CORE compliance-docs`): `r.docs = { tag: { how: 'note'|'preference', by, at, ts, line } }`,
  one answer per restriction that needs a note. `r.confirm` is worked out from it (`doorDerivedConfirm`), so nobody can
  read resolved while still Provisional. One writer from tags, `doorApplyDocTags(r, tags, { newPerson })`, replaces the
  copies in the editor save, the Daily Entry queue (intake, update, reassign), the Intake Portal, the direct save and
  Needs Review; one reader, `doorDocState` (needs, done, group: anaph / allergy / medical / preference, reminder).
- **Fixed (the review's safety findings):** a new intake into a documented room kept the last person's "resolved" mark and
  was hidden for good (S1); any update reset a confirmed resident to Provisional, and a resolved one who gained a
  restriction never came back (S2); Resolve with the status left at Provisional hid a resident still Provisional (S3); the
  Resolve dialog's green "Revert to Regular" box cleared every restriction, anaphylactic included, with no question (S4:
  gone; "Open the resident's record" instead, whose Save asks); anaphylactic rooms are marked red and listed first (S5).
- **The screen (interim; C2 redesigns it):** amber chips for the restrictions that need a note, "Got the note…"; one batch
  action, "Mark documented" (Confirm and Resolve Selected wrote the same fields; `batchResolveCompliance` retired), which
  asks for a name once; Set Deadline says when a date is not one; the Documented list (was Resolved) reads the answers;
  Re-open takes them back; the digest's Copy writes real new lines.
- **The normaliser** (`doorMigrateDocs` via `doorMigrateRegistryDocs`, replaced `autoPromoteAutoTier`): runs on every list
  loaded or taken from the kitchen (load, pull, first boot, Undo Generate); idempotent. An older build's Confirmed with no
  answers becomes answers (migrated); a resolved mark from before gives answers for the restrictions it named (801: No
  Spicy, from the May 3 doctor note); answers older than an older build's "Intake overwrite" are dropped (plan review
  P1-2); an anaphylactic room with no allergen recorded stays Provisional and is listed (P2-4, lean followed).
- **History:** `_HISTORY_SNAPSHOT_KEYS` gains `docs`, `docAsk`; revert works the status out again; the diff has a
  Documented row. Nothing published changes shape: the answers travel with the resident list in `door_state.json` (a
  kitchen file); `registry_summary.json` and the F4 inputs don't read them.
- **Gates:** `tests/compliance_docs_c1_gate.mjs` (11, red 11/11 on `main` `13e0aa2`) and browser
  `tests/browser/compliance_docs_c1.mjs` (22, in CI). Re-pinned with dated notes (the writers' sandboxes load the core
  through `complianceDocsSource` in `tests/helpers/door_two_computers.mjs`): `anaph_matrix` (the load-time tidy is the
  normaliser), `anaph_output_readiness`, `breakfast_note_s1`, `registry_stamp_at_apply`, `daily_entry_ask`,
  `resident_changes_reach` (answers are records; one batch action), `site_guard_g1` and browser `site_guard_g1`; browser
  `anaph_recipe_binding`, `plain_plate_options` and `library_recipe_lookup_boundary` put room 801 back first (the one
  record the normaliser changes on today's list).
- **Independent review (FIX FIRST), folded (plan §8):** an Auto Confirmed is never read as documented (P2-1); a new
  anaphylactic intake with no allergen is listed (P3-2); the dialog says what clears a moderate allergy; a record with no
  answers keeps no `docs` field, so lists are not re-sent for nothing.

## Recent (2026-11-22) — the sidebar keeps the resident count (`v31-standard.134`)
Jason, 2026-11-22: the Review page showed 169 residents while the sidebar read "no resident list yet" and "—". The list
is drawn before the site is set at start-up, and `updateResidentCountDisplays` dropped the count at its site check;
`selectSite` then wrote the dash over it. The count is kept before the check, and `selectSite` passes it on
(`_doorSiteShownCount`). An empty list reads as no list ("—"), as `.53` meant. Display only. Gate
`tests/sidebar_count_kept_gate.mjs` (3, red 3/3 on `main` `4a95bcb`).

## Recent (2026-11-22) — the breakfast note box no longer fills in a saved login (`v31-standard.133`)
Jason, 2026-11-22: the breakfast note box filled in his saved login name. The browser's password manager paired the
free-text box with DOOR's connection-key field. Both note boxes (`#change-breakfast-note`, `#ce-breakfast-note`) now have
their own `name` and `autocomplete="off"`; the three connection-key fields say `autocomplete="new-password"`, so the
browser offers no saved login there and pairs none with a box near them (Edge may offer to suggest a strong password on
the key box; DOOR keeps the key itself). Gate `tests/breakfast_note_autofill_gate.mjs` (2, red 2/2 on `main`).

## Recent (2026-11-22) — the Review & Generate page shows what changes and what looks wrong (`v31-standard.132`)
Jason, 2026-11-22: the page opened on a wall of meal warnings (one card per allergen per meal, three red anaphylactic
boxes) before today's changes; the person updating the list (a novice) needs what changes now and what looks wrong, and
the plating sheets carry the meal detail. On the anaphylactic rooms: "It can be shown, but as a small summary at the
bottom". Order now: the numbers, Today's changes, **Needs a look** (only when something does: the meal list not matching,
rooms gone without a discharge, restrictions DOOR couldn't read, a new anaphylactic resident, a listed room naming none of
its allergens), the routing and files previews, then **Today's meals, in brief** (`doorReviewMealsSummaryHTML`): one
count of residents whose plate changes, one red line per anaphylactic room that gets the separate meal, the per-allergen
list folded, and Open plating sheets. "Plates not named yet" (plating readiness) is one folded red line under it. Rooms
already contained no longer count in Needs Review. Plain words: the subtitle and the button ("Save changes and make the
kitchen sheets"). Display only; Generate, routing and files are unchanged. Gate `tests/review_page_calm_gate.mjs` (3, red
3/3 on `main`); re-pinned with dated notes: `anaph_names_no_allergen_gate` 6 (the count), `door-smoke` (the escaped rooms).

## Recent (2026-11-20) — switching the theme redraws the menu (`v31-standard.131`)
Jason, 2026-11-20: the Menu Config badges looked harsh in dark mode; a refresh showed the soft dark badges. The meal
cards draw their badge colours for the theme they were drawn in (`doorColourChip`), so switching to dark left the light
badges on the dark page (the known limit noted in `.72`). `toggleDarkMode` now redraws Menu Config when it is showing.
Other screens' code-drawn chips still follow the theme at their next redraw. Gate `tests/theme_menu_redraw_gate.mjs`
(2, red 1/2 on `main` `bd6f1d1`; TM-2 locks that other screens are not redrawn).

## Recent (2026-11-20) — No Turkey warns nowhere (`v31-standard.130`)
Jason, 2026-11-20: the "no turkey" note "feels like noise"; on the call, "Stop warning". No Turkey was already filed as a
preference (`COMPLIANCE_TIERS` auto), but it printed an amber "no turkey" line note and raised a Generate conflict. Both
are gone: its `CONFLICT_MAP` row and its `RESIDENT_TO_MEAL_FLAG` entry are removed, so a No Turkey resident also gets no
"check label" note. The tag stays on the resident, the label and the registry; routing never read it. The halal dish box
path (`_halalDishFlags`, `.129`) stays for the other notes; the next Edit Menu Save of Wk2 SUN dinner (Turkey on the meal)
now moves nothing. Re-pinned with dated notes: `tag_table_consistency_gate` (the census row, red on `main` `6f8cb6e`),
`routing_replay_gate` (the turkey example now checks the note is absent), `tests/helpers/routing_oracle.mjs`, and browser
`library_recipe_lookup_boundary` and `plain_plate_options` (the baseline build's row is taken out). Rules doc §4 updated.

## Recent (2026-11-20) — Wk2 SUN dinner's halal plate names its dish (`v31-standard.129`, publication 48)
The #274 review's P2-2 (Jason: "Follow lean"): the No Turkey resident on Wk2 SUN dinner's halal plate got no note. The
meal gains a halal dish box, `dinner_slots.mainalt` "Halal Turkey Sausage" (Turkey, Corn, Gluten, Beans, Processed Meat),
through the overlay (original kept), one publish (W6 harness); its halal section now prints a CONTAINS line. The meal's
ticks, words and routing counts are unchanged (Turkey stays off a pork meal). Code: the allergen line names no Turkey or
Chicken, so `doorPlateFacts` hands the halal box ticks to the notes (`mealFlags._halalDishFlags`, not enumerable, pork
never) and `doorSectionLineNotes` reads them for the halal section only. Gate `tests/halal_dish_box_gate.mjs` (4, red 3/4
on `main` `4da2c52`). Independent review SHIP. Noted, not changed: the next Edit Menu Save of this meal ticks Turkey on the meal
(`doorEditorDetectMeat` reads the halal box words; over-warns only). Receipt `docs/receipts/door_halal_dish_box_2026-11-20.md`.

## Recent (2026-11-20) — Wk2 SUN dinner carries the meat sausage labels; a publish keeps other computers' Recent Activity (`v31-standard.128`, publication 46)
Jason read the pork (corn syrup solids, lemon juice solids) and halal turkey (corn starch, corn syrup solids) sausage
labels; CODEX #396 recorded them. Wk2 SUN dinner gains Corn and Sulphites (and Beans, the pot's shared bean base;
review fold) on its ticks and main dish, add only,
through `doorSetMealFlags` and `saveMenuBaseOverlay` (original kept), one publish (W6 harness). Routing counts unchanged;
the vegan plate also reads CORN through the copied floor (over-warns only). Code (the #273 review's follow-up): a full
publish merged nothing before sending this computer's recent log, so one that published before syncing dropped other
computers' entries; it now merges the kitchen copy read at its revision (`doorPublishReadRecentLog`,
`doorMergeRecentLogs`), and an unreadable copy sends none; a copy that is not a list is repaired by this computer's, and the
publish never prunes what it sends (CI's `menu_flow_f6_dedupe` D14/D16b). Gates `tests/sausage_labels_ticks_gate.mjs` (3) and
`tests/recent_log_publish_merge_gate.mjs` (4, red 4/4 on `main` `548e402`); the publish harnesses load the new functions
(dated). Receipt `docs/receipts/door_sausage_labels_2026-11-20.md`.

## Recent (2026-11-20) — Recent Activity keeps a second same-day entry; the quinoa link reads Turmeric (`v31-standard.127`, publication 45)
From the breakfast-line session (Jason, 2026-11-20: "send both to the review session queue"). Merging this computer's
recent log with the kitchen's keyed each entry on room, date and words, so a second real change the same day (the same
note saved twice, a revert and a redo) was dropped. `doorRecentLogKey` adds the time the entry was made (`ts`, the same
on every computer; an entry from before `ts` gets noon on its day in this computer's timezone, all Toronto); an entry
without one keeps the old key. Both merges (`pullSecondaryState`, the boot sync) read it.
Gate `tests/recent_log_key_gate.mjs` (4, red 2/4 on `main` `ad85a91`; independent review SHIP, P3s folded). Data: Wk4 SAT lunch's vegan quinoa slot's
recipeName reads Turmeric Quinoa (CODEX renamed the record and its shared copy; same `tumeric-quinoa` id), written through
`saveMenuBaseOverlay`, one publish (W6 harness); nothing else moves (`u1_side_answers_gate` U1A-4 re-pinned, dated).
Test-only: `yoghurt_swap_gate` covers a named No Processed Food plate (#272 review P3). Plan: back-on-track §5 U3 says S2
and S3 are not built as designed, and §9 records "Follow lean, leave it for now" on name-guessed vegan allergens.
The Wk2 SUN sausage ticks (Corn, Sulphites) wait for CODEX to record the two meat sausage labels.

## Recent (2026-11-20) — the kitchen can name a No Processed Food plate (`v31-standard.126`)
Jason, 2026-11-20: plating sheets line up with the kitchen's manuals, "creating systems to support it, and can add as we go
as long as it's easy". Edit Menu's "+ Add a plate for…" lists **No processed food** beside the other kitchen plates, at
breakfast, lunch and dinner; the meal stores `<period>_noProcessedAlt` (a seventh `DOOR_KITCHEN_ALT_FIELDS` entry, so a
swap or permanent change clears it and the kept original carries it). The No Processed Food section prints it (it printed
the soft plate, else "Non-processed alternative — plain protein, rice & veg"); on a pork meal a named plate keeps those
residents on it instead of the halal plate; the editor counts it on its own row (the soft row stops supplying it), and its
preview seats them as the sheet does. A named plate is read by the label-not-checked check and the yoghurt note like the
other plates. No meal names one today, so sheets and counts don't change until someone adds one (the next Save of a meal
writes an empty key with the other plates). Additive in
`menu_current.json`: EXPO's dated-meal drop list (`_DATED_MEAL_DROPS`) mirrors DOOR's and should gain `_noProcessedAlt`
(it reads no kitchen plate, so its board doesn't move). Gate `tests/no_processed_plate_gate.mjs` (7, red on `main`
`e82e0f6`) and a `label_unchecked_gate` case; independent review (FIX FIRST) folded: the label check and yoghurt note read
a named plate (P1-1), the editor preview carries it (P2-1), the plate-rule proof tries it. Re-pinned with dated notes: `kitchen_alternatives_gate` 8 (seven boxes), `make_permanent_whole_dish_gate` 6
(the parts list), browser `other_plates_s8` (seven plates).

## Recent (2026-11-20) — a real edit keeps the vegan line, the halal line and the sides as written (`v31-standard.125`)
Found relinking the vegan dishes (#269): changing only the vegan dish's link (its words kept) and pressing Save rewrote
text nobody chose. Wk2 SUN dinner's `dinner_veg` lost its "Pasta" (no box holds it), and Wk2 MON dinner's `dinner_sides`
"Green Beans, Rice" became "Rice, Green Beans" (the vegan line followed). D4 kept only the regular line; the vegan line
(`buildVegAlt`), the halal line (`buildHalalLine`) and `_sides` (`buildSides`) were rebuilt from the boxes in box order,
and EXPO and HUB read those words (HUB's menu-drift banner compares them).
- **Now** each line keeps the words it opened with when none of its dishes changed, and a changed dish is placed with D4's
  rule (`doorKeepLineWords`, which `doorKeepMenuWords` now calls). `openMenuEdit` takes each line's stored words and what
  each box gave it (`_doorWordsAtOpen.lines`, `doorLineWordMap`: a side's own vegan or halal version, nothing for "doesn't
  get it"); Save, the draft plate facts and "Will save as" write `doorEditedVegLine`, `doorEditedHalalLine` and
  `doorEditedSides` (`doorKeptLineWords`, `DOOR_LINE_WORD_IDS`). `_mainItem` and `_mainAlt` keep their words the same
  way (`doorEditedMainItem`, `doorEditedMainAlt`): the breakfast session (#270) found a vegan-only edit re-split
  `breakfast_mainItem` and `breakfast_sides`.
- **Still rebuilt from the boxes, as before:** a line with no stored words; a line no box held a dish of at open (most
  breakfasts' sides); a dish at open that is not one whole piece of the words; two boxes on the same words; a halal line
  that had no sides of its own at open. Nothing published changes until a meal is saved.
- **Independent review (SHIP), folded:**
  - P2 (older than this change): a halal line that lost its own sides kept its old full line, so the halal plate still
    named a dish it no longer got (a halal extra taken off). It is now written as the halal main alone
    (`doorHalalLostOwnSides`).
  - P3: an edit that would name a dish twice ("Rice, Rice") rebuilds instead.
  - P3: the browser gate covers line versions (not served, back again), a repeat and a halal extra added and taken off.
  - Noted, not changed: words no box holds (Wk2 SUN's vegan "Pasta") stay until a change forces a rebuild.
  - Also noted, not changed: Save always writes `_slots`, even on a breakfast stored without them.
- **Gates:** `tests/line_words_kept_gate.mjs` (4, red 4/4 on `main` `82501c9`) and browser `tests/browser/line_words_kept.mjs`
  (11, in CI, red 4/11 on `main`; the fold's 3 checks red on the pre-fold build). It covers the two #269 cases and the
  review's cases. Then, on all 84 published meals, it saves a new main (no line moves) and a new vegan main (only that dish
  moves in the vegan line; 83 placed). On `main` 38 meals' lines moved (most breakfasts' `_sides`
  were emptied by a main edit). Re-pinned with dated notes: `menu_words_kept_s4a` (loads `doorKeepLineWords`),
  `line_sides` (the halal line through `doorEditedHalalLine`), `plate_summary_s2b`, `save_dialog_styled`.
- **Found, not changed:** Wk2 SAT dinner's vegan main box holds "BBQ Vegan Meatloaf, Roasted Zucchini, Butternut Squash"
  while its vegan line also names Mashed Potato, so a change to that box rebuilds the line (and drops Mashed Potato), as
  on `main`.

## Recent (2026-11-20) — the Tuesday vegan breakfast names oat milk (data, publication 43)
Jason, 2026-11-20: "yes, make the Tuesday vegan breakfast oat milk". Wk1–4 TUE breakfast's vegan line reads "Cereal and
oat milk, fruit" (was "Cereal and milk, fruit"), written as Edit Menu's writer writes a permanent change (original kept,
change-log entry, `saveMenuBaseOverlay`) but without its box rebuild, which re-split the meals' parts and asked the
soft-plate question on a first run; then one publish (W6 harness). Only `breakfast_veg` moves in `menu_current.json`; the
vegan plate's CONTAINS gains OATS; 301a's "oat milk only" note no longer reads CHECK; `_components` splits the cereal
(147 milk, 13 oat milk). EXPO plans no breakfast, so its board does not move.
Receipt `docs/receipts/door_tue_vegan_oat_milk_2026-11-20.md`; gate `tests/tue_vegan_oat_milk_gate.mjs` (5).

## Recent (2026-11-20) — four vegan dishes link their own CODEX records (data, publication 42)
Jason, 2026-11-19, on the U1 call ("Follow lean"): vegan dishes linked to a shared pot keep the link until CODEX gives
each pot its own vegan record. CODEX #392 and #394 did. Wk1 FRI (Tofu Adobo), Wk2 SUN (Vegan Sausage and Greens Pasta
Sauce), Wk2 MON (Vegan African Peanut Stew) and Wk2 FRI dinner (Vegan Arroz con Pollo) now link those records, keeping
the menu's words. The Wk2 SUN slot loses Soy and gains Sulphites and Nightshades (the sausage label Jason read); its
vegan plate still says SOY through the name guess (over-warns only). Text, ticks and routing counts unchanged. Written
through `saveMenuBaseOverlay`, not Edit Menu's Save, which also rewrote the vegan line and the sides (found, raised
separately). Receipt `docs/receipts/door_vegan_pot_relink_2026-11-20.md`; gate `tests/vegan_pot_relink_gate.mjs` (5).

## Recent (2026-11-20) — a breakfast note on the resident (U3 S1, `v31-standard.124`)
Back-on-track plan §5 U3, call C1 (the simple breakfast design); Jason, 2026-11-19: "Follow leans on all four". One field
on the resident, `breakfastNote`, for a confirmed standing instruction ("oat milk only"). Display and check only: no plate,
section, count or routing changes.
- **Kept through:** the resident editor (`#ce-breakfast-note`), Enter Changes (`#change-breakfast-note`, filled for the room
  typed and never carried to the next, `doorFormBreakfastNote`), the Daily Entry queue and the Intake Portal, the direct
  save, history (`_HISTORY_SNAPSHOT_KEYS`, `diffResidentStates`), revert (a state without one takes it off), and the
  two-computer merge (it travels with the list). One writer, `doorApplyBreakfastNote`: a new person starts without one; a
  change that carries the field sets it (empty clears); a change without it (an import, an older queued change) keeps it.
- **Published only in `door_state.json`** (a kitchen file, never served by Pages). Never in `registry_summary.json`; not in
  the F4 registry input (`doorFlowRegistryInput`), since it changes no count.
- **Prints at breakfast only**, on the plating sheet (preview, print, XLSX), in the resident row: "Breakfast note: …".
  A regular resident with only a breakfast note gets a Regular notes row. `doorPlatingBreakfastNotes(pd)` (in
  `computePlatingData`, breakfast only) reads each note against the words of the plate the sheet seats them on (regular
  meal, their section plate, or the separate anaphylactic meal; a gluten-free plate not named yet is not checked).
- **The check** (`DOOR_TESTABLE_CORE breakfast-note`): a "<kind> milk only" note on a plate that names milk without that
  kind reads "CHECK: the plate names milk, not oat milk", in amber (HTML `.ps-bf-check`, XLSX cell FFE699). Never fixed.
  Any other note (1007's "smaller breakfast starch portion plus extra protein") prints only.
- **A notes-only editor save writes only the notes** (`doorEditorChangesOnlyNotes`; found entering the confirmed notes):
  the full save re-routes the resident by the lunch served today and rewrites the restriction words from the ticked
  boxes, so a note alone moved 1007 from Diabetic to Regular in the stored sections (`registry_summary.json` headcounts)
  and reworded 301a's list words. An unchanged save sends nothing.
- **Independent review (FIX FIRST), folded:** P2-1, switching Update to New intake gave the new occupant the old note
  (the lookup clears a filled box once the type is not Update; an intake never sends a box filled from a resident); P2-2,
  a room retyped before the 250 ms lookup took the other room's note. P3: a dairy-free note is met by any plant milk;
  "oat or soy milk only" is a list; "no soy milk only" reads the other way; only "or" and "/" join plate milks ("Rice &
  oat milk" is not rice milk); one-word oatmilk; a soft section with several plates checks the resident's own pick; the
  editor writes the note on a queued change only when changed there; Edit clears the box first; both queues show it.
- **Gates:** `tests/breakfast_note_s1_gate.mjs` (7, red 6/7 on `main` `b284b00`; 7 is the privacy lock; case 6 also red on
  the pre-fold build) and browser `tests/browser/breakfast_note_s1.mjs` (32, in CI; made-up residents).
- **Data (publication 41, 2026-11-20):** 301a "oat milk only" and 1007 "smaller breakfast starch portion plus extra
  protein", through the editor's notes-only save and DOOR's publisher (W6 harness); nothing else moves. The repository is
  public, so the notes are readable in `door_state.json` on GitHub (Jason, 2026-11-20: notes in now, private later).
  301a's Tuesday vegan breakfast named plain milk, so its row read CHECK (2026-11-20: oat milk since publication 43). Receipt
  `docs/receipts/door_u3_breakfast_notes_2026-11-20.md`; gate `tests/u3_breakfast_notes_data_gate.mjs` (4).

## Recent (2026-11-20) — DOOR draws a little larger on a wide screen (`v31-standard.123`)
Jason, 2026-11-20: "can we make this the default scale?" (he runs DOOR at 125% browser zoom), then "Try 110% equiv".
One CSS block, screen only, from 1650 px wide: `body { zoom: var(--door-zoom) }` with `--door-zoom: 1.1`, so the zoomed
layout stays at least 1500 px and every breakpoint (the side panel from 1500) still holds. Viewport heights are divided
by the zoom (sidebar, page, dialogs) so the page fits the window; the toast's place reads `doorScreenScale()`. Print,
the plating sheets, tablets and phones keep their size. Checked in Chromium at 1920, 1650, 1600 and 1280 px: sidebar,
side panel and footer in the window, no sideways scroll, print scale 1. Gate `tests/wide_screen_scale_gate.mjs` (3).
A computer already set to 125% in the browser should go back to 100% (Ctrl+0), or it compounds.
Independent review (FIX FIRST), folded: Chart.js read the mouse in screen pixels, so Reports' tooltips pointed at the
wrong bar; every chart now goes through `doorNewChart`, whose plugin divides the event by the zoom and judges the chart
area again (all 6 bars hover right at 1920 and 1700 px). The side panel's top takes the header's exact height (it
overlapped by 1 px). Gate grows to 5.

## Recent (2026-11-19) — Rex's week sheet picks no recipe it only guessed (`v31-standard.122`)
Jason, 2026-11-19: "Follow leans on all four" (the U4 review found Week 4 THU lunch's "Side Salad" picked as Potato Salad
(for Honey BBQ Drums), wrong allergens, by default).
- **A plain staple** (`doorRexIsStaple`: "Side Salad", "Rice") is never linked to a longer recipe by default
  (`doorRexRecipeFor`'s `same` skips it); its recipes stay in the suggestions. The cause was the "same dish under a longer
  name" rule: "side" is a modifier and "potato" is not a dish type, so "salad" matched every salad recipe.
- **A remembered link** (`doorRexKnownLinks`, the menu's own links) is picked only for the same words, any case or order. A
  near spelling (one letter off) is offered first as a suggestion, never picked.
- **Gate:** `tests/rex_no_default_guess_gate.mjs` (3), red 2/3 on `main` `b284b00` (NG-2 locks a dish under a longer name
  still linking). Re-pinned with a dated note: `rex_week_import_gate` 13 (a near spelling is suggested, not picked).

## Recent (2026-11-19) — Rex's week review says what each meal keeps and replaces (U4, `v31-standard.121`)
Back-on-track plan §5 U4 ("Import review shows which dishes, links and allergens are kept and which are replaced"). Each
meal in Rex's week-sheet review, asked or applied without a question, carries a summary under its table, plate by plate
(Regular, Vegan, Halal): the dishes it changes (old words and recipe link → new words and the link Save writes, or "no
recipe link"; added and removed dishes; "same recipe, new words"), the dishes it keeps with their links, and the regular
plate's allergens added, coming off and kept. **It reads what Save writes:** `doorRexKeptFor` runs `doorRexBuildMeal` with
the answers on screen (`doorRexReadAnswers`) and compares its slots and ticks with the meal as stored
(`doorRexKeptModel`, `DOOR_REX_KEPT_LINES`); `doorRexRefreshKept` redraws every summary on each change or input in the
review. Keep DOOR's reads "nothing changes". Display only; every name escaped.
- **Independent review (FIX FIRST), folded:** the first cut guessed links from the review's new-dish list, so it said "no
  recipe link yet" for dishes Save links (exact matches, sides, breakfast), never updated after a pick, and did not say
  which plate a dish is on. Now it reads the builder, per plate, and follows the answers.
- **Found, raised with Jason:** on Rex's Week 4 sheet, Wk4 THU lunch's "Side Salad" links Potato Salad (for Honey BBQ
  Drums) through the remembered-links lookup (`doorRexKnownLinks`), a wrong link that predates this change; the summary
  now shows it.
- Gate `tests/import_review_kept_u4_gate.mjs` (4). The browser `rex_week_review` (not in CI) reads 52/66 on `main` and this
  build alike (pinned to older menu data).

## Recent (2026-11-19) — a full browser allowance frees DOOR's kept copies first (HOUSE storage S1-D, `v31-standard.120`)
HOUSE storage plan `conc-kitchen-house/docs/HOUSE_STORAGE_PLAN_2026-11-19.md` §2 (Jason, 2026-11-19: "do the storage
fix"). DOOR, EXPO, HUB and CODEX share one origin's localStorage, and Jason's device filled it.
- **`doorSetItemSafe`** (proven-seams row 1): on a quota failure it frees `DOOR_EXPENDABLE_KEYS` in order, retrying after
  each, and stops once the write lands; each freed key is named on the console. Order: `door_recipe_data_cache` (CODEX
  recipe list; reader falls back to the built-in list), `door_house_sites_cache` (built-in registry copy),
  `concRegistrySnapshot` (the undo snapshot, as before), and last `door_shared_library_cache` (offline, Library-only
  recipes and families a shared save added are missing until the next fetch). Still full: loud, `false`, nothing else removed.
  A write of one of those copies frees nothing (review fold: a cache refresh never takes the Undo Generate snapshot or
  pushes the other copy out); it fails quietly and is fetched again later.
- **Only DOOR's own keys** (§2: each app frees what it writes). `door_routing_cache`, `door_menu_rexdale_current_cache`
  and `door_recipe_prod_records_cache` are HUB's despite the prefix (written and read only by HUB), so they are left for
  HUB's slice S1-U. Working data (outbox, menu base, upload, overlay, change log, registry, rules, key) is never listed.
- **The two CODEX copies** are written through `doorSetItemSafe` (guarded with `typeof`: they load in the head script).
- **`door_menu_reno_cache`**: HUB's old kept copy of `menu_reno.json` (dropped by HUB `d52b320`); no app reads or writes
  it. `doorDropRetiredKeys` removes it once at boot, named on the console.
- **Gate:** `tests/storage_headroom_gate.mjs` (7), red 5/7 on `main` `5e2d7a3` (4 and 5 lock the loud failure and the
  self-skip).

## Recent (2026-11-19) — the U1 side boxes answered (data, publication 40, #262)
Jason, 2026-11-19: "Follow leans, you make them; buns have no soy or sesame". Through DOOR's meal view and Save, one
publish through DOOR's publisher (EXPO's W6 harness). Wk1 FRI dinner's Garlic Green Bean links the shared Library's
Garlic Green Beans (`garlic-green-beans`), so the meal gains **Beans**; Wk4 SAT lunch's Turmeric Quinoa links CODEX's
`tumeric-quinoa` (CODEX's rename keeps that id); Steamed Carrots and Fruit and Chips have nothing to declare; the Sub Bun
carries Gluten only. Menu words and routing counts unchanged; independent review SHIP (no resident changes plate on any
of 84 meals). Corrected 2026-11-19: a No Beans resident on the regular plate does get "No Beans" on the regular
plate's notes (`checkResidentMealConflicts` reads `accommodations`); the review's note saying otherwise was wrong. Receipt `docs/receipts/door_u1_side_answers_2026-11-19.md`;
gate `tests/u1_side_answers_gate.mjs` (4). After merge: republish EXPO once.

## Recent (2026-11-19) — splitting a side box no longer asks the soft-plate question (`v31-standard.119`)
Found by the U1 data review. Save asks the soft-plate question only when a dish changed, and it compared box contents. So
splitting one box into two read as a changed dish. Its main button marks the meal "no soft plate needed".
- **Now:** `doorDishesChangedSinceOpen` compares one set of dishes per plate (`doorSaveAskSnapshot` `pieces`): the
  regular plate's boxes, the halal and no-pork mains, and the vegan and halal lines (`doorLinePieces`, line versions
  included).
- **Does not ask:** splitting a side box that every plate shares.
- **Still asks:** a dish moved to another plate, a vegan or halal line version changed, a dish added, taken out or
  renamed. It also asks for a dish split out of the main box: it becomes a shared side, so the vegan and halal plates
  gain it in the data, which is the safe side.
- **Independent review (FIX FIRST), folded:** the first cut pooled every box and dropped the line versions.
- **Checks:** node `save_questions_s5c_gate` S5c-6 (a side split, a move between plates, two halal line changes) and
  browser `save_questions_s5c` (14), red on `main`.

## Recent (2026-11-19) — U1 through the new editor: combined boxes split, the vegan plate without tzatziki (data, publication 39)
D9, Jason 2026-11-19: "Follow lean on D9". Both walkthrough calls: "Follow lean".
- **How:** made through DOOR's own meal view and Save, then one publish through DOOR's publisher. It ran against an
  in-memory GitHub (EXPO's W6 harness) with today's CODEX feed and shared Library.
- **Combined boxes split:** the main boxes holding two or three dishes are split on Wk1 FRI dinner, Wk4 SUN lunch and
  Wk4 MON lunch, and the vegan box on Wk4 SAT lunch.
- **Wk4 SUN lunch:** the vegan plate no longer gets the tzatziki (Tzatziki 160 → 150 portions).
- **Text fixes:** Turmeric is spelled right; "Falafel  Sandwich" loses its double space.
- **Unchanged:** the regular menu words, the section counts and the publication's recipe facts.
- **The soft-plate question was not asked:** splitting a box changes no dish, and answering it would have marked a meal
  "no soft plate needed".
- **Waiting on CODEX:** four vegan links to shared pots (Wk1 FRI, Wk2 SUN, MON, FRI dinner) stay until CODEX gives each
  pot its own vegan record (a CODEX data edition).
- **Receipt:** `docs/receipts/door_u1_split_boxes_2026-11-19.md`. **Gate:** `tests/u1_split_boxes_gate.mjs` (6). Independent review: SHIP
  (plating identical on all 84 meals). **After merge:** republish EXPO once (Review DOOR menu → Apply), or HUB shows its
  menu-drift banner for the three vegan lines.

## Recent (2026-11-19) — "Other plates the kitchen makes" (redesign S8, M13, `v31-standard.118`)
The editor's "Restriction-specific plates" (and, at breakfast, "Alternatives the kitchen makes") becomes **Other plates the
kitchen makes**, with one plain sentence on a plate not made (`doorFillKitchenAltInputs`).
- **Rows:** one per plate the meal has (`.mc-kalt-row`, an empty box hidden), and **+ Add a plate for…** for the rest
  (`doorRenderAddPlate`, `doorAddPlateRow`).
- **Each row (lunch and dinner)** says how many residents get the plate, equal to the plating sheet. A plate not made
  says where its residents eat instead (`DOOR_KITCHEN_ALT_NOT_MADE`).
- **Wording:** "Draft routing", "existing fallback" and "CODEX declarations" are gone ("Contains: …", "Allergens to
  check: …").
- **Unchanged:** the box ids and what Save stores. Breakfast keeps today's fields until U3/C1's breakfast plates are
  built.
- **Independent review (FIX FIRST), folded:**
  - P1: a missing anaphylactic plate was hidden and called normal. The row now shows whenever residents are contained,
    in red, in the sheet's words ("stays NOT READY until … named").
  - P2:
    - the gluten-free fallback names the house plate the sheet prints, and its row shows when gluten-free residents
      get it;
    - a plate not made counts the residents who would get it (it always read 0);
    - adding every hidden plate no longer marks an unchanged meal as changed.
  - Noted:
    - jargon left in the plain-plate picker ("clinical texture", "draft");
    - the static help text at load.
- **Gates:** `tests/other_plates_s8_gate.mjs` (2) and browser `tests/browser/other_plates_s8.mjs` (19, in CI; made-up
  residents; the fold's checks red on the pre-fold build).
- **Re-pinned with a dated note:** browser `plain_plate_options` (adds the Gluten free plate with + Add a plate for, and
  reads the new words).

## Recent (2026-11-19) — Menu Config on phones, tablets and wide screens (redesign S7, `v31-standard.117`)
- **On a phone (768 px or narrower) the Menu page** shows a day picker (`#mc-day-picker`, `mcSetPhoneDay`; today on the
  current week) and that day's breakfast, lunch and dinner cards instead of the sideways week. Every day column is
  tagged `mc-day-col`, and the picked one `mc-day-on`.
- **The meal view** is full screen on a phone and a side panel on a wide screen (1500 px or wider), under the header,
  with at least four days of the week and the header actions still usable (`.mc-open`, `body.mc-meal-open`). The Save
  footer stays in view in both. Below 1500 px on a computer it stays in the page.
- **On a phone or any touch screen**, the meal view's allergen pills (`.slot-pill`), clear (`.slot-clear`) and buttons are
  at least 44 px. The Menu Config header leaves more room beside ☰.
- **Gates:** `tests/phones_tablets_s7_gate.mjs` (3) and browser `tests/browser/phones_tablets_s7.mjs` (22, in CI): 390 and
  320 px phones, an 820 px touch tablet, 1280 and 1600 px screens; red on the build before.
- **Independent review (FIX FIRST), folded:**
  - P1: on a phone every dialog (Save's questions, halal, leave without saving) opened under the full-screen meal view,
    so the cook could be trapped. The panel now sits under the dialogs (z-index 190 < 200).
  - P2:
    - the footer covered the end of the meal on a phone;
    - the out-of-date bar covered Close (the panel starts below it, `doorPlaceMealPanel`);
    - at 1200–1440 px the side panel left only Sunday in view. It now starts at 1500 px, under the header.
  - Noted:
    - the week tabs reset the picked day;
    - the 44 px sizes are Edit Menu only (Special Meal keeps its sizes).
  - Re-pinned with a dated note: browser `menu_page_s6c` (closes the open meal first on a phone).

## Recent (2026-11-19) — the Menu page: no Edit mode, meal cards, and a More menu (redesign S6c, `v31-standard.116`)
- **No Edit mode.** Its button, banner, state (`editMenuMode`) and toggle are gone, along with "Leave Edit Menu". A
  meal card opens the meal view, and so does the `#menu-config/edit/…` link.
- **Meal cards** show the dishes; the families a cook scans for an anaphylaxis trigger, named in red (`MC_CARD_NAMED`:
  Peanuts, Tree Nuts, Sesame, Fish, Shellfish); Pork; the rest as a count ("+3 allergens", the full list in the hover
  text); and Spicy. This replaces a chip per tick. The swap, special, soft and "Changed today" marks stay.
- **More** holds Swap two meals, Special meal, Rex's week sheet and Replace the whole menu from a file
  (`details.mc-more`, closing after a choice, a click outside or Escape; the buttons keep their ids; on a phone it
  opens from the left edge, inside the screen). The toolbar shows More and Send to kitchen.
- **Moved to S7:** the meal view as a side panel on a desktop and full screen on a phone.
- **Gates:** `tests/menu_page_s6c_gate.mjs` (4) and browser `tests/browser/menu_page_s6c.mjs` (19, in CI).
- **Independent review (FIX FIRST), folded:**
  - P1: on a phone More opened off the left edge (from -129 px), so its items couldn't be read or tapped.
  - P2: a card with peanuts read only "8 allergens"; the anaphylaxis families and Pork are now named.
  - P3: Escape closes More.
  - The fold's checks are red on the pre-fold build.
- **Re-pinned with dated notes:** `menu_edit_deeplink` (no Edit mode to turn on), `phone_hidden_panels` (the banner
  went), `daily_entry_ask` (goHome asks one question), browser `rex_week_review` (opens More first).

## Recent (2026-11-19) — one meal view; the old meal panel and Test Meal are retired (redesign S6b, D5, `v31-standard.115`)
D5, Jason 2026-11-19: "Follow lean".
- **Clicking a meal in Menu Config opens the meal view** (`handleMealCellClick` → `openMenuEdit`), with or without Edit
  mode.
- **Retired with their code:** the old meal panel (`#mc-edit-panel`: Routing / Swap Meal / Edit Flags and its Make
  Permanent; `openMealEdit`, `applyMealSwap`, `makePermanent`, `revertMealSwap`, `saveEditFlags` and their helpers) and
  the Test Meal sandbox (`testMealActive`, `#mc-test-meal-panel`, `generateTestPlating` …). Their replacements:
  - What changes shows the routing;
  - "Just on <date>" replaces Swap Meal;
  - the ticks are in the editor;
  - an every-week Save is the permanent change;
  - "Put back the original" restores the copy.
- **Kept:** ↩ Undo Last, the Change Log, and the Active Swaps banner's Make Permanent and Revert. Special Meal and Rex's
  review are left for their own pass.
- **Found and fixed:** with no sides of its own, a halal main changed in the editor left the stored halal line, which the
  sheet prints first, so the halal plate kept the old dish. A halal main changed since the meal opened now replaces it
  (`doorHalalMainChangedSinceOpen`). One not changed, or emptied, keeps it (blank would make the sheet invent
  "Halal <main>").
- **Independent review: SHIP.** P3s folded: an emptied halal main keeps the stored line, and the leftover Test Meal
  print class is gone. Noted, not changed:
  - "Just on" refuses breakfast, which the old Swap Meal tab allowed, though no sheet read a breakfast swap;
  - a Swap Slots pair is taken back with two Reverts, one per date.
- **Gates:** `tests/one_meal_view_s6b_gate.mjs` (3) and browser `tests/browser/one_meal_view_s6b.mjs` (8, in CI). The halal
  case is red without the fix.
- **Checks moved to the new paths, with dated notes:** `restore_original` (Make Permanent → the every-week Save; Revert to
  Original → `revertMenuEdit`; the swap case → `revertSwapFromBanner`), `make_permanent_whole_dish`,
  `slot_swap_whole_meal`, `anaph_matrix`, `kitchen_alternatives` 7/9, `menu_words_kept_s4a`, `phone_hidden_panels`,
  `publish_menu_ask`, `recipe_attach_s3_meat_union` (the Test Meal parity check retired with Test Meal), `site_guard_g1`
  (node and browser), `swap_revert_reaches` 4d, `what_changes_s5b`.

## Recent (2026-11-19) — a meal can change just on its next date (redesign S6a, D1, `v31-standard.114`)
D1, Jason 2026-11-19: "Go with lean". The meal view opens on **This change is for: Every week / Just on <date>** (the
slot's next service; `#mc-when-choice`, `doorRenderWhenChoice`, `doorSetSaveWhen`, `_doorSaveWhen`).
- **How "Just on" saves:** Save asks its usual questions, then writes a one-date entry to `meal_swaps.json`, the way
  Swap Slots stores a moved meal (`doorSaveJustOn`).
  - The entry holds `specialName`, `veg`, `_flagsRaw` (pork never halal), `_rotationSlot` and the whole meal in `_meal`.
    `_meal` is built by the every-week writer on a copy and carries `_meal[''] = specialName`.
  - The plating sheet, the routing file, EXPO and HUB read it as a swap ("Swap for Nov 23"); no `kind` is added.
  - The every-week meal is never written. The swap's revert takes it back.
- **Refused** (`doorJustOnTarget`): breakfast (the dated readers read lunch and dinner only), and a date that already
  holds a special meal or a one-date change.
- **What changes** says "just on <date>".
- **Independent review (FIX FIRST), folded:**
  - P1: a one-date change that kept the meal name (ticks or lines only) was hidden from Active Swaps as a no-op, so it
    could not be reverted. Entries now carry `_oneDate: true` (additive; EXPO ignores it), and `_isNoopSwap` never
    hides them.
  - P2: every one-date change read as "1 unpaired swap"; the orphan check now skips them.
  - P3:
    - ↩ Undo Last points to Revert;
    - the change log and Recent Activity name it;
    - "Changed today" on the card is for every-week changes only;
    - the saved line is no longer amber;
    - the answer-only and repair shortcuts are skipped in date mode (they write the every-week meal).
  - Re-pinned with a dated note: `save_in_view_s5a` 3 (only "this computer only" reads as a warning).
- **Gates:** `tests/just_on_date_s6a_gate.mjs` (3, red on `main`) and browser `tests/browser/just_on_date_s6a.mjs` (17, in
  CI). The browser gate covers:
  - the entry, read by EXPO's rules, and the plating sheet serving it on that date;
  - the same whole meal an every-week save of the same change writes;
  - revert;
  - the three refusals;
  - phone width.

## Recent (2026-11-19) — Save asks only what it must (redesign S5c, D3, `v31-standard.113`)
D3, Jason 2026-11-19: "Follow lean on D3".
- **Still asked:**
  - halal, only when the meat it is about changed since the meal opened (`doorMeatChangedSinceOpen`, the open snapshot
    `doorSaveAskSnapshot`);
  - **any allergen coming off**, whatever the main did (a dish tag switched off, a side cleared or relinked): asked
    with **keep as the default** (`doorAllergenRemovals`, `doorRemovalQuestion`);
  - the old dish's meat and routing marks (`DOOR_MEAT_MARKS`: Pork, Beef, Chicken, Turkey, Processed Meat, Carb-swap)
    still follow the dish as W3a ruled, so a different main takes them off by default (`doorTicksQuestion`);
  - a new anaphylactic conflict, in red, before anything is written (`doorAnaphSaveQuestion`: a room this save moves
    onto the anaphylactic plate, or a newly added dish whose label is not checked while anaphylactic residents are on
    the list; `doorAsk` gains `danger`).
- **Lines in What changes instead of questions:**
  - a box that reads like more than one dish;
  - held words: they stay out of the meal, the saved line names them, and with nothing else changed Save saves nothing
    and says so with the meal left open;
  - the soft plate: still asked when a soft resident is on the list and a dish changed (`doorSoftQuestionNeeded`), and
    always with no resident list.
- **Gates:** `tests/save_questions_s5c_gate.mjs` (5, red 5/5 on `main`) and browser `tests/browser/save_questions_s5c.mjs`
  (10, in CI, red on `main`; made-up residents).
- **Re-pinned with dated notes:** `save_dialog_styled` (three doorAsk questions), `ticks_follow_dish`, `w3e_slot_commit_ticks`,
  `recipe_search_s1` (the note under the box offers the held-word choices), `recipe_binding_v7` (run-on is a line),
  `menu_save_message` (the saved line names held words), `typed_dish_s3` (the unchanged-Save check), browser
  `menu_edit_no_silent_change` 2b (held words alone write nothing and keep the meal open), browser `halal_context_race`
  (each forced save also clears the open snapshot, so the meat reads as changed).
- **Independent review (FIX FIRST), folded:**
  - P1: only a main change asked; an allergen switched off on a dish came off silently. It is now asked whatever the
    main did.
  - P2: keep-by-default also kept the old dish's Pork mark (the Week 3 halal failure). Meat marks now follow the dish
    again.
  - P2: held words were dropped when the meal reopened after a Save; they now stay in their box with their note.
  - P3:
    - the anaphylactic question names the roommates it contains;
    - a check that cannot run holds Save and says so;
    - the soft line shows only when someone eats soft and says the sheet will ask for a plate;
    - the dish snapshot covers every box and line version;
    - the held-words message is grammatical.
- **Found while building, fixed:** the draft-changed check counts held words, so with Save no longer asking, a box
  holding only unsaved words made Save rewrite the meal (the H2 class). Save now decides whether the meal changed with
  held words set aside (`doorDraftDirtyWithoutHeld`).

## Recent (2026-11-19) — Edit Menu says what a change does before Save (redesign S5b, `v31-standard.112`)
Once a meal differs from how it opened, **What changes** (`#mc-what-changes`) shows, for the every-week meal:
- **The plates:** each plate's allergens before → after, with what is new (amber) and what comes off. Before is the
  stored meal with no dated meal (`doorPlateFactsFor(…, { noDated: true })`); after is the draft (S2b's
  `doorDraftPlateFacts`).
- **Who moves:** the residents who change plates, counted by plate (`doorSeatsForFacts`: anaphylactic containment, then
  `computeSections`, as the sheet seats them; `doorWhatChanges`, `doorWhatChangesHTML`).
- **Anaphylactic rooms:** named, in red when the meal now holds their allergen; otherwise "not affected".
- **A replaced swap:** an upcoming one-date change of the slot is named as replaced (Save already clears it).
- **No resident list on this computer:** reads "counts not available", never "none".

Display only: nothing saved or published changes. Gates `tests/what_changes_s5b_gate.mjs` (3, red 3/3 on `main`) and
browser `tests/browser/what_changes_s5b.mjs` (12, in CI, red on `main`; made-up residents). On all 56 lunches and dinners,
with Egg and Peanuts ticked, the counts equal `computePlatingData` before and after. A meal with a swap on its next date
still shows the every-week moves.
**Independent review (FIX FIRST), folded:**
- **P2:** an added dish whose label is not checked sets no flag, so nobody moved and the panel said "not affected". It
  now names the dish ("Label not checked") and tells the anaphylactic rooms to check its label before serving; it
  never says "not affected" while a label is unread.
- **P3:**
  - a special meal on the next date is said to stay, and a swap under it is "cleared", not "replaced";
  - the after side never reads a legacy edit (Save deletes it);
  - one line says Save may still ask about old ticks or halal meat;
  - the live region is rewritten only when its text changes.
- **Also fixed:** S2b's summary printed "[object Object]" for a dish whose label is not checked.

Browser gate 15.

## Recent (2026-11-19) — Edit Menu groups the dishes into plate cards (redesign S4b, `v31-standard.111`)
The dish boxes sit in the plates they make (`DOOR_PLATE_CARDS`): **Regular plate** (main dish, side, vegetable side, also
served, event name), **Vegan plate** (vegan main, only on the vegan plate), **Halal plate** (halal main, only on the halal
plate, no-pork main), each with one line on what it gets. Boxes read in kitchen words (`DOOR_SLOT_KITCHEN_LABEL`), sentence
case, with no "optional" tags. The vegan and halal choices under a side fold into one line ("Same on the vegan and halal
plates · change"), open when one differs. The "Seasonal Veg" quick pick is gone (the house rule names the vegetable). Every
box keeps its id and the saved meal is unchanged; the Special Meal editor is untouched. Gates `tests/plate_cards_s4b_gate.mjs`
(3, red on `main`) and browser `tests/browser/plate_cards_s4b.mjs` (9, in CI: every box in its plate card on all 84
meals at 1280 and 390 px, no optional tag, differing choices open, opening changes nothing).

## Recent (2026-11-19) — Save is always in view; the meal stays open after Save (redesign S5a, `v31-standard.110`)
The walkthrough found Save 3,200 px down the page and the result only a toast. A footer (`#mc-menu-edit-footer`) is pinned
to the bottom while a meal is open (sticky; fixed on a phone, where sticky does not stick): the regular plate line from the
plate summary, **Put back the original** and **Save**. Close stays by the title. Save is grey until the meal differs from
how it opened, or a checked label waits to be written (`doorRefreshSaveBar`). After a real Save the meal stays open and the
footer says what the toast says, with the time (`doorStayOnSavedMeal`, `doorSetSaveStatus`). The change log records who
(`by`), and a meal card in Menu Config says "Changed today by <name>" (`doorChangedToday`). Gates
`tests/save_in_view_s5a_gate.mjs` (4, red 4/4 on `main`) and browser `tests/browser/save_in_view_s5a.mjs` (11, in CI: Save on
screen at 1280×900 and 390×860 mid-meal, grey until a change, the saved line, the card). Re-pinned with dated notes:
`menu_save_message_gate`, `restore_original_gate` (the question says "Put back the original?").
**Independent review (FIX FIRST), folded:** P2-1, Save stayed grey while typing in a dish box (the box commits on blur),
so the first click was lost; Save now follows every input and change in the open meal. P2-2, a meal left open after Save
held an out-of-date page's reload for good; only unsaved changes hold it now. P3: the label-repair, answers-only and Put
back paths stay on the meal too; leftover "Reset" and "Save Edit" words; no jump to the top after Save; "Changed today"
reads the newest entry. Found by the new click test: the toast sat over the pinned Save and took its clicks; it now sits
above the footer and lets clicks through. Browser gate 15.

## Recent (2026-11-19) — a real edit rewrites only the dish that changed (redesign S4a, D4, `v31-standard.109`)
D4, Jason 2026-11-19: "Follow lean". Save rebuilt the whole menu line from the dish boxes (in box order, joined with
", " or " & "), so changing one side reworded meals EXPO, HUB and the sheets read. Now `doorEditedMealName` keeps the words
the meal opened with (`_doorWordsAtOpen`, taken before the draft baseline): a changed dish has its words replaced where they
stood (`doorKeepMenuWords`, found whole, then without case), a dish taken out loses its words and one separator, a new dish
goes at the end. **Independent review (FIX FIRST), folded:** dishes are matched as whole pieces between separators
(`doorWordPieces`, `doorFindDishRun`: exactly one run of whole pieces, any case), never inside another dish (Broccoli in
"Beef and Broccoli"); edits are placed on the words as they opened and overlapping ones rebuild; a new dish is added unless
it is already a whole piece; the Event Name keeps its dash. A changed Event Name, a box not exactly one piece run, or a
legacy edit rebuild from the boxes as before. D4 covers the regular line; the vegan line is still built from its boxes
(W3b reads all 55 back unchanged). Save, the
plate summary and "Will save as" read it. Gates `tests/menu_words_kept_s4a_gate.mjs` (4, with the review's cases) and browser
`tests/browser/menu_words_kept_s4a.mjs` (3, in CI): a one-dish edit on every published meal (84) leaves every other word
as written; on `main` 40 meals were reworded. Re-pinned with dated notes: `plate_summary_s2b`, `slot_editor_live_commit`,
`w3e_slot_commit_ticks`. The plan's ST step is folded into each slice (behaviour gates, re-pins as code moves).

## Recent (2026-11-19) — another site picked: DOOR refuses to change or send Rexdale's data (multi-site plan G1, `v31-standard.108`)
Slice G1 of `conc-kitchen-house/docs/HOUSE_MULTI_SITE_MENUS_PLAN_2026-11-18.md` (§2, §6). The menu, resident list,
routing, swaps, special meals and rules live under storage keys with no site in them, and every published file is
stamped `rexdale`, so editing with Lansdowne picked overwrote Rexdale's files with no warning.
- **One check, one message:** `doorSiteEditable()` reads the picked site through the HOUSE registry (`doorHouseSiteFor`,
  key or alias, any case); only Rexdale is editable. `doorSiteGuard()` refuses with `DOOR_SITE_GUARD_COPY` ("DOOR's
  published menu and resident list are Rexdale's. Switch to Rexdale to change them. Other sites' menus come later.") and
  turns the banner red; `#door-site-guard-banner` shows quietly while another site is picked.
- **Refused first, before anything is read or written:** 57 actions found through the callers of every storage writer
  and the publisher: Edit Menu save (and its writers), Edit Flags, Make Permanent, swaps (apply, revert, clear, Swap two
  meals), special meals, Use the published one, Rex's week sheet, Menu Config upload, Send to the kitchen, Enter
  Changes (queue, edit, direct save), Generate and Undo Generate, the resident-list import and Needs Review answers, the
  Intake Portal, the anaphylactic list, notes and compliance actions, revert a resident, seed from roster, ↩ Undo Last,
  and Settings' allergen and routing rules.
- **Sends:** the publisher skips with reason `other_site` before any read (the outbox keeps the work; the device banner
  names it); the outbox drain and side publishes send nothing; `ghPushFile` / `ghPushFilesAtomic` refuse as a backstop.
  Incoming syncs, reading, viewing and printing are unchanged; the picker still changes paths, labels and notes; nothing
  published, no `_meta.version` or schema changes.
- **Gates:** `tests/site_guard_g1_gate.mjs` (5, red 5/5 on `main` `7f8483b`) and browser `tests/browser/site_guard_g1.mjs`
  (14, in CI, red on `main`: with Lansdowne picked every action refuses in words, no storage key changes, no file is
  written, a send skips as `other_site` and stays in the outbox; back on Rexdale the same actions work). Made-up residents only.
- **Independent review (FIX FIRST), folded:** P2-1, before the picker is set up at load the site saved on this computer
  counts (a boot send such as the past-swaps cleanup went out for a computer saved to Lansdowne); P2-2, the resident-list
  import is refused before a list is read (its review wrote shared tag rules and silenced Rexdale's daily-import prompt);
  P3, the banner is quiet again on another site, and back on Rexdale the other-site skip clears and the outbox is sent.
  Noted, not changed: an action started on Rexdale whose kitchen read is still running when the site is switched still
  saves locally (its send is refused); a write already queued on Rexdale still runs.

## Recent (2026-11-19) — a typed dish says what it contains (redesign S3, `v31-standard.107`)
D2, Jason 2026-11-19: "Follow lean". A typed dish (no recipe) is answered when someone said what it contains
(`declared: true`, which "Nothing to declare" sets) or when it carries an allergen tick (`doorTypedDishUnanswered`;
Spicy or Carb alone is not an answer). In Edit Menu a dish typed now reads amber, "What does … contain? Tick each allergen
below, or Nothing to declare"; one the meal opened with reads quietly, "Allergens not answered yet" (`SLOT_TYPED_AT_OPEN`,
taken before the draft baseline, so opening changes nothing); the plate summary names both. A tick on a typed dish answers
it. Menu Config lists the typed dishes not answered, each meal linked (`#mc-typed-unanswered`,
`doorMealsTypedUnanswered`: 89 on 46 published meals). The marker travels in the saved `_slots` (additive; EXPO ignores
`_slots`, HUB reads only `recipeId`). Rex's import marks a dish its review ticked (an allergen, not Spicy or Carb alone).
The Special Meal editor keeps no per-dish allergens; line versions (`lines.*`) are not asked about yet.
**Independent review (SHIP), folded:** a typed main carries the whole meal's ticks and a renamed dish the old dish's
ticks (`_carried`, never saved), so neither counts as an answer; answering only (nothing else changed) writes just the
markers into the stored boxes (`doorAnswersOnly`, `doorWriteAnswersOnly`), never rebuilding the menu words; the list's
links read in dark mode. Gates `tests/typed_dish_s3_gate.mjs` (6, red on `main` `14d6198`) and browser
`tests/browser/typed_dish_s3.mjs` (23, in CI, red on `main`).

## Recent (2026-11-19) — Edit Menu shows each plate as it will be served (redesign S2b, `v31-standard.106`)
- **The summary:** under "Will save as", the regular, vegan and halal plates' allergens, worked out by `doorPlateFacts` on
  the meal as Save would write it (`doorDraftPlateFacts`: the overlay copied, `doorWriteEditorMeal`, the menu read as
  plating reads it, the override always put back). A dish whose label is not checked shows in amber; a tick no dish names
  reads "Added by hand (no dish names it)" (`doorHandAddedTicks`). Save and the summary share one writer
  (`doorWriteEditorMeal`) and one meat reader (`doorEditorDetectMeat`). The editor's own egg and mustard check for the
  vegan plate is gone: the preview reads plating's.
- **D8** (Jason, 2026-11-19: "Follow lean"): a dish on the halal plate whose own name says pork (`doorHalalPorkDishes`)
  is named in red, and the plate's CONTAINS says PORK. A copied pork tick on a halal chicken dish (Wk4 FRI Tandoori
  Chicken) stays stripped. Today no meal has one: plating and the routing file are byte-identical.
- **Found by the summary census and fixed:** re-saving a Monday breakfast ("Pancakes, turkey bacon, …") added a false
  Pork tick (it made the meal a pork day and cleared its halal mark); Save no longer reads "turkey bacon" as pork.
- **Gates:** `tests/plate_summary_s2b_gate.mjs` (3, red 3/3 on `main` `7d33af4`) and browser
  `tests/browser/plate_summary_s2b.mjs` (8, in CI, red on `main`): every published meal opens with a summary equal to
  plating's every-week facts, and opening it changes nothing. Re-pinned with dated notes: `kitchen_alternatives`,
  `line_sides`, `make_permanent_whole_dish`, `recipe_attach_s3_meat_union`, `restore_original`, `stale_flags_banner_retired`.

## Recent (2026-11-19) — one function for a plate's facts (redesign S2a, `v31-standard.105`)
The plate part of `computePlatingData` moved, unchanged, into `doorPlateFacts(dayData, period, { dated, menuEdit })`
(reads no resident); `doorPlateFactsFor(week, day, period, { noDated })` plates the every-week meal on a swap date. The
editor's summary (S2b) and What changes (S5b) will read it, so a preview can't disagree with the sheet. Proof: all 84
meals' plating data, sheet HTML, workbook sheets and `routing_by_meal.json` byte-identical on today's data
(`docs/receipts/door_plate_facts_s2a_2026-11-19.md`). Gate `tests/plate_facts_s2a_gate.mjs` (3), red 3/3 on `main`.
Re-pinned with dated notes (the sandboxes load the new function): `door_rules_plates_d2b`, `label_unchecked`,
`make_permanent_whole_dish`, `restore_original`, `routing_replay`, `w1b_safe_side_ticks`, `yoghurt_swap`,
`kitchen_alternatives`, `vegan_plate_dishes`, helper `corn_gate_runtime`. Independent review: SHIP. The routing replay's
sheet reader is brought up to date (notes with a colon, the anaphylactic row's icon): 0 disagreements on today's data.

## Recent (2026-11-19) — Edit Menu's search finds the recipe, never one a plate refuses (redesign S1, `v31-standard.104`)
Plan `docs/DOOR_MENU_EDIT_REDESIGN_PLAN_2026-11-19.md` (status owner); D7, Jason 2026-11-19: "Follow lean".
- Any words in any order (`doorRecipeMatchRank` rank 4: "pork adobo" finds "Adobo Pork/Chicken/Tofu (…)"). A regular
  box (main, starch, veg side, extras) lists fitting recipes first, then **Other recipes** (only the category relaxes).
- `doorSlotRefusal` / `doorLineRefusal`: the vegan boxes never offer a recipe listing Milk, Eggs, Fish or shellfish, or
  one off the vegan line (unless CODEX vegan-friendly); the halal, no-pork and halal-extras boxes never a recipe whose
  name says pork (a "Halal …" name is fine). A refused recipe shows greyed with its reason, never pickable; `slotSelect`
  refuses it. `recipeMatchesSlotDef` is unchanged (Rex import and the Special Meal editor read it).
- A click away from a recipe name links nothing: the words are held (W3e, kind `exact`) and Save asks "Link the
  recipe?". Enter on the name, a pick or Link on the card still links.
- The vegan and halal "gets instead" boxes link no recipe the line refuses and suggest only allowed ones.
- No saved link changes. Three published Vegan Alt links name a pot made in several versions (Wk2 SUN, MON, FRI dinner); they
  stay linked, but could not be linked again once cleared (raised with Jason).
- **Independent review (FIX FIRST), folded:** P1-A, words naming a refused recipe exactly were saved as a typed dish
  with no allergens; now they are refused out loud and held (kind `refused`, "Put the box back"), on a blur, Enter, the
  typed-dish row and the "gets instead" boxes (the open-time read-in still links by name). P1-B, the vegan "also gets"
  and "gets instead" boxes let meat through; the vegan line now also refuses CODEX `veganFriendly: false` (a missing or
  null flag is not a refusal). P2: "Link to …?" never offers a refused recipe. Second review (FIX FIRST): putting a
  refused box back from the Save question left the meal as it opened but still wrote it; Save now checks again and writes
  nothing (browser gate 2b, which also found the card button missing from the allowed inline handlers).
- Gate `tests/recipe_search_s1_gate.mjs` (10), red on `main` `d7a3e65`. Re-pinned with dated notes: `door-smoke`,
  `label_unchecked_gate`, `recipe_binding_v7_gate`, `vegan_friendly_gate`, browser `menu_edit_no_silent_change` (37).

## Recent (2026-11-19) — Edit Menu changes nothing nobody chose (walkthrough H2 + H4, `v31-standard.103`)
Jason, 2026-11-19: "fix the two defects first", from the Edit Menu UX walkthrough (42 findings; before/after mockups in
the redesign page). **H2:** a meal opened and saved with nothing changed rewrote its menu text from the dish boxes
("Pancakes, turkey bacon, fruit & yoghurt" became "Pancakes & turkey bacon & fruit & yoghurt"); `saveMenuEdit` now writes
nothing when the draft matches the meal as opened (`doorMenuDraftIsDirty`) and says so. **H4:** opening a meal focused the
Main box, and clicking away from a typed dish re-read its words and linked a recipe of the same name, swapping its
allergens (Wk4 SAT lunch lost Gluten, Dairy, Chicken); `openMenuEdit` focuses nothing, and `slotAutoSave` /
`smSlotAutoSave` leave an unchanged typed dish as it is. Typing a recipe name on purpose still links it. Gate
`tests/browser/menu_edit_no_silent_change.mjs` (27, in CI), red 12/19 on `main` `a1059f4`; `halal_context_race`
re-pinned (dated: each save marks the draft changed). A real edit still rebuilds the menu text from the boxes; the
redesign keeps the wording. **Independent review (FIX FIRST), folded:** P1, the "re-save the meal" step for a label
checked since (and a dish tick missing from the meal) relied on an unchanged Save; now `doorOpenRepairTicks` spots
ticks the stored meal lacks and `doorRepairMealTicks` writes only those ticks (and the dish boxes), never removing one,
menu words untouched (gate cases 5, red 4/27 on the unfolded `4b00eb7`, and 6, a real change still saves). P3: the meal
heading takes keyboard focus on open (at once). An unchanged Save no longer clears a leftover swap or legacy edit of the slot.
Second review (FIX FIRST), folded: P2, a vegan or halal line version waiting on its label counts too; P3, Carb-swap found
on open is not written, and dish boxes behind the menu words are not overwritten by the repair. Gate 35 checks, red 4/35
on the first fold `0630d92`.

## Recent (2026-11-19) — saved ticks follow CODEX, add only; the allergen facts rule; the badge says what CODEX lists (C4 / U2, `v31-standard.102`)
Jason, 2026-11-19: "Follow lean". The 42 linked slots whose saved ticks differ from CODEX were compared; none left a
resident unwarned. 23 slots took CODEX's newer families (mostly Beans and Mushroom), add only, publication 36. Spicy (the
kitchen decides) and Butter Chickpeas' Milk (awaiting its CODEX removal) were left out. `docs/DOOR_ALLERGEN_FACTS_RULE.md`
writes down the rule DOOR follows. In the editor, beside a good link, "CODEX lists Beans, not ticked here" with **Add them**
(`doorSlotRecipeChanged`, `doorAddCodexTicks`: reads only the CODEX list, never adds Spicy or the meal marks, never
removes). Gate `tests/recipe_changed_badge_gate.mjs` (5), red 5/5 on `main` `04eb4ac`; `label_unchecked_gate` 6 re-pinned
(dated).

## Recent (2026-11-19) — a No Dairy resident's breakfast note names the vegan yoghurt (call 4, `v31-standard.101`)
Jason, 2026-11-19: "Follow lean". On a breakfast plate that serves dairy yoghurt (`doorYoghurtPlates`, keyed as the label
check is; `doorNamesDairyYoghurt` reads "fruit & yoghurt" and "lactose-free yoghurt" as dairy, "DF", "dairy-free",
"vegan" or "coconut" yoghurt as not), a No Dairy or Lactose Intolerant resident's note reads "dairy-free: vegan yoghurt"
(`doorYoghurtSwapFor`, in `doorSectionLineNotes` and `doorRegularServiceNote`). Breakfast only; the flag is not
enumerable, so menu text, routing, counts and published files are unchanged. Gate `tests/yoghurt_swap_gate.mjs` (4),
red 4/4 on `main` `9eff740`.

## Recent (2026-11-19) — the label check reads the alternative plates (call 3, `v31-standard.100`)
Jason, 2026-11-19: "Yes follow lean". A bought item whose label is not checked was noted only on the regular, vegan,
halal and no-pork plates. `doorPlatesLabelUnchecked` now also lists the gluten-free, diabetic, no-dairy, no-egg /
mustard, bland and soft plates (each from the dish the kitchen names, by exact recipe name, else the regular plate it is
made from) and the anaphylactic plate; `doorSectionLabelPlate` maps each section to its plate. An anaphylactic resident
is still checked against every plate. Today no recipe is unchecked, so no sheet changes. Gate: `label_unchecked_gate`
test 15 (red on `main` `f89e9a8`), tests 7 and 13 re-pinned (dated). Five build-stamp checks now accept three digits.

## Recent (2026-11-18) — a recipe whose label is not checked is unknown, never safe (C2 DOOR half, `v31-standard.97`)
Plan `docs/DOOR_BACK_ON_TRACK_PLAN_2026-11-18.md` §5 U3, §9 C2 (Jason, 2026-11-18: "follow lean"). CODEX bought items (Rice Chex, Silk coconut yogurt, Kirkland oat and soy drinks) will arrive with `allergens: null` (not checked) until someone reads the package. DOOR ships first; CODEX's projection still turns null into [] until its own PR.
- **One rule:** `doorRecipeLabelUnchecked(r)` (shared-recipes core): allergens not a list, or `labelUnchecked: true`. The shared overlay keeps null as null, never [] or None. Option C: a shared null over a CODEX list with real allergens keeps that list and marks it `labelUnchecked` (never a removal); over [] it stays null. The flow block reads such a recipe as unknown.
- **Linking** (Edit Menu, Special Meal, line versions, Rex's sheet): no flags from the recipe, and the slot carries `labelUnchecked: true` (saved in `_slots`, additive; a special meal saves the slot ids). The editor shows an amber "label not checked" tag on the card and "<dish>: label not checked" under Will save as. Shown, the mark is read again from today's list: checked since, the slot takes the recipe's flags (hand ticks kept) and the mark goes at the next Save. Save is never blocked.
- **Plating:** `doorPlatesLabelUnchecked` lists each plate's unchecked dishes (regular, vegan, halal, no pork; `doorLinePieces`) on the meal flags, not enumerable. `doorSectionLineNotes` and the Regular notes add "check label: <dish>" for a resident with an allergen restriction; an anaphylactic resident reads "ANAPHYLACTIC: check label: …" on the red anaphylactic row style (preview, print, XLSX). Routing and counts unchanged; no new block.
- **Proof on today's data:** every plating sheet (84 HTML, 56 XLSX) and `menu_current`, `door_state`, `registry_summary`, `routing_by_meal` and the flow recipe input built before and after in Chromium: byte-identical (timestamps aside).
- **Gate:** `tests/label_unchecked_gate.mjs` (9), red 9/9 on `main` `1faaca8`. Suite 997 pass, 1 skipped. CI browser contracts pass except `plain_plate_options` (red on `main` too) and `menu_flow_f6_delivery`'s known timing check.
- **Independent food-safety review (FIX FIRST), folded the same day:**
  - P1: a dish read by name (26 of 28 breakfasts have no slots) is checked too: `getVegAltAllergenStr(mealVeg, out)` hands back the unchecked recipes it matched, and `doorTextUncheckedDishes` reads exact names (any case) in the regular, vegan and halal texts. A vegan plate holding such a dish is never `_vegAltSafe` (unknown is not safe), so No Egg / Mustard residents are not moved onto it.
  - P2-1: a slot reads every record of its name in any case (`doorSlotRecipesToday`); one not checked makes it not checked, and a marked slot whose recipe left the list stays not checked. A slot with no mark whose recipe is missing reads as before (offline lists lack many linked recipes).
  - P2-2: a slot linked while not checked, whose label is checked now (`doorSlotLabelState` `checkedSince`), says on the plate "<dish> label checked since: contains …, re-save the meal"; Menu Config's `#mc-label-resave-banner` lists those meals (`doorMealsToResave`). Published flags never change by themselves.
  - P2-3: on a plate DOOR cannot read (gluten free, soft, no processed, the kitchen's bland plate) an anaphylactic resident gets every unchecked dish of the meal, in red.
  - The recipe search preview says "label not checked". Gate grows to 14, the five new cases red 5/5 on `8c07d54`. Suite 1002 pass, 1 skipped. Today's data re-proved byte-identical against `main`.

## Recent (2026-11-18) — the switched-off private-data work is gone (`v31-standard.94`)
Jason, 2026-11-18: roll back the private data repository and serving protocol, and leave no dead code. **Owner of this line now: `docs/DOOR_BACK_ON_TRACK_PLAN_2026-11-18.md`** (the staff-ready and plating-reconciliation plans are frozen).
- Removed from `index.html`, never used: the `private-*`, `canonical-*` and `serving-*` blocks (#213, #214, #217, #218, #220–#224) and #205's breakfast resolver. Their gates, fixtures and schemas went too; the review notes are in `docs/archive/private-serving-2026-11-18/`. HUB and CODEX dropped their copies in the same change.
- Kept: `flow-validity` (live F4), #219's grouped plating warnings, #203/#204/#215.
- Privacy follows the HOUSE ledger plan: make this repository private, then remove the raw-read fallback.
- **Don't bring it back.** A new protocol, private store or "inactive foundation" needs a call from Jason first.

## Recent (2026-11-17) — a swapped pork meal is never halal-certified (`v31-standard.84`)
EXPO walkthrough finding A2-P1-1 (conc-kitchen-expo `docs/EXPO_WALKTHROUGH_AUDIT_REPORT_2026-11-17.md`, area 2 P1-1); Jason, 2026-11-17: EXPO ships its own guard, DOOR its half in a paired PR. Swap Slots of Wk4 THU lunch (beef lasagna) ⇄ FRI lunch (Pork Tacos Al Pastor) wrote the Nov 19 half of `meal_swaps.json` as the pork meal with `halalCertifiedMeat: true` (in `_flagsRaw` and `_meal._flags`). EXPO plans a halal plate only for a meal not marked halal-certified, so EXPO and HUB planned no "Halal chicken al pastor" while DOOR routed 56 halal plates.
- **Cause:** not the other slot. The swap copies each slot's own ticks. FRI lunch's own ticks in `menu_overlay.json` kept the mark from the Nov 11 week sheet (which replaced a beef lasagna). Only the menu export cleared a pork meal's mark (`buildMenuJSON`), so `menu_current.json` read false; Swap Slots reads `getMenuData()`, which didn't. `hasChicken` on the pork half is FRI's own (its halal chicken line), as published.
- **Fix:** one owner, `doorPorkNeverHalal(flags)` (with `doorDatedEntryPorkNeverHalal`, `doorDatedStorePorkNeverHalal`, `doorMenuPorkNeverHalal`). Applied to the menu as read (`getMenuData`), every tick writer (`doorSetMealFlags`), both halves of a swap (`executeSlotSwap`), the dated-meal reader (`doorDatedMealFlags`), swaps and special meals as loaded, saved and published (`load/saveMealSwaps`, `load/saveSpecialMeals`, `doorPublishCapture`). Copies only, never mutates; the stored overlay keeps its stale tick until next written. No schema change: EXPO reads `_flags` as before.
- **Gate:** `tests/swap_pork_never_halal_gate.mjs` (6), red 5/6 on `main` `ef8cca3`. Suite 1036 pass, 1 skipped; the 26 CI browser gates pass (`menu_flow_f6_delivery` flakes on a timing check on `main` too). EXPO's `build_sets.mjs dated`, rerun on this DOOR: the Nov 19 half is `halalCertifiedMeat: false`, Nov 20 `true`, routing unchanged (Halal 56).
- **Pair:** EXPO's walkthrough-fix stack (a halal-certified mark on a pork meal never drops the halal line). Either can merge first.

## Recent (2026-11-16) — registry_summary.json publishes the anaphylactic trigger flags EXPO reads (`v31-standard.74`)
EXPO's job panel field test, deferred call DC18 (conc-kitchen-expo `EXPO_JOB_PANEL_FIELD_TEST_ACTION_PLAN_2026-11-14.md` §6); Jason, 2026-11-16: "Open both pairs now". EXPO's anaphylactic check reads `anaphylactic_trigger_flags` (meal flag names) and `anaphylactic_trigger_tags` from `registry_summary.json`; DOOR never wrote them, so in production EXPO's check read no anaphylactic resident and a peanut or coconut meal raised nothing in EXPO or on HUB.
- **What it publishes** (`doorAnaphTriggerSummary`, read by `buildRegistrySummaryJSON`): the union, over every anaphylactic resident (`doorIsAnaphResident`), of the scoping the lockout acts on (`getAnaphDisplayAllergens`: `anaphTags` when set), each tag mapped through `anaphTagMealFlags`. Flag names and tag labels only: no room, no resident (the file is served on Pages). `_meta.version` stays 30 (additive fields; EXPO already reads them).
- **Coverage** (Jason, 2026-11-16: "build the pair"): `anaphylactic_residents_mapped` counts the anaphylactic residents whose every allergen became a meal flag (a resident anaphylactic to oats, which has no flag, or with no allergen recorded, is not counted; a non-allergen tag such as No Pork doesn't count against them). EXPO's badge goes quiet only when it equals `flags.anaphylactic`; a single list of flags can't say whether a resident was left out. A count only, no room.
- **Gate:** `tests/anaph_trigger_flags_dc18_gate.mjs` (6), red 5/5 on `main` `54b6c75`; test 6 (the count) red on `ac1d1bc`. Re-pinned with a dated note: `anaph_flag_everywhere_gate` (its context loads the map and scoping the summary now reads). Suite 933 pass, 1 skipped.
- **Pair:** the EXPO PR adds kitchen words for the flags DOOR can now publish that EXPO's conflict list had no words for (Shellfish, Coconut, Nightshades, Beef). Either can merge first: EXPO reads the fields when they appear.

## Recent / decision (2026-11-15) — DOOR gets the heavier HOUSE lettering
Jason asked for DOOR to match the chunkier CODEX example. The wordmark now uses DM Sans weight 1000 and a .018em current-colour stroke, matching the treatment in CODEX's `origin/main` header, at 36 px with -.035em tracking. Kitchen stays on its own line above; the 56 px logo, two-line block height, green dot, sidebar width and header height stay as before. The existing font request includes weight 1000. Jason also requested black-background artwork in light mode and white-background artwork in dark mode. The original black-background logo is shown without a filter in light, and inverted in dark; CSS follows a live theme switch immediately without changing the embedded asset. This is screen branding only; operational data, app logic and print styling are unchanged. Validation: 927 Node tests pass, 1 skipped; browser theme/contrast/print/drawer gate 263/263 (including live light/dark/light logo switching); branding fit 10/10 across five sizes in both themes. Browser validation is offline Chromium using fallback fonts.

## Recent / decision (2026-11-15) — stacked HOUSE wordmark
Jason requested Kitchen above a heavier DOOR with a green dot, using his CODEX example, and a slightly larger logo aligned with the two-line title. The screen header now pairs a 56 px logo with a 56 px text block: Kitchen 16 px over DOOR 34 px / weight 900, tightly tracked, with a small decorative green dot. The existing DM Sans request includes weight 900. Sidebar width stays 220 px; header height is 123 px (8 px more than the previous 48 px logo header). The mobile navigation toggle remains beside the open drawer, clear of the logo. Both themes retain their existing brand colours; print and operational data are unchanged.

**Validation:** Node suite 927 pass, 1 skipped; browser theme/contrast/print and mobile drawer gate 261/261; branding geometry 10/10 across desktop, tablet, phone, narrow phone and short landscape in both themes. Offline Chromium uses the fallback font; the final layout has spare horizontal room for the existing DM Sans family.

## Recent (2026-11-15) — daily update prompt follows a live theme switch
Jason reported that "Start today's update" stayed light after switching to dark until a refresh. Its renderer chose fixed inline colours from the theme at render time. The prompt now uses CSS classes, with dark screen rules and Warm paper light tokens, so its colours follow `data-theme` immediately. Switching themes does not rerender the prompt or recreate typed connection/name/room fields. Button actions, copy and routing/data behaviour stay intact.

**Checks:** Node suite 927 pass, 1 skipped. Browser readable-themes gate 261/261: the existing four-width, two-theme contrast/print census plus ten new theme-switch assertions at desktop and phone and two mobile drawer interaction assertions for panel presence, live dark matching a fresh dark boot, both switch directions and typed room/form-node preservation. Jason selected the 48 px logo / 20 px title preview. The sidebar stays 220 px wide; 14 px side padding and the tagline below the row raise the header from 95 to 115 px. On phones the navigation toggle moves beside the open drawer so it does not obscure the logo, and has a navigation label. The screen-only sizing applies in both themes and in the mobile drawer; the embedded logo image and print styling are unchanged. Final responsive/focus checks pass 30/30; branding geometry/scrollable-navigation checks pass 10/10 across desktop, tablet, phone, narrow phone and short landscape in both themes.

## Recent / decision (2026-11-15) — Warm paper light screens
Jason approved the desktop/mobile before-and-after previews and asked to finish checks and prepare the PR. The light screen palette uses a warm canvas (#EAE7DF), paper panels (#F5F2EA), inset fields (#FBF9F4), green-grey hover (#E4E8DE), three paper inks (#29332D / #48534D / #5B665F), quiet dividers (#D5D2C7) and separate control boundaries (#7D857C). Existing brand fills and safety/route colours keep their meanings; green and amber status text uses the existing deeper inks where paper needs more contrast.

**Ownership:** the change is confined to light `@media screen` CSS in `index.html`. Base/print tokens and all dark rules remain intact. Markup, scripts, embedded records and output templates are unchanged; no feed, schema, menu, resident or routing file changes. The existing readable-themes browser gate now covers 1280, 820, 390 and 320 px. Tablet content can scroll within its available width; primary compact/touch controls have 44 px targets, stronger keyboard focus and readable placeholders.

**Validation:** Node suite 927 pass, 1 skipped; readable-themes census 249/249 (zero text contrast misses in either theme at all four widths, including dialogs, anaphylactic editor, menu tools and print); 17 publisher browser contracts pass. Local baseline comparisons: 30/30, every visible element's colours/borders/type/dimensions across the 14 dark states at desktop/phone plus both themes' printed plating sheets. Responsive/focus checks: 30/30 across 820×900, 390×860, 320×700, 844×390 and 640×450. Browser checks used the existing sibling Playwright installation, with no runtime dependency added.

**Limits:** this is offline Chromium verification with Chart.js stubbed as in the established census; live connection credentials, canvas text, physical touch hardware and printer hardware were not exercised. Wide operational tables retain local horizontal scrolling. Existing safety toggles retain their established dimensions. Cross-app release status remains owned by the HOUSE ledger; this entry records only DOOR's local theme decision and validation.

## Recent (2026-11-13) — the readable-themes review, folded (`v31-standard.73`)
Jason, 2026-11-13: "sure run that review", then "yes complete the work, open and merge PR as needed". An independent review of #194 said FIX: no broken function and no warning that lost its red. Its findings:
- **New in #194 (dark):** a resolved Needs Review row's room number (2.0:1), and the ✕ on a pending Needs Review chip, which sits on a fixed yellow fill (1.6:1).
- **Missed by #194's census:**
  - the week-ahead allergen conflict report (Custom Reports): its amber lines were 2.2:1 in dark, its red lines 3.95:1 in light;
  - the anaphylactic tags and allergen chips in the resident editor (red on pale pink, 4.4:1 in light).
- **Print:** the dark table grid lines printed on a dark-mode computer's plating sheet.
- **Unused code:** `doorTextOnFill` was never called.

**Fixed:**
- Those texts take the theme names; the chip's ✕ keeps a fixed dark amber on its fixed fill.
- The resident editor's allergen chips use #b91c1c (`DK_CLR` maps it to the dark red).
- The dark table grid lines are inside `@media screen`.
- `doorTextOnFill` is gone.
- A note badge on Needs Review uses the theme's blue.

**Gates:**
- `tests/browser/readable_themes_gate.mjs` grows to 129 checks, red 13/129 on `313b9d5`:
  - a Needs Review list (open, resolved and skipped rows);
  - the week-ahead conflict report run;
  - the resident editor on an anaphylactic room;
  - the print check also compares every grid line.
- Its cleanup between states now closes dialogs instead of hiding them for good. The old cleanup kept the resident editor from opening.
- `readable_themes_static_gate` re-pinned (dated, red 2/7 on `313b9d5`): the helper is gone, and every `@media screen` block is read.

**Results:** census 0 misses in both themes at both widths, about 6,000 text pieces each. Suite 927 pass, 1 skipped. CI browser contracts 18/18, with `menu_flow_f6_delivery` flaky locally as on `main`.

## Recent (2026-11-13) — readable in both themes; a dark-mode print is a paper print (`v31-standard.72`)
Jason, 2026-11-13: "please run a full review of dark mode colors. Align with other HOUSE apps that have had similar reviews based on current standards", then "OK, please implement these changes" on the review's three leans (CODEX's palette, a white page in any theme, both themes in one pass). The measure is CODEX C7's (conc-recipe-hub, 2026-10-18): every visible text piece against WCAG AA (4.5:1, 3:1 for large text).
- **Measured on `main` `4a9c337`:** 12 screens and states, light and dark, 1280 and 390 px, about 4,000 text pieces each: dark 903 misses, light 870. Now 0 in all four.
  - The worst were safety text: Review's allergen conflict alerts (2.2:1 in dark), the Registry's "⚠ Allergens" lines (2.0:1), and the small print in the anaphylactic and moderate-allergy boxes.
  - The Registry's Edit buttons were 1.5:1 in dark; "no service note" was 1.6:1 in light.
- **The dark palette is CODEX's ruled one** (K14, K15): greys `--ink-mid` #a3aab2 and `--muted` #8b939c; one text green #52a877 (`--forest-text`, `--forest-mid-text`, `--mint`, `--forest-light`). The forest fills keep white text, and the mint button is a forest fill with white text in dark. No mint is drawn in dark.
- **New colour names:**
  - `--forest-text` and `--forest-mid-text`: every place that drew the brand greens as text.
  - `--amber-text`, `--red-text` and `--blue-text`: the amber, red and blue tokens used as ink.
  - `--card`, `--bg`, `--bg-soft`, `--warm`, `--fg` and `--accent-light`: six names screens used that DOOR never defined, so those panels fell back to white in dark.
- **Fixed light-theme colours written inline** (`color:#92400e`, `background:#fef3c7`, about 380 places) became `var(--partner, original)`. The partners (`--warn-ink`, `--danger-ink`, `--ok-ink`, `--info-ink`, `--violet-ink`, `--cyan-ink`, `--text-1`/`-2`/`-3` and their `-faint` panels, `--surface-alt`) are defined only in the dark block. Light renders the original colour, and print windows (separate documents) fall back to it too.
  - Where a light colour failed on white, its fallback moved to the nearest passing shade of the same hue: #d97706 → #b45309, #16a34a → #15803d, #2563eb → #1d4ed8, #dc2626 → #b91c1c, #ccc → #6b7280.
  - The plating sheet's own rules (`.ps-*`), the existing dark rules and `dk ?` branches were left alone, and so was any block on a fixed bright fill.
- **One owner for colour-coded chips** (above `FLAG_DEFS`):
  - `doorColourChip(hex, dark)` gives a solid tint of the colour over the theme's surface and an ink of the same hue at 4.8:1 on it.
  - `doorFill(hex)` gives a fill white reads on; `doorTextOnFill(hex)` picks white or near-black.
  - They are used by the allergen pills, the Menu Config and Edit Flags chips, the four section previews, the custom-report pills and the soft, swap and special badges. `FLAG_DEFS` and `SECTION_COLOR_MAP` are unchanged.
- **Print:** an `@media print` block puts every dark colour back to its light value (the dark-only partners to `initial`, so they fall back). The dark plating-sheet colours sit inside `@media screen`, so a sheet printed from a dark-mode computer is the paper sheet.
- **Also changed:**
  - The saved theme is applied in `<head>` (no light flash, as CODEX and HUB do).
  - The sidebar's faint labels and the CODEX badge read in both themes; the compliance badge and Import button are fills white reads on.
  - The not-connected banner is a dark panel in dark.
  - Sync-bar and status colours set from JavaScript use the same names. The connection box's red border now recognises the new error colour (`_isError`), which the rename would otherwise have broken.
- **Gates:**
  - `tests/readable_themes_static_gate.mjs` (7, node lane), red 7/7 on `main`: the palette, ink contrast on every dark panel, every colour name defined, the print reset, the theme in `<head>`, every allergen and section colour in both themes, the error border.
  - `tests/browser/readable_themes_gate.mjs` (112, in CI's browser step): the census, every state opening, no page errors, and the plating sheet under print media from dark mode equal to light. Red 55/112 on `main`. It skips disabled buttons (WCAG exempts inactive controls) and stands in for Chart.js offline.
  - Re-pinned with dated notes: `door-smoke` (the sync-bar and status colour names, same meaning) and `door_rules_words_d2a_gate` (the amber ink).
- **Results:**
  - Suite 920 → 927 pass, 1 skipped. The CI browser contracts pass 17/17.
  - The staff walkthrough is 41/51, the same 10 as `main` (pinned to Oct 18 data).
- **Not covered:**
  - Screens the census does not open (collapsed sections, rarer dialogs and flows) were swept by pattern, not measured.
  - Chart.js canvas text is not measured.
  - Switching theme without a reload leaves chips and banners drawn by code in the old theme's shades until the screen redraws.

## Recent (2026-11-13) — a replaced week stays replaced on every DOOR computer (`v31-standard.71`)
Jason, 2026-11-13: "yes go ahead", on the gap #192 left. Apply cleared a replaced week's Edit Menu days only on the computer that uploaded; the overlay merge had no take-back, so another computer still holding those days added them back at its next send.
- **The record.** Apply stamps each replaced week in the shared overlay: `menu_overlay.json` `_meta.weekReplacedAt["<week>"]` (ms), for a one-week file its week, for a 4-week file all four (`doorOverlayWithoutWeeks(overlay, weeks, now)`, rex-week core).
- **The merge honours it** (`doorOverlayApplyTakeBacks`, publish-validation core, run by `doorNormalizeMenuOverlay` and at the end of `doorMergeMenuOverlayWithCloud`): the newest stamp per week from either side wins, and a day of that week whose own edit stamp (`dayEditedAt`) is not later is dropped with its stamp, an unstamped day included. So it isn't kept here or sent back. An edit made after the replacement counts: `doorStampOverlayEdits` stamps a day of a replaced week at least 1 ms after it (a slow clock included), and `saveMenuBaseOverlay` now stamps before it normalizes, so a new unstamped edit isn't dropped as old.
- **Older copies (`.70` and before)** keep the field (they copy `_meta`) but don't apply it: until such a tab reloads (W3d's stale-tab reload), its send can carry the old days back and its publish can include them in `menu_current.json`; the next `.71` merge drops them again. A `.70` computer that already holds a `weekReplacedAt` keeps its own copy over the kitchen's (its `_meta` merge is local-first), which a `.71` computer puts right at its next merge. The file stays DOOR's only (a kitchen file, not on Pages).
- **Gate:** `tests/upload_week_takeback_gate.mjs` (6), red 5/6 on `main` `8814005` (6 locks a merge with no replacement): A replaces Week 4; B, holding older Week 4 edits, syncs and sends; Week 4 stays A's file; a B edit after the replacement reaches A; a slow clock; either merge side; a 4-week file; the newest replacement per week. Two stand-in computers share one kitchen copy, through DOOR's real apply, save, stamp and merge. Re-pinned with dated notes: `one_week_upload_merge_gate` (the overlay's `_meta` carries the stamp; a 4-week apply saves no meal and four stamps) and `restore_original_gate` 6 (the 4-week clear line).

## Recent (2026-11-13) — a one-week menu upload asks which week and replaces only that week (`v31-standard.70`)
Jason, 2026-11-13: "Can we have DOOR ask on a 1 week upload which week and then merge it thusly?" Found by #191: Menu Config → Upload → Apply saved whatever weeks the file held as `concUploadedMenu`, so a one-tab file (only Week 4) replaced all four weeks with one.
- **The question.** A file with fewer than 4 weeks shows "Which rotation week is this?" under the banner, one picker per file week, pre-picked to the week the banner read (`doorUploadWeekPickerHTML`). Changing it updates the sentence ("Week 4 in this file goes in as rotation Week 2. Apply replaces Week 2 only; Weeks 1, 3 and 4 stay as they are."); two file weeks on one rotation week disable Apply and say so (`doorUploadAssignCheck`, `doorUploadPartialSentence`, rex-week core).
- **Apply** (`doorApplyMenuUpload`): only the picked weeks replace this computer's base (`doorMergeUploadWeeks`, pure, never mutates its inputs); every other week is the base's own copy, byte for byte. Only the replaced weeks' overlay days are cleared (`doorOverlayWithoutWeeks`); the other weeks keep their Edit Menu and Make Permanent changes. A computer with no uploaded menu refuses out loud rather than merge into the baked rotation (which would hide D3's built-in-menu warning). A 4-week file replaces the rotation and clears every edit, as before.
- **Wording.** #191's red "replaces the whole 4-week rotation" warning is gone; the banner check returns the plain sentence as `notice`, and the review's amber box says it. Both reviews now say Apply changes this computer's menu and **⇪ Publish** sends it to EXPO and HUB (Upload never published by itself). The preview names the week it shows.
- **Not changed:** like the full upload, removing a week's overlay days relies on the overlay's side send reaching the kitchen; another computer that still holds those days adds them back at its next send (the overlay merge has no take-back record). Existing behaviour, now limited to the replaced week.
- **Gate:** `tests/one_week_upload_merge_gate.mjs` (6), red 6/6 on `main` `f7a660c`: made-up workbooks through DOOR's real `parseMenuWorkbook` and parser and the real apply on a stand-in localStorage. A one-week file as Week 4 changes only Week 4 (Weeks 1–3 byte-identical, Week 2's edit kept, Week 4's cleared); put in as Week 2 it changes only Week 2; a 4-week file replaces all four and clears the overlay; no base, or two weeks on one, writes nothing. Re-pinned with dated notes: `upload_read_banner_gate` (the one-tab copy has a notice, not a warning; the stamp `.69` or later) and `restore_original_gate` 6 (the overlay clear moved into `doorApplyMenuUpload`). Suite 906 of 915 pass, 9 skipped. Seen in a real browser (made-up menu): the picker, the sentence following a change to Week 2, and Apply replacing Week 2 only.

## Recent (2026-11-13) — a menu upload says which week, dates and tab it read (`v31-standard.69`)
Week 4 setup friction log item 3 (2026-11-11): two near-identical files sat side by side (the 4-week workbook and a one-tab copy), and the wrong pick opened a plausible Week 1 review with nothing to say it was the wrong week.
- **The banner.** Rex’s week-sheet review and Menu Config’s Upload both open with the week and its Sunday–Saturday dates in large type, and the tab(s) read (`doorUploadReadHTML`). Rex’s review shows the dates being reviewed; the rotation upload shows each week’s next turn in the rotation (cycle anchor `DOOR_CYCLE_ANCHOR = 2026-06-07`, Week 1; checked against `doorRotationWeekOf`). `parseMenuWorkbook` now returns `tabs` per week.
- **The warnings** (`doorUploadReadCheck`, rex-week core, pure; red boxes, never a block): the file name names a week DOOR didn’t read (`doorFileNameWeek`); the file name’s dates fall in a week DOOR didn’t read; Rex’s review set to another turn of the week than the file name’s dates; a rotation upload holding fewer than 4 weeks (it replaces the whole rotation; use Rex’s week sheet for one week); a 4-week workbook named for one week.
- **Gate:** `tests/upload_read_banner_gate.mjs` (6), red 6/6 on `main` `d42f69a`, with made-up SheetJS-shaped workbooks and a fixed today. Re-pinned with a dated note: `rex_import_safety_gate` (the tab line moved into the banner). Suite 900 of 909 pass, 9 skipped. Seen in a real browser (Menu Config upload, a one-tab copy named for another week: three warnings).

## Recent (2026-11-10) — the plate rules, editable by named leads, protection-only (D2b, `v31-standard.66`)
Jason, 2026-11-10: "go ahead with D2b" (EXPO's in-app plan §4 Phase 4 D2, call 13). Same page, file, leads list and Undo as D2a; a lead may only make the plate rules **more protective**.
- **Three kinds** (`plates[]` in `door_rules.json`, beside D2a's words): a meal mark opens a protective plate (`trigger`), a restriction joins one (`tag`, optionally only on meals with a mark: "On meals marked Sesame, No Sesame residents who would otherwise get the regular plate will get the vegan plate"), or an amber plating-line note for a pair `CONFLICT_MAP` doesn't have (`note`).
- **In reach** (`doorPlateSectionsAllowed`, `doorPlateFlagsAllowed`, `doorPlateTagsAllowed`): the No Fish / Shellfish, Gluten Free, No Dairy and No Beef plates; any `has…` mark or Spicy except Pork, Beef, Chicken and Turkey; "No …" restrictions, GF and Lactose Intolerant, never No Pork. **Out of reach** (code changes): removing a trigger, tag or note, priorities, `mergeInto`, labels, the halal plate and its pork-day merges, the vegan, soft, diabetic, bland, no-egg and no-processed plates, red notes, and anaphylactic containment.
- **Never off a plate, by construction.** `computeSections` seats everyone by the built-in rules first, exactly as before; an added rule only seats a resident they leave on the regular plate (`doorPlateFallbackKey`, highest priority first). A section an added rule opens is shown and merged like any other (`shownKeys`); the pork-day merges read the built-in sections only.
- **The proof** (`doorPlateProve`, run by `doorPlateProveHere` before every add and Undo): the real `computeSections` over every published breakfast, lunch and dinner (84), each with the rule's mark on, each mark alone, and made-up meals with the kitchen's alternatives (`_blandAlt`, `_diabeticAlt`, `_noDairyAlt`, `_altMeals`, `noPorkAlt`, `_vegAltSafe`, `_altMealsNone`: none, each, each pair and all) with and without pork, Spicy and the rule's mark (review P3-1, 120–240 meals), for made-up residents with every one or two of DOOR's tags, plus `computePlatingData` for this computer's resident list. Every resident must keep its plate or move from the regular plate to a protective one; a note may only add words. Any other move refuses the rule with an example in plain words (no rooms or names). In node it takes about 0.6 s for a restriction, 1.2 s for a mark and 2.4 s for a note, behind "Checking every meal…". A resident moved from the regular plate onto an alternative that holds another of their allergens gets that allergen's line note (`doorSectionLineNotes` reads the plate eaten), as with the built-in rules: under ruling 1 that move counts as more protection by design (review P3-4).
- **The readers:** plating and `routing_by_meal.json` (through `computeSections`), the line notes and Generate's conflicts (`doorConflictRows` in `doorSectionLineNotes` and `getIngredientConflicts`). **Not the section stored on a resident** (review P3-2): the import's guess (`importSectionForTags`) reads only the built-in rules, so labels, the registry and `registry_summary.json`'s counts stay as today, and the page says "Added plate rules change plating and routing, not the section stored on a resident." Each hook is `typeof`-guarded and returns nothing without a rule, so with no rule (or every rule taken back) plating and the routing file are identical to the build without the module. A hand-written record outside the allowed sets is ignored where the rules are read.
- **Sharing, as D2a's words** (folded onto D2a's final rules, PR #185): `plates` is a field D2a's code knows (`DOOR_RULES_TOP_KEYS`), cleaned, merged and staged with the words; `_meta.version` stays 1 (the field is additive), and a D2a-only computer carries it verbatim from the kitchen copy. Per rule the newer record wins by raw time (`doorRulesBeats`; a tie keeps the rule), a take-back is a dated record, and a change is stamped 1 ms after the record it replaces (`doorRulesNextAt`), so it stays ahead at any later merge. A record is never dropped for its time; one this build can't read rides verbatim in `_foreignPlates`. Plate rules count in `doorRulesDrops` (a send never has fewer than the kitchen) and in `concDoorRulesUnsent` (`plate|…` keys). The proof compiles each side once per trial, on D2a's cached word list, and a refusal uses D2a's words ("Not added: it would move residents off a plate that protects them (…). A change like this is Jason’s, in code.").
- **Rollout** (review P3-3): until a D2a-only page (`.65`) reloads (W3d's stale-tab reload), it carries plate rules in `door_rules.json` but doesn't apply them, so its publish (`routing_by_meal.json`'s counts) and its printed sheets leave them out. The next publish from a `.66` page puts them back.
- **The page** (Settings → Allergen and routing rules → Plate rules): the built-in rules read-only, the added rules (who, Take back for a lead), and three add forms for leads. Each asks through `doorAsk` with the sentence, the residents on this computer's list who would move (counts per meal and plate), and that `routing_by_meal.json` (stamped, read by EXPO and HUB for counts) changes at the next send; EXPO and HUB need no change. The take-back question says the kitchen's routing file and printed sheets keep the rule until the next send.
- **Gate:** `tests/door_rules_plates_d2b_gate.mjs` (9), red 6/6 on `24a0040` (the first six), plus test 9 (review P3-1: every period and the made-up kitchen meals are checked; the review's mutants `me`, the pork-day bland merge reading a rule-opened Gluten Free plate, and `ma`, the proof skipping breakfast, are red), plus a D2a-only computer (today's page with its rules block swapped for b7f0b89's, `tests/fixtures/door_rules_d2a_b7f0b89.js`) carrying a plate rule through a merge and its staged send, and a take-back over a fast-clock record winning at merges an hour and a day later: allowed and refused kinds, the proof on the real engine with two mutants refused (an added trigger that replaces a plate's own, moving No Fish residents to Regular; an added restriction applied by plain priority, moving a resident between plates), the readers (plating, line notes, conflicts, routing file counts, forged records ignored), the import guess unchanged for every tag and pair of tags, no-rule identity, the page's add / Go back / take-back / Undo and who may edit, and the merge and times. All residents in it are made up.
- **Re-pinned with dated notes:** `door_rules_words_d2a_gate` 15 (its stand-in unknown field is `laterField`: `plates` is now read) and 16 (the plate rules heading is no longer read-only).
- **Ruled** (Jason, 2026-11-10: "follow your leans on all three"): (1) the proof stays strict, so no move between two alternative plates is allowed; (2) a restriction that joins only on meals with a mark may join only a plate served from the vegan plate (`mergeInto: 'vegan'`: No Fish / Shellfish, No Dairy, No Beef), refused in `doorPlateCheck` (`marked-plate`) and ignored when read; a restriction that joins whenever the plate is made keeps all four plates; (3) the vegan plate stays out as a target.

## Recent (2026-11-10) — the allergen word lists, add-only, edited in Settings by named leads (D2a, `v31-standard.65`)
Jason, 2026-11-10: "go ahead" with D2 after D1 (EXPO's in-app plan §4 Phase 4 D2, call 13: "Jason and named leads only"). His rulings: a computer edits only with DOOR's **sending** connection key AND a typed name (`getOperatorName()`) on the **leads list**; only Jason changes that list; this slice is **words, add-only**, and the plate rules show read-only. Who may edit guards against mistakes, not against a person: the connection key is the real lock (a computer with a sending key and the typed name "Jason" can change the leads list). Three independent reviews, each FIX FIRST, are folded (below); the fourth said SHIP, and its small notes are folded too.
- **The four lists** (each read where DOOR already reads it, built-ins first, then the added words; one hook per reader, guarded with `typeof`, so nothing changes with no additions):
  - dish names on the menu: `buildSlotFlags` (workbook import) and `doorApplyTextDetectedFlags` (the menu as read: Menu Config, plating, routing, publish), on the regular line and its sides only. Never the vegan line, and not in `nameDetectFlags`, which also reads Rex's vegan pieces;
  - allergen rows in the menu workbook: `allergenStrToFlags`;
  - restrictions on the resident list: `normalizeRestriction`. The tag is added, the word stays a question, and the import shows "“celiac” read as GF by an added word (Fiona, Nov 10) — check it" (`addedReads`, `doorRulesAddedReadsHTML`), so removals on that row stay held as before;
  - Rex's spellings: `doorRexToken`, after `REX_SYN`.
- **Add-only, in the pure core** (`DOOR_TESTABLE_CORE door-rules`, `doorRulesCheck`):
  - A word DOOR's built-in readers already read (to any target, asked with the added words off: `doorRulesBuiltIn`) is refused, and so is a word already added.
  - Targets: a `has…` meal flag or Spicy, but no meat (Pork, Beef, Chicken and Turkey open the halal plate and the pork-day merges), and never Carb-swap or Halal-Certified Meat. For restrictions, a tag that adds a warning (never Halal, Vegan, Vegetarian, Diabetic, Low Carb, Soft Meals or Other). For Rex, a word DOOR's menu or recipes use.
  - A word is letters, spaces, a hyphen or an apostrophe (3–40), matched whole, any case, with or without a plural (s, es, y → ies) (`doorRulesWordRegex`, built from the word).
  - **A Rex spelling** must be a slip of its target (`doorRulesNearSpelling`): the same first letter, and one letter apart in a word of 6 letters or fewer (else up to a third of the word). Neither word may name an allergen or a meat (`doorRulesRexProblem`). The question lists the DOOR dishes it will match (`doorRulesRexDishes`). So korma → kofta and satay → salad are refused; the tighter distance rule is the protection (a spelling's word is on no DOOR dish, so it can't make two DOOR dishes the same).
  - The readers re-check every record at read time (`doorRulesCompiledFor`), so a hand-written or older file can't point a word at a reducing target or an unsafe spelling. A read-time error is shown on the page ("Added words are off on this computer: …") and logged.
- **Add dry-runs the plates** (`doorRulesDryRun`, `doorRulesSeatMoves`), and says what it couldn't check:
  - A dish word re-runs the plating engine on every breakfast, lunch and dinner with the word in force.
  - A restriction word reads each resident's restriction as the import would, with and without the word (`doorRulesImportText`: `rawRestriction` when it holds the list's own words, else a Needs Review answer's `_resolved_text`), and re-seats those who gain a tag. A resident whose record holds only DOOR's labels is counted as not checked, and the question says so.
  - The question lists the moves as counts per meal (no rooms). It names what it doesn't check: dishes added later, the halal line, swaps and special meals, and workbook words (the workbook's allergen rows aren't kept).
  - A move onto Regular, to no plate, or off any plate but Regular to anything but the Anaphylactic Alternative refuses the word. A check that can't run adds nothing.
- **Take-back** stops DOOR reading the word from then on. What it already marked stays: the published menu is every computer's base, and resident tags were saved by an import. The question names the meals the word marked and counts the residents; afterwards the page links each meal to Edit Menu (`doorRulesTakeBackImpact`, `doorRulesShowStillMarked`). Over-warning is the safe side, so nothing comes off by itself. There is one Undo per computer for the last add, take-back or lead change; undoing an add names the meals that stay marked, and every action says when it didn't take.
- **Sharing:** `door_rules.json` `{_meta:{version:1, exported, site}, leads, additions, log}`. It is a kitchen file (`DOOR_KITCHEN_FILES`): not on Pages, not read by EXPO or HUB, and in `ALLOW_SHRINK_PATHS`. It is read at boot and each sync (`doorApplyRemoteRules`), and in each publish attempt at that attempt's revision (`doorPublishMergeRules`), so a retry after a conflict re-reads it.
  - **Merge** (`doorRulesMerge`): per word the newer record wins (a tie keeps the word); per lead the newer record wins (a tie takes the lead off). A take-back is a dated record; the log is the union. A leads record counts only when Jason made it.
  - **Never changes what it doesn't know** (second review N1): unknown top-level fields (D2b's `plates`), `_meta` fields, fields inside records, and additions on lists this build doesn't know come verbatim from the kitchen copy (`{ kitchen: true }`). A timestamp never decides them, and a field the kitchen dropped stays dropped; before any kitchen read, this computer keeps what it holds. A record this build can't read (a word with a digit, a non-canonical time, a lead not made by Jason) is carried verbatim too (`_foreign`, `_foreignLeads`, `_foreignLog`), never read and never dropped from the send. A file whose `_meta.version` is anything but the number 1 (`DOOR_RULES_VERSION`; `true` and `"1"` included) is refused out loud: it is not merged, a line on the page and beside the publish result (`doorRulesBlockedLine`, read by `doorDeliveryRender`) says so, and nothing is sent over it.
  - **Times** must be canonical ISO. A record is never dropped for its time (second review N2): times only order a merge, by their raw value (`doorRulesBeats`). A change is stamped at the later of now and 1 ms after the record it replaces, unclamped (`doorRulesNextAt`), so it stays ahead of that record at any later merge (third review NEW-1: the second fold's clamp, which moved with the clock, let a fast clock's record overtake its replacement an hour later). The page counts records more than a day ahead ("a computer has the wrong date").
  - **A send never has fewer words or leads than the kitchen copy** read at the revision, unless this computer took them back itself (`doorRulesDrops`). Otherwise the rules are not staged and the page says why. The page also says when the kitchen copy can't be read (`concDoorRulesKitchenState`).
  - **"Not sent yet"** counts only this computer's own changes not yet in a landed commit (`concDoorRulesUnsent`). A change pulled from the kitchen is never unsent.
  - **Not F4-stamped:** no consumer reads it, and what it changes reaches EXPO and HUB through `menu_current.json`, which is stamped.
- **The page:** Settings → **Allergen and routing rules**: per list, the built-in words (read-only), the added words (who, when, Take back for a lead), an add form for leads (asks through `doorAsk`, with the plate moves and what wasn't checked), and a Try box; the leads list (Jason adds and takes off); the change log; and the plate rules in plain words from `ROUTING_RULES` and `CONFLICT_MAP` themselves. Anyone else sees it read-only with one line saying why. Every shown string is escaped.
- **Known limits:** added dish words, like the built-in ones, don't read the halal line, swaps or special meals; a workbook word is read at the next workbook import, so it can't be checked or listed now; the Rex word list is cached until the rules change.
- **Gate:** `tests/door_rules_words_d2a_gate.mjs` (16), red 16/16 on `da57f2a`. It is also red on each review mutant (md, mg, mt, mx, m1, and the clamp put back) and on twelve more: kitchen fields decided by time, records dropped for their time, no fewer-words check, the old Rex distance, no version refusal, a loose version check, "not sent" from any computer's change, the vegan line read, no-plate allowed, unreadable records dropped, a recompile per trial, and no line beside the publish result. It covers:
  - the add-only rules and each real reader;
  - Rex read-time checks and spelling distances;
  - take-back of a published flag;
  - the plate dry run on the real `computeSections` and on every meal;
  - restriction residents not seen;
  - a census over the published menu and made-up restrictions, with and without the module;
  - who may edit, re-asked after each question;
  - the merge, slow and fast clocks, and merges an hour, a day and a week after a change that replaced a fast-clock record (take-back and re-add);
  - unknown fields, unreadable records carried verbatim (the kitchen holds 3, the send holds 3) and refused versions;
  - one compile per dry run;
  - escaping;
  - the real publisher in the F1 publish box: a 409 retry, an unreadable kitchen copy, a failed publish and a send that would drop a kitchen word.

  Re-pinned with a dated note: `kitchen_reader_gate` (c) (the kitchen file list). Checked in a real browser (Playwright Chromium, offline, 1280 and 390 px) after the third fold:
  - add with the question naming what was checked, and the menu marked;
  - take-back, with the menu no longer read;
  - a built-in word refused;
  - a made-up GF + No Dairy resident blocking a word, with no dialog shown;
  - "Not sent yet" counting the one own change;
  - read-only without a key;
  - no page errors and no sideways scroll.
- **Third review fold (2026-11-10):** raw-time order with unclamped replacing stamps (NEW-1); unreadable records carried verbatim (P3-a); the dead "different dishes the same" refusal removed (P3-b); the kitchen-state line also beside the publish result (P3-c); the version must be the number 1 (P3-d); a dry run's trial no longer recompiles (P3-e).
- **Fourth review notes (2026-11-10):** Settings counts the records this DOOR can't read and keeps as they are; the publish screen's rules line is amber and on its own line, and says only what is true (this computer's unsent changes weren't sent, or the kitchen's file can't be updated from here); `doorRulesNextAt` never throws at the largest date (it ties, and the action says "It did not take"); the latest change and the log order compare times, not text.
- D2b (editing the plate rules) is the entry above.

## Recent (2026-11-10) — a near spelling is read only when it is plainly the same word (`v31-standard.64`)
Found by the D2a review; Jason, 2026-11-10: "Yes, please fix". The resident-list import's fuzzy pass (`normalizeRestriction` step 3) took any leftover phrase within two edits of a known one, silently. So "No meat" read as "No wheat" (Gluten Free) and nobody was asked; "No Peas" read as No Beans, "No Beer" as No Beef.
- **The rule** (`importFuzzyTag`): the phrase and each `IMPORT_FUZZY_VOCAB` entry split into a lead ("no", "low" or none) and the word after it; the leads must match and the distance is taken on the words. A word under 5 letters must be spelled exactly; 5–7 letters may be one edit away, 8 or more two; a joining word left after an earlier "No" ("No Pork or Beef", "nor Fish") leads as "No"; a tie between two tags is not a reading. Anything else is asked about (Needs Review), as any unread word is.
- **Still read:** No Spicey, Vegitarian, Halaal, Diabetes, Gluten Fre, No Diary, Soft Meal, Low Sodum, No Brasicas. No published restriction uses the fuzzy pass today, so every one reads exactly as before.
- **Gate:** `tests/fuzzy_near_word_gate.mjs` (5), red 3/5 on `6246807` (3 and 5 lock what must not change).

## Recent (2026-11-10) — DOOR reads the HOUSE site registry; no typed resident counts (D1, `v31-standard.63`)
Jason, 2026-11-10: "go ahead with D1" (EXPO's in-app plan §4 Phase 4: "DOOR and HUB read `sites.json` for sites and counts"). A reading change only.
- **The registry** (`conc-kitchen-house/sites.json`, schema 1, contract `SITES.md`) is read like any HOUSE feed: live (cache-busted, no-store, 6 s), then this computer's copy (`door_house_sites_cache`, through `doorSetItemSafe`), then the copy built into the page (`DOOR_BUILTIN_HOUSE_SITES`, as of 2026-10-31). Pure core: `DOOR_TESTABLE_CORE house-sites` (`doorChooseHouseSites`, `doorHouseSiteFor` by key or alias without case, `doorSitePickerOptions`, `doorSiteRecord`, `doorSiteStatusNote`).
- **A schema version other than 1** is refused: one quiet line under the site in the sidebar (`#site-registry-note`) and in Settings (`#settings-site-note`), and DOOR uses this computer's kept copy, else the built-in one (the contract's order, as EXPO does).
- **`SITE_CONFIGS` keeps only DOOR's own details** (the SharePoint paths) under the registry key. Names come from the registry `name`, the label is "CONC " + name. `residentCount` (181 / 40 / 30) and the typed `sub` lines are gone; the count stays the resident list's.
- **The site picker** is built from the registry: each site DOOR has details for, in DOOR's order, when it is `served` and `active` (today Rexdale, Lansdowne, Bloor, as before). A site DOOR has no details for is not offered. A paused, retired or missing site is offered only while it is this computer's selection, marked "(paused)", with the quiet line saying so.
- **Published files do not move.** The site record carries no `id`, so the seven `currentSite.id || 'rexdale'` reads behind `_meta.site` still say `rexdale` for every site; no builder reads the registry. No JSON file in the repo changes.
- **Gate:** `tests/house_sites_door_gate.mjs` (5), red 5/5 on `main` `6995443`: reader order and the refusal, names from the registry (and the built-in copy matches `sites.json` when the HOUSE repo is beside DOOR), no typed counts, the picker, published files unchanged. Re-pinned with dated notes: `resident_count_placeholder_gate` and `door-smoke` (the sidebar count builds the site the way `selectSite` does). - **`main` was red since the first F4 publish (Nov 9, 15:40Z):** `pages_served_privacy_gate` 5 read the 262 `allergenFlags` in `routing_by_meal.json`'s `flow.recipes` block as a resident field. They are recipe flags CODEX already publishes. The check now skips that one key on a recipe record under `flow.recipes` (dated note) and still refuses every other resident key there and `allergenFlags` anywhere else. Suite 863 of 864, 1 skipped, 0 failing.

## Recent (2026-11-09) — F4 is switched on: counts carry a publication receipt (`v31-standard.62`)
EXPO's in-app plan F4 + D1; this repo's plan "F4 readers: design pass" step 5. The readers are served (EXPO #580 and #581, HUB #58 and #59, each with an independent review), and the writer cutover is taken to be the F1 reconnect of Nov 6–7 (Jason, 2026-11-09: "pretty sure that is the cutover, not 100% but I have a feeling it's not critical").
- **Activation:** `DOOR_FLOW_ACTIVATION_EPOCH = 'rexdale-f4-2026-11-09'`, `DOOR_FLOW_ACTIVATION_BASE` = `d6d4cab` (`main` at activation). The first publish after this deploys walks back to the base and starts sequence 1; every later one reads `door_flow_publication.json`. Never change the two values once receipts exist.
- **Producer fix found by switching on:** `doorFlowStampCandidate` now stamps `_meta.site` on every stamped file. `menu_overlay.json` never carried one, and the delivery check requires it, so the first activated publish would have committed and then shown "confirmation pending" for ever. The F4 browser fixtures hid it (every fixture file had a site).
- **Tests:** `f4_activation_gate` (2) and `f4_activated_publish_gate` (8: first publish at sequence 1 with the site and counter, the next at 2, an unexplained receipt held), both red on `main`. The F1 publish box and `door-smoke`'s harness model the first activated publish (their head is the base); `door-smoke` D1 and the shim test re-pinned with dated notes (thirteen files, + the counter). The F4/F6 browser contracts check pre-activation rules, so they run on a copy with the constants blanked (`tests/helpers/pre_activation_html.mjs`). Suite 854 of 855, 1 skipped; browser contracts 16 of 17 (`f6_delivery`'s 3 timing checks fail here on `main` too).
- **Independent review, folded (P1):** the bootstrap no longer depends on the 32-commit walk. With nothing remembered and no receipt or counter at the head, `doorFlowPreviousReceipt` proves it with two reads: `compare/<base>...<head>` is ahead or identical, and `door_flow_publication.json` has never existed (`commits?path=`). Without this, a busy day of publishes between the merge and the first reloaded computer would have held every publish, resident list included, until a code change. Gate cases: 40 commits above the base, a counter in history never restarts sequence 1, two computers racing (sequences 1 and 2, one commit each), a dated swap in the first stamped routing. A v.60 tab left open that publishes after the counter exists may sit at "confirmation pending" until it reloads (the stale-tab reload, W3d, handles it).
- **Operational:** publish once more about 10 minutes after the first stamped publish (so any reader that saw a mixed CDN set settles), and every later DOOR data edition goes through the stamped publish (a file rewritten without a receipt reads as a conflict to EXPO and HUB).
## Recent (2026-11-09) — a bare side word on the vegan line names that side only (`v31-standard.61`)
Jason, 2026-11-09, from the veg pasta audit: "spin up a session for #2". `getVegAltAllergenStr` guesses each vegan-line piece's recipe by name, and the longest vegan recipe containing the piece won. So a bare "Pasta" read as Vegan Baked Pasta, and a bare "Rice" as Soy-Free Mushroom Fried Rice.
- **The rule.** A piece of one significant word (`sigWords`, over 3 letters) matches only a vegan recipe of that name or its plural ("Roasted Yam" still finds Roasted Yams). A piece of two or more words keeps the old match. The lookup stays a floor: the slot reader (`getVegAltSlotAllergenStr`) and the meal-tick floor are untouched. The rule lives inside the function, so no harness that loads it changes.
- **Census** (whole vegan plate: name guess, slots and floor, all 84 published meals, frozen CODEX feed plus the two Bolognese records): 3 plates move, 81 identical.
  - Wk1 SUN dinner (Mushroom Stroganoff, Pasta) loses Corn and Sulphites.
  - Wk2 SUN dinner (Vegan Sausage and Vegetable Pasta, Pasta) loses Corn and Sulphites.
  - Wk3 SUN dinner (Vegan Bolognese, Pasta, Peas & Carrots) loses Soy (Vegan Baked Pasta's vegan cheddar).
  - Each lost family was Vegan Baked Pasta's, and none of the plate's own dishes carries it. Against today's feed the name guess also stops adding Mushroom and Beans on Wk1 and Wk2 SUN (Wk2 keeps Beans through its linked sauce).
- **Gate:** `tests/bare_side_word_gate.mjs` (4), red 2/4 on `d6d4cab` (3 and 4 lock what must not change).
- Paired CODEX work, already merged: the Vegan Bolognese record's duplicate labels (conc-recipe-hub #294, `shared-library` `da88ba3`).

## Recent (2026-11-09) — W1 TUE lunch: Blackened Fish and Tofu carry Nightshades (menu data, no code)
Jason, 2026-11-09: "Blackened has paprika". CODEX already lists both recipes as "Nightshades (Paprika — Blackened Spice Mix)"; DOOR's slots were linked before that label and had it off. The meal's own tick was on, but the vegan plate reads the tofu slot, so it was not marked Nightshades.
- **Data:** the two slots' `hasNightshades` on, through `saveMenuBaseOverlay` (1|TUESDAY stamped newest), rebuilt with `buildMenuJSON` / `buildRoutingByMealJSON` in Chromium on the published menu, overlay and residents. The rebuild before the change matched the published menu and routing exactly; after it, only those two values move. Routing is unchanged; the three companion files are restamped (`builtFromMenu`), contents unchanged.
- **Check:** `tests/advisory/menu-decisions.mjs` expected "spicy, not Nightshades" (non-blocking, failing in CI since the meal tick went on). It now expects Nightshades on the meal, the fish slot and the tofu slot; it fails on the old data. Suite 844 of 845, 1 skipped.

## Recent (2026-11-09) — a picked recipe stays picked; half-typed words and renames are asked about; Save names the warnings it would take off (W3e, `v31-standard.60`)
Jason, 2026-11-09, Wk3 SUN dinner (live: `change_log.json`, publishes `9398c5a`, `8233546`, `fbede23`). Linking the main ("Bolognese Pasta", typed) to Bolognese Sauce published it as the typed text "Bolo", unlinked, with Gluten, Beef and Carb-swap gone, so the Gluten Free and Halal plates left `routing_by_meal.json`. The third save put it right. **Menu data is unchanged**: Wk3 SUN dinner is correct as published at `fbede23` (the beef is halal, so `halalCertifiedMeat` stays on).
- **Why "Bolo" was saved** (reproduced in Chromium). Pressing a list row runs `slotSelect`, which redraws the cards. The browser blurs the focused box as it leaves the page, and its `onblur` ran `slotAutoSave` with the old box's "Bolo". That wrote the typed words over the recipe just picked, keeping the recipe's ticks. The screen still showed the recipe until the next redraw.
- **The fix.**
  - `renderSlots` and `renderSmSlots` count a redraw (`_slotRenderDepth`); `slotAutoSave` and `smSlotAutoSave` ignore a blur during one.
  - **Half-typed words are held.** On a blur or at Save, words that are the start of a recipe the list offered (`SLOT_OFFERED`) or of the linked recipe are not saved as the dish (`doorSlotHoldTyped`, `SLOT_HELD`). The last saved value stays, the box keeps the words, and a note under it says what was not saved and why (`doorSlotHeldNoteHTML`). Enter in the box keeps the words as typed (`slotKey` passes `'enter'`).
  - **Renaming a linked dish.** Typing other words in the top box of a linked slot puts "Renaming the dish? Show “…” on the menu (“Shown on menu as”)" first in the list. A blur no longer unlinks the recipe: the words are held, the note points to "Shown on menu as" (outlined), and its button sets the shown name (`slotRenameShown`).
  - **Save asks** about each held box first (`doorSlotHeldQuestion`): Link the recipe / Save as typed (or Show on the menu / Unlink), and Go back saves nothing.
- **The warnings question** (`doorCarriedTicks`, `doorTicksQuestion`).
  - It now also fires when the main is newly linked under the same words. It names every tick Save would take off, including the ones the new recipe already took off (`dropped`: linking replaces the slot's ticks with the recipe's, and the meal boxes follow the slot).
  - When the old and new mains share a real word ("Bolognese Pasta" / "Bolognese Sauce" / "Beef Bolognese"), **Keep them** is the main button. A different dish keeps W3a's **Take them off**. Going back (or Escape) saves nothing; it used to mean Keep them.
- **Found and fixed:** W3a's `doorLinkFlags` held two literal backspace bytes where `\b` was meant, so a linked "…Beans" dish never got its Beans tick.
- **Gate:** `tests/w3e_slot_commit_ticks_gate.mjs` (6), red 6/6 on `main`. Test 1 runs the real `renderSlots`, `slotSelect` and `slotAutoSave` with a panel whose redraw blurs the box, as Chromium does. Re-pinned with dated notes: `door-smoke` (slotSearch reads the slot state), `save_dialog_styled_gate` (four questions), `ticks_follow_dish_gate` (the question moved to `doorTicksQuestion`).
- **Browser, not in CI:** `tests/browser/w3e_slot_pick.mjs`, 44/44 at 1280 and 390 px, offline, on the menu with Wk3 SUN dinner put back as it was before 12:32Z. It stops at step 2 on `main`.
- **Suite:** 844 of 845 pass, 1 skipped. Browser contracts 16 of 17: `menu_flow_f6_delivery` fails 2–3 timing checks here on `main` too (local Playwright 1.63; CI pins 1.56.1).

## Recent (2026-11-08) — CODEX's Mushroom and Beans labels set their ticks (C1-1, `v31-standard.58`)
Jason, 2026-11-08: "go ahead with C1-1 Mushroom and Beans families" (CODEX's R3 plan; Week 3 post-mortem log 4). CODEX's paired edition writes `Mushroom (…)` and `Beans (…)` on its recipes.
- `HUB_ALLERGEN_MAP` gains `Mushroom`, `Mushrooms` → `hasMushroom` and `Beans` → `hasBeans`, so a linked recipe sets the ticks No Mushroom / No Beans residents are warned by. Without it, the new labels would be reported as unmapped and set nothing.
- W3a's `DOOR_NON_CODEX_TICKS` stays: it keeps a tick the slot or its words carry when the recipe's labels don't (an older feed, a hand-typed dish). It only ever adds a warning.
- **Merge before CODEX's edition.** On today's feed nothing changes.
- **Gate:** `recipe_attach_allergen_norm_gate` gains one check (red on `main`). Suite: 822 of 829 pass, 4 skipped; the 3 that fail read the home-dir CODEX clone, 694 commits behind, and fail the same on `main`. Beside current CODEX, those gates pass 37/37.

## Recent (2026-11-08) — Rex's week sheet links a dish the menu has linked before (`v31-standard.54`)
Jason, 2026-11-08: "remember and reuse dish links". Found running the Week 3 sheet: "Chicken a la King" never links to the Library's Garden a la King on its own, and an unlinked dish loses its recipe's allergens.
- **The memory is DOOR's menu.** `doorRexKnownLinks(menu)` reads every slot that links a recipe, by the words it shows (`displayText`, else the recipe name); a slot holding a whole line is skipped, and a name linked to two recipes is left out. `doorRexRecipeFor(piece, recipes, accept, known)` uses it after an exact name match (Rex's one-letter slips forgiven, as `doorRexSameDish` reads them), only for a recipe that fits the slot and is still in CODEX's list. `doorRexWeekCtx` passes `known` from `getMenuData()`. No new store; CODEX's `recipe_aliases.json` is not read (hand-curated, feed recipes only, with stand-in entries).
- **The review** shows a remembered link as "uses the recipe it's linked to on Wk2 MON lunch", with the recipe picked in the same dropdown, so it can be changed.
- **Spellings:** `REX_SYN` gains carribean and morrocan (Rex's Week 3 sheet).
- **Gate:** `rex_week_import_gate` 13 (red on `main`). Suite 813/814, 1 skipped.
- **Not remembered:** a "This week only" pick (a dated swap keeps no slot links).

## Recent (2026-11-08) — DOOR's shared flow-validity block is pinned (F4 readers prep, test only)
`tests/house_flow_block_pin_gate.mjs` pins a sha256 of the `HOUSE_TESTABLE_CORE flow-validity` block (209 lines, LF-normalized). EXPO and HUB will copy the block byte for byte and pin the same digest (F4 + D1, in EXPO's queue after U1). A change to the block here must change their copies and all three digests in one change set. Seam: `conc-kitchen-house/HOUSE_PROVEN_SEAMS.md` row 11. A one-space mutant inside the block fails the check.

## Recent (2026-11-08) — Edit Menu doesn't trust slots that are behind the menu text (`v31-standard.59`)
Jason, 2026-11-08: "Fix the 3 and add a guard". The W3b check found meals whose saved `_slots` named other dishes than their menu text, from text edits made outside Edit Menu. Saving one would have rewritten its regular line: Wk2 FRI lunch's slots held only "Beef Chili", so Cornbread and Sautéed Cabbage would have gone. The six such meals were fixed in #174 (menu data).
- **The guard.** `doorSlotsMatchText(slots, text)` compares the regular dishes: extras (Event Name), main, starch, vegside and xtra against the text. Commas, "&" and "—" split dishes, a repeat counts once, and case and punctuation don't count.
- When the dishes differ, `openMenuEdit` doesn't restore the slots. It reads the dishes from the text instead, shows the existing "read from the menu text" notice (D1), and logs a console warning. The menu as published 2026-11-08 trips it on no meal; the menu before #174 trips it on exactly the six.
- **Gate:** `tests/stale_slots_guard_gate.mjs` (3), with fixed examples: the six as they were, and five forms that must pass. Red on `main`. Re-pinned with a dated note: `legacy_slot_marker_gate` loads the helper. Suite: 837 of 838 pass, 1 skipped.

## Recent (2026-11-08) — the vegan and halal lines can name their own sides (W3b, `v31-standard.58`)
Week 3 post-mortem, log 5. Jason ruled 2026-11-08: per-side line versions, vegan and halal together, existing lines read in on open.
- **Why.** Edit Menu's Save rebuilt the vegan line as the vegan main plus the regular sides. 9 of the 55 published lunches and dinners name different vegan sides: Vegan Cornbread, buns, Turmeric Quinoa and so on. Saving any of them overwrote that, and the vegan plate's allergens followed the regular sides.
- **The model.**
  - Each shared side slot (starch, vegside, xtra) can carry `lines.vegan` / `lines.halal`: `{ mode:'swap', recipeName|manual, recipeId, flags }` or `{ mode:'none' }`.
  - New list slots `vegextras` ("Vegan line also gets") and `halalextras` ("Halal line also gets"). They are marked `list:true`, so the run-on question skips them.
  - `doorLinePieces(slots, line)` gives what a line actually gets. `buildVegAlt` / `buildHalalLine` write it through `doorJoinLine`, which names each dish once. `buildVegAltFlags`, `buildHalalAltFlags` and the plating sheet's `getVegAltSlotAllergenStr` read the same pieces.
  - The regular plate, meal ticks and routing don't change. EXPO reads the line text (`_veg`, `_halal`) and needs no change.
- **Edit Menu.** Under each shared side: "Vegan line: gets this / gets instead… / doesn't get it", and the same for the halal line. The "instead" box suggests every recipe (`datalist`), and an exact recipe name links it with its allergens. Save writes `_halal` as a full line only when the halal line has its own sides.
- **Existing meals.** On open, `doorReadInLineVersions` reads a meal's saved vegan (or full halal) line against the shared sides.
  - A side the line names is the same. A missing one pairs with a leftover that shares a real word, as a swap; otherwise it is "not served". Leftovers are extras (`doorDeriveLineVersions`, in the rex-week core).
  - A piece the line's main slot already holds isn't counted again. A line naming no sides keeps the shared ones.
- **Rex's import** writes the same versions and extras from Rex's vegan line.
- **Gate:** `tests/line_sides_gate.mjs` (6), red 6/6 on `main`.
  - All 55 published meals' vegan lines come back unchanged after the read-in.
  - The import's slots give back Rex's vegan line.
  - The vegan plate drops the regular cornbread's Dairy.
  - Re-pinned with a dated note: `recipe_attach_s1_decouple_gate` loads the new helpers.
  - Suite: 834 of 835 pass, 1 skipped.
  - Checked in a real browser over a local server on 6 meals: each vegan line comes back unchanged, a swap changes only the vegan line, and there were no errors.
- **Found, not changed:** three meals' saved slots are behind their menu text, so saving them in Edit Menu would change the regular line. Wk2 FRI lunch would drop Cornbread and Sautéed Cabbage; Wk2 SAT lunch would read Green Beans for Buttered Green Beans; Wk2 SAT dinner would drop Roasted Zucchini. This happens on `main` too, and needs a ruling.

## Recent (2026-11-08) — an out-of-date page says so loudly and reloads itself (W3d, `v31-standard.57`)
Week 3 post-mortem, log 8: four saves sat in the outbox on an out-of-date page until a reload, and staff wouldn't have known. Jason ruled 2026-11-08, "follow your leans": keep the stop and make it loud.
- **The stop stays.** An out-of-date page's automatic sends are still held (`stale-tab`). F1 relies on old code never writing. What is held stays in the outbox.
- **The top bar** (`showStaleVersionBanner`, `doorStaleBannerText`).
  - While changes wait, it is red: "This page is out of date, and N changes are waiting to send to the kitchen. Reload to send them; your work is kept." It has no Hide button, and every held send refreshes the count (`doorOutboxAppend`).
  - With nothing waiting, it shows the quiet amber notice as before.
- **Reload keeps the work.** The outbox drains at boot (`doorOutboxDrain('boot')`).
- **The page reloads itself** (`doorStaleReloadDecision`, checked 2 s after detection and then every 15 s). It waits while a meal is open in Edit Menu, Rex's review is open, a dialog is open, someone is typing, or a visible box holds typed words not saved yet. It reloads at most once per new version (`door_auto_reload_for` in sessionStorage), so it can't loop.
- **Gate:** `tests/stale_tab_loud_gate.mjs` (4), red 4/4 on `main`. Suite: 827 of 828 pass, 1 skipped. Not seen in a real browser yet: the built-in browser couldn't open the local file.

## Recent (2026-11-08) — four small Edit Menu and import fixes (W3c, `v31-standard.56`)
Week 3 post-mortem, log 2, 6, 7 and 9. Jason's go, 2026-11-08.
- **The import review reaches every recipe** (log 2). After the closest suggestions, the picker lists every recipe that fits the dish's role, A–Z (`doorRexAllRecipeOptions`). "Vegan Wrap" can now reach Piri Piri Tofu Wrap.
- **The slot box** (log 6).
  - It selects its words on focus, so typing replaces them instead of adding ("Chicken a la KingGarden a la").
  - A search result is chosen on press anywhere on its row, before the box can lose focus and save the half-typed words. This applies to Edit Menu and Special Meal.
- **Linking keeps the menu's words** (log 7). Choosing a recipe for a hand-typed dish keeps the typed words as what the menu shows (`displayText`). Changing the recipe on an already-linked slot still drops the old dish's words, as before.
- **The halal question names its dish** (log 9). It says which slot and dish it is about, and whether DOOR read the meat from the recipe or the menu's words. All names are escaped.
- **Gate:** `tests/w3c_edit_menu_import_gate.mjs` (4), red 4/4 on `main`. Suite: 823 of 824 pass, 1 skipped.

## Recent (2026-11-08) — allergen ticks follow the dish (W3a, `v31-standard.55`)
Week 3 post-mortem (rec. 4, log 3–4; Jason, 2026-11-08: "ticks follow the dish"). On Week 3 a meal kept its old main's ticks after Rex's sheet changed the main: Pork and Processed Meat after Glazed Ham, hotdogs and pizza left the menu. EXPO's halal auto-alternative fires on `hasPork`, so it invented "Halal Chicken" dishes. Plan: `docs/DOOR_MENU_FLOW_ACTION_PLAN_2026-11-06.md`, "Week 3 post-mortem items".
- **Rex's week-sheet import.** When the main changes, the warnings nothing on the new plate names come off by default. The review shows Before → After, and unticking a box keeps that warning (`plan.removeDefault`, `plan.beforeFlags`, `doorRexRemovalsHTML`). A side that stays keeps the ticks its saved slot carries. The main slot isn't read that way, because it holds the whole meal's ticks (`.29`). With an unchanged main, removals still start unticked.
- **Edit Menu.** `doorCarriedTicks` lists the ticks the saved meal has that only its old main can explain. They are ones nothing on the new plate names, by recipe, slot or a meat its name says. Save asks once ("Take off the old dish's warnings?"), with Take them off as the default, then re-checks the open meal.
- **Linking keeps non-CODEX ticks.** `doorLinkFlags` keeps a slot's Mushroom and Beans ticks, and any its words or recipe name show, when a slot is linked to a recipe. CODEX has no family for either. It is used by `slotSelect`, `slotAutoSave` and the Special Meal pair.
- **Gate:** `tests/ticks_follow_dish_gate.mjs` (6), red 4/6 on `main`.
  - Re-pinned with dated notes: five gates load `doorLinkFlags` beside `hubAllergenToFlags` (`door-smoke`, `menu_field_freetext`, `recipe_attach_p2_recipeid`, `recipe_attach_s2_bind_ui`, `slot_editor_live_commit`).
  - `save_dialog_styled_gate` now expects three questions, each followed by its re-check.
  - Suite: 819 of 820 pass, 1 skipped.

## Recent (2026-11-07) — no built-in resident count; the dead plating dashboard is gone (`v31-standard.53`)
- **The count.** Until a resident list renders, the sidebar count, Review's total, the preview badge and the registry header read "—", and the site line reads "Rexdale Shelter · no resident list yet". They used to show 181, the site's planning number (`SITE_CONFIGS.rexdale.residentCount`). That number still exists but no longer reaches the screen.
- **The dashboard.** `renderPlatingDashboard` (82 lines) and its three calls are removed. Its `#plating-dash-body` container left the page in April 2026, so the function always returned at once.
- **Gate:** `tests/resident_count_placeholder_gate.mjs` (2), red 2/2 on `main`. Suite: 812 of 813 pass, 1 skipped.

## Recent (2026-11-07) — the offline recipe list follows CODEX again (`v31-standard.52`)
The two CODEX-dependent checks always skipped in CI, because CI has no CODEX copy beside DOOR. Pinned to a frozen CODEX feed (`tests/fixtures/codex_door_recipe_data_2026-11-06_096ee08.json`), they showed `DOOR_RECIPE_DATA_FALLBACK` differed from CODEX on 72 recipes' allergens. Some differences were missing warnings, for example Soy and Spicy on Vegan Thai Green Curry Sauce and Mustard on the vindaloos. Only computers without internet were affected.
- **Fix (Jason: "follow CODEX").**
  - Every offline record CODEX has is now CODEX's (130 records).
  - "Glazed Chicken with Pineapple" is dropped (renamed in CODEX, on no menu).
  - The reviewed bagged curry record stays.
- **Checks.**
  - `corn_recipe_alignment_gate`: the offline list is a faithful copy of the frozen feed, and the Corn recipes still say Corn. The live comparison and the Oct 22 refresh receipt are retired, with dated notes.
  - New non-blocking CI step `tests/advisory/codex_offline_drift.mjs` reports when the offline list falls behind CODEX's live feed.
  - `vegan_plate_dishes_gate` finds each meal wherever it is (`meal_where`).
- Suite: 810 of 811 pass, 1 skipped, 0 fail.

## Recent (2026-11-07) — a computer the update disconnected says so in red; one journey check (`v31-standard.51`)
On 2026-11-06 the F1 update (#155) left every DOOR computer without a saved key, and sending stopped. Each showed only the amber new-computer line ("not connected — no connection key"). Plan: `docs/DOOR_MENU_FLOW_ACTION_PLAN_2026-11-06.md`, "Next slice" S1/S2.
- **S1, the banner.**
  - `doorDeviceCapabilityInput` passes `PublishAuth.getMeta().migrationNeeded`.
  - With no key, that flag gives reason `reconnect-after-update`, level red, worded "This computer stopped sending to the kitchen after an update — save its connection again (Settings → Kitchen connection)".
  - A new computer keeps the amber line. Saving a key writes fresh details, so the red line clears.
- **S2, the journey check:** `tests/journey_edit_reaches_kitchen_gate.mjs`. DOOR's real publisher runs with the real `PublishAuth` on one computer's storage.
  - A connected computer's edit lands in `menu_current.json` and `routing_by_meal.json`.
  - A computer set up before the update sends nothing, shows the red line and keeps its edit. Once its connection is saved again, the edit lands.
  - The check fails on `main` and on a publisher that silently stops writing.
  - The file builders are fixed stand-ins; a browser version with EXPO's full required-shape list is later.
- Suite 808 → 813.

## Recent (2026-11-04) — Swap Slots moves each meal whole (`v31-standard.50`)
Jason, 2026-11-04: Arroz con Pollo is Wk2 FRI dinner after all ("Rex was wrong"), so he swapped Wk2 THU ⇄ FRI dinner in
Menu Config and made both halves permanent from the Active Swaps banner. **"Swap should move everything that needs moving."**
- **Why it broke:** a swap entry (`meal_swaps.json`) held only a name, a vegan line and ticks — the shape of a dish typed
  into the swap panel. Swap Slots and a special meal's "displace" moved rotation meals in that shape, and the three
  readers (`doorApplyDatedMeal`, `makePermanent`, `makeSwapPermanentFromBanner`) write every other part empty, on purpose,
  for a typed dish (2026-10-19). So the sausage dinner lost its halal line and soft plate (the 2 soft residents went to
  the halal line), Arroz's day opened a Soft Meals section with no plate, and both lost their recipe-linked slots and parts.
- **Fix:** a swap that moves a rotation meal carries it whole as `_meal` (`doorMealCopy`'s shape); every reader writes it
  (`doorSwapWholeMeal`, read only while its name is the swap's). A typed swap still brings only its words and ticks.
  `meal_swaps.json` / `special_meals.json` gain the additive `_meal` field; EXPO ignores it.
- **Data:** Wk2 THU dinner (Sausages) and FRI dinner (Arroz) written whole from DOOR's 2026-11-04T14:48 publish, both days
  stamped newer; `routing_by_meal.json` for both from the same publish (the resident list was unchanged since 14:48).
- **Gates:** checks find a meal where it is, not by its day (`tests/helpers/meal_where.mjs`; `rexMealDay` retired):
  bouillon_gluten, corn, rex_menu_changes, vegan_plate_dishes. New `tests/slot_swap_whole_meal_gate.mjs` (7, red 5/7 on
  94f1cd2). Corn page digest: put-back fixture `tests/fixtures/slot_swap_whole_meal_putback_2026-11-04.json`.
- **Checks pinned to live data, unpinned:** red on main since the 2026-11-04T14:48 publish. The routing receipt
  (`routing_replay` §8) named rooms, and room 704 was discharged; each row now checks every resident who holds the
  restriction today and needs at least one. `swap_revert_reaches` 4/4b used the real Nov 3 key against today's date, and
  Nov 3 passed; they use a date that stays ahead, and 7 accepts a past revert leaving the list. Suite 598: 0 fail.

## Recent (2026-11-01) — DOOR reads its own files through one reader; viewing keys; it says when it can't read the list (`v31-standard.49`)
Jason, 2026-11-01: "go ahead with phase 2" (the resident-data privacy plan, D3 and D4). The repository is still public. Phase 2 makes DOOR ready for it to be private, and nothing changes for a computer until then, except that a computer with a key now reads through the Contents API.
- **One reader:** `doorReadKitchenFile(file, opts)`, beside `PublishAuth` (HOUSE seam row 4, DOOR owns it). It ports EXPO's `_readRemoteHubPayload`, which reads EXPO's private HUB repository. It returns `{ok, data, via: 'key'|'pages'|'raw'}`, `{absent}`, `{noKey}` or `{error, status}`, and never throws.
  - **With a saved key that hasn't expired:** the Contents API at `ref=main`, with `Accept: application/vnd.github.raw+json` (the JSON type stops at 1 MB), no-store and an 8 s timeout. The 3 s and 6 s timeouts of `bootLearnedNR` and `doorPullRexAnswers` are kept. A 404 is `{absent}`. A 401 is recorded for Settings. A public feed the key can't read comes from Pages.
  - **Without a key:** a public feed (`DOOR_PUBLIC_FEEDS`, the seven JSON files Pages serves) comes from DOOR's Pages: a relative URL on Pages, the absolute URL from `file://`. A kitchen file (`DOOR_KITCHEN_FILES`) comes from the raw URL while `DOOR_PUBLIC_RAW_FALLBACK = true` and the computer isn't rehearsing. Otherwise the reader returns `{noKey}` and makes no request.
  - **Raw or Pages 404:** read as `{absent}`, as before (both are public).
  - **The eight keyless sites call it:**
    - `bootRemoteState` (its 12 reads);
    - `bootLearnedNR`;
    - `bootRegistry`;
    - `pullStateFromGitHub`;
    - `pullSecondaryState` (11 files);
    - `doorFetchRemoteRegistryMeta` (the P5 guard);
    - `doorMakeRevertList` (the revert lists);
    - `doorPullRexAnswers`.

    The apply and merge logic and its order are unchanged. `raw.githubusercontent.com` is left only in the reader and in CODEX's Settings placeholder. CODEX's own reads are untouched.
  - **`pullStateFromGitHub`:** "Nothing to get yet" shows only on `{absent}`. `{noKey}` says "This computer can't read the kitchen's resident list — it needs a viewing key. Ask Jason." An error gives the existing "Couldn't get the latest".
  - **`doorFetchRemoteRegistryMeta`:** null on noKey, absent or an error answer. No answer at all (offline) still throws, as the fetch did, so `doorTakeNewerKitchenList` still says `unchecked`; `anaph_list_reaches_gate` 7 pins this.
  - **What it remembers:** the last read of `door_state.json` (`concKitchenListLastResult`, `concKitchenListReadAt`, `concKitchenListReadVia`).
- **Viewing keys:** the same one-repository key with Contents **read-only** (README admin section).
  - **Telling the two apart:** each connect path's `validateToken` also asks `GET /repos/<repo>` (`probeKeyKind`). `permissions.push === false` stores `keyKind: 'viewing'` in the key's metadata; anything else is `'sending'`, as every key was. This is **not yet verified on a real viewing key**; check it in the rehearsal (plan phase 3).
  - **The second net:** a write refused with 403 (not a rate limit, not on a GET) marks the key viewing (`PublishAuth.noteViewingKey`), in the atomic publish and in `ghPushFile`.
  - **Publishing:** a viewing key skips before any read or write, with the new skip reason `viewing_key` ("This computer can view the kitchen's lists but not send changes (viewing key)."). So do side publishes and the outbox drain.
  - **What staff see:** Settings says "Connected to view the kitchen's lists (viewing key)". The P1 banner gives a viewing computer one quiet grey line, or the reason in red if it has work that won't reach the kitchen.
  - **The first-run card:** "Skip — this computer will only read menus"; without a key a computer sees menus only and needs a viewing key from Jason to see residents.
- **When the list can't be read** (the last read was `{noKey}` and the computer still has no key):
  - **Plating sheet:** the red, printed notice (`doorNoResidentListNoticeHTML`) says "This computer can't get the kitchen's resident list — it needs a viewing key. The list here is from <date>", even when the computer holds a list.
  - **Enter Changes banner:** the same reason, in red.
  - **Generate:** asks first through `doorAsk` ("Generate from this computer's list from <date>?"; **Go back** is the default and stops; **Generate anyway**).
  - **Saved data:** nothing is wiped.
- **Rehearsal switch:** Settings → Kitchen connection → Advanced connection setup → "Rehearse a private kitchen repository on this computer" (`concPrivateRehearsal`). On, the raw fallback is off for this computer only; it reads again at once, and Settings shows when and how the list was last read.
- **Gate:** `tests/kitchen_reader_gate.mjs` (15), red 15/15 on `6fd8829`, and red on each of nine one-line mutants of the branch. It checks:
  - (a) the keyed request, absent, 401 and the Pages fallback;
  - (b) the Pages address for each public feed, against `pages.yml`;
  - (c) raw while the fallback is on, and noKey with no fetch when rehearsing or with it off;
  - (d) the source scan of the eight sites;
  - (e) the key kind, the `viewing_key` skip with no read or write, the 403 net and the banner;
  - (f) the three `pullStateFromGitHub` messages;
  - (g) the P5 guard on two keyed computers through the Contents API, with a newer list adopted;
  - (h) the notice, Generate's question, the banner reason, the rehearsal switch and the first-run words.

  Every resident in it is made up.
- **Re-pinned with dated notes (the old transport only):**
  - `tests/helpers/door_two_computers.mjs` runs the reader (its computers have no key, so they read the raw URL as before);
  - `swap_revert_reaches_gate` 4 runs the reader, and 4c and 5 scan the boot lines;
  - `anaph_matrix_gate` (the boot swap line);
  - `rex_week_import_gate` 12 (the boot line);
  - `pages_served_privacy_gate` 3 (the notice's first lines);
  - `corn_recipe_alignment_gate`'s whole-page digest, which now puts the phase-1 page back first, byte for byte (`tests/fixtures/keyed_reads_putback_2026-11-01.json`: 50 `{new, old}` hunks from `git diff -U0` against `6fd8829`). The round trip is exact, the fixture holds no room from today's list, and a changed byte inside or outside the hunks still fails it.
- **Results:**
  - Suite 576 → 591. The local failures are the same 5 as `main`; they need a CODEX checkout beside DOOR. Test 76, the Corn booleans, is green on `main` since the 2026-11-01 re-pin.
  - Browser, not in CI: real Chromium from `file://` at 1280 and 390 px, every request routed (the Contents API served made-up files, Pages the public feeds, raw blocked). 74/74 across a sending key, a viewing key (publish skipped, no write), no key while rehearsing (the plain state, Generate asks, Go back stops) and no key otherwise (raw tried, the existing error lines, the same as `main`). No page errors.
- **Open, for Jason:**
  - Confirm `permissions.push` on a real viewing key (phase 3).
  - With a key, a kitchen-file read that errors (a 401, say) doesn't fall back to raw; a public feed does.
  - Phase 5 removes `DOOR_PUBLIC_RAW_FALLBACK` and the rehearsal switch.

## Recent (2026-10-31) — Pages serves only the app and its feeds; the page carries no resident (`v31-standard.48`)
Jason, 2026-10-31: "go ahead with phase 1, the Pages allowlist PR". Pages is public, and stays public when a repository is private, so what it serves is decided file by file.
- **Pages:** `.github/workflows/pages.yml`, ported from HUB's `deploy.yml`, serves:
  - `index.html` and `favicon.ico`;
  - `menu_current.json`, `routing_by_meal.json`, `registry_summary.json` (EXPO, HUB, PROOF);
  - `meal_swaps.json`, `meal_swaps_reverted.json`, `special_meals.json`, `special_meals_removed.json` (EXPO's dated meals).

  Nothing else is served: no resident or editor files, no docs or tests, and not `menu_reno.json` (nobody fetches it). It deploys only when one of those files changes. DOOR itself reads its files through the repository, never through its own Pages, so no computer's reads change. **Jason switches Settings → Pages → Source to "GitHub Actions" after merge**; until then the old branch build keeps serving everything, and the new deploy job fails.
- **The page:**
  - `REGISTRY_LIST` starts empty. It carried 182 built-in records from April, which a new computer with no internet showed as its list.
  - `anaphRooms` starts empty. Its one built-in room is on the kitchen's published anaphylactic list, and every saved list carries its own, so no computer loses it.
  - `buildRecentLog` returns `[]`. The first-run sample invented eight changes on real room numbers; with no `_real:false` mark they read as real and went out with that computer's next publish.
  - Comments that named rooms now say "one room", "two rooms" or use `101a`-style examples.
- **No list on this computer:** the plating sheet shows a red alert, on screen and in print (`doorNoResidentListNoticeHTML`), instead of a sheet with no residents that reads as finished. The boot line says "No resident list on this computer yet". Offline, the existing "Couldn't get the latest" follows it.
- **Gate:** `tests/pages_served_privacy_gate.mjs` (5), red 3/5 on `50bf716` (1, 3, 4). It checks:
  1. the served list and its deploy filter;
  2. that no served file is a resident or editor file;
  3. the page: no built-in list, anaphylactic room, `room:` literal or invented log, and the notice is wired;
  4. that no page line about residents names a room on today's list (an HTTP status code that matches a room doesn't count);
  5. that no resident field appears in any served data file.

  Its messages name line numbers, never a room.
- **Re-pinned with a dated note:** `corn_recipe_alignment_gate`'s whole-page digest. The removed bytes are resident records and can't be put back from a fixture, so each change's new text is taken out for a numbered marker, and the digest is `50bf716`'s page with the same regions taken out (`tests/fixtures/served_privacy_takeout_2026-10-31.json`). A changed byte anywhere else still fails it.
- **Results:**
  - Suite 571 → 576; local failures are the same 6 as `main` (5 need a CODEX checkout beside DOOR, plus test 76, the Corn booleans).
  - In a real browser, offline at 1280 and 390 px: no built-in residents, anaphylactic room or log, the alert on the plating sheet, no alert once a saved list loads, no page errors.
- ~~**Found, not changed:**~~ Both fixed in `v31-standard.53` (2026-11-07):
  - ~~The sidebar and the registry header say "181 residents" from the page's markup until a list loads, even with no list.~~
  - ~~The plating dashboard (`renderPlatingDashboard`) renders into `#plating-dash-body`, which isn't on the page.~~

## Recent (2026-10-30) — Rex's week sheet places the meals: Wk2 THU and FRI dinners trade days (menu data, no code)
Jason, 2026-10-30, sending Rex's sheet for Nov 1–7: "Meal placement canon lies with Rex menu". The sheet puts **Arroz con Pollo, Refried Beans** on Wk2 THU dinner and **Sausages, Roasted Potato, Gravy, Peas & Carrots** on Wk2 FRI dinner; DOOR had them the other way round. Every cycle.
- **How:** the two whole meals trade days (text, both lines, halal line, ticks, parts, recipe links, kitchen alternatives) through `doorMealCopy` / `doorWriteMealCopy`, written with `saveMenuBaseOverlay` (both days stamped, each meal's `_original` kept) and rebuilt with the publish builders. Nothing else on the menu moves. Validation 0/0/0.
- **Routing:** each meal's residents and portions move with it (`routing_by_meal.json` Wk2 THU/FRI dinner).
- **Not taken from the sheet:** its veg rows (THU mash and peas & carrots, FRI rice and refried beans) and its THU "pork" allergen follow the old order; the meal rows win, as the import reads them. - **Wk2 TUE lunch:** **Seasonal Soup** joins both lines (Jason: "Add the seasonal soup too"), in the veg-side slot as the sheet's veg row lists it; chips and the fruit cup stay (the sheet lists neither). A generic soup: no ticks. EXPO makes it a placeholder block (Rex cooks 3 days ahead, heats 30 min).
- **Wk2 SUN lunch, vegan:** reads Rex's **Portobello Cheese Melt (vegan cheese)** (Jason: "vegan melt has vegan cheese"). The slot keeps its Vegan Mushroom Sandwich recipe link (`displayText` carries the words), so no Dairy; `putBackRexMenuChanges` puts the words back for the older gates.
- **EXPO:** reads the new order from DOOR's menu. Neither Jason's latest save nor the shared plan (rel_000012) holds a change on either dinner.
- **Gates:** `rex_menu_changes_gate` re-pinned (the sausage dinner on FRI, Arroz on THU, each with its own ticks and routing); `tests/helpers/rex_menu_changes_2026-10-30.mjs` gains `rexMealDay` (a meal read where it is now), used by `corn_recipe_alignment_gate`; `bouillon_gluten_slots_gate` and `vegan_plate_dishes_gate` read Arroz on THU and the vegan sausages on FRI. Dated notes. Suite 569/569.

## Recent (2026-10-30) — Mat's Rexdale menu changes, every cycle (menu data, no code)
Mat (Rexdale), 2026-10-30, with Jason's rulings the same day ("every cycle"; Rex makes a vegan cornbread; butter on the regular sides, plain for vegan; both meatloaves BBQ, a bought glaze). Written through `saveMenuBaseOverlay` (the five days stamped, each meal's `_original` kept, so Revert to Original works) and rebuilt with the publish builders. Validation 0/0/0.
- **Wk2 FRI lunch:** CONC Salad → **Beef Chili, Cornbread, Sautéed Cabbage**; vegan **Vegetarian Chili** (the pot's vegan batch), **Vegan Cornbread**, the cabbage in oil. Ticks from the recipe card (Bloor, Oct 30) and CODEX's Cornbread: Gluten, Dairy, Egg, Beef, Beans, Corn, Brassicas, Nightshades, Spicy, carb, halal-certified. Kitchen alternatives: GF, diabetic and no-egg plates without the cornbread, a no-dairy plate without it or the butter, and a bland plate (the soft plate's chicken, rice and stir-fry).
- **Wk2 THU dinner:** the mash becomes **Roasted Potatoes** (hot from Bloor). **Wk2 SAT lunch:** **Buttered Green Beans** (Rex) for the roasted parsnip and carrot. **Wk2 SAT dinner:** **BBQ Beef / BBQ Vegan Meatloaf, Mashed Potato**. Ticks unchanged on all three.
- **Wk3 SUN dinner:** meatballs → **Beef Bolognese, Pasta, Peas & Carrots**; vegan **Vegetarian Bolognese**. Egg, Mustard and Sulphites come off (the meatballs'); the no-egg plate goes.
- **Wk3 MON dinner:** the main slot links "Roast Chicken" to **Moroccan Chicken Legs** (`displayText` keeps the words). EXPO read it as the Shakshuka legs.
- Routing: Wk2 FRI lunch moves 3 residents to the no-dairy plate and 3 to bland; Wk3 SUN dinner's 2 no-egg residents go back to Regular.
- **Gate:** `tests/rex_menu_changes_gate.mjs` (7), red 6/7 on `c71a5cf`, with `tests/helpers/rex_menu_changes_2026-10-30.mjs` (`putBackRexMenuChanges`). Re-pinned with dated notes: `corn_recipe_alignment_gate` (puts the five days back first), `kitchen_alternatives_gate` 6 (counts), `routing_replay_gate` (301a's beans note now on the chili), `vegan_plate_dishes_gate` (the two links that left). Suite 563/563.
- **Open:** the chili and Bolognese have no CODEX recipe yet (both cards came from Jason, Oct 29/30); once saved in CODEX, link the four slots so their allergens follow the recipe. The vegan plate's copied floor (#63) says Dairy and Eggs on Wk2 FRI from the cornbread (over-warns only).

## Recent (2026-10-29) — Rex's week sheet updates the menu (`v31-standard.46`, merged via PR #143, `2f514e0`; sync `.47`)
Jason, 2026-10-29: "a way for Rex (or me) to update DOOR with new menus without parsing the changes ourselves, and using docs that are already being generated"; Rex's menu is canon; Rex's allergen rows are not; breakfast goes in DOOR's menu, not EXPO's schedule. Plan, rulings and receipt: **`DOOR_REX_WEEK_IMPORT_PLAN_2026-10-29.md`**.
- **Menu Config → ↑ Rex's week sheet** reads the weekly .xlsx Rex sends ("WEEK N" over SUNDAY…SATURDAY; BREAKFAST / LUNCH / DINNER with Vegetarian, Halal option, Allergens; Veg lunch / Veg dinner). The dates come from the file name, checked against DOOR's cycle. Pure core: `DOOR_TESTABLE_CORE rex-week` (`doorReadRexWeekRows`, `doorPlanRexWeek`, `doorRexBuildMeal`).
- **The review** compares every meal with the rotation week and lists only what differs:
  - the same dish written differently keeps DOOR's words and recipe link (`doorRexSameDish`);
  - "Seasonal Vegetables" reads the Veg row;
  - steamed veg drift is applied without a question;
  - every other change is a question: **Every cycle** (default), **This week only** (a dated swap; the default when two meals trade places), **Keep DOOR's** (remembered in `concRexWeekAnswers` until the sheet changes that meal).

  It also says when the sheet disagrees with itself (the meal row wins), asks what Halal residents get on a pork meal with none, shows the kitchen's alternatives when the main changes, and offers a recipe (or allergen ticks) for a dish that isn't in CODEX.
- **Allergens:** Rex's allergen rows are never used. A new dish's CODEX recipe and name add allergens; a warning comes off only when ticked. Non-pork meat is treated as halal.
- **Save** goes through Edit Menu's writers (the meal's original kept, the allergen line with the ticks, upcoming swaps of the slot cleared), then `publishAndSync`.
- **Gates:** `tests/rex_week_import_gate.mjs` 11/11, on both of Rex's sheets (`tests/fixtures/rex_week/`); browser `tests/browser/rex_week_review.mjs` 56/56 at 1280/390 px (not in CI). `corn_recipe_alignment_gate`'s whole-file digest takes the new block out, byte for byte. Suite 561/561.
- **`v31-standard.47` — "Keep DOOR's" reaches every computer** (Jason: "make the Keep DOOR's answers sync across computers"):
  - **The file:** `rex_week_answers.json` in the repo.
  - **When it moves:** pulled at boot, at each sync and before the review opens; sent after an answer and with every publish, merged with the kitchen's copy first.
  - **Merge rule:** per meal, the newer answer wins, and a take-back is a dated `cleared` record, never a delete (`doorMergeRexAnswers`).
  - **Gates:** gate test 12; browser 66/66, two computers both ways.
- **Open:** ↩ Undo Last undoes the import's last meal only.

## Recent (2026-10-22) — Corn alignment and shared reader

Jason's CODEX ruling to include Corn is carried into nine regular/shared/halal meal ticks and their main-slot flags, saved together through `saveMenuBaseOverlay` and the normal publish builders. Eight vegan-only Corn meals keep the regular tick off and read their own recipe online/offline. W4 Thursday dinner's existing Sulphites stays because the meal's sides are not cleared. The scoped fallback refresh changes 43 records, adds 14 (131 → 145), and fixes Vegan Baked Pasta's stale stream; the delivery continuation additionally changes only the reader URL and two comments.

All non-metadata resident, registry-summary and routing content is exact; validation is 0/0/0. Both independent reviews are complete, including the source-supported Nightshades addition to the bagged curry sauce's shared/offline copies. The Corn gate and separate review extension pass 22/22; the full suite passes 547/547 without skips. The added warning changes none of the 84 current meal outputs. Detailed meal list, offline family impacts and verification: `docs/DOOR_CORN_RECIPE_ALIGNMENT_2026-10-22.md`. Current cross-app release status is owned by the canonical HOUSE ledger (`conc-kitchen-house/HOUSE_STATUS_LEDGER.md`); the receipt records the completed live checks.

**2026-11-01: the Corn gate re-pinned for the menu publish of 2026-10-31 18:37Z.** Jason's edit in the app renamed Wk1 THU dinner's main to "Spiced Roast Chicken Legs" (not a Corn meal). The Corn test "putting back only the nine Corn booleans…" had been red on `main` since then, the only CI failure.
- **Reviewed:** the main slot's Gluten, Sulphites and Beans ticks came off, but the couscous and shakshuka slots still carry them. The meal's ticks and allergen line ("gluten, sulphites") are unchanged. Routing renames the dish with the same 157 portions, and the overlay keeps the meal's original.
- **Put back first:** `putBackMenuChanges20261031` (`tests/helpers/menu_changes_2026-10-31.mjs`) does this, all or nothing. Its fixture `tests/fixtures/menu_changes_2026-10-31.json` lists every field the publish changed, taken from git.
- **Why not frozen copies:** the check reads the live menu so nothing outside the Corn ticks changes without a reviewed, dated edit.
- **Checks:** red on all 7 changes tried (another Wk1 THU field, a later edit to the main, the meal's Gluten tick, another day, the kept original dropped). Suite 571: the only local failures are the 5 tests that need a CODEX checkout.
- **Note:** every menu publish from the app, Rex's week sheet included, turns this test red until a dated put-back lands.

## Recent (2026-10-22) — W1b: the meals that serve CODEX's safe-side Sulphites tick them (menu data, no code)
CODEX v29 (W1, conc-recipe-hub #179) gave Library recipes Sulphites on the safe side. Jason, 2026-10-21, on the CODEX walkthrough's calls: "add Sulphites to all 29 now (safe side), naming the juice" (call 2), "the Library's words" (call 3), "safe side now" (call 4). Then, 2026-10-22, on the W1 follow-up's call 1: "safe side now" (raisins and dried cranberries list Sulphites, naming the fruit; CODEX v30). DOOR checks residents against each meal's own ticks, not the CODEX feed, so the meals that serve those dishes need the tick. It only ever adds a warning.
- **The rule** (the #121 and #135 precedent): a meal's ticks cover its regular plate, meaning the regular line, the sides it shares with the other lines, and the halal dish.
  - A dish only the vegan line serves gets no meal tick. The vegan plate reads it from CODEX: a linked slot by its recipe, else the vegan line by name (`getVegAltSlotAllergenStr`, `getVegAltAllergenStr`).
  - A fresh tablet's `sweepAltFlagPollution` would take such a tick off a regular plate no regular dish carries it on.
  - The vegan-line dishes the vegan plate reads this way: the Crispy Quinoa Cake Burger (Wk1 MON lunch, Quinoa Cakes), the Vegan Pot Pie (Wk4 WED dinner), the Tofu Curry (Wk4 MON dinner, the green curry sauce), and the vegan breakfast patty and sausage on the Sunday and Monday breakfasts (Breakfast Vegan Patty, by name).
- **The 11 ticks**, each `hasSulphites` (meal → dish → CODEX recipe):
  - Wk1 FRI lunch → Potato Salad, the side both lines share beside the Honey BBQ drumsticks → Potato Salad (for Honey BBQ Drums);
  - Wk2 MON lunch → Chicken Gyro → Tzatziki Sauce (CODEX lists "Milk (Tzatziki)" on the gyro, and the meal already ticks its Dairy);
  - Wk2 TUE lunch → Tuna Salad Sandwich Mix → Tuna Salad Sandwich Mix;
  - Wk2 FRI dinner → Refried Beans, the shared side → Refried Beans;
  - Wk4 MON dinner → Fish Curry → Vegan Thai Green Curry Sauce (ruled 2026-10-16: the fish curry is fish with the green curry sauce);
  - Wk4 WED lunch → Tuna Rex Salad → Rex Tuna Salad Mix;
  - Wk4 FRI dinner → Tandoori Pork → CONC Tandoori Marinade (the one marinade, for the pork, the halal chicken and the tofu);
  - Wk1–4 SAT breakfast → Granola, on both lines → Granola (v30: its cranberries are dried). This is ahead of CODEX: until v30 is on Pages, the feed lists no Sulphites on Granola.
- **Already ticked, no new tick:**
  - Honey BBQ Sauce's Nightshades (Wk1 FRI lunch);
  - Pork Griot's Sulphites, Nightshades and Spicy (Wk3 THU dinner);
  - Sulphites on Lime and Coconut Rice (Wk3 FRI lunch), the tzatziki and souvlaki (Wk4 SUN lunch), White Chilli Chicken (Wk4 SUN dinner) and Beef Massaman Curry (Wk4 SAT dinner);
  - Gluten on Wk2 FRI lunch: the naan's. CODEX v30 takes v29's Gluten off Beef CONC Salad Mix, and the meal keeps it.
- **How:** one `saveMenuBaseOverlay` save, so the 11 days share one stamp (2026-10-22T11:09:35Z).
  - Each tick goes on the meal's ticks and on its main dish, and the meal's allergen line is rewritten from the ticks. Tuna Rex Salad and the four breakfasts have no dish slots.
  - The artifacts were then rebuilt with the publish builders. `door_state` / `registry_summary` take only the new `builtFromMenu` stamp.
  - Validation 0/0/0, and the sweep's dry run takes none of the ticks off.
- **What moves:**
  - **No resident.** Nobody is No Sulphites on the registry published 2026-10-21, so no seat or plating-sheet note changes, and `routing_by_meal.json`'s counts are byte-identical (only its `_meta` changes).
  - `menu_current.json` changes in 28 fields: 11 ticks, 11 allergen lines that gain "sulphites" (Wk2 FRI dinner's was empty), and 6 main dishes. Meal text doesn't change.
  - **The vegan plate gains SULPHITES on 9 meals** (DOOR's plating engine, with today's CODEX feed):
    - the four Saturday breakfasts (granola on both lines);
    - Wk1 FRI lunch (the shared potato salad);
    - Wk4 FRI dinner (the tandoori marinade on the tofu too);
    - Wk2 MON, Wk2 TUE and Wk4 WED lunch, where it comes only from the regular meal's ticks copied onto the vegan plate (#63's floor). That over-warns only.

    Wk2 FRI dinner and Wk4 MON dinner already read it from CODEX (Refried Beans, the green curry sauce). Offline, with the baked list, all 11 gain it. The baked list predates CODEX v29, so offline the vegan-line dishes that reach the plate only through CODEX show no SULPHITES: the Crispy Quinoa Cake Burger (Wk1 MON lunch), the Vegan Pot Pie (Wk4 WED dinner), and the Sunday and Monday vegan breakfasts. That was so before W1b too. Refreshing the baked list is a later code change (review P3-1).
  - **The halal plate gains it on Wk4 FRI dinner** (Tandoori Chicken, the same marinade).
- **Gate:** `tests/w1b_safe_side_ticks_gate.mjs` (8), red 2/8 on `1c2756c` (checks 1 and 2). It checks:
  - every tick, its main dish and its allergen line;
  - the overlay and the day stamps;
  - the families already ticked;
  - that nothing else moves (each day's digest with the ticks put back);
  - the sweep;
  - no resident moves, through the real plating engine;
  - with CODEX's feed beside the repo, each tick's recipe and the vegan-line dishes;
  - one valid publish.

  Suite 517 → 525. Test 4 pins the W1b save's stamp (review P3-2). (`lactose_no_dairy_gate` 8 went red on `main` when the Oct 20 resident list changed 1207's restriction; #138 fixed the test.)
- **Independent review: SHIP**, no P1 or P2. P3-1 and P3-2 are folded; P3-3 and P3-4 are CODEX's:
  - Chicken Gyro lists the tzatziki's Milk but not its Sulphites;
  - CODEX lists no Sulphites for pickled onions (the CONC Salad) or the ranch's pickle juice; both are label questions (HOUSE #42, O2). White vinegar, as in the Vindaloo Marinade, is ruled clean (2026-10-21, CODEX call 3);
  - the vegan "Lime Coconut Rice" record has none while "Lime and Coconut Rice" does.
- **Found, for Jason:**
  - **Vegan breakfast plates that don't reach their recipe.** Breakfasts carry no recipe links: 26 of 28 have no dish slots, and the two that do (Wk1 FRI, Wk4 SUN) are typed by hand.
    - Wk1–3 THU "veg sausage" matches no CODEX recipe. The plate shows only what it copies from the regular meal (WHEAT, DAIRY, EGGS, PROCESSED MEAT), so it misses Vegan Sausage's Oats, Soy and Nightshades; its Gluten shows only as the copied WHEAT.
    - Wk4 THU "Vegan BF patties" matches Vegan Bean Patties, so it misses Breakfast Vegan Patty's Soy, Oats and Sulphites.
    - Wk1–4 FRI "Oatmeal" matches nothing (CODEX has no oatmeal recipe; Overnight Oats is on the regular line), so it never says OATS. DOOR has no Oats flag to tag it with.

    The fix needs a ruling: which recipe each breakfast dish is, and whether breakfasts get recipe slots as the lunches and dinners did in `.29`.
  - **Resident records:** #135's hand re-adds are missing on two rooms. 1207's record has no No Tree Nuts (its Oct 21 restriction reads "GF, No Shellfish, No Pork"), and 1215b reads "Regular", with no No Brassicas or No Nightshades. 613a and 613b have theirs.

## Recent (2026-10-19) — a panel hidden by its inline style stays hidden on a phone (`v31-standard.44`)
Jason, 2026-10-19: "Fix the phone width bug" (found in `.43`, the entry below). The phone layout (`@media (max-width: 768px)`) stacks the hand-written grid layouts of six screens (Reports, Custom Reports, Settings, Review, Leftover, Menu Config) with `#screen-X .content > div[style] { display: block !important; }`. The rule also matched every panel and banner hidden by an inline `display:none`, so on a phone they all showed.
- **Found by a real-browser scan** of the six screens at 390 and 1280 px (every direct child `div[style]` of `.content`, hidden on the desktop and shown on a phone), on `main` `1fc6509`:
  - **Menu Config, 11:** the meal panel (shown at load and after its Close), the Edit Menu panel (never hid once opened), the test-meal panel, the day preview (an empty "Section Activation —" heading; no code ever shows it) and seven banners (swaps, menu source, published-menu differences, unmapped allergens, Edit Menu, special meals, slot swaps).
  - **Review, 1:** the recent-files card, before anything was generated.
  - The Special Meal panel was the one already fixed, by its own exception class (`.mc-special-noauto`). The other four screens had none.
- **Fixed:** each selector leaves out an element hidden by its inline style, as written (`display:none`) and as a browser writes it back after a script sets `style.display = 'none'` (`display: none`). The duplicate Menu Config rule ("Menu config grid if present") is gone. The grids still stack exactly as before: the scan's stacked layouts are the same on `main` and on this build.
- **Checked in a real browser** at 390 and 1280 px: every one of those panels opens and closes the same on a phone as on the desktop (the meal panel's Close, Edit Menu on and off and its panel, the test meal, the Special Meal panel); the banners are hidden until something shows them; Review's card appears once files are generated; no page errors. On `1fc6509` at 390 px all of them stayed shown.
- **Gate:** `tests/phone_hidden_panels_gate.mjs` (3), red on `1fc6509` (1 and 3; 2 is the lock). It reads the phone rules as written and checks their selectors against the twelve elements' own inline styles:
  1. each of the 12, hidden as written and hidden again by a script, is matched by no rule that forces a display;
  2. the grid layouts still stack on all six screens, and the Special Meal panel keeps its exception;
  3. one rule per screen, and every phone rule of this kind is one the check can read.

  A copy of the fix without the script-written form fails check 1. Suite 514 → 517.
- **Found, not changed:** `#report-stats { grid-template-columns: repeat(2, 1fr) !important; }` ("Stats rows: 4-col → 2-col") never applies on a phone: the same rule makes Reports' stats block `display: block`, so they stack one to a row.

## Recent (2026-10-19) — putting a meal back means the meal as it was before its first change (`v31-standard.43`, merged via PR #136, `1fc6509`)
Jason, 2026-10-19, on what "the original" should mean (found in `.42`, the entry below): "A, go ahead and build it". The three buttons that put a meal back (**Revert to Original** in the meal panel, **Reset to Original** in Edit Menu, **↩ Undo Last** in the change log) deleted the change and fell back to the base menu. But every computer's base is the last published `menu_current.json`, and Make Permanent and Edit Menu's save publish straight away, so from that computer's next load (and on every other computer) the base held the change. Measured on `main` `ce6a9fa` in the real page, Wk3 TUE dinner made "Beef Burger, Side Salad", then a reload:
- Revert to Original asked "goes back to the original rotation meal" and left the burger;
- Reset to Original wasn't offered: it showed only for a legacy `concMenuEdits` record, which no save writes now, and its question named the current meal on both sides;
- ↩ Undo Last said "No changes to undo." (Make Permanent and Edit Flags weren't logged); for an Edit Menu save it cleared that legacy store, so nothing changed;
- on a meal changed only in its ticks or alternatives (Wk3 TUE dinner as published), Revert asked nothing and did nothing.

**Built:**
- **The copy.** A meal's first change keeps the meal as it was, in the overlay: `<period>_original: { meal, at, by, how }` (the meal's own fields by suffix, `DOOR_MEAL_FIELDS`). Edit Menu's save, Edit Flags and both Make Permanent paths take it (`doorNoteMealChange`).
  - Later changes keep the first copy. A meal changed back to it by hand drops it (`doorMealSig`: an empty part and a missing one read the same; only the ticks that are on count).
  - The overlay reaches every computer (`menu_overlay.json`). The menu export leaves the copy out (`buildMenuJSON`), so `menu_current.json`, EXPO and HUB never see it and no base menu holds it.
- **Putting it back** (`doorRestoreMealOriginal`, `doorWriteMealCopy`): every field is written, never deleted (a deleted field would come back from the base), the ticks with their allergen line. The copy goes, and the restore is sent.
  - Revert to Original and Reset to Original do the same thing, and each question names the meal: "goes back to “Caribbean Chicken Curry, Naan”, as it was before it was changed on Oct 19 by Jason".
  - Reset to Original shows when the meal has a copy.
- **↩ Undo Last** undoes only the latest change. Each change-log entry keeps the meal as it was before that change (`before`) and as that change saved it (`afterSig`); Make Permanent and Edit Flags are logged now (`via`).
  - It refuses, saying why, a meal that has changed since, and a change saved before the copies.
  - Undoing a put-back brings the change back with its copy.
  - Only the newest 10 entries keep their copies (`DOOR_CHANGE_LOG_COPIES`); the change log syncs to every computer.
- **No copy** (a meal changed before this build): Revert says "No saved original" and offers **Open in Edit Menu** (the `#menu-config/edit/…` link), instead of changing nothing in silence. Any of the meal's fields in the overlay counts as a change (`doorOverlayChangesMeal`; the name alone missed a change to ticks or alternatives). With a one-time swap on it, the swap goes and a toast says the permanent change stays.
- The P4 "what's different" list shows a copy as an editor-only row, named by its meal. A workbook import still clears the overlay, copies included.

**Gate:** `tests/restore_original_gate.mjs` (6), red 6/6 on `ce6a9fa`:
1. Make Permanent keeps the copy; after the publish and the next load, Revert puts the whole meal back, names it, sends it, and the sheet prints it;
2. the other computer, its base the published change, puts it back from the copy its overlay brought, and the first computer takes the restore at its next load;
3. the banner, Edit Menu and Edit Flags keep the copy; a later change keeps the first; changed back by hand drops it; Reset puts it back and names it;
4. ↩ Undo Last undoes only the latest change; it refuses a meal changed since, and a change saved before the copies;
5. no copy: the notice, nothing changed, Open in Edit Menu;
6. no copy in `menu_current.json`, no publish stop, the P4 row, the newest-10 rule, a workbook import starts fresh.

Re-pinned with a dated note: `make_permanent_whole_dish_gate` (its box carries the copy helpers; test 3 reads an empty part and a missing one alike, as DOOR does). Suite 508 → 514.

**Checked in a real browser** at 1280 and 390 px. Make Permanent, then the change "published" and the page reloaded on that menu; Revert to Original, Reset to Original and ↩ Undo Last each put back the whole meal (the sheet prints "Caribbean Chicken Curry, Naan"; the publish check passes). The no-copy notice opens Edit Menu on the meal. No page errors.

~~**Found, not changed:** at phone width, `#screen-menu-config .content > div[style]:not(.mc-special-noauto) { display: block !important; }` (in `@media (max-width: 768px)`) forces 11 hidden Menu Config elements visible: the meal panel (even after its Close), the Edit Menu and test-meal panels, the day preview and seven banners. The same on `main`.~~ Fixed in `v31-standard.44` (the entry above).

## Recent (2026-10-19) — a permanent menu change brings the new dish whole; an older allergen line no longer stops every publish (`v31-standard.42`, merged via PR #135, `ce6a9fa`)
Found while copying the kitchen's alternatives (`.41`); Jason, 2026-10-19: "Do this task here". Root cause: every DOOR computer pulls the published `menu_current.json` in as its base menu (`concUploadedMenu`, whenever the cloud copy is newer), and the overlay is laid over it field by field (`mergeDoorMenuDataWithOverlay`). So a field deleted from the overlay comes back from the last publish.
- **Make Permanent kept the old dish.** Both paths (the meal panel's swap tab, `makePermanent`, and the Active Swaps banner, `makeSwapPermanentFromBanner`) deleted the old dish's parts from the overlay. Measured on the published menu, making Wk3 TUE dinner "Beef Burger, Side Salad":
  - the plating sheet still printed "Caribbean Chicken Curry, Naan": the old main item and sides came back and outrank the new name;
  - the halal plate read "Halal Caribbean Chicken Curry, Naan";
  - the old slots stayed, with their recipe links (EXPO and HUB read them) and the old vegan dish's allergens on the vegan plate.
- **An older allergen line stopped every publish.** 26 of the 28 overlay days carry a copy of their meals' allergen line, which no screen kept up to date. After a Make Permanent, or a tick changed in Edit Menu or the meal panel's Edit Flags tab, that copy disagreed with the line the menu export rebuilds from the ticks. The publish check's `overlay-menu-conflict` is never overridable, so nothing was sent, resident list included ("Not sent — a data check found a problem…"). The overlay syncs to every computer, so one tick change could stop them all. **This is live on `main` today** (tested on `fdb907d`).
- **Fixed:**
  - One list of a dish's parts, `DOOR_DISH_PART_EMPTY`: its parts, slots, halal line and alternatives. A swap drops them (`doorApplyDatedMeal`, the same 15 fields as before).
  - Both Make Permanent paths write the parts empty (`doorEmptyDishParts`: `''`, `[]`, `false`, and `null` for the slots, which DOOR and EXPO read as no slots). The meal then reads from its text, and Edit Menu shows "⟳ from menu text — save to link". A soft alternative typed on the panel is kept.
  - Every overlay writer of a meal's ticks writes its allergen line with them (`doorSetMealFlags`): Edit Menu's save, Edit Flags and both Make Permanent paths.
  - The publish check skips a meal's allergen line, which is derived from the ticks and rebuilt by the export. A contradictory dish still stops the send.
  - "Restore the original" and "Reset this meal" clear every part of the meal (`doorClearOverlayMeal`). Before, they left `.41`'s emptied alternatives behind, so a restored meal lost its kitchen alternatives and soft plate.
- **Gate:** `tests/make_permanent_whole_dish_gate.mjs` (6), red 6/6 on `4bedd9d`, run on the published menu and overlay:
  - both paths: the merged day is the new dish, the plating sheet prints it, and nothing of the old dish reaches its plates;
  - Restore brings back every part;
  - the four tick writers;
  - the publish check;
  - the shared list, and the empty values read as none.

  Re-pinned with dated notes: `kitchen_alternatives_gate` 9 (both paths through the shared list) and `routing_replay_gate` (the list in its harness). Suite 502 → 508.
- **Checked in a real browser** at 1280 and 390 px:
  - Make Permanent from the panel and from the banner: the sheet prints the new dish, Edit Menu shows the meal as read from its text, and the publish check passes;
  - an Edit Menu and an Edit Flags tick change update the line, and the check passes;
  - Restore before the next sync brings the whole original meal back;
  - on `4bedd9d`, each of these stops the publish and the sheet keeps the old dish;
  - no page errors.
- ~~**Found, for Jason (not changed):** "Restore the original" (meal panel) and "Reset this meal" (Edit Menu) only work until this computer's next sync after the change is published. Then the base menu holds the change, so restoring changes nothing. Edit Menu's question also names the current meal as the one it goes back to. Lean: the first change to a meal keeps the meal as it was, and restoring writes that back. It needs a ruling on what "the original" is.~~ Ruled A (Jason, 2026-10-19) and built in `v31-standard.43` (the entry above).

## Recent (2026-10-19) — the plating sheets follow the kitchen's alternatives (`v31-standard.41`, merged via PR #135, `ce6a9fa`)
Jason, 2026-10-19, on the plating review's third question: "Copy the kitchen's". Each meal's alternatives are copied from the eight Oct 17 workbooks into DOOR's menu, and DOOR follows the kitchen on the five groupings it decided differently. Rules table: `docs/DOOR_ROUTING_RULES_2026-10-18.md` §2–§4 (dated 2026-10-19).
- **The five groupings** (`computeSections`, `ROUTING_RULES`):
  - **Diabetic / Low Carb:** a diabetic plate only on a meal with the kitchen's one (`<period>_diabeticAlt`, its whole-wheat wrap, bun, pita or pasta: 10 meals). Before, every starchy meal had one. Otherwise diabetics eat the regular plate; the Regular notes say "extra veg less starch" on a starchy meal (`doorRegularServiceNote`).
  - **No Spicy / Bland Diet:** a bland plate only on a spicy meal with the kitchen's (`_blandAlt`: Wk1 MON and Wk3 TUE dinner, where the kitchen seats 310b on a plate it titles bland / no spicy). Otherwise the regular plate, and the Regular notes name "No Spicy": `formatConflictNote` now prints a routing restriction the meal sets off, where it printed nothing.
  - **Soft Meals:** no soft plate on a meal the kitchen marks "no soft alternative needed" (`_altMealsNone`). Soft residents eat the regular plate, "soft" in the Regular notes; before, the soft plate read "<main> (suitable as-is)". On a pork meal with no soft plate they still join the halal plate: the kitchen seats its soft-only resident there on 6 of the 7 such meals.
  - **No Dairy / Lactose Intolerant:** the kitchen's dairy-free version of the main (`_noDairyAlt`, 6 meals) as their own plate, else the vegan plate.
  - **No Pork:** on the halal plate on pork only (`tagTriggers`). On meat that isn't halal-certified they eat the regular plate, as the kitchen serves the 19 rooms on Wk2 SAT's tenders; Halal residents keep the halal plate.
- **The kitchen's dishes** (data; where most of a group sits on one manual alternative that isn't the vegan or halal plate):
  - `gfAlt` 25 meals, `diabeticAlt` 10, `noDairyAlt` 6, `noEggAlt` 4, `anaphAlt` 4 (the anaphylactic plate's line), `blandAlt` 2;
  - a soft plate on 21 meals (`_altMeals`, type soft) and "no soft alternative needed" on 25 non-pork meals (24 copied; Wk4 THU lunch already said so);
  - 4 pork meals lose a plain alternative or a stale "none needed", so their soft residents join the halal plate as the kitchen seats them.

  Wk4 WED dinner's sheet says FISH under a roast chicken plate (copied from another day): not copied. Halal and vegan lines are unchanged (EXPO and HUB read them).

  Written through `saveMenuBaseOverlay` (days stamped) and rebuilt with the publish builders. Validation 0/0/0. `door_state` / `registry_summary` take only the stamp.
- **Edit Menu:** an "Alternatives the kitchen makes" block (GF, diabetic, no dairy, no egg / mustard, bland, anaphylactic), filled when a meal opens (`doorFillKitchenAltInputs`). The preview opens the plates the sheet will (`doorEditorPlateFlags`), and so do the meal panel's Routing and Edit Flags previews (`doorAddKitchenPlateFlags`, the one reading the sheet and the routing file use). An emptied box is saved empty, not deleted: every DOOR computer pulls the published `menu_current.json` in as its base menu, so a deleted overlay field comes back from it. For the same reason a swap (`doorApplyDatedMeal`) and both Make Permanent paths clear the old dish's alternatives by writing them empty, with its "none needed" off.
- **The routing file:** a plate's dishes split at commas outside brackets (`doorSplitDishes`), so `_components` no longer carries "Roasted Chicken and Vegetable strify (No Corn" or "Pasta (suitable as-is)". Over the cycle's lunches and dinners: Regular 6,991 → 7,518 portions, Halal 808 → 787 (Wk2 SAT tenders 56 → 38), Vegan 755 → 731 (No Dairy's own plate). EXPO reads these counts only for frozen-stock quantities (no EXPO change). The new menu fields are additive; EXPO never reads them.
- **Against the manual sheets:**
  - rooms seated on an alternative on one side and the regular plate on the other: 877 → 324 across the 56 meals (935 at the review);
  - generic plate texts ("— modified", "— lightly seasoned", the default GF plate, "(suitable as-is)", the supervisor prompt): 143 → 33, 10 of them the anaphylactic "prepared separately" line.
  - What remains: one-off plates (1007 "No Rice", 905 low potassium, 709 "No Sauce", 1215b until its tags are re-added), DOOR protecting where the kitchen doesn't (912 GF, 1115a lactose, 213 anaphylactic), the Wk3 THU hotdog's halal plate (23 rooms), and residents not on the manual sheets yet (1108, 1211, 516b).
- **Gate:** `tests/kitchen_alternatives_gate.mjs` (9), red 9/9 on `2e37447` (#135's head): the five groupings, the plates' text, the published menu and overlay, every published meal opening the kitchen's plates, Edit Menu, swaps and Make Permanent, the dish split.
  - Re-pinned with dated notes:
    - `routing_oracle_gate`: the oracle's kitchen switches in the matrix (2,952 meals), the Regular line read as the sheet prints it, five new mutation checks;
    - `routing_replay_gate`: a Regular-line check; 709's soft receipt reads the Regular notes too;
    - `pork_day_bland_gate`, `low_carb_gate`;
    - `door-smoke` (the slot summary harness), `legacy_slot_marker_gate` (a stub).
  - Suite 492 → 502.
- **Checked in a real browser** at 1280 and 390 px: Wk2 SUN lunch opens with its GF, diabetic and dairy-free boxes filled; an edit saves and an emptied box takes its plate off the sheet; Wk1 MON dinner's sheet shows the kitchen's bland plate and the Regular notes; no page errors.
- **Found, not changed:** both Make Permanent paths also delete the old dish's `_slots`, `_mainItem`, `_sides`, `_mainAlt` and `_noPorkAlt`. These come back from the base menu the same way, so a meal made permanent keeps the old dish's slots and recipe links.
- **Open for Jason:**
  - the Wk3 THU hotdog: the kitchen makes a Halal Chicken Hotdog for 23 Halal residents, while DOOR reads the all-beef hotdog as halal-certified (ruled in July);
  - 213 on the regular plate on coconut dinners in the manual sheets (DOOR contains it);
  - 912's GF and 1115a's lactose plates, which the manual sheets don't make;
  - Wk2 THU lunch, where the soft residents are split three ways and the sheet still asks for a soft alternative.

## Recent (2026-10-19) — the plating review: the import keeps restrictions it can't read; 14 menu ticks (`v31-standard.40`, merged via PR #135, `ce6a9fa`)
Jason, 2026-10-19: "review DOOR-created plating sheets vs our current working manual plating sheets". All 56 lunches and dinners were compared with the eight Oct 17 workbooks (the real DOOR page on the 11:59 publish, the CODEX feed and the shared Library). Then, on the leans: "Fix import; re-add 4 by hand", menu ticks "Add them all", alternatives "Copy the kitchen's" (its own PR).
- **The import dropped four residents' restrictions on Sep 11.** 613a ("Gluten Free / No Sea Food") and 613b ("Halal / No Sea Foods") lost No Fish and No Shellfish, so DOOR has served them every fish meal since. 1207 ("… No Almond …") lost No Tree Nuts; 1215b ("No Caulilower/ Tomatoes / Cucumber / Broccoli") lost No Brassicas and No Nightshades. This was the roster catch-up import that also discharged 813 (git `86f2f0c` → `f812ad9`). Three causes:
  - the parser couldn't read "Sea Food" or "Almond";
  - a Needs Review answer was learned only as "map", without its tags, so the next import stayed quiet, read the row without them and proposed taking them off;
  - every change started ticked, so one Add to queue took them off.
- **Fixed:**
  - "No Sea Food(s)" / "No Seafood" read as No Fish and No Shellfish, and a tree nut named by its kind (almond, cashew, walnut, pecan, pistachio, hazelnut, macadamia, Brazil nut) as No Tree Nuts;
  - an answer keeps its tags (`learned_nr` `_tags`), and the next import reads that room's row with them (`doorApplyLearnedTags`);
  - a removal starts unticked when the tag is an allergen or the row has words DOOR can't read (`doorImportRemovalHeld`, `doorImportDefaultSelections`), and the row says why ("Stays unless you tick it: …"). A row read in full still starts ticked (808, "Regular", loses No Pork);
  - a reassignment keeps the moved resident's allergens.
- **By hand, after this ships:** re-add No Fish + No Shellfish on 613a and 613b, No Tree Nuts on 1207, No Brassicas + No Nightshades on 1215b (Enter Changes, which reaches the other computer).
- **Menu ticks (data):** 14 ticks the manual sheets' CONTAINS lines named and DOOR's menu didn't:
  - Dairy: both burger lunches (Wk2 THU, Wk4 THU), Wk2 SAT tenders, Wk3 TUE Caribbean curry (naan);
  - Egg: Wk2 SAT tenders, Wk2 WED oven-fried chicken, Wk4 WED Tuna Rex Salad;
  - Beef: Wk2 SUN Philly; Gluten: Wk4 TUE al pastor tortillas; Coconut: Wk3 THU Pork Griot (coconut rice); Mustard: Wk1 MON and Wk2 TUE lunch;
  - halal-certified: Wk2 FRI Arroz con Pollo and the Wk2 SUN Philly (the manual sheets make no halal plate for either; the Philly's beef tick would otherwise open one).

  Written through `saveMenuBaseOverlay` (days stamped) with the main dish carrying each tick and the overlay's allergen line rewritten, then rebuilt with the publish builders. Validation 0/0/0. `door_state` / `registry_summary` take only the stamp.
  - Routing moves only on the ticked meals: No Beef 704 and 901 to the vegan plate on the Philly; the No Dairy residents to the vegan plate on the dairy meals; No Eggs 304 and 412 to the no-egg plate; GF residents get the GF plate on the tacos; 213 is contained on the Pork Griot; Arroz loses its 56-room halal plate.
  - Against the manual sheets: 935 → 877 rooms placed differently across the 56 meals. Two meals now differ more, both where DOOR protects and the manual sheet doesn't (its own CONTAINS names the allergen): No Eggs on Wk2 WED, No Dairy on Wk3 TUE dinner.
- **Gates:** `tests/import_keeps_restrictions_gate.mjs` (5, red 5/5 on `main` `fdb907d`): the words, the Sep 11 replay, allergen removals held, learned tags, reassignment and the screen's wording. `tests/plating_review_ticks_gate.mjs` (2, red 2/2 on `main`'s data). Re-pinned with dated notes: `anaph_flag_everywhere_gate` (813 off the list since the Oct 19 Generate; it was red on `main`), `anaph_every_tag_gate` and `routing_replay_gate` (213 contained on 10 meals, the Griot added). Suite 485 → 492. Checked in a real browser at 1280 and 390 px: today's meal list over the four as DOOR held them on Sep 11 proposes only 1215b, both removals unticked; after Add to queue and Generate all four keep their tags; no page errors.
- **Found, for Jason (the review's other findings):**
  - the manual sheets leave 213 (anaphylactic: tree nuts, coconut) on the regular plate on four coconut dinners (Wk1 MON Jerk, Wk1 WED Butter Chicken, Wk2 WED Yetisse, Wk4 MON Fish Curry);
  - 143 of DOOR's 232 alternatives print a placeholder, and DOOR's groupings differ from the kitchen's in five ways (diabetic, No Dairy, soft, No Spicy, No Pork on chicken that isn't halal-certified): the next PR copies the kitchen's;
  - 27 vegan plates' CONTAINS name dairy, eggs or processed meat copied from the main dish;
  - the Wk3 THU hotdog's manual sheet still makes a halal chicken hotdog (DOOR: all-beef, halal-certified, ruled in July).

## Recent (2026-10-18) — a room on the anaphylactic list whose restriction names none of its allergens is asked about at Generate (`v31-standard.39`, merged via PR #134, `c6427fa`)
Jason, 2026-10-18, on 813 (Regular on the Oct 19 meal list, still on the anaphylactic list): "shouldn't importing a list with 813 as a regular remove it from anaph list?", then "yes let's build that", leaving 813 on the list to try it.
- **Why the import can't do it alone.** The meal list never says who is anaphylactic: none of the four listed rooms is marked so there (213 reads "No … Nuts … Coconut", 1213 "Allergic to Peanut"), and the list came from Health & Wellness. A "Regular" that took a room off would also let a line dropped by mistake end a resident's protection. And 813 drew no proposal at all: DOOR already had it as Regular, so the import had no change to show.
- **Generate asks once** (`doorAskAnaphRoomsNamingNoAllergen`, after the discharge question): a room on the list whose restriction, as the queue will leave it, names none of the allergens it is anaphylactic to (`doorAnaphRoomsNamingNoAllergen`).
  - The allergens are read the way containment reads them: the room's anaphylactic tags when set, else every allergen on its restriction (`doorIsAnaphAllergenTag`: the anaphylactic picker's list, which now reads it too, `ANAPH_ROUTING_ALLERGEN_TAGS`).
  - Two wordings: "… its restriction names no allergen (now: Regular), so DOOR has nothing to keep out of its meals" and, with anaphylactic tags, "… on the anaphylactic list for shellfish, but its restriction doesn't say No Shellfish any more (now: …)". **Take it off the list** / **Keep it on the list** (Escape keeps).
  - Taken off: as the list's Remove (off the list, flag and tags cleared), with a change-log line. Kept: stamped on the resident (`anaphListKept {sig, at, by}`), so it travels with the list and isn't asked again until the restriction or the tags change.
  - Not asked: a room the queue discharges (the discharge question's), a listed room with no resident, a room the queue moves, a room naming an allergen DOOR has no flag for (No Oats).
- **The turnover gap closed.** A resident who leaves and is replaced between two imports reaches DOOR as a changed restriction, not a discharge, so `.37`'s question never came. Accepting a change that drops every allergen the room is anaphylactic to is now asked about, so 813 can't happen that way either. A change that drops only some of them is not asked about.
- **Review** names each such room ("Room 813 is on the anaphylactic list, but its restriction names no allergen. Now: Regular. Generate asks whether to take it off the list.") and counts it under Needs review. The Undo snapshot is taken after the question and before the queue is applied, so Undo Generate brings a room taken off back.
- **Gate:** `tests/anaph_names_no_allergen_gate.mjs` (7), red 7/7 on `main` `cef6cc4`: 813 as published (asked about 813 only; taken off, off on both computers; the other computer isn't asked), the kept stamp, the turnover update, the not-asked cases, an intake into a room kept at its discharge, the Review screen and picker, Generate's order. The two-computer harness models the new step. Re-pinned with dated notes: `tag_table_consistency_gate` and `anaph_every_tag_gate` (the picker's list moved to `ANAPH_ROUTING_ALLERGEN_TAGS`), `anaph_list_reaches_gate` 2 (the queue is applied with the answers). Suite 478 → 485. Checked in a real browser at 1280 and 390 px with the Oct 19 meal list through the real file input: the import proposes nothing for 813, Review names it, Generate asks once; both answers; a second Generate asks nothing; no page errors.

## Recent (2026-10-18) — a note, a compliance action or an Undo reaches the other computer (`v31-standard.38`, merged via PR #133, `cef6cc4`)
Jason, 2026-10-18: "please sweep up those housekeeping notes", the gap #132 found and left (the entry below). These changes never marked the resident list as this computer's change, so another computer kept its own copy and its next Generate sent it back:
- a service note (`saveInlineNote`);
- Confirm, Set Deadline and Resolve on a batch;
- a typed compliance field (`updateComplianceField`, saved 1.5 s later);
- Re-open, and the Resolve form (`submitResolve`);
- Undo Generate (`revertLastGenerate`).

**Now** each takes the kitchen's newer list first, then makes its change and marks it newest (`setRegistryProvenance`), as #132 does for the anaphylactic list and Enter Changes.
- **The typed field** is applied at once and saved 1.5 s later. The save remembers what was typed (`_compliancePendingFields`) and puts it back on the kitchen's list when it takes one.
- **Undo Generate** never takes the kitchen's list: that would undo the Undo. Before, it kept the Generate's mark, so the other computer, which had already taken the Generate, sent it back. When the kitchen's list had changed since, the Undo's own send took that list and the Undo did nothing.
  - Now the Undo marks itself newest.
  - Its question adds a line when the kitchen's list has changed since this Generate: "The kitchen's resident list has changed since this Generate (Joan Wandera, Oct 18, 09:40). Undoing replaces those changes too."
- **Gate:** `tests/resident_changes_reach_gate.mjs` (7), red 7/7 on `main` `3bd1fad`: on `main` the note, the confirmation, the re-open and the field are gone after the other computer's Generate, and the Undo comes back. The two-computer harness moved to `tests/helpers/door_two_computers.mjs`, shared with `anaph_list_reaches_gate` (unchanged checks, 7/7; 0/7 on the code before #132). Re-pinned with a dated note: `daily_entry_ask_gate` 5 (its sandbox answers the kitchen check). Suite 471 → 478.

## Recent (2026-10-18) — room 813: a discharge asks before the room leaves the anaphylactic list; list and resident changes reach the other computer (`v31-standard.37`, merged via PR #132, `3bd1fad`)
Jason, 2026-10-18: "what is up with 813", then "Ask once at Generate", "Yes, in the same PR" and "After the fix, in DOOR".
- **What happened to 813:**
  - Apr 23 – Sep 11: the resident in 813 was lactose-free, no wheat, no shellfish. They were marked anaphylactic on Apr 30, with shellfish contained.
  - Sep 11: the roster catch-up import discharged them. An import's discharge (`applyQueueToRegistry`) took the resident off but left the room on the anaphylactic list. Only the one-room Discharge took the room off.
  - Sep 17: a Regular resident moved in (Joan Wandera's intake). The room was still listed, so since `.31` they read red "ANAPHYLACTIC" with nothing recorded to contain. The Oct 19 meal list still says Regular.
  - The other three listed rooms (213, 607a, 1213) still hold their own residents.
- **A discharge asks** (`doorAskDischargedAnaphRooms`, before the queue is applied in `generateFiles`):
  - "Room 813 is anaphylactic … Take it off the anaphylactic list too?" The answers are **Take it off the list** or **Keep it on the list**; Escape keeps it.
  - The answer travels on the queued change (`anaphCleared`), and `applyQueueToRegistry` takes the room off only when answered so.
  - The Review row says "on the anaphylactic list — Generate asks" (then "comes off" or "stays on"), and the queue tags it ⚠ Anaphylactic.
  - The one-room Discharge's question now says the room comes off the list too.
- **List and resident changes reach the other computer.** Adding or removing a room on the anaphylactic list, Enter Changes, the direct save, the Intake Portal and Revert never marked the list as this computer's change (`setRegistryProvenance`). Only Generate, seeding and the one-room Discharge did. So:
  - a computer whose list was just as new kept its own copy, and its next Generate sent that copy, so an anaphylactic room added on the other computer was gone everywhere, and one taken off came back;
  - a computer whose list was older than the kitchen's had its change replaced by the kitchen's list before it was sent.

  Now each of them (and Generate) first takes the kitchen's newer list if it has one (`doorTakeNewerKitchenList`: the publish preflight's read side, 6 s, never throws), then applies the change and marks it newest. A kitchen that can't be read leaves the change on this computer's list, as before.
- ~~**Not changed (found):** notes and the compliance actions (confirm, resolve, deadlines) don't mark the list either, so another computer's Generate can undo them; Undo Generate likewise. Not anaphylactic data, so left for their own slice.~~ Done in `v31-standard.38` (the entry above).
- **813 itself:** taken off by hand after this ships (Jason: "After the fix, in DOOR"): Anaphylactic List → ✕ on one computer, which now reaches the other. Later the same day Jason left it on the list to try `v31-standard.39`, which asks about it at Generate.
- **Gate:** `tests/anaph_list_reaches_gate.mjs` (7), red 7/7 on `main` `57c92b3`. It runs the real list, queue, sync and publish-preflight code for two computers sharing one kitchen file. On `main`, a room added on one computer is gone after the other's Generate, and 813 taken off comes back. Re-pinned with a dated note: `anaph_matrix_gate` (its harness answers the kitchen check). Checked in a real browser at 1280 and 390 px: the Review row, the queue tag, the question, both answers, no page errors. The staff walkthrough is 51/51. Suite 464 → 471.

## Recent (2026-10-18) — the swap work's independent review, folded (`v31-standard.36`, merged via PR #130, `57c92b3`)
PR #128 merged (`510d25f`, `v31-standard.34`) before the review's fixes reached it, so they ship here as their own build. It took `.36`: PR #129 (the entry below) took `.35` first. The swap work itself is two entries down.
**Fixed:**
- **P1:** a computer that published before it synced sent its own, shorter revert list (and the swap) back. The full publish now merges the kitchen's swaps, special meals and both lists first (`preMergeSwapsWithCloud`, Contents API; a missing file is empty, an unreadable one is skipped), and the quiet send after a revert reads the kitchen's list first.
- **P2:** a removed special meal came back the same way. Removals keep the same kind of list (`doorMakeRevertList` makes both: `REMOVED_SPECIAL_KEYS`, published as `special_meals_removed.json`); saving the meal again takes the removal off; a past special meal stays until Clear expired.
- **P2:** a slot swap's half on the slot's second date was missed by the slot's Revert, Make permanent and the Edit Menu save, which read the next date only. They clear every upcoming swap of the slot (`doorSwapKeysForSlot`, by `_rotationSlot`).
- **Gate:** `tests/swap_revert_reaches_gate.mjs` 7 → 10 (4b publish before sync, 4c special-meal removals, 4d a slot's swaps by slot). Re-pinned: `door-smoke` (the publish merges first; + `special_meals_removed.json`), `publish_menu_ask_gate` 6 (Remove records the removal), `vegan_friendly_gate` (the stamp is `.35` or later). Suite 452 → 455; 464 with PR #129 merged in. `special_meals_removed.json` starts empty.

## Recent (2026-10-18) — a vegan-friendly main is a vegan option (`v31-standard.35`, merged via PR #129, `538a4a4`)
CODEX C8 (creation audit K4; Jason, 2026-10-17: "split the two meanings"). CODEX now works out from each recipe's ingredients whether it is **vegan-friendly** and publishes the answer beside the line, as `veganFriendly`, in `DOOR_RECIPE_DATA.json` and in each shared-Library record's `door` block. The values are `true`, `false`, or `null` while a bought item waits on its label. The line (`stream`) keeps meaning the line a recipe is made for, so EXPO's board can't move (EXPO copies CODEX fields by name and never reads this one).
- **What DOOR reads:** Edit Menu's **Vegan Alt** slot (`recipeMatchesSlotDef`) offers the vegan line's recipes, as before, plus any main CODEX marks `veganFriendly: true`. No other slot changes. The vegan plate's allergen guess (`getVegAltAllergenStr`) still reads only the vegan line.
- **Measured against CODEX's feed:** 127 recipes are true, 98 false and 15 null. The Vegan Alt slot gains exactly one recipe, Red Red Bean Stew; the other vegan-friendly mains are already on the vegan line, where CODEX's projection puts its vegan proteins. Since the review fold, Jamcaican Patty Dough leaves it (below).
- **The shared Library:** `doorSharedDoorRecord` carries the flag from the `door` block when it is true, false or null. A record saved before the flag carries none. It replaces the CODEX record whole, so the CODEX list's value never survives under ingredients it wasn't worked out from; the recipe falls back to its line. A different flag counts as a change in the overlay receipt. The 13 records shared on Oct 7/10 predate the flag, so they read by their line until their next save.
- **Offline:** the baked fallback list carries no flag, so DOOR behaves as before.
- **Vegan-plate harness** (`door_vegalt_safety_gate`, CODEX side, against this feed): 0 `_vegAltSafe` transitions, 0 vegan "contains" changes, anchor 84/84.
- **Independent review (2026-10-18), folded.** One rule, `doorNamesAnimalFamily` (in the shared-recipes core): a list that names Milk, Dairy, Eggs, Fish, Shellfish, Crustaceans or Molluscs is never vegan-friendly ("Egg and Mustard" counts as two).
  - **P1:** Option C kept a Milk label that a shorter, unconfirmed shared copy left out, but the record still took that copy's `veganFriendly: true`, and the Vegan Alt slot offered it. The overlay now clears the flag when a kept label names an animal family (receipt `notVeganFriendly`, logged).
  - **P2:** the Vegan Alt slot offered vegan-line records whose own list names Milk. It now never offers a recipe whose list names an animal family, whatever its line or flag. Today that is only Jamcaican Patty Dough (lists Milk), and no menu slot links it. The regular slots are untouched.
- **Gate:** `tests/vegan_friendly_gate.mjs` (9), authored red 1/6 on `8c4c734`; the version stamp moved to `.35` when PR #128 took `.34` first; the review fold's checks are red 4/9 on `65dd2ab`. It covers:
  - the slot rule, and the slots that don't change;
  - the overlay: the field is carried, a pre-flag record carries none, and a different flag is a change;
  - where DOOR reads the field;
  - the census against CODEX's checked-in feed: Vegan Alt gains Red Red Bean Stew and loses Jamcaican Patty Dough (skips without the sibling repo);
  - the animal-family rule, compounds included, and Option C with the flag, both ways.

  Suite 445 → 454; 461 with PR #128 merged in.
- **Cross-repo pair:** the producer is conc-recipe-hub C8 (gate `tests/vegan_friendly_c8_gate.mjs`, X2/X3 read this code). Merge this one first. Before it lands, DOOR ignores the new field, so neither order breaks anything.
- **Follow-up (2026-10-18, test-only):** the census test reads which vegan-line records name an animal family from CODEX's feed instead of pinning Jamcaican Patty Dough by name. CODEX v23 (Jason: "Follow your leans on all five") takes its stale Milk off, stamped, so it returns to the Vegan Alt slot; the test passes against the C8 feed and the v23 feed alike. Suite 461/461.

## Recent (2026-10-18) — a swap revert reaches every DOOR computer; a slot swap's halves land together; the Nov 3 swap is removed (`v31-standard.34`, merged via PR #128, `510d25f`)
Jason, 2026-10-18, on DOOR's only swap (Nov 3 lunch: Halal Beef Burger in Wk2 TUE's slot): "Remove it"; on how it happened: "Fix in DOOR". Found while scoping the EXPO swap work ("Do the EXPO swap work here").
- **The Nov 3 swap was left over.** On Oct 7 at 11:18 someone swapped Wk2 TUE ⇄ THU lunch on a Wednesday, then set the rotation back to the workbook order (TUE tuna, THU burger). That tablet ran the Make Permanent from before PR #113 (11:27 that day), which didn't clear swaps. Kept, Wk2 that week would have served burgers Tuesday and Thursday and no tuna lunch.
- **A revert never reached the other DOOR computers.** Each keeps its own copy of the swaps (`concMealSwaps`) and merged the kitchen's file into it, so the next computer to publish put a reverted swap back. Now:
  - `REVERTED_SWAP_KEYS` keeps when each key was reverted (`{key: ISO time}`; an older list of keys reads as reverted now) and keeps its Set API;
  - it is published as `meal_swaps_reverted.json`, in the full publish (`loadSwapReverts`) and quietly after each revert; it may shrink (`ALLOW_SHRINK_PATHS`);
  - `pullSecondaryState` and the boot sync read the kitchen's list before the swaps (`doorApplyRemoteSwaps`);
  - a swap made before its key's revert is dropped on every computer; one made again after it is kept (`doorSwapRevertedOver`, `doorMergeSwapStores`, `doorMergeSwapReverts`, testable core `swap-store`).
- **A slot swap's halves land together.** Each half took its own slot's next date, so a half whose slot was already served this cycle landed four weeks after the other. `doorSlotSwapDates`: the two dates are as far apart as the two meals are on the menu (the shorter way round the four weeks), on the first such pair still ahead. On Oct 7 that is Nov 3 and Nov 5; a Wk4 SAT ⇄ Wk1 SUN swap takes the coming weekend. The toast and log name the dates.
- **Data:** `meal_swaps.json` is empty and `meal_swaps_reverted.json` holds the Nov 3 key, so every DOOR computer drops its copy at its next sync. `routing_by_meal.json`'s Wk2 TUE lunch is the rotation's again (the only slot that moves); `menu_current.json` changes only its `_meta.exported`, and `door_state` / `registry_summary` take only the stamp. Validation 0/0/0.
- **Gate:** `tests/swap_revert_reaches_gate.mjs` (7), red 0/7 on `main` `8c4c734`. Re-pinned with dated notes: `door-smoke` (the publish set gains `meal_swaps_reverted.json`; the harness stubs `loadSwapReverts`), `menu_recipe_ticks_gate` (the Nov 3 swap is removed; its Beans tick stands in the recorded copy). The staff walkthrough walks the swap path with that recorded copy (`tests/fixtures/meal_swap_2026-11-03_recorded.json`): 51/51, receipts unchanged. Suite 445 → 452. Checked in a real browser: a computer holding the Nov 3 swap drops it at boot and Wk2 TUE's sheet reads tuna; an Oct 7 slot swap lands on Nov 3 and Nov 5.

## Recent (2026-10-18) — the audit's independent review, folded (`v31-standard.33`)
PR #126 merged (`a1849d2`, `v31-standard.32`) before the review's fixes and the A7–A8 write-up reached it, so they ship here as their own build. The audit itself is the entry below; the rules doc §10 is the status owner.

**The review's findings, fixed** (rules doc §10, "Independent review"):
- **P1:** editing a queued Intake Portal item lost its anaphylactic toggle and tags (the room lookup, 250 ms later, put the resident's toggle back over the item's), so a queued anaphylactic update was re-added as not anaphylactic. `editQueueItem` now looks the room up first, then puts back the item's own tags and toggle.
- **P1:** a new intake over an occupied room kept the last resident's picked anaphylactic tags, so a new peanut-anaphylactic resident was contained on coconut. The direct save and the Intake Portal now start the new resident's anaphylactic state, moderate allergy and notes fresh.
- **P2:** the Daily Entry queue editor ignored an unchecked anaphylactic toggle; it now asks once and the answer travels with the change.
- **P2:** Wk4 FRI's halal plate said PORK (a copied pork tick on the Tandoori Chicken slot); a halal plate never lists pork.
- **P2:** after 8 pm, today's swap was pruned by the UTC date and the prune published; every swap and special-meal key is the local day (`doorDateKey`), the boot sync included.
- **P2:** today's sections were worked out from the built-in resident list before the saved one loaded; they follow every load and save (`doorRefreshBaseSections`).
- **P3s:** a pre-filled toggle no longer rides to the next room; "Keep it anaphylactic" keeps the label; the file previews list 813; the diagnostics core reads the flag or the list; the import waits for review before adding No Eggs, No Mustard or No Molluscs.

**Gates:** `anaph_matrix_gate` (12) and `routing_replay_gate` (6) pin each fix (behaviour where a vm can run it, the source where it is DOM-bound); `publish_menu_ask_gate` re-pinned for `doorDateKey`. The staff walkthrough (`tests/browser/staff_walkthrough.mjs`, not in CI) is 51/51 at 1280 and 390 px, in Toronto time. Suite 445/445.

## Recent (2026-10-18) — the tags / anaphylaxis / routing audit; the import reads GF and DF; Lactose Intolerant is No Dairy (`v31-standard.32`, merged via PR #126, `a1849d2`)
Jason, 2026-10-18: "start the rules table for the audit; complete audit as autonomously as possible, ask me if you need clarification or rulings". Three owners:
- **The rules table and the audit's result:** `docs/DOOR_ROUTING_RULES_2026-10-18.md` (§10 is the status owner).
- **The plan:** `DOOR_TAGS_ANAPH_ROUTING_AUDIT_PLAN_2026-10-18.md`, all phases A0–A8 done.
- **The receipts:** `docs/DOOR_ROUTING_REPLAY_RECEIPT_2026-10-18.md`, `docs/DOOR_FLAG_RESIDENT_CENSUS_2026-10-18.md` and `docs/receipts/walkthrough_2026-10-18/`.

Every fork was ruled on its lean, in three rounds of questions. The import fixes (plan L1, L2) were built on PR #125, which merged before they reached it, so they ship here.

**The line rule.** A resident eats one plate. Every restriction the meal sets off is either served by that plate or named on its line.
- `CONFLICT_MAP` names No Spicy and Bland Diet ("not spicy"), No Beef, No Turkey and No Processed Food ("no processed meat").
- `doorSectionLineNotes` is the one note both plating renderers print. It also reads the allergens of the plate eaten (the vegan line, and now the halal line), and says "soft" for a Soft Meals resident on another plate ("Keep order, note soft"). `doorSectionAllergenStr` is the one CONTAINS chain.
- Live examples: 709 and 910 (No Spicy) get Chicken Vindaloo on the halal plate with "not spicy"; 801's spicy vegan plates say so on 19 meals; 301a (GF, Vegetarian) gets "gluten-free" on vegan sausages; 304 (Halal + No Eggs) gets "no egg" on Wk2 SAT's halal burger.

**Routing.**
- Bland Diet routes as No Spicy.
- No Mustard joins No Egg / Mustard on a mustard meal. `tagTriggers` keep No Eggs on egg only.
- No Molluscs routes like No Shellfish.

**Swap and special-meal days** (Jason: "Yes, and the routing file too"). A slot's next service routes its swap or special meal on the plating sheet and in `routing_by_meal.json` (`doorDatedMealFor` / `doorApplyDatedMeal`), and the sheet says "Swap for Nov 3 — replaces the rotation meal". On Nov 3 the sheet would otherwise have seated No Beef residents 704 and 901 on Regular for a beef burger. Swaps are keyed by the local date (`doorDateKey`); after 8 pm, today's meals read tomorrow's.

**One meal at a time** ("Per meal everywhere", "Follow plating").
- `routeResident` reads only the meal it routes.
- The Daily Entry preview, stored routes and the home count read today's meal as the sheet does (`doorTodayMealFlags`).
- The lookup card says "Today: Lunch → Soft Meals · Dinner → Anaphylactic Alternative".
- The routing file's section counts come from the plating engine. The 3 pork days with alternative meals now read Halal 54 / Soft 2, as the sheets do.

**The anaphylactic list.**
- The Enter Changes toggle read a class it never has, and on an update it started off, so every Intake Portal update took the room off the list and cleared its flag, even with the toggle on.
- Now:
  - the toggle starts from the resident;
  - switching it off asks once (`doorAskTakeOffAnaphList`), and queued changes carry the answer;
  - a Daily Entry update keeps the flag;
  - a room switch takes the list entry along;
  - the list's Remove asks and clears the flag ("List removal clears the flag").
- 813 (anaphylactic, no restriction recorded) gets a red label and a restriction-sheet row.

**Data and smaller fixes.**
- Menu ticks, as Edit Menu's save writes them:
  - Spicy on Wk1 TUE dinner;
  - Processed Meat on Wk3 SAT dinner;
  - Gluten on Wk3 WED lunch ("Flour");
  - Beans on the Nov 3 swap.
- Artifacts rebuilt: `menu_current`, `menu_overlay`, `routing_by_meal` (which now also carries 213's 9 meals, the soft days and the swap), and `meal_swaps`. `door_state` and `registry_summary` take only the stamp. Validation 0/0/0.
- Regular residents left Provisional read N/A at load (813 stays Provisional).
- `COMPLIANCE_TIERS` names GF (doc, as ruled).
- The April 27 registry patch is retired.
- A bare "and" on import isn't a question.
- The diagnostics core reads the list.

**Gates** (each red on `main` `66e0bec`):
- `tests/helpers/routing_oracle.mjs`: the reference model, written from the table.
- `tag_table_consistency_gate` (7, red 5).
- `routing_oracle_gate` (8, red 5): about 240 residents × 792 meals, with a mutation check.
- `anaph_matrix_gate` (12, red 11).
- `routing_replay_gate` (6, red 3): the published data through the real plating engine.
- Re-pinned with dated notes: `shellfish_routing_lockout_gate` (No Molluscs routes), `special_meal_flags_gate` (`doorDatedMealFlags`), `door-smoke` (the preview stub), `menu_recipe_ticks_gate` (the ruled ticks), `publish_menu_ask_gate` (`doorDateKey`).
- Browser receipts (`tests/browser/`, not in CI): the replay found 0 disagreements over 14,028 resident × meal rows; the walkthrough is 51/51 at 1280 and 390 px, in Toronto time.

**Downstream (A7).** EXPO and HUB read only the Regular, Halal and Vegan counts and `_components`, so the new labels are ignored safely, and neither reads the anaphylactic flag. **Neither reads swaps:** EXPO's board still plans the rotation meal on a swap day.

**Open for Jason:** 813 has no allergen recorded; EXPO and swaps; No Oats, Lupin and Buckwheat have no flag.

### The import fixes (plan L1, L2)
- **GF and DF are read on the resident-list import** (plan L1; Jason, 2026-10-18: "yes DF is dairy free"). `normalizeRestriction` had no rule for "GF", DOOR's own gluten-free label, and its leftover-word pass returned early for any word under 3 letters, before recording it as unmatched.
  - So "GF" was read as nothing and nobody was asked: a new resident written "GF" arrived as Regular, and "GF, No Pork" as No Pork only.
  - Re-importing today's list (real page, on `main`) proposed taking GF off all four residents whose rows say GF: 912, 1207, 613a and 301a.
  - Now:
    - GF, "G/F" and "No Gluten" read as gluten-free.
    - DF, "D/F" and "dairy-free" read as No Dairy ("Dairy Free" was read only by the fuzzy pass).
    - An unknown short word is asked about. Joining words and the stray "No" the comma expander leaves (`IMPORT_SHORT_NOISE_RE`) are not.
  - The same re-import proposes no GF removal. Its only proposals are No Dairy for 1207 and 301a from "Lactose Intolerant" (plan L2, ruled below). Of the 45 published restrictions, the only ones that parse differently are the four with GF, which gain it, and none asks a question. Stored resident data is unchanged.
- **Lactose Intolerant is No Dairy too** (Jason, 2026-10-18: "Lactose intolerant should be no dairy too"; plan L2). It already opened the No Dairy section, and the import's parser already gives both tags. Two rules still read it apart, and both are aligned now:
  - the conflict check: `RESIDENT_TO_MEAL_FLAG` gains Lactose Intolerant → `hasDairy`;
  - the plating-sheet note: "dairy-free" for both, so a resident with both tags reads it once (it was "no dairy" vs "dairy-free").
  - **Documentation follows Lactose Intolerant** (Jason, 2026-10-18: "yes, follow your lean"). The import no longer adds No Dairy for "lactose intolerant": every rule already reads it as No Dairy, and the added tag was doc-tier, so a lactose-intolerant row needed documentation that Lactose Intolerant alone (auto) does not. A row that writes "No Dairy" (412, 1115a) still gets it and keeps its documentation.
  - The one Lactose Intolerant rule now reads the whole phrase, with or without the expander's "No", and "intolerance" too. Matching "No Lactose" alone had left "Intolerant" as a question.
  - The import's section guess reads Lactose Intolerant as No Dairy. Adding it on import waits for review like No Dairy (`MODIFIER_AUTO_ROUTING`), since it changes routing.
  - No stored record is rewritten. Re-importing today's list (real page) now proposes nothing at all. On `main` it proposed taking GF off four residents and adding No Dairy to two.
  - Lactose intolerance stays out of the anaphylactic picker.
- **Import gates** (authored red on `9cf22d9`, still red 12/14 on `main` `66e0bec`):
  - `restriction_short_codes_gate` (6, red 5/6; the sixth is the whole-word lock): GF / DF however written, no over-reading, short words asked, every published restriction, and the import's diff.
  - `lactose_no_dairy_gate` (8, red 7/8; the routing lock passes on `main`): every No Dairy rule reads Lactose Intolerant alike, the conflict, the one note, the import's tags and section guess, the documentation tier, review on import, and no proposals on today's list.

  Suite 397 → 411; with the audit, 397 → 445.

## Recent (2026-10-18) — a shellfish meal routes and contains like a fish meal; every anaphylactic tag DOOR can flag is contained (`v31-standard.31`)
Jason, 2026-10-18: "follow your lean on routing and lockout", on the `v31-standard.30` finding (the entry below), then "clean up anything else you see here before merging this pr" and, on anaphylactic tags, "every tag with a flag". Since .30 a CODEX shrimp or mussel recipe sets `hasShellfish` on its meal, but routing, lockout, special meals and the workbook import still keyed seafood on `hasFish` or dropped it.
- **Routing:** `ROUTING_RULES` `no_fish` ("No Fish / Shellfish") triggers on `hasFish` or `hasShellfish`. As on a fish meal, No Fish and No Shellfish residents move to the vegan plate. No Molluscs is still not a routing tag (warned and contained, not routed).
- **Anaphylactic containment:** `ANAPH_TAG_TO_MEAL_FLAG` lists every flag per tag, read through `anaphTagMealFlags(tag)` by all five readers: `routeResident` (the Anaphylactic Alternative), `getAnaphConflictRooms` (lockout and roommates), `getAnaphAlertInfo`, and both filters in `getAnaphDisplayAllergens` (the plating sheet's and anaphylactic list's allergens).
  - No Shellfish and **No Molluscs (new)** are contained on `hasFish` or `hasShellfish`; older menus ticked seafood as Fish.
  - **Every other tag the anaphylactic picker offers** (`populateAnaphTags`) now contains on its own flag: Tree Nuts, Soy, Sesame, Mustard, Sulphites, Eggs, Coconut, Nightshades, Beef. Before, ticking one did nothing, though the tier note says allergen flags "also trigger room-level containment". No Oats can't: DOOR has no oats flag.
  - Peanuts, Fish, Dairy and GF are unchanged.
- **Week-ahead conflict list:** its red "Peanuts — ANAPHYLACTIC" line (every anaphylactic resident, peanut meals) stays as it was. `doorAnaphMealLines` adds a red line per other anaphylactic tag a meal sets off ("Tree Nuts — ANAPHYLACTIC · 213"). The unused `flaggedResidents` there is gone.
- **Special meals** (`special_meals.json` is empty today):
  - the Crustaceans / Molluscs / Wheat boxes set keys nothing read; one **Shellfish** box replaces the first two, Fish is fish, and Gluten covers wheat (`SM_ALLERGENS`);
  - `getMealForDate`'s `resolveFlags` read nine keys back; it now reads every box, and older records' retired boxes count as Shellfish / Gluten;
  - a saved special meal carries every flag its main-meal slots carry as `_flagsRaw` (`smMealFlagsRaw`; the boxes still decide their own keys), so a linked recipe's coconut, nightshades or chicken arrive; a displaced rotation meal keeps all its flags (`doorMealFlagsOf`).
- **Workbook import:** the Intake allergen row (`ALLERGEN_FLAG_MAP`) reads crustaceans, molluscs and their foods as Shellfish; the dish name (`nameDetectFlags`) reads shrimp, prawns, mussels, crab, lobster, calamari, oyster sauce… (not an oyster mushroom), and "seafood" as fish and shellfish. No published dish names shellfish.
- **Plating-sheet notes (`CONFLICT_MAP`):** "no molluscs" for No Molluscs on a shellfish meal; the duplicate No Coconut row is gone; and **the gluten row read the tag "Gluten Free", which no resident has (the tag is GF), so it never fired**. It now does: GF residents outside the GF section get "gluten-free", and the Today and week-ahead lists gain a Gluten line, as No Dairy's and No Fish's already do.
- **Tidy:** the Shellfish tick's tip names crustaceans and molluscs; a stale "19-key" comment.
- **One anaphylactic rule everywhere** (Jason, 2026-10-18: "213 should have the flag act accordingly"). DOOR holds "anaphylactic" twice: `r.isAnaph` and the anaphylactic room list (`anaphRooms`). Lockout, the alert, plating and the Anaphylactic List read both. But the restriction sheet, both label outputs (xlsx and print), the file previews, the week-ahead peanut line and `registry_summary`'s count read only `isAnaph`. Room 213 is on the list, but an import reset its flag, so it was contained yet never red, though the toggle promises "Flags red on all sheets".
  - `doorIsAnaphResident(r)` (the flag or the list) is now the only rule, read by every one of those readers.
  - A **revert never takes a room off the list** (`revertResident`); only the editor's checkbox or the list's Remove does.
  - Live: 213 is red with "⚠ ANAPHYLACTIC" on the restriction sheet and its label. The published anaphylactic count goes 2 → 4, matching the Anaphylactic List: 213, 813, 607a, 1213. 813 has no restriction, so it shows only in the count. Stored resident data is unchanged.
- **Live effect** (published menu, overlay and resident list):
  - **Room 213** is on DOOR's anaphylactic list (H&W, April 22) with **Tree Nuts and Coconut** as its anaphylactic tags, which were never contained. It now gets the Anaphylactic Alternative, the anaphylactic alert and red week-ahead lines on the 9 published meals with tree nuts or coconut: Wk1 MON / WED / FRI dinner, Wk2 MON / WED dinner, Wk3 TUE dinner, Wk3 FRI lunch, Wk4 MON / SAT dinner. Plating sheets, labels and `routing_by_meal.json` count it per meal, so at the next publish 213 moves from its section to "Anaphylactic Alternative" on those meals. The room lookup and the home screen's headcount read the whole day, as they do for peanuts. Nothing else moves for anyone else.
  - The gluten note, as above. Shellfish routing changes nothing today (0 meals carry `hasShellfish`).
- **Gates** (all authored red on `main` `9cf22d9`):
  - `shellfish_routing_lockout_gate` (9, red 5/9): routing, shellfish/mollusc containment, the molluscs note; re-pinned the same day for the nine tags; also no duplicate row, and every row names a real tag;
  - `anaph_every_tag_gate` (7, red 0/7): each of the nine contained and alerted on its own flag only; the picker's every flaggable tag is in the map (No Oats the one exception); the week-ahead lines; and the exact live receipt above (only room 213 moves, on its 9 meals);
  - `special_meal_flags_gate` (6, red 0/6);
  - `workbook_shellfish_words_gate` (5, red 3/5).
  - `anaph_flag_everywhere_gate` (5, red 4/5; the fifth pins the published data).

  Suite 365 → 397. Checked in a real browser (offline boot) with the published residents: room 213 contained and alerted on a coconut meal and no one on a plain one; its printed label red with "⚠ ANAPHYLACTIC"; a shrimp-curry special meal keeps Shellfish, Tree Nuts and Coconut and routes No Shellfish to the vegan plate; no page errors.
- **Open for Jason:**
  - **Room 813** is on the anaphylactic list with no allergen recorded (tags: Regular), so DOOR can't contain anything for it.
  - The GF tag isn't in `COMPLIANCE_TIERS` (it lists "Gluten Free"), so GF counts as doc-tier, not the auto-tier its note says. Left as is: doc-tier is the safer default.
  - No Oats has no meal flag, and CODEX's Oats label is ignored; DOOR has no flag for Lupin or Buckwheat.
  - The Special Meal grid still shows the priority allergens only (the other flags travel unseen).
  - **Full audit planned:** `DOOR_TAGS_ANAPH_ROUTING_AUDIT_PLAN_2026-10-18.md` (Jason, 2026-10-18: "Plan a full audit to test all tags and anaphs"). Its first finding, "GF" parsed to no tag, is fixed in `v31-standard.32` (the entry above).

## Recent (2026-10-18) — CODEX's Crustaceans and Molluscs labels tick Shellfish (`v31-standard.30`)
Food-safety gap found in review (2026-10-18). CODEX's reader files shrimp, prawn, crab, lobster and krill under **Crustaceans**, and clams, mussels, oysters, scallops and squid under **Molluscs**. So Check & save writes "Crustaceans (Shellfish)" or "Molluscs (Molluscs)", and two CODEX templates (Thai Basil Chicken, Bò Lúc Lắc) already carry "Molluscs (Oyster Sauce)". A Save on a connected tablet is canon, and its `door` block brings those labels here. `HUB_ALLERGEN_MAP` had only 'Shellfish'. Linking such a recipe set no `hasShellfish`, only an unmapped-label warning, so a No Shellfish or No Molluscs resident was not warned. No published recipe carries either label today, so no live meal changes.
- **What changed:** 'Crustaceans' and 'Molluscs' map to `hasShellfish`, the flag No Shellfish and No Molluscs residents already share (`RESIDENT_TO_MEAL_FLAG`). The editor preview shows a "crustaceans" or "molluscs" chip, because it reads the same resolver. It only ever adds a warning.
- **CODEX keeps its two families** rather than writing "Shellfish". They are separate allergies (DOOR's own intake has No Shellfish and No Molluscs), CODEX's reader, anaphylaxis triggers and vegan free-from rule use them, and DOOR reading both as its one flag is the same pattern as Milk → Dairy and Tomato → Nightshades.
- **Gate:** `tests/shellfish_families_gate.mjs` (9), authored red on `main` `910fb7c` and `0aedaf0`: 7/9 fail with the sibling recipe-hub checked out (6/9 without it, since the CODEX data-layer check skips). It covers:
  - both labels as CODEX writes them, plus case and compounds;
  - the unmapped surface (Lupin and Buckwheat are still surfaced) and the preview chips;
  - the No Shellfish and No Molluscs conflicts (No Fish is untouched);
  - that only Shellfish moves across the baked list, the CODEX feed, and every seed and template list in CODEX;
  - a table of every family CODEX's reader writes.

  Suite 356 → 365. Checked in a real browser (offline boot): no page errors, and both labels set only Shellfish.
- **Cross-repo pair:** conc-recipe-hub `tests/one_allergen_source_gate.mjs` re-pins its copy of this map (P3a) and adds P3c/P3d (every family CODEX's reader writes, and every template's label, is one DOOR reads). Merge this one first; until both are in, P3a reads red on a machine with both repos.
- **Open for Jason** (not changed; none is live, since 0 meals on the published menu or the overlay carry `hasShellfish`):
  - A meal with `hasShellfish` but no `hasFish` (a shrimp dish) doesn't open the "No Fish / Shellfish" section (`ROUTING_RULES` `no_fish` triggers on `hasFish` only).
  - Anaphylactic room containment reads No Shellfish as `hasFish` (`ANAPH_TAG_TO_MEAL_FLAG`), and No Molluscs has no containment entry and no plating-sheet note (`CONFLICT_MAP`).

  So on a shrimp-only meal a No Shellfish resident is warned (the Generate conflict and the Regular plating-sheet note), but gets no alternative plate, and an anaphylactic one gets no room lockout or anaphylactic alert (`getAnaphConflictRooms` and `getAnaphAlertInfo` read the same map). Lean: `hasShellfish` also triggers `no_fish`, and containment checks `hasFish` or `hasShellfish` for both No Shellfish and No Molluscs. **Done in `v31-standard.31`** (the entry above).
  - Minor: the menu-workbook reader (`allergenStrToFlags`) knows only shellfish, shrimp and crab, and DOOR has no flag for Lupin or Buckwheat (both stay on the unmapped banner). (Workbook: done in `v31-standard.31`.)

## Recent (2026-10-18) — bouillon carries no Gluten: three linked vegan dishes drop the Gluten they captured (menu data, no code)
Jason, 2026-10-17: "no gluten in boullion we use currently". CODEX v22 (conc-recipe-hub PR #155) takes "Gluten (Bouillon)" off its recipes, stamped. A linked dish keeps the flags it captured at link time, so three vegan dishes linked in `v31-standard.29` would have gone on saying GLUTEN:
- Vegetarian Peanut Stew (Wk2 MON dinner, linked to African Peanut Chicken Stew);
- Vegetarian Vindaloo (Wk2 TUE dinner, Vegan Vindaloo);
- Caribbean Chickpea Curry (Wk3 TUE dinner, Caribbean Stew).

Their only Gluten came from that label: none had slots before the link. Each loses its `hasGluten` flag and keeps every other flag.
- **How:** written through `saveMenuBaseOverlay`, so the three days are stamped, then rebuilt with the publish builders. Only those three slots and the menu's `builtFromMenu` stamp change; `door_state` and `registry_summary` take only the stamp. Meal text, meal ticks, routing counts and validation (0/0/0) are unchanged.
- **Kept on purpose:** the falafel sandwiches (bread), White Chilli Pasta Casserole (pasta) and Vegan Arroz con Pollo (an Edit Menu tag set before it was linked) keep Gluten.
- **Plates against the v22 CODEX feed** (real DOOR, published menu and overlay): Wk2 MON dinner and Wk2 TUE dinner lose GLUTEN/WHEAT. Wk3 TUE dinner keeps WHEAT from the regular meal's tick (naan). 0 `_vegAltSafe` changes.
- **Order doesn't matter:** against today's v21 feed the plates keep Gluten through the recipe lookup, so this never drops a warning before CODEX v22 is on Pages.
- **Caribbean Stew's shared copy:** ~~the shared Library still lists "Gluten (Bouillon)" for Caribbean Stew (Bloor, Oct 7), and DOOR lays it over the feed.~~ Fixed 2026-10-18 (Jason: "Write to shared library on Caribbean stew"): one shared save without it, the Gluten removal stamped (`shared-library` `129e8f7`), so DOOR's overlay drops it.
- **Gate:** `tests/bouillon_gluten_slots_gate.mjs` (3), authored red 1/3 on `910fb7c`. The feed check skips against a CODEX feed older than v22. Suite 353 → 356.

## Recent (2026-10-17) — the vegan plate reads the dishes set on the vegan line; 47 vegan dishes linked or tagged (`v31-standard.29`)
The vegan plate's allergen line (its CONTAINS on the plating sheet, and the No Egg / No Mustard check) came from a guess. `getVegAltAllergenStr` fuzzy-matches the vegan line's TEXT against vegan-stream CODEX recipes, and the main meal's ticks make the floor.
- **The gaps.** Only 6 of the 56 lunches and dinners linked a vegan dish to a recipe, and a link was never read. About half the other names matched nothing ("Citrus Tofu", "Vegan Tenders") or the wrong recipe ("Roast Potato and Tofu Hash" → Roast Tofu). The tags supervisors set in Edit Menu were never read either, so six tofu or vegan chik'n plates didn't say Soy.
- **Found by** the CODEX creation audit (conc-recipe-hub PR #154). Jason, 2026-10-17: "Rexdale falafel", then the vegan-dish list on the leans. His answers: the tenders are Gardein (soy and gluten), the black bean patty is Vegan Bean Patties, the chickpea drumstick is Rex's chickpea drums, the pizza is bought, and the jackfruit sandwich is just jackfruit and aromatics.
- **Code: `getVegAltSlotAllergenStr(slots)`.** It reads each vegan-plate slot (vegan alt, starch, veg side, extras: the slots `buildVegAlt` reads).
  - Every slot brings its own tags, which is what the editor's preview already showed: the flags captured at link time plus Edit Menu tags.
  - A linked slot also brings its recipe's allergens from today's CODEX list, found by `recipeId`, else by name.
  - It joins the name guess inside `mergeVegAltAllergenFloor`, so it only ever adds. A stored operator statement still wins, and `_vegAltSafe` reads the merged line. As with meal ticks, a linked dish keeps what it captured.
- **Menu data (the confirmed list).**
  - 37 vegan dishes link to their CODEX recipe and still show the menu's words (`displayText`); two of those are the falafel sandwiches.
  - 10 dishes with no recipe carry tags: Soy on the tofu dishes and the vegan hotdog, Soy and Gluten on the three Gardein tenders, Mushroom on the portobello.
  - Left alone: the two Roasted Vegetable Sandwiches, the jackfruit sandwich, the pizza and the Chickpea Rex Salad.
  - 21 meals that were only menu text get slots the way `openMenuEdit` reads them.
  - On all 41 meals touched, the main dish carries the meal's ticks, as the editor does on every open. Without that, a fresh tablet's one-time `sweepAltFlagPollution` would read a tick the vegan dish also carries as vegan-only and take it off the regular plate (11 meals, e.g. Gluten on Wk2 THU's burger lunch). This also closes the one meal that was already exposed: Wk4 FRI dinner's Chicken.
  - A link keeps the dish's earlier tags (Mushroom on Vegan Mushroom Carnitas).
  - Written through `saveMenuBaseOverlay` (days stamped) and rebuilt with the publish builders. Only `_slots` change: meal text, meal ticks, routing counts and validation (0/0/0) are unchanged. `door_state` / `registry_summary` take only the new `builtFromMenu` stamp.
- **Plates against today's live DOOR** (published menu, CODEX feed, real browser): 20 vegan plates gain warnings, none lose one, and no meal changes `_vegAltSafe`.
  - Soy: Wk2 WED dinner, Wk2 SAT lunch, Wk3 THU dinner, Wk4 FRI dinner, Wk4 SAT lunch.
  - Soy and Gluten: Wk4 TUE dinner (BBQ Chik'n Tenders).
  - Falafel: Nightshades and Spicy on Wk2 TUE lunch, Spicy on Wk4 MON lunch.
  - Wk3 WED lunch's vegan nachos gain Soy, Gluten, Sulphites and Spicy.
  - Vegetarian Fajitas gains Soy and Spicy; Veggie lasagna gains Soy and Sulphites; Vegan Arroz con Pollo gains Soy and Gluten.
  - Mushroom: Wk1 TUE dinner, Wk3 MON dinner, Wk4 SAT dinner; Mushroom and Beans: Wk3 SUN dinner.
  - Gluten from bouillon on the peanut stew and the vindaloo (CODEX still listed it then). Ruled 2026-10-17; it comes off with CODEX v22 and the 2026-10-18 entry above. Also Nightshades on the black bean patty and Oats on the pot pie.
  - Rexdale Falafel's Nightshades comes from CODEX v21 (#154); until that is on Pages, Wk2 TUE gets Spicy and Gluten from the feed.
- **Gate:** `tests/vegan_plate_dishes_gate.mjs` (8), authored red 0/8 on `a295eca`. It covers the reader, the wiring, every link and tag, the fresh-tablet sweep over the whole overlay, the offline baked list and the CODEX-feed census.
  - Re-pinned with dated notes: `declared_free_vegan_gate` and `door-smoke` "routes the veg-alt lookup through the floor".
  - Suite 345 → 353.
- **Open for Jason:**
  - ~~Gluten on both falafels, though the recipes use GF flour.~~ Jason, 2026-10-17: "no gluten on wheat-free falafel". CODEX v22 takes it off, stamped (conc-recipe-hub PR #155). The falafel sandwich plates keep Gluten from the bread.
  - ~~Wk4 MON's regular lunch has a Nightshades tick the chicken ranch sandwich probably doesn't have.~~ Jason, 2026-10-17: "nightshades should be ticked on wk4 mon lunch (peppers in chicken salad)". The tick stays.
  - The jackfruit plate still says Soy from the name guess (over-warns only).
  - CODEX has no Mushroom or Beans family, so a linked recipe can't carry them (lean: add both families in CODEX).

## Recent (2026-10-16) — a Tree Nuts label that names coconut ticks Coconut; menu ticks follow the recipes; a No Spicy resident always has a plate (`v31-standard.28`)
CODEX writes coconut on 12 recipes only as a Tree Nuts label — `"Tree Nuts (Coconut, Coconut Milk)"`, `"Tree Nuts (Coconut)"` (Butter Chicken, Butter Chickpeas, Massaman and its paste, Adobo, African Peanut Chicken Stew, Caribbean Stew, the Thai green curry sauce and paste, Atakilt Wat, Coconut Drop Cookies, Vegan Pumkin Pie). `_hubAllergenResolve` reads the text before "(" as the family, so linking one of those recipes to a menu meal set `hasTreeNuts` but never `hasCoconut`, and a No Coconut resident (`RESIDENT_TO_MEAL_FLAG` → `hasCoconut`) was not warned. Only a bare "Coconut" label set it.
- **Ruling** (Jason, 2026-10-16: "Go ahead with both", on the coconut flag lean): a Tree Nuts label whose "(…)" detail names coconut also sets Coconut. It only ever adds a warning.
- **What changed:** `_hubAllergenResolve` adds `hasCoconut` (and `coconut` to the shown labels, so `_allergenPreview` shows the chip) when a part resolves to `hasTreeNuts` and the label's detail matches `\bcoconuts?\b`, case-insensitive. "Tree Nuts (Almonds)" stays Tree Nuts only; bare "Coconut", "(source)" stripping, compound splitting, the ignore set and the unmapped-label surface are unchanged.
- **Menu meals already linked keep the flags captured when they were linked** (as before): this applies at the next link or re-save of the meal. The vegan-plate label from `getVegAltAllergenStr` still reads the family only ("TREE NUTS"); it is a label and decides only the egg/mustard `_vegAltSafe` check, so it is unchanged.
- **Gate:** `tests/tree_nuts_coconut_gate.mjs` (8), authored red on `main` `b380cc5` — 6 fail, 2 pass (the two that lock what must not change): the ruled labels, Tree Nuts without coconut, bare Coconut / None / empty, compounds and the unmapped surface, the preview chip, and every recipe naming coconut in the baked list and the sibling CODEX feed sets Coconut with no other flag moving. Re-pinned with a dated note: `recipe_attach_allergen_norm_gate` "back-compat" (it asserted the Coconut flag must NOT come from the detail; the over-split guard now stands on "Tree Nuts (Almonds, Cashews)"). Suite 330 → 338.
- **Menu ticks follow the recipes (data).** DOOR checks residents against each meal's ticks, which came from the July workbook, so some meals were behind the CODEX recipe they serve (W1 FRI Pork Adobo had no Soy or Coconut tick). Jason, 2026-10-16, on the meal-by-meal list: "assume no gluten in boullion or soy, otherwise follow leans"; Spicy "leans look good"; Vindaloo is made with the Vindaloo Sauce, Caribbean Chicken Curry is the Caribbean Stew, Fish Curry is fish with the green curry sauce; the Sweet Potato Biscuit is left (provenance unknown). 57 ticks on 22 days (4 more were already on), regular line and shared sides only (the vegan plate reads CODEX by name), added through `saveMenuBaseOverlay` (days stamped, newest edit wins) and rebuilt with the publish builders; `door_state` / `registry_summary` keep their content and take only the new `builtFromMenu` stamp. Plates move on 6 meals: Gluten Free on W2 SAT (meatloaf panko), No Egg/Mustard on W2 SAT and W4 MON (mayo), the vegan plate for No Dairy on W1 SAT (ghee), Bland on W1 SAT, W2 MON, W2 TUE, W2 WED (spicy). Validation 0/0/0. Gate `tests/menu_recipe_ticks_gate.mjs` (2): each confirmed tick stays while its dish is on the meal.
- **A No Spicy resident always has a plate (code).** On a pork day `computeSections` seats Bland / No Spicy residents with Gluten Free; when nothing on the meal is gluten that section isn't active, so they went into a pool nothing printed. Resident 310b had no plate at W3 THU dinner, W4 TUE lunch and W4 FRI dinner on the published menu, and the Vindaloo Spicy tick would have added W2 TUE. They now join Gluten Free only when it is active, else keep Bland. Gate `tests/pork_day_bland_gate.mjs` (5), red 3/5 on `b380cc5`: every resident seated across 256 flag combinations and at every meal of the published menu. Suite 338 → 345.

## Recent (2026-10-14) — DOOR reads CODEX's shared Library: a saved recipe is canon (`v31-standard.27`)
Jason, 2026-10-14: "I want a new recipe I make or an edit to an existing one to change what anyone that visits DOOR sees as the canon recipe … I want the day-to-day to be pretty friction free." Writes stay gated by the CODEX connection key (PAT); readers need nothing.
- **What changed.** After loading `DOOR_RECIPE_DATA.json` (live → cached → baked), DOOR also loads `library_shared.json` from the conc-recipe-hub **`shared-library`** branch (`DOOR_SHARED_LIBRARY_URL`, raw, cache-busted + `no-store`, 8 s, offline copy in `door_shared_library_cache`). `doorOverlaySharedRecipes(base, shared)` (pure, testable core `shared-recipes`) lays it over the list: a new recipe is added, an edit replaces. **A removal (tombstone) never takes a recipe off the CODEX list** — CODEX tablets keep their built-in recipes on a removal too; a recipe only the shared Library added is gone because its record has become the removal. Names match without case; an existing recipe keeps its `recipeId` (menu slots link by it); a rename adds the new name and leaves the old one for slots that still name it. `_doorApplySharedRecipes()` rebuilds `DOOR_RECIPE_DATA` from both inputs whichever lands second; the receipt is on `window.__DOOR_SHARED_RECIPES__` and the CODEX badge tooltip.
- **DOOR reads only each record's `door` block** `{recipeName, allergens, category, stream, recipeId?, removedAllergens?}`, which CODEX writes with the same projection as `DOOR_RECIPE_DATA.json` — DOOR never interprets CODEX fields. A record without one (written before this change) is left out and the CODEX list's version stands. Only an explicit `stream: 'vegan'` is vegan.
- **Option C — an allergen removal travels only with its confirmation** (Jason, 2026-10-14: "go with C"). A replaced recipe gets the shared list **plus** every allergen DOOR's list had that the shared version leaves out, unless its family is in `door.removedAllergens` — which CODEX writes only when someone pressed "Remove and save" at the review Save. Families compare by the text before " (" without case (`doorAllergenFamily`); "None" is never kept over a real allergen. So a correction reaches DOOR, and an old copy shared from a forgotten tablet (the card "share"/"retry" path, which asks nothing) can never strip a warning. Kept allergens are listed in the receipt's `keptAllergens`.
- **Cross-repo pair:** the producer is conc-recipe-hub (`_cxSharedLibraryRecordFromEntry` adds `door`; contract `docs/CODEX_SHARED_LIBRARY_CONTRACT.md`; gate `tests/save_is_publish_gate.mjs`). Menu slots keep the allergen flags captured when they were linked; a recipe edit does not rewrite a published meal's `_flags`.
- **Gate:** `tests/shared_library_overlay_gate.mjs` (10 — two for Option C), authored red on `main`. Suite 320 → 330. Checked in a real browser: against the live shared file (its 13 pre-change records carry no `door` block) DOOR shows 240 recipes, unchanged; against the 13 rulings (Jason, "follow your leans") it shows 241 — Southeast Asian Spice Mix added, Moroccan Rice with Nightshades, the other ten identical (counted `unchanged`, not updated).

## Recent (2026-10-08) — no browser `confirm()` left in DOOR (`v31-standard.26`)
Jason, 2026-10-08: "follow your leans, go ahead with 1, 2 and 3" (item 2). The last 10 browser `confirm()` calls now ask through `doorAsk`:
- **Publish path:** the resident-list preflight, sending from an out-of-date page, sending despite a data problem, and Disconnect (`PublishAuth.forgetToken` is now `async`).
- **Menu screens:** make permanent (the edit panel and the Active Swaps banner), revert a swap or permanent change, clear all swaps, remove a special meal, and reset an edited menu meal.

**The resident-list question has three answers now.** With `confirm()`, Cancel (or Escape) meant "send this computer's OLDER list". `doorAsk` gained an optional `altLabel`, which adds a third button that resolves `'alt'`. The question is now:
- **Use the kitchen's newer list:** adopts it.
- **Send this computer's older list:** forced; the F3 override is kept.
- **Go back:** also Escape or a click outside. The preflight returns `cancelled`, and `_doPublishToGitHub` sends nothing (skip reason `registry-cancelled`, which has its own banner copy).

After an answer, the menu screens check the same meal is still open. They also read the overlay and swaps again before writing, because a menu sync may have written while the question was open. Nothing published changes.

**Gate and re-pins:**
- New gate `tests/publish_menu_ask_gate.mjs` (8), authored red 7/8 on `main`. It scans the whole file for any `confirm(` left in code, and drives Remove special meal, Clear all swaps and the three preflight answers.
- Re-pinned with dated comments: the `door-smoke` publish harness answers `doorAsk` from `options.confirm`; `registry_publish_gating_gate` stubs `doorAsk`, with the older list as `'alt'`.
- Checked in a real browser: three buttons; Escape returns false; the Disconnect dialog shows.
- Suite 320/320.

## Recent (2026-10-08) — the "differs from the published menu" line says what differs (`v31-standard.25`)
Jason: the P4 line named "1 day (Wk1 MON)" and asked him to pick a copy with no basis. The live case was four **per-dish editor tags** on Wk1 MON lunch (Chicken / Carb-swap / Halal-Certified Meat on the chicken burger, Gluten on the quinoa burger) inside `lunch_slots` — the menu, alternatives and meal-level flags were identical, so plates and routing were the same either way.
- **`doorOverlayDayDifferences(localDay, cloudDay, flagLabels)`** (testable core) → one plain-words row per difference `{meal, what, here, published, staffSees}`. `staffSees` is false only for `<period>_slots` (plating/routing/published allergens never read it); an unknown field counts as staff-visible; a tag absent on one side reads as off.
- **`renderOverlayDiffBanner`**: when every difference is editor-only it reads as a note ("…different editor details… Plates, routing and allergens are the same on both computers"); otherwise it keeps the P4 warning and marks editor-only rows. A native `<details>` "Show what’s different" table lists each meal with an **Open in Edit Menu** link (`#menu-config/edit/…`), and the line names both choices: open the meal and save it to keep this computer’s, or **Use the published one**. Display only — nothing written or sent.
- **Gate:** `tests/menu_overlay_diff_details_gate.mjs` (7), authored red 7/7 against `origin/main` `f595a0e`; `menu_overlay_differs_gate` unchanged and green. Suite **305 → 312**.

## Recent (2026-10-08) — Daily Entry, registry and compliance questions ask in DOOR's own dialog (`v31-standard.24`)
Jason, 2026-10-08: "follow your leans, go ahead with 1, 2 and 3". This is item 3: the next screens after Save move off browser `confirm()` to `doorAsk`. There are 13 questions across 12 functions:
- **Daily Entry and registry:** revert a resident, clear the queue, remove a queued change, reset the registry, undo the last Generate, save the intake queue, and the two questions on a direct save (discharge; room already here).
- **Compliance:** confirm, resolve, re-open.
- **Edit Menu and home:** leave Edit Menu / go home (two questions), undo the last menu change.

Each question has a title and named buttons ("Clear queue" / "Keep them", "Undo Generate" / "Go back"). Escape, a click outside or Go back mean go back and change nothing. The functions are now `async`; their callers are onclick handlers that ignore the return value. Nothing saved or published changes.

The publish-path and menu-screen `confirm()` calls left after this pass moved in `v31-standard.26` (above).

Gate `tests/daily_entry_ask_gate.mjs` (5), authored red 4/5 on `main`; the fifth checks the dialog wording and has nothing to check there. Two runtime checks drive the real Clear queue and Undo Generate bodies: Go back leaves the queue, the resident list and the saved snapshot alone. Suite 305/305 after merging #115.

## Recent (2026-10-08) — "Stale Allergen Flags" banner retired (`v31-standard.23`)
The Menu Config banner listed every overlay meal without a `<period>_slots` snapshot (42 on Jason's device) and said "open Edit Menu, click each meal and save to refresh". **The instruction refreshed nothing:** the edit grid opens with the meal's saved flags checked and `saveMenuEdit` ORs them in, so a re-save only ever adds flags; and the cleanup `sweepAltFlagPollution` runs non-dry **once per device** (`concAltFlagSweepV1`), then only dry-ran to count meals for the banner. The residual risk was alt-slot **over**-flagging — the safe direction, and intended under the cutover's union-of-streams policy. A missing snapshot's real cost (no recipe link for EXPO) is already shown per meal by D1's "⟳ from menu text — save to link".
- **Removed:** `#mc-stale-flags-banner`, `renderStaleFlagsBanner`, `_STALE_FLAG_MEALS`, the dry-run in `saveMenuBaseOverlay`, and the per-save banner filter in `_finishMenuSave`. **Kept:** `sweepAltFlagPollution` and the one-shot `runAltFlagSweepOnce` at load (now returns early once done). Display-only — no data, schema or publish-path change.
- **Gate:** `tests/stale_flags_banner_retired_gate.mjs` (5 tests), authored-to-fail **3 red / 2 pass** against `origin/main` `d8223ee` (the 2 pre-green ones lock the kept cleanup and that it never touches a slot-less meal's flags). Suite **295 → 300**, all green.

## Recent (2026-10-08) — Edit Menu's Save asks in DOOR's own dialog (`v31-standard.22`)
Jason, 2026-10-08: "follow your leans, go ahead with 1 and 2". Save's two questions — a slot that reads like several dishes (V7) and "no soft/plain alternative" — used browser `confirm()` boxes. They now use `doorAsk`, a small dialog in the same style as the Halal Certification Check: named buttons ("Go back and split them" / "Save as it is"; "Go back and add one" / "Save with “none required”"), Escape, a click outside or Go back all mean go back, and the text is set as text (never HTML). `saveMenuEdit` is now `async`; after an answer it stops if a different meal is open (`editKey` re-check) before building anything. Nothing saved or published changes. Gate `tests/save_dialog_styled_gate.mjs` (5), authored red 0/5 on `main`; checked in a real browser (dialog shows, Go back saves nothing, Save as it is saves). Suite 295/295. Other DOOR screens still use browser `confirm()`; this pass covers Save only.

## Recent (2026-10-07) — V7: a dish is linked to its recipe by default; run-on lines are asked about at save (`v31-standard.21`)
Jason, 2026-10-07: "follow your leans, go ahead with 2, 3, 4 and 5" (EXPO `EXPO_SUPERVISOR_READY_PLAN_2026-10-07.md` §V7). Editor only; no published artifact changes.
- **Best match first.** Both slot searches (Edit Menu and Special Meal) list recipes by `doorRecipeMatchRank`: same name, then starts with the text, then a word starts with it, then contains it (`doorRankedRecipeMatches`). They used to list in file order, so "Couscous" could sit under "Herbed Couscous".
- **Link to ….** A dish typed by hand whose name is a recipe's in all but case, punctuation, "&"/"and" or a plural (`doorNormDishName`, `doorRecipeSuggestionFor`) shows "Link to “X”? Its allergens come with it." with a Link button on its card (`_slotLinkSuggestionHTML`). Nothing links on its own; exact typed names still link on blur as before. Never on the Event Name slot.
- **Run-on lines.** Save asks when a slot reads like several dishes ("A & B", "A, B", "A; B", "A + B" — `doorRunOnSlots`), before the alternatives question and before anything is written. A slot linked to a recipe named that way (Mac & Cheese) and the Event Name slot are not asked about. This is the Wk3 WED nachos class, now caught at the source.
- **Gate:** `tests/recipe_binding_v7_gate.mjs` (5), authored red 0/5 on `main`. `door-smoke` slot-search XSS test extracts the new helpers (assertions unchanged). Suite 290/290.

## Recent (2026-10-06) — a soy-free vegan line is not labelled SOY (`v31-standard.20`)
Jason: "soy-free fried rice should not flag soy." Wk3 FRI dinner serves Chicken and Mushroom Fried Rice (soy sauce) on the regular line and Soy-Free Mushroom Fried Rice on the vegan line; `computePlatingData` copies the main meal's allergens (minus proteins) onto the vegan plate as a floor (issue #63), so the soy-free plate read SOY. `stripDeclaredFreeAllergens` drops SOY from that copied floor when the vegan line names itself soy-free (`DOOR_DECLARED_FREE`). The CODEX lookup and a stored operator statement are untouched; egg and mustard (the `_vegAltSafe` tokens) are never cleared by a name. Display only: no published artifact changes, routing counts unchanged. Gate `tests/declared_free_vegan_gate.mjs` (4); suite 285/285.

## Recent (2026-10-05) — July-22 menu workbook applied (menu data, no code)
Jason sent `4_week_rotation-CURRENT-Menus_as_of_July_22_2026.xlsx` ("only the KITCHEN sheets") and ruled: keep later DOOR calls (Jerk Tofu, Blackened Tofu, Roasted Vegetable Sandwich, the Oct 4 veg alignments); the beef burger and all-beef hotdog are halal-certified. Edited headless through the overlay save (days stamped) and published through `_doPublishToGitHub` as an already-swept device (`concAltFlagSweepV1` done — a fresh device runs the one-time alt-flag sweep, which would clear W4 FRI dinner `hasChicken`). W2 lunch order now TUE Tuna/Falafel · THU Halal Beef Burger/Veggie Burger · FRI CONC Salad (whole lunches moved with flags and slots); W3 THU All Beef Hotdog / Vegan Hotdog, Toppings, Side Salad (mustard + soy flagged); W4 THU Beef Burger / Veggie Burger, Side Salad; named veg for "Seasonal Vegetables" (W1 WED + W3 MON Green Beans, W2 SAT lunch Roasted Parsnip and Carrot, W2 SAT + W4 MON Roasted Zucchini, W3 FRI lunch Cauliflower & Green Bean); W3 SAT dinner Side Salad (was Seasonal Soup); W3 FRI dinner + Spring Roll, Bok Choy (gluten, brassicas; spring rolls carry no soy — Jason 2026-10-06; the meal's soy is the regular fried rice's soy sauce). New meals carry manual `_slots`; allergen lines regenerated with `flagsToMenuAllergens`. Suite 281/281. EXPO record: `conc-kitchen-expo/EXPO_MENU_WORKBOOK_2026-10-05.md`.

## Recent (2026-10-04) — brassicas are read from the dish text (`v31-standard.19`)
Every brassica meal (broccoli, cauliflower, cabbage, slaw, collards — 13 on the menu) carried `hasBrassicas:false`: the import's name detector never set it and no editor path did, so a No Brassicas resident was never flagged. `DOOR_BRASSICA_RE` (declared above `getMenuData`, which runs at load) is now read two ways: `nameDetectFlags` sets the flag at import, and `doorApplyTextDetectedFlags` (applied in `getMenuData`, `typeof`-guarded) adds it to any meal whose dish text names a brassica, so Menu Config, plating, routing and publish all see it. Additive only — it never clears a flag, never mutates the source (days are copied). The committed artifacts were republished headless through `_doPublishToGitHub` as an already-swept device (`concAltFlagSweepV1` done, so the one-time alt-flag sweep did not re-run): the diff is the 13 `hasBrassicas` flags (+ allergen lines); routing counts unchanged, the overlay untouched. Gate `tests/brassica_detect_gate.mjs` (6 tests); suite 281/281.

## Recent (2026-10-04) — menu sweep 2: the vegan line names the same veg as the regular line (menu data, no code)
Jason's rulings on the EXPO menu/board sweep (`conc-kitchen-expo/EXPO_SWEEP2_2026-10-04.md`): "If a veg is named for vegan but reg is seasonal, then the vegan is just being more specific, and we should align them." Edited headless through the menu editor's own save (`saveMenuBaseOverlay`, so each day is stamped for newest-edit-wins) and published through `_doPublishToGitHub` against a mocked GitHub; routing, registry summary and state regenerated by that publish. Wk1 SAT lunch_veg Peas and Corn · Wk1 FRI dinner_veg Garlic Green Bean · Wk2 MON lunch_veg "Vegan Gyro, with Naan" (Gyro Veg dropped) · Wk2 MON dinner Green Beans + "Vegetarian Peanut Stew" spacing · Wk2 TUE dinner Steamed Broccoli, vegan Rice dropped · Wk2 WED dinner_veg duplicates dropped · Wk4 FRI lunch Cauliflower & Carrot both lines, "Lagsana" dropped · Wk4 SUN lunch Steamed Carrots · Wk4 SAT lunch Steamed Broccoli both lines · Wk4 TUE dinner Peas & Carrots both lines, vegan Sweet Potato dropped · Wk4 WED lunch_veg Chickpea Rex Salad. EXPO resyncs its built-in menu to this publish in the same change set. Suite 275/275. **Found, not changed:** `hasBrassicas` is false on every brassica meal (cabbage, broccoli, cauliflower) while a No Brassicas resident is on the roster — a flag-detection gap for its own slice.

## Recent (2026-10-02) — EXPO "Fix in DOOR" opens the exact meal (`v31-standard.18`)
EXPO's "What the board needs" rows for a new dish or a batch with no consumer link to DOOR. The link now names the meal: `#menu-config/edit/<week>/<DAY>/<period>` (pure parser `doorParseHashRoute`, in the publish-validation testable core) opens Menu Config on that week, turns Edit Menu on, and opens that meal's editor. It waits for the boot menu sync (`_doorBootMenuSync`, the overlay + `menu_current.json` fetches, at most 8 s) so the editor never shows a copy of the day the cloud merge is about to replace (the Parsnip class), then clears the hash so a reload does not reopen it. A malformed link opens Menu Config alone; plain `#<screen>` links are unchanged. Gate `menu_edit_deeplink_gate` 5/5 (authored red 0/5 on `main`); suite 275/275. Plan: `conc-kitchen-expo/EXPO_BOARD_NEEDS_SMOOTHING_PLAN_2026-10-02.md` S5.

> **Older history archived (2026-10-11):** the Recent entries from 2026-06-18 to 2026-09-24/25 — security hardening and Gate-9, the standard menu cutover, the overlay contamination repair, the pork-is-never-halal guard, the veg-alt allergen floor (#63), the CODEX Nigerian/Blackened Tofu reconciliation, silent-drift slices D1–D5, recipe-attach phase 2 (`recipeId`), the device publish-resilience tier P0–P6, the D1 legacy-slot marker, the live slot commit before Save, and newest-edit-wins menu days — plus the "Open remediation line — silent drift" note, are in `docs/archive/DOOR_CLAUDE_MD_HISTORY_2026-10-11.md`. From that line, D6 (the v32 menu-text fixes) is still listed as open in the HOUSE silent-drift plan §10, but none of its five typos appear in the published `menu_current.json` as of 2026-10-11; confirm and close it there.

## ⚠️ Reno-menu footgun (shared with EXPO)
`menu_reno.json` is **NOT** in DOOR's normal publish set — it remains a static artifact generated from the Excel sources (`_gen_menu_reno.py`, in the EXPO repo), but DOOR no longer offers an Alt Menu view or edit path for it. Reno-menu fixes belong in the Excel + generator flow; a hand edit must leave a `_meta.manualEdits` breadcrumb so the next regen does not silently undo it.

## Decisions — out of scope (2026-06-18)
The "Elegance" advisory stream's structural proposals are **retired**, not deferred: in-file modularization, the namespace/IIFE convention, section banners, and standalone design tokens. They serve maker-comfort, not the telos (a tool that recedes / fewer staff errors), and modularizing the single-file app fights the string-matching test harness for no staff benefit. The accessibility *safe wins* (focus ring, keyboard nav, SR-announced banners, AA contrast) already landed; touch-targets + print fidelity remain a live-preview task with the architect.

## Rules
- Single-file HTML; no build tools/npm/frameworks. Graceful degradation from `file://`.
- localStorage is the user's data; architect changes via seeds, user edits in-app.
- Push: `KitchenDOOR_Push.hta` (Save → Sync → push; auto-detects home/work OneDrive path). **OneDrive-only working folder — no second clone.**
- Future **HOUSE Phase 5:** SharePoint integration via Microsoft Graph API (post-renovation) — persistence layers are structured to swap to SharePoint calls one function at a time.
- **A check on the live published files asserts only relations and safety rules, never a count, room, section, tag or
  note** (2026-12-04, `docs/DOOR_LIVE_DATA_TESTS_PLAN_2026-12-04.md`). DOOR's publisher rewrites `door_state.json`,
  `registry_summary.json` and `routing_by_meal.json` every time staff send the day's resident changes, so a pinned
  number turns the check red on the next publish (Dec 2–4: LGB-4, P4D-3, BN-2). A receipt's numbers go in a dated
  comment naming its publication; never read them back with `git show` (cloud clones are shallow). A slot with a dated
  meal is reported, not checked (`tests/helpers/live_data.mjs` `datedMealOnSlot`). `tests/resident_churn_gate.mjs`
  rehearses an ordinary day (discharges, a new breakfast note) on a copy and runs every reader: a new pin fails there.
- **A check on the live menu protects a dish, not a day** (2026-12-04, `docs/DOOR_LIVE_MENU_TESTS_PLAN_2026-12-04.md`).
  It finds the dish wherever it is served (`tests/helpers/served_dish.mjs`) and checks the warning where it acts: the
  meal ticks for a regular-plate dish, the vegan or halal CONTAINS for a dish on those plates. Allergen and meat families
  are "at least"; the meal marks (halal-certified, carb) never are. A dish no longer served is reported and passes
  (Jason's ruling C1b); a served dish whose plate lost a confirmed warning fails. Words, full tick sets, links, counts and
  kept originals go in a dated note. A test that only needs a meal to start from reads
  `tests/fixtures/menu_seeds_2026-12-04.json`. `tests/menu_churn_gate.mjs` moves every meal a day later, replaces one,
  adds a dated swap and special meal on a copy, and runs every reader: a new pin fails there.
- **A browser gate starts from the frozen publication, never the live files** (2026-12-07, the live-menu plan's §7).
  `tests/browser/*` act out scenarios on named meals; they read `tests/fixtures/published_2026-12-06/` through
  `tests/helpers/published.mjs` (`published(name)`, `publishedFiles()`), so a staff menu or resident publish never turns
  the next app PR red. The copy is written by `scripts/freeze_published.mjs`: the menu, routing and dated files byte for
  byte, the resident files reduced (the repository is public: rooms R001 on, no notes, history or log). A rule over every
  published meal may read the live files with `live()` on a page of its own (halal_plate_a5 1a to 1c, a4_sort_allergens
  1, a3a_dish_owns_allergens 1a, 2a, 2b); the other whole-menu checks run on the frozen copy (the plan's §7 lists them),
  and live menus are covered by the node lane's `served_dish` checks. The two by-hand tools `flag_resident_census` and
  `routing_replay` read the live files. `tests/browser_published_fixture_gate.mjs` fails on any read it does not know.
  Never edit the frozen files; to move on, run the script with a new date and change `PUBLISHED_AS_OF`.
  `node scripts/browser_churn_rehearsal.mjs --jobs 3` (by hand, with a browser) rehearses a menu and resident day on a
  copy and runs every browser gate CI lists.
- Full reference: `README.md`.
