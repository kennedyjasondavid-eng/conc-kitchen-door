# DOOR live-data tests: stop the daily red check (plan, 2026-12-04)

Jason, 2026-12-04: "review the source of continued failure of DOOR run tests I get notices about in my email", then
"Put a plan of action together, and submit for agentic review". Status owner for this line: §7 of this file.

## 1. What is happening

Since 2026-12-02, every DOOR publish commit on `main` has turned the **DOOR tests** check red, and GitHub emails
Jason each time (runs 46908360261, 47123129721 and 47352525709). The Pages deploy succeeds each time, so EXPO, HUB and
staff still get the new data. Each run fails the same 3 of 1,396 Node checks and nothing else:

| Check | What it asserts | Why it went red |
|---|---|---|
| `link_legs_green_beans_gate.mjs` LGB-4 | exact routing counts on four dinners (Wk1 THU: Regular 153, Vegan 10, GF 4; …) | the Dec 2–4 resident-list updates (513 and others discharged; 167 → 163 residents) |
| `plate_items_p4_data_gate.mjs` P4D-3 | exact Wk3 SAT lunch counts and `_components` (Regular 151, Vegan 12, Biscuit 163, …) | the same |
| `u3_breakfast_notes_data_gate.mjs` BN-2 | room 1007's stored section is Diabetic | Joan's Dec 2 import updated 1007 (added the Diabetic tag). A diabetic resident on a meal with no diabetic plate is stored as Regular (kitchen-alternatives ruling, 2026-10-19) |

Each of these was written as a **receipt**: "this data change moved nobody", which was true on the day its data
was published. But each reads the **live** published files, and DOOR's own publisher rewrites those files every time
staff update the resident list. So a fact that was true at one point in time became a standing rule, and ordinary
daily work breaks it.

**Proven:** with the current code, the whole Node suite passes on the Dec 1 publication (`7cd1e4e`, with every root
JSON swapped in) and fails exactly these 3 on today's publication (`c797fde`). The independent review reproduced
this (1,393 pass, 3 fail, 9 skipped). No app defect is involved.

## 2. The rule this plan adds

> A check on DOOR's live published files asserts only **invariants**: relations that must hold on any day's data,
> and safety rules. It never pins a number, a room, a section, a tag or a note that staff change through DOOR in the
> course of the day. What a dated publication held is recorded in its receipt (and, where useful, a small fixture),
> not re-asserted against today's files.

Resident-driven values include section counts, `_components` portions, which rooms exist, a resident's section, tags,
restriction words or notes, and who is on the anaphylactic list. Menu-driven values are discussed in §6 (call C1).

## 3. Slices (one test-only PR, #329)

### S1. The three red checks
- **LGB-4 and P4D-3.** The exact numbers move into a dated note at the top of each file, naming publication 75
  (`4203903`) and publication 74 (`781cdf0`). The live check that replaces each one tests how the dish is served,
  which survives resident changes:
  - the main's portions are at least the Regular count (`>=`, as `wk1_thu_halal_dog_gate.mjs` HD3 does). They can
    be more, because the plates that eat the main meal (a modified-main, diabetic or bland plate with no dish of its
    own; `_components`, `index.html` ~12593) add to the same component;
  - a side shared by the regular and vegan lines (Green Beans, Sweet Potato Biscuit) has at least Regular + Vegan
    portions;
  - P4D-3 only: `Vegan Chicken a la King` equals the Vegan count, and no component names the strips (that part is
    the real point of P4D-3);
  - if the slot has a dated meal (`meal_swaps.json` or `special_meals.json`) on its next date, the routing file
    holds that meal instead. The check then says so in its output and checks nothing on that slot. It is never a
    silent pass.
