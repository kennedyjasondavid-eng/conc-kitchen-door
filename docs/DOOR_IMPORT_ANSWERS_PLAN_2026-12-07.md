# DOOR: remembered import answers you can see and take back (plan, 2026-12-07)

Jason, 2026-12-07: "What can we do to learn from this to make DOOR more resilient?", then "Follow leans, put a plan
together and submit for agentic review." This plan owns the line's status (§0).

## 0. Status

| Slice | What | State |
|---|---|---|
| R1 | Show where a remembered tag came from; Take back | planned |
| R2 | Don't learn from a broken spreadsheet cell | planned |
| R3 | A tag answer is remembered only for the words it answers | planned |
| R4 | Words nobody read reach the plating sheet | planned, after R1–R3 |
| R5 | Same meal-list words, different record: Needs a look | planned, after R1–R3 |
| Q1 | Remembered answers expire when the row changes | not built (lean, §5) |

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

## 2. What we learn

1. **A remembered answer is invisible.** It adds a tag on every import, with no line saying so and no way to take it
   back short of editing `learned_nr.json`.
2. **DOOR learned from spreadsheet junk** as if it were words.
3. **One tag answered the whole row.** Every unread piece was recorded as answered by Halal, whether it meant Halal or not.
4. **"Answered" can mean "gone".** Words answered by a tag that doesn't cover them never reach the cook.
5. **Nothing compares like with like.** Two rooms with identical list words and different records went unnoticed.

## 3. The slices

### R1. Show where a remembered tag came from; Take back
- `doorApplyLearnedTags` records which tags it added and from which answer: on `e.parsed`, `learnedReads: [{tag, at,
  by?, text}]` (`at` from the newest `ts` in the room's entry; `by` once R1 stores it).
- The import review (updates, intakes and Needs Review panes) shows one line per tag: "Halal: added by an earlier answer
  (Nov 16), not by these words · **Take back**". Same look as D2a's `doorRulesAddedReadsHTML`.
- An update whose only change is a remembered tag still shows it. Today such a room shows nothing, because the record
  already holds the tag.
- **Take back** (allowlisted handler, site guard first): removes the room's remembered answer (`_tags`, `_resolved_text`
  and the pieces it marked), writes a dated record so the removal survives a sync, re-runs the diff, and sends
  `learned_nr.json`. The room's row then reads as its words say. A tag that leaves the record is a removal like any other:
  it shows in the update, unticked if `doorImportRemovalHeld` holds it, and Joan decides.
