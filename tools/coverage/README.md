# Authored app coverage
With Node 24, run `npm ci --prefix tools/coverage --ignore-scripts --no-audit --no-fund`,
then `npm run coverage`. The reporter instruments the exact six authored
TypeScript runtime modules plus the local preview server. It also runs the
original two test files. It checks matching Istanbul maps before merging
reports and does not enforce thresholds.

The audio and overlay tests use controlled timing, DOM and Web Audio doubles.
They check actual PCM synthesis, input, chart completion and saved scores,
not a real browser, audio device, or rendering. The preview tests use a real
loopback server and temporary static fixtures. The separate existing CI still
builds the app using its locked dependencies. The coverage reporter does not
measure that generated bundle.
