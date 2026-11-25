---
type: regression-test-run
date: 2026-11-25
status: active
tags: [repostudio, regression, smoke-tests]
---

## Run outcome

Overall: **failed**. Automated success alone leaves desktop checks pending.

Specification: [[Projects/RepoStudio/docs/testing/regression-smoke|regression smoke suite]].

- Started (UTC): 2026-11-25T05:30:10.977Z
- Application base commit: 3c395ea87d669d92729fa13e8cc60af3a4b0ed2f; branch: 
- Source/test fingerprint: `3cb74d82f3ba607f94b21cf497d6a475254ba1aa9cc8a3de695a7a2ab1b9420f`
- Node: v22.23.2; platform: win32
- Fixture preflight: passed
- Vitest: passed; exit: 0; [log](private/vitest.log)
- Playwright: failed; exit: 1; [log](private/playwright.log)
- Validated: pending

## Desktop observations

| ID | Case | Status | Actual result | Evidence |
| --- | --- | --- | --- | --- |
| D01 | Open editor | not_run |  |  |
| D02 | Duplicate slide | not_run |  |  |
| D03 | Move slide | not_run |  |  |
| D04 | Delete slide | not_run |  |  |
| D05 | Insert slide | not_run |  |  |
| D06 | Slide limit | not_run |  |  |
| D07 | Required image guard | not_run |  |  |
| D08 | Long-copy guard | not_run |  |  |
| D09 | Image crop controls | not_run |  |  |
| D10 | Chinese PDF export | not_run |  |  |
| D11 | Native image upload | not_run |  |  |
| D12 | Font persistence | not_run |  |  |
| D13 | Reference approval | not_run |  |  |
| D14 | Brief creation | not_run |  |  |
| D15 | Complete PNG export | not_run |  |  |
| D16 | OpenRouter settings | not_run |  |  |

## Run notes

Record tool limits, environment, visual review and test-data cleanup in results.json notes.

Raw logs, screenshots, native traces, browser traces and exports belong in this run's gitignored `private/` directory. Record each desktop row in `results.json`, then run `npm run test:smoke:check -- docs/testing/runs/2026-11-25T05-30-10-977Z-3c395ea-da52d7` to validate and refresh this report. Historical passes do not fill pending rows.
