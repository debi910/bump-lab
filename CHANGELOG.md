# Changelog

All work was done during the hackathon. Times are IST.

## 25 December 2026
- Ride model with its own checks, and the evaluation plan with pass marks, committed before any results.
- Evaluation run: crossing-speed test passed, jolt test failed. Both are in `eval/results.json`.

## 26 December 2026
- Road-code check (IRC 99-2018) and speed prediction, with tests that hold the app to the evaluation's numbers.
- Fixed a naming clash that hid each hump's size in `eval/results.json`. No scores changed.
- Playable 3D street in PlayCanvas: draggable bump, three vehicles, live jolt trace, side-by-side comparison, "Not sure" state, evidence panel and share links.
- Merged the street into fewer draw calls (405 down to 208 per frame) and stopped background tabs from lowering the picture quality.