- **Sync** (the current merge is `Object.assign(local, remote)` per room, and a send writes this computer's whole copy, so
  a computer that hasn't synced can send the answer back): each room's entry carries `_at` (ms). The merge keeps the newer
  entry per room by `_at` (an entry without `_at` is older than any with one). A take-back is `{_takenBack: at, _at: at}`,
  never a delete. Each send reads the kitchen's copy first and merges, as `doorPushChangeLog` does (Q4). Both the boot
  merge (`bootLearnedNR`) and the send (`nrDoneReview`, Undo) go through one function, `doorMergeLearnedNR`.
- Undo of a Needs Review answer (C1) keeps working: it puts back `learnedBefore`, stamped now.
- Every remembered answer also stores `by` (`getOperatorName()`), shown on the line.

### R2. Don't learn from a broken spreadsheet cell
- `doorLooksLikeSheetJunk(text)`: a cell reference or range (`B4`, `B4:B23`, `$B$4`), a formula sign followed by a
  reference (`+B4`, `=SUM(`), or an Excel error (`#REF!`, `#VALUE!`, `#NAME?`, `#N/A`, `#DIV/0!`). Pinned against every
  restriction published in `door_state.json` and its history (none may match), and the Nov 16 text (must match).
- On import, a row with junk shows a red line in Needs Review and on its update: "This cell looks broken in the meal list
  (“+B4:B23”). Fix it in the spreadsheet; DOOR won't remember an answer for it." The rest of the row reads as usual.
- `nrDoneReview` writes no remembered entry for a row with junk (the answer still applies to today's change, A0).

### R3. A tag answer is remembered only for the words it answers
- When a Needs Review item has more than one unread piece and the answer is a tag, DOOR asks which words mean it
  (checkboxes, none ticked; `doorAsk`-style): "Which words mean Halal? ☐ No Sauce -Vegetables with … ☐ lunch". Pieces
  left unticked stay unanswered, and the item stays on the list.
- With one unread piece, the tag answers that piece, as today.
- **A tag the row's words never name** (no word of its label or DOOR's readers for it in the row, `normalizeRestriction`
  on the whole row) asks once more: "The meal list doesn't say Halal for room 405. Add it for today only?" **Today only**
  (default) applies it to today's change and remembers nothing; **Every import** remembers it, shown by R1's line.
- The remembered entry records each piece's own answer (`{action, value}`), not the first answer's action for every
  piece. `doorApplyLearnedTags` adds only tags whose pieces are still in the row.

### R4. Words nobody read reach the plating sheet (after R1–R3)
- An unread piece answered with nothing (or a tag answer that doesn't cover it, R3) becomes the room's service note by
  default. "Not applicable" is the only answer that drops words.
- Existing remembered entries are left as they are; the next answer for the room follows the new rule.
- Open point for review: whether the note should be the list's words verbatim or the person's edit of them.

### R5. Same meal-list words, different record: Needs a look (after R1–R3)
- On Review & Generate, `doorSameWordsDifferentRecord(list, registry)` groups rooms whose meal-list words are identical
  (case and spacing aside) and lists any group whose tags or service note differ: "Rooms 405 and 709 have the same
  words on the meal list but different records: 405 has Halal, 709 has a note." Rooms only; no names.
- Display only. Nothing is changed for the person.

## 4. Gates (each authored red on `main`)
- `tests/import_answers_r1_gate.mjs`: on a frozen copy of 405's real learned entry and the Dec 8 row, the import shows
  the remembered Halal line; Take back clears it and the diff then proposes taking Halal off (held, as the row has
  unread words); the merge keeps a take-back over an older answer from another computer, both orders; Undo puts back.
- `tests/import_answers_r2_gate.mjs`: the junk reader on the pinned texts; no remembered entry for a junk row.
- `tests/import_answers_r3_gate.mjs`: a whole-row tag answer asks which words; a tag the row never names applies today
  only; per-piece remembering; `doorApplyLearnedTags` adds nothing whose pieces left the row.
- Browser `tests/browser/import_answers_r1.mjs` (1280 and 390 px, from the frozen publication): the import line, Take
  back, the Needs Review question.
- Re-pins expected (dated notes): gates that build `learned_nr` entries (`import_keeps_restrictions_gate`,
  `c1_daily_update_words_gate`, `needs_review_reaches_a0_gate`), and browser `c1_daily_update`.

## 5. Calls (ruled on the leans, Jason 2026-12-07: "Follow leans")
- **C1. Slices R1–R3 first, one PR.** They fix this failure and give Joan the way to clean up 405 herself.
- **C2. 405 now.** Joan makes the record change herself (untick Halal once confirmed with her, add the note). Until R1
  ships she unticks the Halal line the next import proposes.
- **Q1. Expire remembered answers when the row changes.** Lean: not now. R1 makes every remembered tag visible, and R3
  stops a tag from being remembered against words that don't mean it. Revisit if a second case appears.

## 6. Not changed
Routing, plating, the published files' shapes, EXPO and HUB. `learned_nr.json` is a kitchen file (not on Pages); its
entries gain `_at`, `by`, `_takenBack` and per-piece values, additive. An older DOOR reads `_tags` and the pieces as before,
and its whole-file send can still put back a taken-back answer until it reloads (the stale-tab reload, W3d). The next
`.N` computer to sync puts it right.