- **BN-2** is dropped. Its claim (a notes-only save moved nobody) is a fact about publication 41 (`40418b4`, PR #268),
  so it moves to the dated note.
- The review checked these relations against the last 20 routing publications, and every one held.

### S2. Checks that are green today but will go red
The review made ordinary resident-list changes on a copy of today's files and ran all 41 test files that read
`door_state.json`, `registry_summary.json` or `routing_by_meal.json`. These went red (beyond S1):
- **BN-1** (both rooms must hold their note) breaks when 301a or 1007 leaves. **BN-3** (no other resident has a note)
  breaks when staff enter any new breakfast note. Both move to the dated note. A live invariant replaces them: every
  breakfast note on the list is a non-empty string. **BN-4** (no file Pages serves holds a breakfast note) is a
  privacy invariant and stays live.
- **`anaph_recipe_bindings_gate.mjs` test 2** requires room 213 to be on the anaphylactic list with given tags. The
  menu half (the coconut triggers) stays live. The resident half becomes an invariant: for every resident on the
  list, an avoidance tag is never promoted into an anaphylactic tag (the test's real point, "noCorn is not
  anaphylaxis").
- **`anaph_trigger_flags_dc18_gate.mjs` test 5** requires `anaphylactic_residents_mapped === flags.anaphylactic`
  and a non-empty flag list. This goes red the day someone is added to the anaphylactic list with no allergen
  recorded, or with No Oats (the room-813 case). See call **C3**.
- **`compliance_docs_c1_gate.mjs` test 11** requires 25–45 rooms on the Compliance Review screen. It becomes a
  relation: the screen lists exactly the residents the reader (`doorDocState`) says need a note.
- Cross-file checks (`corn_recipe_alignment_gate` :211, `w1b_safe_side_ticks_gate` :290: routing, state and
  summary built from one publish) are invariants of a real publish and stay as they are.

### S3. A guard: a churn rehearsal
`tests/resident_churn_gate.mjs` copies the repository's data and tests to a temporary folder and makes ordinary
day-to-day changes to the resident list:
- a resident discharged;
- a restriction changed;
- a breakfast note added;
- a room added to the anaphylactic list, with an allergen.

The changes keep the publish stamps coherent. The rehearsal then runs every test file that reads the resident files
and expects them all green. A new test that pins resident data goes red there, on its own PR, instead of on a
publish weeks later. The same rule goes in CLAUDE.md's footguns and in the tests readme.

(The first draft proposed a hand-kept list of every reader. The review showed it would not catch a number pinned
inside a listed file, so it was replaced.)

### S4. Confirm
- Each changed check is authored to fail on `main`'s version of the test, then shown to pass on today's data and
  on the Dec 1 data.
- The churn rehearsal is shown red with LGB-4 put back as it is now.
- Full suite runs locally (node lane and browser).
- CI on the PR is green.
- After merge, the next daily publish's check is green.

## 4. Why not read the old publication with `git show`
The first draft read each publication's files from git history. The review found two problems:
- Cloud sessions clone with limited depth (50 commits), and publication 41 is already beyond that. The checks would
  either fail in every fresh session or skip, and skipping is a silent pass (`f4_activation_gate.mjs` does this).
- Re-reading a commit's own file can't fail, so it proves nothing.

The numbers are recorded, not re-checked.

## 5. Out of scope
- No change to `index.html`, the publisher or any published file.
- No change to the workflow. The check still runs on every publish, and the email still fires on a real failure.

## 6. Calls for Jason

**C1. Menu receipts.** 53 tests read the live menu files the same way. A change made in Edit Menu or from Rex's week
sheet publishes straight to `main` and can turn one red until someone writes a dated re-pin (CLAUDE.md records this
for the Corn check).
*Lean:* apply the same rule over time. Each menu receipt records its publication, and live checks keep only safety
invariants (pork never halal, vegan plate allergens, …) that can tell a dated swap from drift. This is a follow-up,
not this PR.

**C2. Keep the email on a red publish.** *Lean:* keep it. After this PR, a red publish means a real problem again.

**C3. An anaphylactic resident whose allergen DOOR can't flag.** Today, that state turns the code check red, which
is the wrong place for it: staff can't see GitHub, and it isn't a code fault. DOOR already asks at Generate when a
room on the list names no allergen (`v31-standard.39`), and EXPO's badge stays loud until every anaphylactic
resident is mapped.
*Lean:* the check asserts consistency (the published summary agrees with the resident list, and
`mapped <= anaphylactic`), not equality. A later slice can add an on-screen line in DOOR for "on the list with an
allergen DOOR can't flag (No Oats)" if Generate's question doesn't already cover it.

## 7. Status
- 2026-12-04: plan written.
- 2026-12-04: independent review (FIX FIRST, two P1) folded:
  - P1-a: no `git show`; records, not re-reads (§4).
  - P1-b: the frozen checks are dropped.
  - P2-a: the invariants use `>=` and dated meals (S1).
  - P2-b: three more red-in-waiting checks found (S2).
  - P3: the churn rehearsal replaces the reader list (S3).
  - The census counts 41 files, not 29.
- 2026-12-04: Jason, "follow leans" (C1 later slice, C2 keep the email, C3 consistency).
- 2026-12-04: S1–S4 built on PR #329:
  - S1: LGB-4 and P4D-3 check how each dish is served (`>=`, dated meals reported by `datedMealOnSlot`); BN-2 is a
    dated record.
  - S2: BN-1 and BN-3 become one live rule (a note is one plain line, as DOOR writes it); BN-4 stays. The room-213
    check becomes "every anaphylactic tag is an allergen the picker offers". The review's "every tag is one of the
    resident's own restrictions" was dropped: a room kept on the list at Generate (v31-standard.39) can outlive its
    restriction words, so that is a staff answer, not a code check. dc18 test 5 is consistency (C3), plus "the
    published summary is the one this list builds". Compliance test 11: every room still needing a note is listed,
    and no No Pork only room is.
  - S3: `tests/resident_churn_gate.mjs`. It runs the 35 files that read the resident files (the review's 41 counted
    broader matches) on a copy where two residents leave (one plain Regular, one anaphylactic) and one gains a
    breakfast note, the summary is rebuilt with DOOR's own builder, and the routing file loses the Regular plate.
    With `main`'s six test files put back it reports 5 red: LGB-4, P4D-3, BN-2, BN-3 and the room-213 check. BN-1,
    dc18 5 and the compliance count are fixed directly; the rehearsal's day does not reach them.
  - S4: node lane on today's data: 1,402 pass, and 1 fails as on `main` (`recipe_changed_badge_gate` reads the CODEX
    clone beside DOOR; CI skips it). On Dec 1's data: green, apart from `f4_activation_gate`, which needs the git
    history the copy lacks. A dated swap on Wk3 SAT lunch is reported "not checked" and nothing fails.
