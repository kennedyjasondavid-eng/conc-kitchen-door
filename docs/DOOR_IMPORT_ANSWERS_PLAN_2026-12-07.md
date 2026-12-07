# DOOR: remembered import answers you can see and take back (plan, 2026-12-07)

Jason, 2026-12-07: "What can we do to learn from this to make DOOR more resilient?", then "Follow leans, put a plan
together and submit for agentic review." This plan owns the line's status (§0).

## 0. Status

| Slice | What | State |
|---|---|---|
| R1 | Show where a remembered tag came from; Take back | built (this PR) |
| R2 | Don't learn from a broken spreadsheet cell | built (this PR) |
| R3 | A tag answer is remembered only for the words it answers | built (this PR) |
| R4 | Words nobody read reach the plating sheet | built, `v31-standard.192` (#350) |
| R5 | Same meal-list words, different record: Needs a look | built, `v31-standard.192` (#350) |
| Q1 | Remembered answers expire when the row changes | built, `v31-standard.194` (Jason 2026-12-07: "Build Q1"; §10) |

R1–R3 ship as one PR. R4 and R5 are a PR each.

## 1. What happened (rooms 405 and 709)

Joan, 2026-12-07: the plating sheets read differently for two rooms whose lines on the Dec 8 meal list are the same:
"Soft Meals/ No Pepper/No Pork / No spicy Meals / No Sauce -Vegetables with Chicken or Fish for dinner / lunch".

| | 405 | 709 |
|---|---|---|
| Tags in DOOR | Soft Meals, No Pork, No Spicy, **Halal** | No Pork, No Spicy, Soft Meals |
| Note on the sheet | none | "No Pepper/ No Sauce; No Sauce -Vegetables with Chicken or Fish for dinner; lunch" |

Run through DOOR's plating engine on the published data (Wk3 MON and TUE, every meal), the two rooms sit on the same
plate at every meal. So the difference is in the words on the sheet. On a meal whose meat isn't halal-certified, the
Halal tag would put 405 on the halal plate while 709 gets the regular one.

**Cause** (`learned_nr.json`, `recent_log.json`):
- On Nov 16, 405's cell on the meal list held a broken formula ("No sp+B4:B23icy Meals"). The import put the row in
  Needs Review. It was answered with one tag, Halal (`recent_log`: "Import text classified as Halal").
- `nrDoneReview` remembered that answer for the room: `_tags: ["halal"]`, and every piece of the row's text (split on
  `/ , ( )`) marked answered with the answer's action.
- Since Oct 19 (`doorApplyLearnedTags`), an import adds a room's remembered tags whenever the row is the remembered text,
  *or* every unread word of the row has been answered. The broken formula was later fixed, but the unread words ("No
  Sauce -Vegetables with Chicken or Fish for dinner", "lunch") are the same, so Halal comes back on every import. The
  list never says Halal for 405, and nothing on screen says where it came from.
- The same answer marked "No Sauce …" as answered, so it became neither a tag nor a note. 709's note came from a
  September answer that saved those words as a service note.
- `nrDoneReview` gives every piece of the row (parsed ones too) the first answer's action. Three more rooms hold an
  entry where one Halal answer marked several words answered (502 "no sodium", 1211 "daiabetic", 701a "no tofu",
  "low sugar"), so those words never reach the cook either (review P2).

## 2. What we learn

1. **A remembered answer is invisible.** It adds a tag on every import, with no line saying so and no way to take it
   back short of editing `learned_nr.json`.
2. **DOOR learned from spreadsheet junk** as if it were words.
3. **One tag answered the whole row.** Every unread piece was recorded as answered by Halal, whether it meant Halal or not.
4. **"Answered" can mean "gone".** Words answered by a tag that doesn't cover them never reach the cook.
5. **Nothing compares like with like.** Two rooms with identical list words and different records went unnoticed.

## 3. The slices

### R1. Show where a remembered tag came from; Take back
- **One reading of an entry**, `doorLearnedEntryUse(entry, parsed, { inRegistry })` (testable core `learned-answers`):
  which tags it adds, which unread pieces it answers, and why it is not used. `doorApplyLearnedTags` and
  `flagNeedsReviewIfApplicable` both read it (today each reads the store its own way).
- **The line.** For each tag an entry adds that the row's own words don't give: "Halal: added by an earlier answer
  (Nov 16), not by today's words · **Take back**", in one block at the top of the import review, whether or not the room
  has an update (405 has none today, because its record already holds Halal). A tag the row's own words give gets no
  line (review: 502's list says Halal). An allergen tag reads in red.
- **Take back** (allowlisted, site guard first, asks once through `doorAsk`, in red for an allergen): writes a dated
  take-back record for the room (`{_takenBack, _at, _by}`), sends it, re-runs the diff. The tag then shows as a
  removal like any other, through `doorImportRemovalHeld` (unticked for an allergen or a row with unread words), and the
  room's unread words go back to Needs Review.
- **A new resident never inherits an answer** (review P2): an entry is used only for a room on DOOR's resident list. An
  intake, a room split or a move reads its row as written and asks about its words.
- **One merge**, `doorMergeLearnedNR(a, b)`: per room the newer entry wins by `_at`, else by the newest piece `ts`
  (review: an entry from an older build is not treated as oldest). Every reader and writer goes through it:
  `bootLearnedNR`, `pullSecondaryState`, the full publish (`doorPublishCapture`, written back by
  `doorPublishAcknowledge`, sent by `_push`), and every side send (`nrDoneReview`, `nrUndoReview`, Take back).
- **Every side send reads the kitchen copy first** (`doorSendLearnedNR`, as `doorPushChangeLog`): an unreadable kitchen
  copy sends nothing. **A sync whose merge keeps an entry newer than the kitchen copy sends the merged copy**, so a
  take-back an older build wrote over comes back at the next sync of a computer that holds it.
- **Undo** puts back the entry from before the answer, stamped now; with none, it writes a take-back (review P2: a
  delete would let the kitchen copy bring the answer back).
- New entries carry `_v: 2`, `_at` and `_by` (the operator name: staff names are already in `door_state.json` and
  `recent_log.json`).

### R2. Don't learn from a broken spreadsheet cell
- `doorLooksLikeSheetJunk(text)` (review P1: no bare cell reference, "B12", "D3", "A1 diet" are words): a range
  (`B4:B23`, `$B$4:$C$9`), a `$`-anchored reference, `=` or `+` straight before a reference or a function name
  (`+B4`, `=SUM(`), or an Excel error (`#REF!`, `#VALUE!`, `#NAME?`, `#N/A`, `#DIV/0!`, `#NULL!`, `#NUM!`). Pinned
  against every key and `_resolved_text` in `learned_nr.json` (only 405's match) and against the misfire cases.
- A row with junk: a red line in Needs Review ("This cell looks broken in the meal list (“+B4:B23”). Fix it in the
  spreadsheet; DOOR won't remember an answer for it."). The answer still applies to today's change (A0); nothing is
  remembered.
- **An entry remembered from a broken cell is not used** (its `_resolved_text` reads as junk): its tags are not added
  and its pieces don't silence words. 405's Nov 16 entry is this case, so the next import reads 405 as its words say,
  shows the line "An earlier answer to a broken cell (Nov 16) gave Halal; not used", proposes Halal off (held, unticked)
  and asks about its unread words.

### R3. A tag answer is remembered only for the words it answers
- Before a tag answer is written (`nrQuickAnswer`, `nrAddAnother`, and Done for a tag added the long way), DOOR asks:
  "Which words mean Halal?" with a box per unread piece, none ticked. **Remember for these words** (needs a tick),
  **Today only**, **Go back** (focused; Escape and a click outside go back and write nothing). The pieces come from the
  item (`unmatched`, now kept on the Needs Review item; read again from its text for an item saved before).
- The answer goes onto today's change either way (A0). Each ticked piece is remembered with its own answer
  (`{action, value, ts}`); only unread pieces are remembered, never the parsed ones. A "Service note" or "Not
  applicable" answer covers the unread pieces no tag answer took. `_tags` lists the remembered tags, and
  `_resolved_text` is kept only when every unread piece was remembered, so older builds read a v2 entry safely.
- **Today only** remembers nothing for those words, so the next import asks about them again, and the tag (kept on the
  record after Generate) shows as a held removal until then. The answered row says "today only".
- An item with no unread pieces (an anaphylactic word only) remembers the tag as before. A junk row asks nothing and
  remembers nothing.
- **Earlier one-tag answers are asked again** (review P2): an entry from before this change whose one tag answered all of
  the row's unread words, where that tag cannot be what they meant (there were several, or the row gives the tag
  itself), puts the row back in Needs Review once; its tags still apply until answered. On today's store: 502, 1211 and
  701a (one Halal answer each, on rows that say Halal). Older entries without `_tags` (answers from before Oct 19) are
  left as they are.

### R4. Words nobody read reach the plating sheet (after R1–R3)
- An unread piece answered with nothing (or a tag answer that doesn't cover it, R3) becomes the room's service note by
  default. "Not applicable" is the only answer that drops words.
- Existing remembered entries are left as they are; the next answer for the room follows the new rule.
- Open point for review: whether the note should be the list's words verbatim or the person's edit of them.
- Notes are deduplicated by piece (709 reads "No Sauce; No Sauce -…" today).

### R5. Same meal-list words, different record: Needs a look (after R1–R3)
- On Review & Generate, `doorSameWordsDifferentRecord(list, registry)` groups rooms whose meal-list words are identical
  (case and spacing aside) and lists any group whose tags or service note differ: "Rooms 405 and 709 have the same
  words on the meal list but different records: 405 has Halal, 709 has a note." Rooms only; no names.
- Display only. Nothing is changed for the person. Only groups whose rows have unread words or whose tags differ
  (review: "Regular" groups and notes written in the editor would be noise).

## 4. Gates (each authored red on `main`)
- `tests/import_answers_r1_r3_gate.mjs` (8, red 8/8 on `main` `0a5196c`; node, the app's own functions in a vm, made-up rooms plus 405's real entry):
  the line, Take back, the held removal, a new resident, the one merge (both orders, an entry without `_at`, a
  take-back over an older answer, Undo with no earlier entry), every reader and writer going through it (`bootLearnedNR`,
  `pullSecondaryState`, the publish capture and acknowledge, the side sends read first), an older build's whole-file
  send then a `.N` sync sending the take-back again; the junk reader on the pinned texts; the pieces question, today
  only, per-piece remembering, the one-tag entries asked again, and every room in today's `learned_nr.json` read
  against its own `_resolved_text`.
- Browser `tests/browser/import_answers_r1_r3.mjs` (1280 and 390 px, the frozen publication, a made-up room and entry:
  the frozen copy empties `learned_nr.json` and renames rooms): the line and Take back, the pieces question (Go back
  writes nothing, Today only, Remember), the broken-cell line.
- Re-pins expected (dated notes): gates that build or read learned entries or call the answer functions
  (`import_keeps_restrictions_gate`, `c1_daily_update_words_gate`, `needs_review_reaches_a0_gate`,
  `ambiguous_token_confirm_gate`, `door-smoke`, `kitchen_reader_gate`, `publish_outbox_gate`), and browser
  `c1_daily_update`. New comments in `index.html` carry no apostrophes (CLAUDE.md footgun).

## 5. Calls (ruled on the leans, Jason 2026-12-07: "Follow leans"; Joan is told what to do once R1–R3 ship)
- **C1. Slices R1–R3 first, one PR.** They fix this failure and give Joan the way to clean up 405 herself.
- **C2. 405.** Not time-sensitive (Jason): once R1–R3 ship, the next import reads 405 as its words say (R2) and asks
  about its unread words. Joan then confirms Halal with H&W, decides the held removal and answers the words.
- **Q1. Expire remembered answers when the row changes.** Lean: not now. R1 makes every remembered tag visible, and R3
  stops a tag from being remembered against words that don't mean it. Revisit if a second case appears.

## 6. Not changed
Routing, plating, the published files' shapes, EXPO and HUB. `learned_nr.json` is a kitchen file (not on Pages); its
entries gain `_at`, `by`, `_takenBack` and per-piece values, additive. An older DOOR reads `_tags` and the pieces as before,
and its whole-file send can still put back a taken-back answer until it reloads (the stale-tab reload, W3d). The next
`.N` computer to sync puts it right.

## 7. Independent review (2026-12-07), folded
FIX FIRST. P1s: R1 missed three writers of the learned store (`pullSecondaryState`, the full publish, the side sends
sending without a read); R2's bare cell-reference rule misfires on "B12", "D3", "A1 diet"; R3's "tag the row never
names" test has false positives exactly where Needs Review matters ("No Sea Food", "daiabetic"), so it is replaced by
the person's own tick. P2s folded: Undo with no earlier entry writes a take-back; `_at` falls back to the newest piece
`ts`; a sync that keeps a newer entry sends it; the line only for tags the row doesn't give; intakes and turnover never
use an entry; remember only unread pieces; earlier one-tag answers are asked again; R2 is pinned on real list words;
R5 limited to groups that matter; R4 dedupes notes; gates use a made-up room in the browser; re-pins listed.

## 8. Independent code review of R1–R3 (2026-12-07), folded
SHIP WITH FIXES, no P1: no path takes a protective tag off without a person deciding; every room in today's store reads
as on `main` except 405 (broken cell), 502, 1211 and 701a (asked again), and 1106 (no resident on the list now).
- **P2-1, folded:** two sends whose kitchen reads overlapped could write over, and leave out, the later answer. Sends now
  run one at a time (`doorSendLearnedNR` chains `doorSendLearnedNROnce`), each merging the store as it is after its
  kitchen read. Gate 9.
- **P2-2, folded:** "a new resident never inherits an answer" held only on the intake day; from the next import the old
  occupant's entry applied again. An intake or a discharge, queued by the import (`commitImportToQueue`) or by hand,
  now retires the room's entry with a dated take-back (`doorRetireLearnedRooms`); an answer given after it stands. Gate 9.
- **P3, folded:** the "Not used" line offers **Forget it** (Take back), so a broken-cell entry can be cleared; two copies
  with the same stamp settle on one (the larger text), so syncs never send them back and forth; a second press while the
  words question is open does nothing.
- **P3, not changed:** Take back on a row with no unread words leaves a non-allergen tag's removal ticked (the person
  chose Take back; held for an allergen, as every import removal); `doorRulesImportText` reads `_resolved_text`, which a
  partly answered v2 entry lacks, so the D2a dry run counts that resident as not checked (it already says so).

## 9. Independent code review of R4 and R5 (2026-12-07), folded
SHIP WITH FIXES, no P1. Open point ruled on the lean: the note is the list words verbatim.
- **P2-1, folded:** an automatic note was remembered, so its words were never asked again (it undid R3's Today only and
  let a note stand in for a tag). Automatic notes reach the record or the queued change but are not remembered.
- **P2-2, folded:** `dedupeServiceNote` had learned to skip a part held inside another part, which drops notes that mean
  the opposite ("No extra sauce" holds "extra sauce"; "No dairy except butter" holds "No dairy"). It is an exact match
  again for every caller; only the R4 note skips a word a note part already opens with (followed by " -", " (" or ":").
- **P3s folded:** the log names the words, not the whole row; a second tag does not repeat the toast; "has no other tag or
  note" for a room with nothing of its own; the wording says to choose Not applicable if the words don't matter.
- **Noted:** a broken cell answered "today" puts its words on the sheet as a note (readable, and the red broken-cell line
  shows); a room in a queued switch is compared by its current record (display only).

## 10. Q1: a remembered answer expires when the row changes (Jason, 2026-12-07: "Build Q1")
- **The rule** (`doorLearnedRowChanged`, learned-answers core): an answer is used only on the meal-list words it was given
  on, case and spacing aside (`doorLearnedNormText`). Every new answer records them (`_text`); an older entry is read by its
  `_resolved_text`. When today's row says something else, the answer adds nothing and answers no word: the import shows
  "Not used: the room's meal list words have changed since (they read “…”); its words are asked again in Needs Review",
  with Forget it, an allergen it gave is proposed off held and unticked, and the anaphylactic question is asked again. The
  store is not changed: the answer applies again if the row goes back to its words, and a new answer replaces it.
- **Not decided by Q1:** an older entry with no words recorded (it left some words unanswered) cannot tell, so it reads as
  before; its tags still show on R1's line with Take back.
- **A new answer** carries an earlier answer's pieces only when that was given on the same row.
- **Gate:** `tests/import_answers_q1_gate.mjs` (6, red 5/6 on `main` `72c65dd`). Re-pinned with dated notes:
  `import_answers_r1_r3_gate` 3 and 6 (their entries now name the row they are read against).
- **Independent review (SHIP), folded:** P3-1, a gate case runs an answer from the import's own Needs Review words and
  reads the same row again (not expired); P3-3, an expired answer that gave no tag (a note, Not applicable) still shows its
  line. Noted, not changed: an older entry whose `_resolved_text` was written differently from today's row (17 entries hold
  one) is asked again once, the safe direction; a computer still on `.193` or earlier ignores `_text` until it reloads
  (W3d); the old words show in lower case.

