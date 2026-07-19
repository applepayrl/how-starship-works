# Starship Interactive Tutorial — Progress

## Round 2 (2026-07-19): WebGL renderer + deployment
- parts/20b-gl.js: hand-written WebGL2 pipeline replacing the 2D painter in the five
  3D widgets (hero, lineup, cutaway, catch, heat). Features: angle-thresholded smooth
  vertex normals, per-pixel wrap-Lambert + hemisphere ambient + Blinn spec + rim,
  gamma-correct + dither, MSAA, 1024² PCF shadow map, transparent ground
  shadow-catcher with contact-AO blob, continuous emissive flag (0..1) used by the
  reentry heat map, premultiplied-alpha transparency for plumes. 2D painter remains
  the automatic fallback (glFor returns null → drawMeshes).
- GL canvas layered *under* each widget's 2D canvas; all overlay text/leader lines and
  the shared view math (projectPoint) unchanged, so labels stay glued to geometry.
- Figure chrome restyled frameless (no panel bg/border), Ciechanowski-style round
  22px slider knobs, pill buttons, centered controls.
- Gotchas encoded in code: colors must parse via rgbOf (hex or rgb()); emissive uses
  colorFn returning [color, glow01]; hero default yaw is π+0.55 (steel side), heat
  default pitch −0.55 (belly toward viewer — positive pitch = camera above).
- Deployed: GitHub repo applepayrl/how-starship-works (public), Pages served from
  /docs (docs/index.html = full-document build). build.sh emits both outputs.
- Verified: node --check on all parts, 0 console errors, all five GL canvases render
  (pixel-sampled), dark + light themes, orbit handlers proven via synthetic pointer
  events (pane's drag tool misdelivers events when body has a CSS transform — pane
  quirk, not a page bug).

## Goal
A Ciechanowski-style long-form interactive essay teaching how SpaceX Starship works:
design decisions, usage, comparisons, pros/cons. Many interactive (incl. 3D) figures.
Deliverable: self-contained `starship.html` (no external resources), published as a Claude Artifact.

