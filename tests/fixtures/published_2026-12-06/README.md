# The frozen publication the browser scenario gates start from

Every root `.json` of `main` at `9f5537d` (2026-12-06), byte for byte: DOOR publication 89 (`rexdale-f4-2026-11-09`),
menu exported `2026-12-06T13:11:38.809Z`, resident list modified `2026-12-06T13:01:15.344Z`. The files are one coherent
publication (one flow receipt, one `builtFromMenu`); `tests/browser_published_fixture_gate.mjs` checks that with DOOR's
own validator and checks each file against the digest below.

Read it only through `tests/helpers/published.mjs` (`published(name)`, `publishedFiles()`). Never edit a file here by
hand. To move the gates to a newer publication, copy the root files into a new dated folder, write its digests here,
change `PUBLISHED_AS_OF` in the helper, run the browser gates, and re-pin any scenario whose starting meal changed.

Why (2026-12-07, `docs/DOOR_LIVE_MENU_TESTS_PLAN_2026-12-04.md` §7): staff menu and resident changes publish straight
to `main`, and the browser gates used to load those live files, so the next app PR after a publish went red with
nothing broken.

Privacy: `door_state.json`, `recent_log.json` and `learned_nr.json` here are resident files, as at the root. Pages never
serves `tests/` (`.github/workflows/pages.yml`). Whatever is done to the root resident files when the repository goes
private applies to this folder too.

| File | sha256 |
|---|---|
| `change_log.json` | `ad9f926435c150ae0e78891ce4dc40513979ec8aa0e4658265ea36f641333019` |
| `custom_tag_rules.json` | `4f53cda18c2baa0c0354bb5f9a3ecbe5ed12ab4d8e11ba873c2f11161202b945` |
| `door_flow_publication.json` | `2bd5410f42fa5557c43dc7280bab99ca5a5ccff435dae04a758465e75c8e15a9` |
| `door_state.json` | `ac1b6825b579a46f048d73009e7f43ada019d07f620aa68a2dae5ddd3b7c2bbb` |
| `learned_nr.json` | `9b97c52fd5aa502ef46154b9e934edd81d82a8be453cd4f10f6707b6ceb31e7e` |
| `meal_swaps.json` | `44136fa355b3678a1146ad16f7e8649e94fb4fc21fe77e8310c060f61caaff8a` |
| `meal_swaps_reverted.json` | `6c2c9eb24138d865d3df1a3299ab1063a337d79f011837f3a75dff934c417aa8` |
| `menu_current.json` | `75e2995ec1ad43de5a374e10bfc492889dd7416398ba3b51da73249d70316664` |
| `menu_overlay.json` | `d642d3d8153d4a80683e40bed405ab004b1cd80cf7ff9f6c7fdc34c53564ad7f` |
| `menu_reno.json` | `a65f6b21f1b71172177f5582cf747c54264bf776b12cb4971f5025bcdc03f0f2` |
| `menu_v31_allergen_confirmations.json` | `38648c02541e16ac4be3bb0583a5b1b7e793ed9fc40b8243b6a1c78765f997f9` |
| `recent_log.json` | `c78e67a0cc42c499b1106c8bf402954944275afc48c393b76f56e58da92bbc6f` |
| `registry_summary.json` | `00150b01a250babecbf71f2e032000227d946cf7d5e7ad5b1bae4a70de177425` |
| `rex_week_answers.json` | `f63d3686676988e49580828cba80ba4e0ec6c58da7aeb3215295fc481bb5ba40` |
| `routing_by_meal.json` | `42281affcc2b181d45c1bd9703ea1299c71cb6459496e142312fe99d9f763ccf` |
| `special_meals.json` | `44136fa355b3678a1146ad16f7e8649e94fb4fc21fe77e8310c060f61caaff8a` |
| `special_meals_removed.json` | `44136fa355b3678a1146ad16f7e8649e94fb4fc21fe77e8310c060f61caaff8a` |
