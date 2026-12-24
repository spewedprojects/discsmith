# Architectural & Engineering Decisions (`DECISIONS.md`)

This document records the key mathematical, geometric, architectural, and UX decisions made in **Wheel Disc Planner (`discsmith`)**, along with the rationale, alternatives considered, and tradeoffs.

---

## ADR-001: Single Self-Contained `index.html` in Zero-Build JavaScript with Full JSDoc
- **Decision**: Ship the entire application in one self-contained [`index.html`](index.html) (HTML, CSS, vanilla ES2020 JavaScript with JSDoc type/parameter annotations) with zero build pipeline, zero backend, and zero external CDN runtime dependencies.
- **Rationale**:
  - Directly satisfies GitHub Pages zero-build hosting and full offline reliability (works in a workshop or garage from a saved file or phone browser with no internet).
  - Splitting logic cleanly into two `<script>` blocks — pure side-effect-free `<script id="discsmith-math">` and DOM/Canvas controller `<script id="discsmith-app">` — gives modular architecture and deterministic Node unit testing (`tests/math.test.mjs`) without introducing a bundler.
- **Alternatives Considered**: TypeScript + Vite bundler (rejected because it breaks the zero-build single-file `index.html` constraint); CDN-loaded Three.js / jsPDF (rejected because CDN outages or offline workshop usage would break 3D previews and 1:1 PDF exports).

## ADR-002: Strictly Zero Hidden Defaults for Bike Dimensions
- **Decision**: On startup, only the explicitly specified stock sheet baseline (`1219 × 2438 mm`, `1 mm` polypropylene) is populated. Every bike dimension (`OLD`, `CTF`/`LTF`, `PCD`, `flangeThickness`, `standoff`, `rimDepth`, `innerRimDiameter`, `rimWidthAtContact`, `rimOverlap`, `rimLateralOffset`, `spokeBedOffset`, `ERD`, `r_L`, `r_R`, `spokeCount`, `crosses`, `spokeDiameter`, `rotor`, `caliper`, `cassette`, `valve`, `seam`, `chicagoScrews`, `cuttingGap`, `edgeMargin`) starts `null` (`Unset`).
- **Rationale**:
  - Hidden defaults cause silent mis-cuts when fabricating custom wheel covers from polypropylene sheets.
  - Reference presets (25 / 30 / 40 / 50 / 60 / 80 mm rim depths from ISO 5775 BSD, common hub OLD standards, rotor diameters, and cog tooth-count estimator) require an **explicit click**, tag affected fields as `Prefilled`, and are immediately overridden and re-tagged `Measured` when the user enters measured values.

## ADR-003: Dual Rim Offset Model (Asymmetric Spoke-Bed vs. Rim Lateral Body Offset)
- **Decision**: Model **Spoke-Bed Drilling Offset** (`rim.spokeBedOffset`) and **Rim Lateral Body Offset** (`rim.rimLateralOffset`) as two independent explicit inputs (enter `0` if symmetric/centered).
- **Rationale**:
  - Modern asymmetric rims (e.g., WTB, ENVE, Boyd) offset spoke nipple holes laterally (`spokeBedOffset`) to balance left/right spoke tension while keeping the rim exterior centered on the hub locknut midpoint (`rimLateralOffset = 0`).
  - Conversely, an intentionally off-center or dished rim body shifts the external rim sidewalls relative to the hub centerline (`z_R,L = W_rim/2 - rimLateralOffset`, `z_R,R = W_rim/2 + rimLateralOffset`), directly altering Left and Right cone heights $h_L$ and $h_R$.
  - Separating the two avoids conflating spoke-truss geometry with cover-seating geometry.

## ADR-004: Explicit Hub Flange-to-Cover Axial Standoff
- **Decision**: Derive cover inner-surface axial position at radius $r$ as $z_{r,s} = \text{CTF}_s + \text{standoff}_s$ where `standoff` is an explicit input (`0 mm` = flange centerline), with an optional per-side `Direct R/h` override toggle.
- **Rationale**:
  - Spoke elbow protrusion, hub flange thickness, and optional hub spacer washers vary widely between straight-pull and J-bend hubs. Keeping `standoff` explicit eliminates hidden guesses while letting the 3D spoke clearance engine immediately report whether spoke elbows or crossed shafts touch the cover.

## ADR-005: Left/Right Flat-Pattern Mirroring for 3D Chicago Screw Alignment
- **Decision**: Define universal wheel angle $\theta$ clockwise from 12 o'clock when viewed from the Right (Drive) side ($+z$ looking toward $-z$). Both flat patterns are laid out **OUTSIDE FACE UP** on the cutting sheet:
  - Right cover local angle from seam: $\Delta\theta_R = (\theta - \theta_{\text{seam}}) \bmod 360^\circ$.
  - Left cover local angle from seam: $\Delta\theta_L = (\theta_{\text{seam}} - \theta) \bmod 360^\circ$.
  - Both apply exact flat-pattern mapping: $\phi_{\text{flat}} = \Delta\theta \cdot \frac{R}{P}$ and $\rho_{\text{flat}} = P - (R - x)\frac{L}{R - r}$.
- **Rationale**:
  - When viewing the Left side of the wheel from outside ($-z$), clockwise progression opposes universal $\theta$. Mirroring $\Delta\theta_L$ guarantees that even when Left and Right covers have asymmetric dish ($h_L \neq h_R$, $P_L \neq P_R$, $r_L \neq r_R$), every Chicago screw hole pair aligns to identical 3D $(X, Y)$ coordinates when mounted.
  - Every exported SVG/DXF/PDF stamps `"OUTSIDE FACE UP"` and the wheel/side label to prevent upside-down cutting or mounting.
  - Verified mathematically by round-trip 3D re-wrapping tests in `tests/math.test.mjs` to $< 10^{-9}\text{ mm}$.

