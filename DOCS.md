# Code & Geometry Documentation (`DOCS.md`)

Complete technical reference for **Wheel Disc Planner (`discsmith`)**.

---

## 1. Repository Layout

| File | Purpose |
|---|---|
| [`index.html`](index.html) | Self-contained single-file web application (HTML + CSS + `<script id="discsmith-math">` + `<script id="discsmith-app">`). |
| [`tests/math.test.mjs`](tests/math.test.mjs) | Zero-dependency Node (`node --test`) verification suite that extracts and executes `<script id="discsmith-math">` directly from `index.html`. |
| [`DECISIONS.md`](DECISIONS.md) | Architectural and engineering decision record (ADRs). |
| [`DOCS.md`](DOCS.md) | This code and geometry documentation. |
| [`README.md`](README.md) | User overview, quick start, test command, references, and GitHub Pages instructions. |
| [`LICENSE`](LICENSE) | GNU General Public License v3.0. |

---

## 2. Coordinate Systems & Units

- **Units**: All linear dimensions are in **millimeters (`mm`)**, all angles in **degrees (`deg`)** (internal trigonometric helpers suffix radians with `Rad`), and PDF points use exact `MM_TO_PT = 72 / 25.4`.
- **3D Wheel Frame**:
  - Origin `(0, 0, 0)`: Hub axle center at the midpoint between Left and Right locknuts (`±OLD/2`).
  - `z < 0`: **Left / Non-Drive Side (NDS)** (disc brake rotor & caliper side).
  - `z > 0`: **Right / Drive Side (DS)** (rear cassette & derailleur side).
  - `X = ρ * sin(θ)`, `Y = ρ * cos(θ)` where `θ = 0°` is 12 o'clock and increases clockwise when viewed from the Right (`+z`) side.
- **2D Flat Pattern Frame (OUTSIDE FACE UP)**:
  - Virtual cone apex at `(0, 0)`.
  - Removed wedge is centered along `+X` (`0°`), spanning `[-wedgeDeg/2, +wedgeDeg/2]`.
  - Retained cover sector spans `[+wedgeDeg/2, 360° - wedgeDeg/2]`.
  - Right cover local angle `Δθ_R = (θ - seamAngle) mod 360°`; Left cover local angle `Δθ_L = (seamAngle - θ) mod 360°`.

---

## 3. `<script id="discsmith-math">` API Reference

All pure engineering functions are attached to `window.DiscSmithMath` (or `globalThis.DiscSmithMath` in Node). None access the DOM.

### 3.1 State Factories & Constants
- `PUBLISHED_REFERENCES` — Array of cited wheel geometry & cover design references.
- `RIM_DEPTH_PRESETS` — Opt-in ISO 5775 rim depth reference presets (`25, 30, 40, 50, 60, 80 mm` across `622/584/559` BSD).
- `HUB_OLD_PRESETS` — Opt-in hub OLD reference presets (`100, 110, 130, 135, 142, 148 mm`).
- `createBlankWheel(wheelKey)` — Returns a clean `'front'` or `'rear'` wheel config with every numeric bike dimension initialized to `null`.
- `createBlankProject()` — Returns a `discsmith-project-v1` project object (`sheet: 1219 × 2438 × 1 mm Polypropylene`, blank wheels).
- `estimateCogDiameterFromTeeth(teeth)` — Opt-in helper estimating tip-to-tip cassette cog diameter from `12.7 mm` chain pitch.

### 3.2 Conical Frustum & Flat-Pattern Mapping
- `computeConeFrustum(R, r, h, sheetThickness?, label?)`
  - Computes slant `L = sqrt((R - r)^2 + h^2)`, flat outer radius `P = L * R / (R - r)`, flat inner radius `p = P - L`, `wedgeDeg = 360 * (1 - R / P)`, outer/inner chord & arc gaps, exact flat & frustum areas (`pi * (R + r) * L`), neutral-axis note, and substituted `formulas[]`.
  - Handles flat limit `h = 0` (`P = R`, `p = r`, `wedgeDeg = 0`) cleanly; rejects `R <= r` or `h < 0`.
- `mapWheelPointToFlat(cone, wheelRadiusX, universalWheelAngleDeg, seamAngleDeg, side)`
  - Maps a 3D wheel point `(x, θ)` onto the `'left'` or `'right'` outside-up flat pattern via `flatAngle = localWheelAngle * (R / P)` and `flatRadius = P - (R - x) * L / (R - r)`.
