---
type: regression-test-run
date: 2026-11-22
status: complete
tags: [repostudio, regression, smoke-tests]
---

## Run outcome

Overall: **passed**. Automated success alone leaves desktop checks pending.

Specification: [[Projects/RepoStudio/docs/testing/regression-smoke|regression smoke suite]].

- Started (UTC): 2026-11-22T15:45:38.143Z
- Application base commit: 2ed7d7f0fd49623538af54c1687ab5b3ddd6c525; branch: (detached HEAD)
- Source/test fingerprint: `e1262bd5e6df45463da06fb55bc3bb7905ff0a8524535f9ccf7df62144360beb`
- Node: v26.1.0; platform: win32
- Fixture preflight: passed
- Vitest: passed; exit: 0; [log](private/vitest.log)
- Playwright: passed; exit: 0; [log](private/playwright.log)
- Validated: 2026-11-22T16:20:08.098Z

## Desktop observations

| ID | Case | Status | Actual result | Evidence |
| --- | --- | --- | --- | --- |
| D01 | Open editor | passed | The fixture opened with five slides, Clear idea 1 selected, and a live cover preview. | [artifact](<private/d01-recheck.json>) |
| D02 | Duplicate slide | passed | Duplicating the cover selected the new body slide at position 2, kept the original headline and body, and retained cover and CTA at the ends of the six-slide deck. | [artifact](<private/d02-after.json>) |
| D03 | Move slide | passed | Move right selected the duplicate at position 3 of 6 with Clear idea 1 and its original supporting sentence. | [artifact](<private/d03-after.json>) |
| D04 | Delete slide | passed | Deleting the duplicate restored five slides and selected the following slide, Clear idea 3. | [artifact](<private/d04-after.json>) |
| D05 | Insert slide | passed | Adding a slide selected the editable New takeaway body slide in a six-slide deck with cover and CTA at the ends. | [artifact](<private/d05-after.json>) |
| D06 | Slide limit | passed | The maximum-slide-count fixture had 12 slides and disabled Add Slide and Duplicate slide. | [artifact](<private/d06-loaded.json>) |
| D07 | Required image guard | passed | Export PDF showed Add an image to hero right before exporting. | [artifact](<private/d07-after.json>) |
| D08 | Long-copy guard | passed | Export PDF showed Shorten the heading to 42 characters for the long-headings fixture. | [artifact](<private/d08-after.json>) |
| D09 | Image crop controls | passed | Horizontal focus 1 and zoom 1.5 were still set after visiting slide 2 and returning to the Chinese cover. The preview retained its Chinese content and synthetic image. | [artifact](<private/d09-after.json>) |
| D10 | Chinese PDF export | passed | Downloaded a nine-page Chinese PDF. Each page measured 810 × 1012.5 points. Reviewed all nine rendered pages for visible glyphs, images and layout. | [artifact](<private/d10-after.json>), [artifact](<private/d10-chinese.pdf>), [artifact](<private/d10-pages.png>) |
| D11 | Native image upload | passed | The native picker submitted carousel-proof.png with the Windows path and an app-and-window-targeted Return. The saved-image selector showed the file and crop controls remained available. | [artifact](<private/d11-final-native-picker.json>), [artifact](<private/d11-final-native-read.json>), [artifact](<private/d11-upload.png>) |
| D12 | Font persistence | passed | The temporary QA brand retained Lora headings and Inter body after reload. The preview visibly distinguished the fonts. The temporary brand was then deleted. | [artifact](<private/d12-after-reload.json>), [artifact](<private/d12-fonts.png>), [artifact](<private/d12-cleanup-end.json>) |
| D13 | Reference approval | passed | The native upload produced a reference review with a locally extracted palette and default typography and layout suggestions. Creation stayed disabled until confirmation saved the style. | [artifact](<private/d13-reference-review.json>), [artifact](<private/d13-review-final.json>), [artifact](<private/d13-confirmed.json>) |
| D14 | Brief creation | passed | The factual project-brief demo showed Created demo carousels and both Instagram Carousel and LinkedIn Carousel tabs. | [artifact](<private/d14-created-final.json>) |
| D15 | Complete PNG export | passed | Downloaded and reviewed five 1080 × 1350 PNGs. Clear idea 1 through Clear idea 5 and the progress markers appeared in order. | [artifact](<private/d15-permission-saved.json>), [artifact](<private/d15-autodownload-complete.json>), [artifact](<private/d15-contact-sheet.png>), [artifact](<private/d15-slide-01.png>), [artifact](<private/d15-slide-02.png>), [artifact](<private/d15-slide-03.png>), [artifact](<private/d15-slide-04.png>), [artifact](<private/d15-slide-05.png>) |
| D16 | OpenRouter settings | passed | A synthetic saved connection survived reload with an empty password field. Both changed model IDs survived reload with the key field blank. Removing the connection restored demo mode. No test request went to OpenRouter. | [artifact](<private/d16-key-persisted.json>), [artifact](<private/d16-models-persisted.json>), [artifact](<private/d16-removed.json>) |

## Run notes

- [object Object]

Raw logs, screenshots, native traces, browser traces and exports belong in this run's gitignored `private/` directory. Record each desktop row in `results.json`, then run `npm run test:smoke:check -- docs/testing/runs/2026-11-22T15-45-38-143Z-2ed7d7f-77a4b8` to validate and refresh this report. Historical passes do not fill pending rows.