## ADR-006: Full 3D Spoke Hyperboloid & Segment-to-Segment Clearance Modeling
- **Decision**: Model every individual spoke ($N/2$ Left, $N/2$ Right) as an exact 3D line segment using flange-to-rim angle $\alpha_s = 720^\circ \cdot X_s / N$ (Damon Rinard / Jobst Brandt / Roger Musson), alternating leading/trailing and heads-in/heads-out flange exit offsets. Compute minimum 3D normal clearance from each spoke to the cover inner surface via scan + golden-section minimization, and compute exact 3D segment-to-segment distance from every Chicago screw barrel to every spoke.
- **Rationale**:
  - Crossed tangential spokes form a concave hyperboloid of one sheet rather than lying on a simple linear cone, and heads-in spokes exit outboard of the flange centerline.
  - Solving $\rho_{\text{spoke}}(u) = r_{\text{attach}}$ analytically also places spoke-aligned attachment holes directly on actual crossed spoke trajectories rather than naive radial projections.

## ADR-007: Butt-Seam Backing Strip (Conformal Curved vs. Straight Toggle)
- **Decision**: Enforce a strict **0 mm overlap butt joint** on the frustum slit and offer a user toggle between a **Conformal Curved Annular Strip** (same flat radii $[p + \text{inset}_{\text{in}}, P - \text{inset}_{\text{out}}]$) and a **Straight Rectangular Strip**, both with paired holes along both slit edges.
- **Rationale**:
  - A conformal annular-sector strip conforms flush to the inside of the cone with zero buckling and 0.00 mm hole pitch mismatch.
  - A straight rectangular strip is offered for builders cutting by hand with a straightedge who prefer simple straight cuts on shallow cones.

## ADR-008: Hard Export Gate
- **Decision**: Block SVG, DXF, and 1:1 Tiled PDF exports completely whenever any required geometric input is missing/invalid, any component collides (spokes, rotor, caliper, rim brake track, cassette, valve, seam, Chicago screws), or any sheet piece overlaps or violates cutting gap / edge margin.
- **Rationale**: Prevents accidental laser/CNC/knife cutting of defective patterns; provides an itemized checklist pointing straight to every missing field or collision.

## ADR-009: Pure-JS 1:1 SVG, R12 DXF & Tiled PDF 1.4 Vector Exporters
- **Decision**: Implement exact millimeter SVG, AutoCAD R12 ASCII DXF (`$INSUNITS = 4`, `$MEASUREMENT = 1`), and PDF 1.4 vector tiling (`1 mm = 72/25.4 pt = 2.83464567 pt`) directly inside `<script id="discsmith-math">`.
- **Rationale**:
  - True `ARC`, `CIRCLE`, and `LINE` DXF primitives cut smoothly on CNC routers and laser cutters without faceted polygon chatter.
  - PDF arcs are converted to cubic Bézier segments ($\le 45^\circ$ per segment, radial error $< 0.0002\%$). Page 1 always renders an exact `100.0 × 100.0 mm` (`283.465 × 283.465 pt`) calibration square with 10 mm ticks and a tile assembly grid map so users can verify 100% print scale before taping tiles together.
  - Verified by automated byte-offset `xref` and calibration-square checks in `tests/math.test.mjs`.

## ADR-010: Multi-Strategy 2D Non-Convex Sheet Auto-Nester
- **Decision**: Evaluate sheet collisions using exact non-convex polygon distance (supporting annular sectors with removed wedges, conformal strips, circles, and circular/rectangular cut-outs) and run multiple auto-nesting strategies (Hex-X, Hex-Y, Orthogonal Grid, Wedge-Interlock) picking the highest non-overlapping piece count.
- **Rationale**: Bounding-box or naive circle checks either miss wedge interlocking opportunities or produce false positives around cut-outs; exact polygon verification guarantees zero overlaps before export.

## ADR-011: Plain-English `i` Tooltip Guide + Live Partial 3D Spoke Preview
- **Decision**:
  1. Attach a plain-English `i` info button next to every single form field and key toggle across the app, opening a viewport-clamped floating popover (`#field-info-popover`) on desktop hover, keyboard focus, or mobile tap. Entries explain *what* the part is in everyday words, *how to measure it*, *typical ranges*, and include inline mini-SVG diagrams for hub/flange/OLD/CTF/LTF/rim/crosses/standoff concepts, plus a direct jump to the full Measuring Guide tab.
  2. Add a separate pure helper `buildSpokePreview3D(wheel, derived)` inside `<script id="discsmith-math">` strictly for immediate live 3D rendering as the user types spoke count, crosses, lacing style, PCD, ERD, or flange thickness — even before all other dimensions are complete.
- **Rationale**:
  - Wheel-building jargon (`PCD`, `flange thickness`, `OLD`, `CTF`, `LTF`, `ERD`) is intimidating on a dense form; hover/tap popovers keep the form visually clean while explaining every dimension right where the user needs it.
  - Keeping `buildSpokePreview3D` strictly separate from `buildSpokeModel3D` and `exportGate` preserves ADR-002 (zero hidden defaults for calculations or exports) while giving instant tactile visual feedback on every keystroke, clearly flagging preview-only stand-ins with dashed lines and a yellow HUD readout.