- `mapFlatPointTo3D(cone, flatRadius, flatAngleDeg, zR, dzSigned, seamAngleDeg, side)`
  - Exact geometric inverse recovering universal 3D `(x, y, z, rho, wheelAngleDeg)` for verification and round-trip testing.

### 3.3 Hub, Rim & Cone Height Derivation
- `deriveHubAndRimGeometry(wheel, sheetThickness)`
  - Computes `CTF_L`, `CTF_R` directly or from Locknut-to-Flange (`OLD/2 - LTF`).
  - Computes `R = innerRimDiameter / 2 + rimOverlap` (validating rim depth and rim brake track clearance).
  - Computes per-side axial positions `z_R,L = W_rim/2 - rimLateralOffset`, `z_R,R = W_rim/2 + rimLateralOffset`, `z_r,s = CTF_s + standoff_s`, and `h_s = |z_r,s - z_R,s|` (supporting optional per-side direct `R, h` override).

### 3.4 3D Spoke Truss & Clearance Engine
- `buildSpokeModel3D(wheel, derived)`
  - Models all `N` spokes (`N/2` per side) using flange-to-rim angle `alpha = 720 * crosses / spokes`.
  - Alternates leading/trailing spokes and heads-in/heads-out axial flange exits (`±(flangeThickness/2 + spokeDiameter/2)`).
  - Cross-checks 3D Euclidean length against Damon Rinard's Law of Cosines spoke length formula.
- `buildSpokePreview3D(wheel, derived)`
  - Strictly visual live-preview helper (never affects `exportGate` or clearance tables). Renders 3D spokes immediately once `spokes.count >= 2` (including partial per-side crosses or odd counts), tracking every temporary visual stand-in in `previewOnlyFields[]`.
- `solveSpokeAtRadius(spoke, targetR)`
  - Analytically solves the quadratic `|A + u(B - A)|_xy = targetR` for `u ∈ [0, 1]`, returning exact crossing angle `wheelAngleDeg` at `targetR`.
- `segmentToSegmentDistance3D(P1, P2, Q1, Q2)`
  - Exact analytical minimum 3D Euclidean distance between two line segments.
- `computeSpokeClearances(spokeModel, coneLeft, coneRight, derived, spokeDiameter)`
  - Uses coarse sampling + golden-section minimization over each spoke's radial overlap `[r, R]` to find the exact minimum normal clearance (minus `spokeDiameter / 2`) and 3D closest point.

### 3.5 Clearances, Chicago Screws, Seam & Sensitivity
- `solveChicagoScrews(wheel, derived, coneLeft, coneRight, spokeModel, sheetThickness)`
  - Evaluates linear grip `grip(x) = z_inner,L(x) + z_inner,R(x) + 2*t = G0 - slope * x`.
  - Solves `x(B) = (G0 - B) / slope` for every available barrel length `B` and validates inner-hole and rim-cavity clearance bounds.
  - Runs a regular `K`-gon balance sweep (`0.25°` increments) checking 3D barrel-to-spoke distance, valve clearance, and seam clearance; falls back to minimal per-screw angular window adjustment with static imbalance reporting if obstructed.
- `computeSeamAndStrip(cone, seamCfg, sideLabel)`
  - Places paired butt-seam holes on both flat edges (`edgeAHoles`, `edgeBHoles`) and builds a matched **conformal curved annular** or **straight rectangular** backing strip (`strip`).
- `computeValveAndAttachmentHoles(wheel, coneLeft, coneRight, spokeModel)`
  - Maps valve cutout (and opposite-side alignment crosshair) plus spoke-aligned flanking-pair or on-spoke attachment holes onto flat patterns.
- `evaluateComponentClearances(wheel, derived, coneLeft, coneRight, sheetThickness)`
  - Verifies axial/radial envelopes for brake rotor, brake caliper, rear cassette, and derailleur low-gear margin.
- `evaluateWheel(wheel, sheetThickness, skipSensitivity?)`
  - Master wheel evaluation returning `{ derived, cones, spokeModel, spokeClearances, componentClearances, chicagoScrews, valveAndAttachment, seams, missingInputs, collisions, warnings, formulas, exportGate, sensitivity }`.
