You have two local scripts. Run them with the Bash tool, passing input on stdin with a quoted heredoc. Nothing else can be run.

1. `node calc.mjs` : one calculation per line. Arithmetic (`12/1530*100`, `3*48.50+12`), `weekday 2026-04-16`, `days 2026-04-06 2026-04-16`, `hours 2026-04-16T18:00 2026-04-19T08:00`, `add 2026-01-31 14d` (also `2w`, `1m`, `5wd` working days), `clock 23:40 394` (adds minutes).
2. `node check.mjs` : your draft, then a line `---FACTS---`, then `limit 300` (word limit, if any), lines `+ phrase` that must appear in the draft and lines `- phrase` that must not. It reports the word count per block and every mismatch.

Your final message is the deliverable only.
