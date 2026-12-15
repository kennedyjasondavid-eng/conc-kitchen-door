# DOOR — Kitchen DOOR

> **Cross-app status may be stale here — the single source of truth for cross-app facts (versions, phases, schema seams, and the operating rules every app keeps) is the HOUSE status ledger, `conc-kitchen-house/HOUSE_STATUS_LEDGER.md` (moved there from `~/.claude/CLAUDE.md` on 2026-10-29 so cloud sessions can read it).**

## HOUSE context
DOOR is one app in **HOUSE** (CONC shelter-catering ops; Hospitality Operations Unified System Engine). It sits **upstream of everything**: the resident registry and the active menu source.
- **Pipeline:** MISE/CODEX → DOOR / EXPO → HUB, with PROOF reading the published feeds. DOOR is upstream of everything (residents and the menu); EXPO turns DOOR's menu into the schedule; HUB renders EXPO's schedule and never computes it; MISE/CODEX feeds recipes, allergens and production facts into DOOR and EXPO.
- **Apps:** DOOR `conc-kitchen-door` · EXPO `conc-kitchen-expo` · HUB `conc-kitchen-hub` · MISE/CODEX `conc-recipe-hub` · PROOF `conc-kitchen-proof` · HOUSE `conc-kitchen-house` (the umbrella and owner of the docs below). All on `github.com/kennedyjasondavid-eng/`.
- **Status:** cross-app facts in `conc-kitchen-house/HOUSE_STATUS_LEDGER.md`; DOOR's current version in the ledger's DOOR row; each line of work's status in its owner plan (Recent, below).
- **Rulings:** `conc-kitchen-house/HOUSE_RULINGS_INDEX.md`, one line and a link per standing ruling.
- **Design lessons:** `conc-kitchen-house/INSIGHTS.md`. Read it before a design pass; point to it, don't restate it.
- **Proven seams:** `conc-kitchen-house/HOUSE_PROVEN_SEAMS.md`: port the seam, don't reinvent it, and cite the row. DOOR owns row 4 (`PublishAuth`) and row 11 (the `HOUSE_TESTABLE_CORE flow-validity` block, also copied into EXPO and HUB). **Rows 1, 3 and 5 were DOOR's named gaps and are all closed:** row 5 `ghPushFilesAtomic` (2026-08-17, D1); row 3 `doorSanitizeConnectionKey` in `PublishAuth` (2026-09-11, publish-resilience P2, #91); row 1 `doorSetItemSafe` for the publish outbox (2026-09-11, P3, #92; a partial port: expendable-keys drop, no upkeep map). DOOR carries row 12's kept-copies block.
- **Vision (the "why"):** `…\OneDrive - CHRISTIE OSSINGTON NEIGHBOURHOOD CENTRE\~CONC Project Management Tool~\CURRENT\CONC_Kitchen_Operations_Vision_V42.html` (Jason's OneDrive, not in any repo).

**HOUSE-wide rules** (the same in every app's `CLAUDE.md`; the ledger's "Operating rules that hold across every app" owns the full list, and `conc-kitchen-house/CLAUDE.md` owns this file's shape):
- **Cross-repo data contracts** (silent-drift plan §X2): change a published shape's writer and its readers in the same change set. A fail-closed assertion about another app's data ships with that app's update, or fails loud and visible, never into a silent fallback. Reference: EXPO `tests/hub_meals_contract_gate.mjs` and HUB `tests/stage_nocard_contract.mjs` keep byte-identical `REQUIRED_PAYLOAD_KEYS`.
- **Clones:** on Jason's own computer each repo lives in OneDrive only, never a second clone. In a cloud or work-account session the clone is the working copy. Before writing an owner doc, `git fetch` and compare with `origin/main`.
- **Merges and deploys of app code are Jason-gated.**
- **Shared storage:** every HOUSE app shares one github.io origin's ~5 MB localStorage. App writes go through the app's quota-safe writer (seams row 1); kept copies of published files go to HOUSE's shared IndexedDB store (row 12). HOUSE's shared blocks are copied byte for byte and pinned by sha256; change them in `conc-kitchen-house` and every app in one change set.

## What this is
Daily operational interface for Rexdale shelter meal service. Staff enter resident changes once (intakes / discharges / restriction updates) and DOOR generates all plating sheets, dietary labels, and support files in one run. Allergen + anaphylactic routing checked **before** service.
- `index.html`, single-file HTML/CSS/JS, ~37K lines (2026-12-15). **`DOOR_APP_VERSION`** + `DOOR_BUILD_DATE` (the current value is in the ledger's DOOR row) drive a staff-visible build stamp; `menu_current.json` `_meta.version` **32**, `menu_reno.json` 2. `DOOR_SCHEMA_VERSIONS.menu_current` = 32 (mirror, gate-checked).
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

**Change a published schema → update the EXPO consumer in the same change set** (or stage via menu overlays); the HOUSE-wide cross-repo rule is in HOUSE context, above.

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

## Recent: where each line of work is recorded
The dated Recent entries from 2026-10-02 to 2026-12-10 (`v31-standard.18` to `.211`) moved to
**`docs/archive/DOOR_CLAUDE_MD_FULL_2026-12-14.md`**, a full copy of this file as it stood on 2026-12-14. Earlier history is in
`docs/archive/DOOR_CLAUDE_MD_HISTORY_2026-10-11.md`. Each line of work has an owner plan, which holds its status; the HOUSE
ledger holds DOOR's current version and cross-app state. Newest first:

- **Breakfast in the meal panel's plate rows** (2026-12-09 to 12-10, .209–.211, line done): `docs/DOOR_MEAL_PANEL_BREAKFAST_ROWS_PLAN_2026-12-09.md` §8.
- **The meal panel's plate rows** (2026-12-09, .205–.208, line done): `docs/DOOR_MEAL_PANEL_PLATE_ROWS_PLAN_2026-12-09.md` §9.
- **The meal editor as two lists, house plates** (2026-12-07 to 12-08, .195–.204, line done): `docs/DOOR_MEAL_PANEL_TWO_LISTS_PLAN_2026-12-07.md` §9.
- **Import answers** (2026-12-07, .190–.194): `docs/DOOR_IMPORT_ANSWERS_PLAN_2026-12-07.md`.
- **Rise to meet, and the calmer meal panel** (2026-12-06, .177–.189): `docs/DOOR_MEAL_PANEL_RISE_PLAN_2026-12-06.md`.
- **Live-data and live-menu tests** (2026-12-04 to 12-07): `docs/DOOR_LIVE_DATA_TESTS_PLAN_2026-12-04.md`, `docs/DOOR_LIVE_MENU_TESTS_PLAN_2026-12-04.md`.
- **Plate items and plate final state** (2026-11-30): conc-kitchen-house `docs/HOUSE_PLATE_ITEMS_PLAN_2026-11-30.md`, `docs/HOUSE_PLATE_FINAL_STATE_PLAN_2026-11-30.md`.
- **Shared storage, DOOR half** (2026-11-30, K3, Q4, A1): conc-kitchen-house `docs/HOUSE_SHARED_STORAGE_PLAN_2026-11-30.md`.
- **HOUSE walkthrough fixes and Rex's week sheet D1–D5** (2026-11-28 to 11-29): conc-kitchen-house `docs/HOUSE_WALKTHROUGH_FIX_PLAN_2026-11-28.md`.
- **Compliance Review** (2026-11-22, line done): `docs/DOOR_COMPLIANCE_REVIEW_PLAN_2026-11-22.md` §6.
- **Edit Menu redesign** (2026-11-19): `docs/DOOR_MENU_EDIT_REDESIGN_PLAN_2026-11-19.md` §8.
- **Back on track, plating reconciliation** (2026-11-16 to 11-18): `docs/DOOR_BACK_ON_TRACK_PLAN_2026-11-18.md` (current); `docs/DOOR_PLATING_RECONCILIATION_ACTION_PLAN_2026-11-16.md` (frozen).
- **Menu flow, the Week 3 post-mortem, F4** (2026-11-06 to 11-09): `docs/DOOR_MENU_FLOW_ACTION_PLAN_2026-11-06.md`.
- **Tags, anaphylaxis and routing audit** (2026-10-18): `docs/DOOR_ROUTING_RULES_2026-10-18.md` §10.
- **Menu data publications** (meals linked, ticked or moved, each through the overlay writers and one stamped publish):
  each has its own receipt in `docs/receipts/` where one was written, and its entry in the archive.

**Open questions those entries raised.** In the archive, search for "Open for Jason", "Found, for Jason", "Raised" and
"Open:". Some were answered later (the archive says so where it was), so check the current code and the owner plan
before acting on one. The HOUSE service workplan's card M12 reviews them.

**Writing a new Recent entry.** Keep it to a few lines: the date, what changed for staff, the version, the gate and its
red count, and the owner plan. Detail belongs in the owner plan or a receipt. When this section grows past about
fifteen entries, move the older ones to a dated archive file, as this one was.

## Standing rules from the Recent entries
These were made in entries now in the archive and still hold. Each owner doc has the detail.
- **Shared blocks are copied byte for byte, never edited here:** HOUSE's kept-copies block (`house_kept_copies.js`), the
  storage-alarm block (`house_storage_alarm.js`) and the `HOUSE_TESTABLE_CORE flow-validity` block. Each is pinned by
  sha256 in a gate; change it in conc-kitchen-house (or, for flow-validity, here, in EXPO and in HUB) in one change set.
  HOUSE proven seams row 11 (flow-validity) and row 12 (kept copies); the storage alarm is pinned the same way.
- **F4 publication receipts:** never change `DOOR_FLOW_ACTIVATION_EPOCH` or `DOOR_FLOW_ACTIVATION_BASE` once receipts
  exist. Every DOOR data edition goes through the stamped publish; a file rewritten without a receipt reads as a conflict to
  EXPO and HUB.
- **Menu data changes** go through DOOR's own writers (`saveMenuBaseOverlay`, the Edit Menu save) and one publish through
  DOOR's publisher, with a gate and a receipt; a meal's kept original stays. After the merge, republish EXPO once
  (Menu & Board → Review DOOR menu → Apply), or HUB shows its menu-drift banner.
- **Don't bring back** the private data repository, its serving protocol or the breakfast resolver (removed 2026-11-18).
  A new protocol, private store or "inactive foundation" needs a call from Jason first. Owner: `docs/DOOR_BACK_ON_TRACK_PLAN_2026-11-18.md`.
- **Allergen facts:** `docs/DOOR_ALLERGEN_FACTS_RULE.md`. Saved ticks follow CODEX add only; a recipe whose label is not
  checked is unknown, never safe; an allergen removal from the shared Library travels only with its confirmation (Option C).
- **Pork is never halal:** `doorPorkNeverHalal` on every read and write of a meal, swap or special meal.
- **One anaphylactic rule:** `doorIsAnaphResident` (the flag or the list). A room never leaves the anaphylactic list by
  itself: only the list's Remove, the editor's checkbox, or an answered question (the Enter Changes or Intake toggle
  switched off, or the discharge or no-allergen question at Generate) takes it off.
- **Allergen and routing rules in Settings** (`door_rules.json`): only a computer with a sending key and a name on the
  leads list (which only Jason changes) edits; words are add-only, plate rules protection-only; a field this build doesn't
  know is carried verbatim, never dropped.
- **Another site picked:** DOOR refuses to change or send Rexdale's data (`doorSiteGuard`) until multi-site menus are built.
- **A new inline handler** (`onclick` and the like) is added to `DOOR_INLINE_HANDLER_ALLOWLIST`, or it throws in the page.
- **A new helper called from a function the node gates sandbox** is `typeof`-guarded, with the old behaviour as its
  fallback, or it breaks every gate that lifts that function.
- **Ask through `doorAsk`, never a browser `confirm()`** (`tests/publish_menu_ask_gate.mjs` scans for one).
- **Storage:** app writes go through `doorSetItemSafe`. `door_routing_cache`, `door_menu_*_current_cache` and
  `door_recipe_prod_records_cache` are HUB's keys despite the prefix: never add them to `DOOR_EXPENDABLE_KEYS`.
- **Colours:** a fixed light colour written inline is `var(--partner, original)`, so dark mode and print stay readable
  (the readable-themes gates check it).
- **One reader for DOOR's own files:** `doorReadKitchenFile`, which owns the key, Pages and raw order.

## ⚠️ Reno-menu footgun (shared with EXPO)
`menu_reno.json` is **NOT** in DOOR's normal publish set — it remains a static artifact generated from the Excel sources (`_gen_menu_reno.py`, in the EXPO repo), but DOOR no longer offers an Alt Menu view or edit path for it. Reno-menu fixes belong in the Excel + generator flow; a hand edit must leave a `_meta.manualEdits` breadcrumb so the next regen does not silently undo it.

## Decisions — out of scope (2026-06-18)
The "Elegance" advisory stream's structural proposals are **retired**, not deferred: in-file modularization, the namespace/IIFE convention, section banners, and standalone design tokens. They serve maker-comfort, not the telos (a tool that recedes / fewer staff errors), and modularizing the single-file app fights the string-matching test harness for no staff benefit. The accessibility *safe wins* (focus ring, keyboard nav, SR-announced banners, AA contrast) already landed; touch-targets + print fidelity remain a live-preview task with the architect.

## Rules
- Single-file HTML; no build tools/npm/frameworks. Graceful degradation from `file://`.
- localStorage is the user's data; architect changes via seeds, user edits in-app.
- Push: `KitchenDOOR_Push.hta` (Save → Sync → push; auto-detects home/work OneDrive path). The clone rule is in HOUSE context, above.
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
