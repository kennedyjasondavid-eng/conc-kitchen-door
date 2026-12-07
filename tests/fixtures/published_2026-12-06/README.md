# The frozen publication the browser scenario gates start from

Written by `node scripts/freeze_published.mjs 9f5537d 2026-12-06` from `main` at `9f5537d`: DOOR publication
89 (`rexdale-f4-2026-11-09`),
menu exported `2026-12-06T13:11:38.809Z`. Every root `.json`, the menu, overlay, routing, summary and dated files byte for byte,
so they stay one publication (`tests/browser_published_fixture_gate.mjs` checks it with DOOR's own validator).

The repository is public, so the resident files are reduced (see the script): `door_state.json` names rooms R001 to
R163 and keeps no note, documentation words or history;
`recent_log.json` and `learned_nr.json` are empty. Pages never serves `tests/` (`.github/workflows/pages.yml`).

Read it only through `tests/helpers/published.mjs` (`published(name)`, `publishedFiles()`). Never edit a file here by
hand: the gate checks each against the digest below (a hand edit made together with this table would pass it, so
rewrite the folder only with the script). To move to a newer publication, run the script with a new date, change
`PUBLISHED_AS_OF` in the helper, run the browser gates and re-pin any scenario whose starting meal changed.

| File | sha256 |
|---|---|
| `change_log.json` | `ad9f926435c150ae0e78891ce4dc40513979ec8aa0e4658265ea36f641333019` |
| `custom_tag_rules.json` | `4f53cda18c2baa0c0354bb5f9a3ecbe5ed12ab4d8e11ba873c2f11161202b945` |
| `door_flow_publication.json` | `2bd5410f42fa5557c43dc7280bab99ca5a5ccff435dae04a758465e75c8e15a9` |
| `door_state.json` | `c96c1c50a24d5e71a59e6a60833a85b7eb5f23227a54b2123d74c53fb7a0d0d0` |
| `learned_nr.json` | `ca3d163bab055381827226140568f3bef7eaac187cebd76878e0b63e9e442356` |
| `meal_swaps.json` | `44136fa355b3678a1146ad16f7e8649e94fb4fc21fe77e8310c060f61caaff8a` |
| `meal_swaps_reverted.json` | `6c2c9eb24138d865d3df1a3299ab1063a337d79f011837f3a75dff934c417aa8` |
| `menu_current.json` | `75e2995ec1ad43de5a374e10bfc492889dd7416398ba3b51da73249d70316664` |
| `menu_overlay.json` | `d642d3d8153d4a80683e40bed405ab004b1cd80cf7ff9f6c7fdc34c53564ad7f` |
| `menu_reno.json` | `a65f6b21f1b71172177f5582cf747c54264bf776b12cb4971f5025bcdc03f0f2` |
| `menu_v31_allergen_confirmations.json` | `38648c02541e16ac4be3bb0583a5b1b7e793ed9fc40b8243b6a1c78765f997f9` |
| `recent_log.json` | `37517e5f3dc66819f61f5a7bb8ace1921282415f10551d2defa5c3eb0985b570` |
| `registry_summary.json` | `00150b01a250babecbf71f2e032000227d946cf7d5e7ad5b1bae4a70de177425` |
| `rex_week_answers.json` | `f63d3686676988e49580828cba80ba4e0ec6c58da7aeb3215295fc481bb5ba40` |
| `routing_by_meal.json` | `42281affcc2b181d45c1bd9703ea1299c71cb6459496e142312fe99d9f763ccf` |
| `special_meals.json` | `44136fa355b3678a1146ad16f7e8649e94fb4fc21fe77e8310c060f61caaff8a` |
| `special_meals_removed.json` | `44136fa355b3678a1146ad16f7e8649e94fb4fc21fe77e8310c060f61caaff8a` |
