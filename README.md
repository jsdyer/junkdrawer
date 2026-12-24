# Junk Drawer

[Open Junk Drawer](https://coolcode.ca/junkdrawer/) to explore how Canadian households handled unwanted electronics. Pick between two illustrated items, open the drawer to explore individual results or play a five-round guessing game. No installation or account is required.

<!-- coolcode:guide -->
Which had the higher drop-off rate in Canada in 2023? Pick TVs or cellphones to reveal 67% versus 33%, a gap of 34 percentage points. Each share uses households with that type to dispose of. Tap a result to see its survey record or compare both items over time.
<!-- /coolcode:guide -->

## Play and explore

- [Head to head](https://coolcode.ca/junkdrawer/#device=phones&action=depot&year=2023&place=1&vs=tv) starts with a single choice. Copy challenge shares an unanswered question. Each correct pick adds one point. New pair rotates through national comparisons. Questions require two distinct unflagged estimates at least 10 percentage points apart and exclude the combined lights category. The gap is the absolute difference between published percentages. Its size alone cannot tell us whether the difference is statistically significant.
- [Compare two items](https://coolcode.ca/junkdrawer/#device=phones&action=depot&year=2023&place=1&vs=tv&view=compare) shows the result directly. Change either item, year, place or action. Tap a pair of bars in Years or Actions to compare that row above. Copy comparison shares the selected row and chart. Pair CSV downloads both series, including missing data. If a percentage is missing, the app looks for an unflagged comparison of the same two items nearby in the table.
- [Still had them](https://coolcode.ca/junkdrawer/#device=phones&action=kept&year=2023&place=1) opens the drawer. In Canada in 2023, 37% of households with unwanted cellphones to dispose of still had them when interviewed. The corresponding figure for computers was 23%. Switch to Years for the national cellphone series from 44% in 2011 to 37% in 2023. Select a bar for its source record.
- [Depot or drop-off](https://coolcode.ca/junkdrawer/#device=phones&action=depot&year=2023&place=1) shows 33% for cellphones and 64% for computers. Look under Places and type Montreal to find Montréal. Share a selected result with Copy link. CSV exports only the rows currently shown in the comparison, including flags and missing rows.

Guess % draws five distinct item groups from published national estimates without a caution flag. Each answer starts at 100 game points. Guessing 30% for a 37% observation earns 93. The score measures the accuracy of guesses, never household behaviour. The reveal opens the same official evidence as the explorer.

## Source and coverage

Adapted from Statistics Canada, [Electronic waste, Table 38-10-0154-01](https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=3810015401), Households and the Environment Survey, released June 9, 2025. Source material is available under the [Statistics Canada Open Licence](https://www.statcan.gc.ca/en/reference/licence). This independent adaptation rounds no further and does not imply Statistics Canada endorsement.

This fixed edition was prepared December 24, 2026. The [archived English ZIP](web/data/38100154-eng-2025-06-09.zip) preserves the original CSV and metadata used in the app. A [publisher download](https://www150.statcan.gc.ca/n1/tbl/csv/38100154-eng.zip) may later change. There is no scheduled collector.

- The archive has 28,808 source rows across seven survey years, 56 geographies and 14 item groups. Coverage changes over time. Metropolitan areas may extend beyond city boundaries.
- The 7,102 numeric percentages include 2,912 marked E for use with caution. An F means the estimate was too unreliable to publish. A dash means the combination has no source row. Neither is treated as zero.
- The measure “Had some to dispose of” uses all households. Each action uses only households with that type to dispose of. See notes 2 to 17 in the metadata. Responses can overlap, including the combined repair or sale measure. The combined mercury-containing lights group includes fluorescent tubes and compact fluorescent lights.
- These are estimates of household shares. They cannot reveal device counts, storage locations, final recycling or whether a difference is statistically meaningful.

In 38100154.csv count the header as row 1. For Canada in 2023 the cellphone and computer estimates for “Still had” are on rows 21690 and 21650. The drop-off estimates are on rows 21684 and 21644. The TV drop-off estimate is on row 21664. Use REF_DATE, GEO, Electronic waste and VECTOR to cross-check each VALUE and STATUS. COORDINATE identifies the geography and measure. The app renders one dot per percentage point. Its compact points array preserves place ID, survey year, device index, action index, percentage, flag, vector, coordinate and row number, in that order.

## Privacy

The page downloads the same static snapshot for everyone. Searches, game guesses and scores stay in tab memory. The share link carries the selected survey filters, items and view in the URL fragment. Guesses and scores stay private. The shared CoolCode script counts visits separately. Opening a publisher link requests that site.

## Expand or customize

For Head to head, edit [web/pairs.json](web/pairs.json). The first entry sets the opening pair and the geography for random rounds. Keep place 1 for Canada. Add an action ID and its question to questions to include that action in the deck. Set minimumGap in whole percentage points. Check the opening pair qualifies before publishing. The comparison selectors always use the full survey.

1. Change the default device, action, place or year and round count in [scripts/edition.json](scripts/edition.json). Device entries give the slug, short title, exact survey noun, denominator note and search aliases. Action entries give the slug, title, verbatim survey label pattern and sentence ending. New places and years are derived from the records. Give any new device a matching SVG symbol in web/devices.svg and verify the survey denominator.
2. To reproduce the current edition offline, run the import command below. For a new edition, download the publisher ZIP into web/data using a new dated filename. Keep earlier archives. Review the CSV and metadata, verify counts by year, compare additions and omissions, and check the SHA-256 digest with sha256sum. Update published, counts and sha256 in the config only after that review. Import the new path, update links, dates, examples and evidence tests together. Unrecognized labels, changed units, duplicate values, unexpected coverage and a wrong digest stop the import before replacement.
3. Run the checks below. Review phone and desktop screenshots in browser-checks and test a shared link in the local preview. Playwright is a test-only dependency. The build uses Python’s standard library.
4. Commit the reviewed source, configuration, tests, archive and generated web/data/households.json. Push to main. The Pages workflow runs the checks and publishes dist. Verify the public rows and follow the [CoolCode lifecycle](https://github.com/jsdyer/jsdyer.github.io/blob/main/docs/tool-lifecycle.md) for the catalogue, source review, guide, sitemap and visitor registry. Keep the final navigation pass after all generated pages so shared navigation and privacy exceptions remain intact.

```sh
python3 scripts/import_table.py web/data/38100154-eng-2025-06-09.zip
node --test tests/*.test.mjs
python3 -m unittest discover -s tests -v
python3 scripts/build.py
python3 -m pip install -r tests/browser-requirements.txt
python3 -m playwright install chromium
python3 tests/browser_smoke.py
python3 -m http.server 8000 --directory dist
```
