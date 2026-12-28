# Quality — Comet Kit

10 = a stranger finds no fault, and the proof exists. 8 = good, with small faults named.
6 = works but looks unfinished. 4 or less = broken or clearly wrong. No proof, no 10.

Proof is a picture in `build/shots/`, a test that ran, or a number from a command.
Score only the rows that fit what you built. A row that does not apply is marked "none".

## Rows

| Row | A 10 looks like | Proof |
|---|---|---|
| Works | The command runs and its own checks pass on a clean copy | test output, exit 0 |
| Same answers | Python and JavaScript give the same pixels and the same verdict | `tests/same_answers.test.mjs` |
| One recipe, one file | The GIF replays: frames, size, speed, loop; same recipe, same bytes | `tests/gif.test.mjs` |
| Size and speed | A 480 x 480 turning GIF stays under 3 MB and is drawn on the device | the test's byte count |
| Looks right | Seen at 390 and 1280 px wide, no sideways scroll, text readable | a screenshot or `tests/web_pages_check.cjs` |
| Honest | Nothing said to work that was not run; what was not checked is named | the report's last lines |
| Our own | Our names, our art, our code; no copied asset | `art/ORIGIN.md` |

## How to score a job

1. Run the proof for each row that fits. A row with no proof is 8 at most.
2. Look at the result yourself: a passed test does not prove it looks good.
3. Fix the most visible fault, look again, and stop after two rounds that change nothing.
4. Write the score and the proof in the pull request's last lines.

## What we learned

- A test that only matches source text proves nothing: call the function and check the answer.
- Tests that list counts (gallery cards, template count) lock those numbers: change a list
  and the browser check goes red. Name the change with the new count, or leave the list alone.
- A saved test that opens a page at a path the server does not serve fails as a 404, not as a
  bug in the page. Check where the built pages really live before editing the test.
- A GIF that shares one palette slot with "see through" turns real black pixels invisible, and
  a frame that keeps the one before leaves trails: give see-through its own colour, clear each frame.