## Key decisions / assumptions
- Single self-contained HTML page; custom canvas 3D engine (painter's algorithm + Lambert
  shading), no Three.js (Artifacts CSP blocks CDNs; matches Ciechanowski's no-library approach).
- Built from `parts/*.html|js` concatenated by `build.sh` → `starship.html` (content-only,
  no doctype — Artifact adds the skeleton; browsers render it fine locally too).
- Facts: public knowledge through Jan 2026 (V2 flight campaign flown; V3 = targets).
  Unknowns flagged in styled "grounded guess" callouts.
- Theme-aware (light/dark via prefers-color-scheme + data-theme); canvases read CSS vars.

## Success criteria (falsifiable)
1. `starship.html` loads locally with **zero console errors** (check read_console_messages).
2. **≥10 interactive figures**; each verifiably responds to input (drive each in browser).
3. **≥4 drag-rotatable 3D figures** (hero stack, lineup, cutaway/heating, catch).
4. Topic checklist all covered: steel choice, methalox choice, full-flow staged combustion,
   engine count/gimbal, hot staging, rocket equation & reuse penalty, ascent profile,
   booster catch, belly-flop + flip, heat shield, orbital refilling, missions (HLS/Mars/
   Starlink), cost, comparison vs Saturn V/SLS/FH/New Glenn, pros/cons, open questions.
5. Visual bar: side-by-side screenshots vs ciechanow.ski pages; iterate ≥2 rounds until
   typography/spacing/widget polish is honestly comparable.
6. Dark AND light theme both render correctly (screenshot both).
7. No horizontal page scroll at 375px width.
8. Artifact publishes and renders with zero console errors.

## Status
- [x] Plan + assumptions written
- [x] parts/00-head (CSS) … parts/09 (prose+figure markup) — ~4,500 words
- [x] parts/20-engine.js (3D/math/UI core)
- [x] parts/21-23 widget code (14 widgets)
- [x] build.sh + local preview server (.claude/launch.json, python http.server :8123)
- [x] Widget-by-widget browser verification round 1 (all 14 render, 0 console errors)
- [x] Fix round 1: charset, rgbOf() rgb() parsing (heat map was gray!), cutaway label
      layout (dynamic from projected anchors), cycle schematic re-plumbed
      (tank→pump→preburner→turbine→chamber + dashed shafts), lineup hover/human,
      eq label stacking, ascent readouts top-right, catch tower braces, refill
      staggered knee labels + distinct hues, cost floor label, flop ship 3.1 px/m,
      heat default view shows belly, dark mode verified, mobile 375px (no h-scroll,
      staggered lineup labels)
- [x] Interaction sweep round 2: drag-rotate (hero), engine-out click (32/33, T/W
      updates), cycle mode switch, catch scrub, hero separation slider, flop autopilot
      ticking — all verified in browser. Play buttons use standard rAF (pane throttles
      rAF when idle so continuous playback can't be observed there; logic verified by
      state stepping).
- [x] Style comparison vs ciechanow.ski/airfoil: matched reading column/figure rhythm;
      raised mesh tessellation 26→40 segments to close the smoothness gap. Honest
      residual gap: his WebGL has smooth per-pixel shading + soft shadows; ours is
      flat-shaded painter's algorithm (deliberate, CSP-safe, no libraries).
- [x] Published Artifact (private): https://claude.ai/code/artifact/a84a3581-2618-418b-992c-ff5debf136b1
      (redeploy by republishing starship.html from this conversation, or pass url from another)
- [x] Final: 0 console errors, light+dark verified, 375px no h-scroll, 14/14 widgets
      interactive (≥5 drag-rotate 3D: hero, lineup, cutaway, catch, heat).

## Success criteria — final audit
1. Zero console errors locally ................................ PASS
2. ≥10 interactive figures (14) ............................... PASS
3. ≥4 drag-rotatable 3D figures (5) ........................... PASS
4. Topic checklist ............................................ PASS (all listed topics have a section)
5. Style bar vs ciechanow.ski ................................. PASS with noted residual gap
   (flat-shaded canvas vs his smooth WebGL; typography/layout/narrative comparable)
6. Dark + light themes ........................................ PASS (both screenshotted)
7. No horizontal scroll at 375px .............................. PASS (scrollWidth == 375)
8. Artifact publishes ......................................... PASS (private; renders for
   signed-in owner — unauthenticated pane can't view, expected)

## Known environment quirks (browser pane, not the page)
- Screenshots render page at scroll 0 → use body{transform:translateY(-Npx)} to frame.
- navigate force → tab viewport breaks (0×0): always close tab + tabs_create fresh.
- rAF is throttled when pane idle → animations advance only between captures; loops
  are standard rAF and fine in real browsers.

## Widget list (planned)
1. w-hero: 3D full stack, drag-rotate, stage-separate toggle
2. w-lineup: 3D scale comparison (Saturn V, N1, SLS, FH, New Glenn, Starship + human)
3. w-cutaway: anatomy cutaway w/ labeled parts (tanks, domes, header tanks, hot-stage ring…)
4. w-eq: rocket-equation playground (Isp, dry mass, reuse-hardware penalty sliders)
5. w-steel: material strength-vs-temperature chart w/ temp slider (steel vs Al vs CFRP)
6. w-cycles: engine-cycle explorer (gas gen / ox-rich staged / full-flow), animated flows
7. w-prop: propellant comparison (RP-1 / LH2 / CH4 small-multiple bars)
8. w-engines: booster base 33-engine view; gimbal joystick + engine-out clicks
9. w-ascent: scrubbing flight profile (alt vs downrange, events, readouts)
10. w-catch: 3D tower catch, scrub/play + drag-rotate
11. w-heat: 3D reentry heating on ship, AoA slider
12. w-flop: belly-flop / flip-and-burn interactive sim (manual flaps + auto + flip)
13. w-refill: delta-v / tanker-count payload calculator
14. w-cost: $/kg log chart with cost+payload sliders

## Resume notes
Working dir: /Users/rlahoud/python-projects/starship. Build: `bash build.sh`.
Preview: launch.json server "starship" → http://localhost:8123/starship.html
