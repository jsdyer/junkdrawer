# Junk Drawer

[Open Junk Drawer](https://coolcode.ca/junkdrawer/) to explore how Canadian households handled unwanted electronics. Select an illustrated item to compare survey estimates or play five rounds with national data. No installation or account is required.

<!-- coolcode:guide -->
In Canada in 2023, 37% of households with unwanted cellphones to dispose of still had them when interviewed. The corresponding figure for computers was 23%. Choose Depot or drop-off to see how the comparison changes. Each percentage uses households with that type to dispose of, and a household could report several actions.
<!-- /coolcode:guide -->

## Two ways to explore

- [Still had them](https://coolcode.ca/junkdrawer/#device=phones&action=kept&year=2023&place=1) opens the example above. Switch to Years for the national cellphone series from 44% in 2011 to 37% in 2023. Select a bar for its source record.
- [Depot or drop-off](https://coolcode.ca/junkdrawer/#device=phones&action=depot&year=2023&place=1) shows 33% for cellphones and 64% for computers. Look under Places and type Montreal to find Montréal. Share a selected result with Copy link. CSV exports only the rows currently shown in the comparison, including flags and missing rows.

Play draws five distinct item groups from published national estimates without a caution flag. Each answer starts at 100 game points. Guessing 30% for a 37% observation earns 93. The score measures the accuracy of guesses, never household behaviour. The reveal opens the same official evidence as the explorer.

## Source and coverage

Adapted from Statistics Canada, [Electronic waste, Table 38-10-0154-01](https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=3810015401), Households and the Environment Survey, released June 9, 2025. Source material is available under the [Statistics Canada Open Licence](https://www.statcan.gc.ca/en/reference/licence). This independent adaptation rounds no further and does not imply Statistics Canada endorsement.

This fixed edition was prepared December 24, 2026. The [archived English ZIP](web/data/38100154-eng-2025-06-09.zip) preserves the original CSV and metadata used in the app. A [publisher download](https://www150.statcan.gc.ca/n1/tbl/csv/38100154-eng.zip) may later change. There is no scheduled collector.

- The archive has 28,808 source rows across seven survey years, 56 geographies and 14 item groups. Coverage changes over time. Metropolitan areas may extend beyond city boundaries.
- The 7,102 numeric percentages include 2,912 marked E for use with caution. An F means the estimate was too unreliable to publish. A dash means the combination has no source row. Neither is treated as zero.
- The measure “Had some to dispose of” uses all households. Each action uses only households with that type to dispose of. See notes 2 to 17 in the metadata. Responses can overlap, including the combined repair or sale measure. The combined mercury-containing lights group includes fluorescent tubes and compact fluorescent lights.
- These are estimates of household shares. They cannot reveal device counts, storage locations, final recycling or whether a difference is statistically meaningful.

In 38100154.csv count the header as row 1. For Canada in 2023 the cellphone and computer estimates for “Still had” are on rows 21690 and 21650. The drop-off estimates are on rows 21684 and 21644. Use REF_DATE, GEO, Electronic waste and VECTOR to cross-check each VALUE and STATUS. COORDINATE identifies the geography and measure. The app renders one dot per percentage point. Its compact points array preserves place ID, survey year, device index, action index, percentage, flag, vector, coordinate and row number, in that order.

## Privacy

The page downloads the same static snapshot for everyone. Searches, game guesses and scores stay in tab memory. The share link carries the selected survey filters in the URL fragment. The shared CoolCode script counts visits separately. Opening a publisher link requests that site.

## Expand or customize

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
