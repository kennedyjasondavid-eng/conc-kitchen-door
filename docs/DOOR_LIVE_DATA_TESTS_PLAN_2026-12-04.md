# DOOR live-data tests: stop the daily red check (plan, 2026-12-04)

Jason, 2026-12-04: "review the source of continued failure of DOOR run tests I get notices about in my email", then
"Put a plan of action together, and submit for agentic review". Status owner for this line: §6 of this file.

## 1. What is happening

Since 2026-12-02 every DOOR publish commit on `main` turns the **DOOR tests** check red and GitHub emails Jason
(runs 46908360261, 47123129721, 47352525709). The Pages deploy succeeds each time, so EXPO, HUB and staff get the new
data. Each run fails the same 3 of 1,396 Node checks and nothing else:

| Check | It asserts | Why it went red |
|---|---|---|
| `link_legs_green_beans_gate.mjs` LGB-4 | Wk1 THU dinner routing is exactly Regular 153 / Vegan 10 / GF 4 (and the Wk1 WED, Wk2 MON, Wk3 MON counts) | the Dec 2–4 resident list changes (513 discharged, more on Dec 3–4: 167 → 163 residents) |
| `plate_items_p4_data_gate.mjs` P4D-3 | Wk3 SAT lunch routing and `_components` are exactly Regular 151 / Vegan 12 / Biscuit 163 … | the same |
| `u3_breakfast_notes_data_gate.mjs` BN-2 | room 1007's section is Diabetic | Joan's Dec 2 import updated 1007 (Diabetic tag added); a diabetic resident on a meal with no diabetic plate is stored Regular (kitchen-alternatives ruling, 2026-10-19) |

Each was written as a **receipt**: "this data change moved nobody", true on the day of its publication. Each reads the
**live** published files, which DOOR's own publisher rewrites every time staff update the resident list. So a
point-in-time fact was turned into a standing rule, and ordinary daily work breaks it.

**Proven:** with the current code, the whole Node suite passes on the Dec 1 publication (`7cd1e4e`, every root JSON
swapped in) and fails exactly these 3 on today's (`c797fde`). No app defect is involved.

## 2. The rule this plan adds

> A check on published data may assert either (a) **what a dated publication held**, read from that publication, or
> (b) **an invariant** that must hold on any day's data (a relation between numbers, a safety rule). It never pins a
> number, a room or a section that staff change through DOOR in the course of the day.

Resident-driven values are: section counts, `_components` portions, which rooms exist, a resident's section, tags,
restriction words or notes. Menu-driven values are discussed in §5 (call C1).

## 3. Slices

### S1. Re-pin the three red checks (test-only, one PR)
- **LGB-4** becomes two checks:
  - *LGB-4a (receipt, frozen):* the counts above, read from publication 75 itself
    (`git show 4203903:routing_by_meal.json` through a small helper, `tests/helpers/published_at.mjs`). CI already
    checks out with `fetch-depth: 0`. If the commit can't be read the check fails loud, never skips.
  - *LGB-4b (invariant, live):* on today's file the plate still names the menu words and the counts agree with how
    the dish is served: the Wk1 THU main's portions equal the Regular count; each Green Beans side (shared by the
    regular and vegan lines) equals Regular + Vegan.
- **P4D-3** the same: *P4D-3a* frozen at publication 74 (`781cdf0`); *P4D-3b* live: no component names the strips,
  `Chicken a la King` = Regular, `Vegan Chicken a la King` = Vegan, `Sweet Potato Biscuit` = Regular + Vegan.
- **BN-2** reads the breakfast notes' publication (publication 41; in `main`'s history the earliest commit holding
  it is `fd2472f`), where its claim was made. Nothing about 1007's section
  is checked live.
- Each changed check carries a dated note naming this plan. Authored red-to-green: each new check is shown to pass on
  today's data and on the Dec 1 data, and each frozen check is shown to fail if its publication is changed.

### S2. Clear the same trap from checks that are green today but will go red
A census of every test that reads `routing_by_meal.json`, `door_state.json` or `registry_summary.json` from the repo
root (29 files). Found so far:
- **BN-1** fails the day room 301a or 1007 leaves (it requires both rooms to hold their note).
- **BN-3** fails the day staff enter any new breakfast note in DOOR (it says no other resident has one).

Both move to the publication-41 copy. BN-4 (no breakfast note on a file Pages serves) is an invariant and stays live.
Any other pin the census finds is fixed the same way, in the same PR.

### S3. A guard so it doesn't come back
`tests/live_data_reads_gate.mjs`: every test that reads one of the three resident files from the repo root is listed
in the gate with a one-line reason ("invariant: …" or "reads publication X"). A new test that reads them and isn't
listed fails, with a message pointing to §2. Plus a short footgun line in `CLAUDE.md` and `tests/README.md` (or the
tests section of `README.md`).

### S4. Confirm
Full suite locally (node lane and browser) on today's data and on the Dec 1 data; one green CI run on the PR; after
merge, the next daily publish's check is green.

Checked 2026-12-04: the LGB-4b and P4D-3b relations hold on publications 74 and 75, on Dec 1 (`7cd1e4e`) and on
today's data (`c797fde`).

## 4. Out of scope
- No change to `index.html`, the publisher or any published file.
- No change to the workflow (the check still runs on every publish; the email still fires on a real failure).

## 5. Calls for Jason

**C1. Menu receipts.** 53 tests read the live menu files the same way. A menu change made in Edit Menu or from Rex's
week sheet publishes straight to `main` and can turn one red until someone writes a dated re-pin (CLAUDE.md already
records this for the Corn check). Less frequent than the resident list, but the same trap.
*Lean:* the same rule, done over time: each menu receipt reads its own publication; live checks keep only safety
invariants (pork never halal, every vegan plate's allergens, and so on). Not in this PR; a follow-up slice once you
rule.

**C2. Whether a red publish should email at all.** *Lean:* keep it. After S1–S3 a red publish means a real problem
again.

## 6. Status
- 2026-12-04: plan written; independent review requested.