- `computeSensitivity1mm(wheel, sheetThickness, baselineEval?)`
  - Computes exact `+1 mm` and `-1 mm` finite-difference impacts across 12 measured parameters on `L`, `P`, `wedgeDeg`, `outerChordGap`, min spoke clearance, and Chicago screw radius `x`.

### 3.6 Sheet Layout & Auto-Nesting
- `getItemPolygon(item, arcSegments?)` — Converts `'disc'`, `'circle'`, `'strip'`, `'cutout-circle'`, and `'cutout-rect'` into closed 2D polygons.
- `polygonDistance2D(polyA, polyB, bbA, bbB, maxGapNeeded)` — Exact edge-to-edge distance between simple (including non-convex wedge-cut) polygons (`0` if intersecting/overlapping).
- `evaluateSheetLayout(sheet)` — Evaluates edge margin violations, cut-out conflicts, pairwise cutting-gap violations, piece count, net material area, usable area, and waste %.
- `autoNestMaxDiscs(sheet, templateItem)` — Compares Hex-X, Hex-Y, Orthogonal Grid, and Wedge-Interlock strategies and returns the highest overlap-free count.
- `autoNestItemList(sheet, itemsToPlace)` — Packs mixed discs, backing strips, and custom circles largest-first while avoiding cut-outs and margins.

### 3.7 Vector Exporters & Self-Tests
- `buildExportScene(mode, data)` — Normalizes either `'single-cover'` (+ backing strip) or `'sheet'` into canonical 1:1 mm `{ width, height, title, arcs, circles, lines, texts }`.
- `generateSVG(scene)` — Layered 1:1 mm SVG (`CUT_OUTER`, `CUT_INNER`, `HOLES`, `BACKING_STRIP`, `ENGRAVE`, `SHEET`, `CALIBRATION_100MM`).
- `generateDXF(scene)` — Metric AutoCAD R12 ASCII DXF (`$INSUNITS = 4`, Y-up CAD flip, exact `ARC`/`CIRCLE`/`LINE`/`TEXT` entities, 100 mm calibration square).
- `generateTiledPDF(scene, opts)` — Pure-JS PDF 1.4 tiled generator (`1 mm = 72/25.4 pt`), Page 1 calibration sheet (`283.465 × 283.465 pt` = `100.0 × 100.0 mm`) + tile assembly map, tiled pattern pages with registration crosshairs and clipping.
- `runSelfTests()` — Runs the 11-case built-in engineering verification suite.

---

## 4. `<script id="discsmith-app">` UI Architecture

- **Focus-Preserving Reactive Updates**: Text/number edits update state in place (`refreshLiveOutputsInPlace()`) without re-creating form `<input>` nodes, preserving mobile keyboard state and cursor position while live-updating KPIs, SVG cross-sections, flat patterns, 3D canvas, clearance tables, and the topbar export gate badge.
- **Plain-English Field Guide (`FIELD_HELP` + `MINI_SVGS` + `#field-info-popover`)**: Every form field and key toggle includes an `i` button displaying a floating, edge-clamped dark popover on hover (desktop), keyboard focus, or tap (phone) with plain-English explanations, measurement steps, typical ranges, and inline mini-SVG diagrams. Covered by an automated completeness check in `tests/math.test.mjs`.
- **Interactive 3D Canvas**: Perspective camera with painter's depth sorting, mouse/touch drag orbit, wheel & button zoom, camera presets (`Isometric`, `Side`, `Left`, `Right`), sticky desktop viewport positioning, per-layer visibility toggles, live partial spoke preview (`buildSpokePreview3D`), hub-hole & rim-nipple markers, and collision markers.
- **Interactive 2D Sheet Canvas**: Unified pointer events (mouse + touch) for selecting, dragging, and handle-resizing circles and cut-outs on a 100 mm grid with live overlap highlighting.
- **Project Persistence (`discsmith-project-v1`)**: Full JSON export/import validating `schemaVersion`, `sheet`, and `wheels`.

---

## 5. Running Tests & Extending

Run the full automated verification suite from the repository root:
```bash
node --test tests/math.test.mjs
```
When adding new calculations:
1. Add the pure function inside `<script id="discsmith-math">` in `index.html` and export it on `DiscSmithMath`.
2. Append its substituted equation object `{ name, symbol, substituted, value, unit }` to the returned `formulas[]`.
3. Add assertions to both `runSelfTests()` and `tests/math.test.mjs`.
4. Log significant engineering or UX assumptions in `DECISIONS.md` and update `DOCS.md`.
