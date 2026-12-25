# Architectural & Engineering Decisions (`DECISIONS.md`)

This document records the key mathematical, geometric, architectural, and UX decisions made in **Wheel Disc Planner (`discsmith`)**, including superseded decisions.

---

## ADR-001 (Superseded by ADR-012): Single Self-Contained Raw JS `index.html`
- **Status**: Superseded by **ADR-012**.
- **Original Decision**: Ship the entire application as hand-edited raw JavaScript inside one `index.html` with no build pipeline.
- **Why Superseded**: As the codebase grew past 6,000 lines with 3D spoke physics, Chicago screw optimization, non-convex polygon nesting, SVG/DXF/PDF exporters, Undo/Redo, and 70+ field tooltips, maintaining raw untyped JS risked silent unit mismatches (`mm` vs `deg` vs `rad` vs `pt`) and forgotten tooltips.

## ADR-002: Strictly Zero Hidden Defaults for Bike Dimensions
- **Decision**: On startup, only the explicitly specified stock sheet baseline (`1219 × 2438 mm`, `1 mm` polypropylene) is populated. Every bike dimension starts `null` (`unset`).
- **Rationale**: Hidden defaults cause silent mis-cuts when fabricating custom wheel covers. Opt-in standard estimates require explicit user action, carry explicit `'standard-estimate'` provenance, and are overridden immediately by manual measurements (`'measured'`).

## ADR-003: Dual Rim Offset Model (Asymmetric Spoke-Bed vs. Rim Lateral Body Offset)
- **Decision**: Model **Spoke-Bed Drilling Offset** (`rim.spokeBedOffset`) and **Rim Lateral Body Offset** (`rim.rimLateralOffset`) separately (both non-derivable explicit inputs; `0` = symmetric/centered).
- **Rationale**: Asymmetric rims offset spoke nipples without shifting the rim exterior sidewalls; keeping both explicit prevents conflating spoke-truss geometry with cover-seating cone height $h$.

## ADR-004: Explicit Hub Flange-to-Cover Axial Standoff
- **Decision**: Derive cover inner-surface axial position at radius $r$ as $z_{r,s} = \text{CTF}_s + \text{standoff}_s$ where `standoff` is explicit (`0` = flange centerline), with an optional per-side `Direct R/h` override.

## ADR-005: Left/Right Flat-Pattern Mirroring for 3D Chicago Screw Alignment
- **Decision**: Define universal wheel angle $\theta$ clockwise from 12 o'clock viewed from Right (DS). Both flat patterns are laid out **OUTSIDE FACE UP**, mirroring Left (NDS) local angle ($\Delta\theta_L = (\theta_{\text{seam}} - \theta)\bmod 360^\circ$) so asymmetric Left/Right covers align identically in 3D.

## ADR-006: Full 3D Spoke Hyperboloid & Segment-to-Segment Clearance Modeling
- **Decision**: Model every individual spoke as an exact 3D segment using $\alpha_s = 720^\circ \cdot X_s / N$ with alternating leading/trailing and heads-in/heads-out axial exits. Compute signed normal clearance via scan + golden-section minimization and exact 3D segment-to-segment barrel clearance.

## ADR-007: Butt-Seam Backing Strip (Conformal Curved vs. Straight Toggle)
- **Decision**: Enforce a strict `0 mm` overlap butt joint with paired holes and toggleable **Conformal Curved** or **Straight Rectangular** backing strip.

## ADR-008 (Extended by ADR-013): Hard Export Gate
- **Decision**: Block SVG, DXF, and 1:1 Tiled PDF exports completely whenever any required input is missing/invalid, any component collides, or any sheet item overlaps. Extended by ADR-013 to also require explicit user verification or acknowledgment when unverified `'standard-estimate'` values remain.

## ADR-009: Pure-TS 1:1 SVG, R12 DXF & Tiled PDF 1.4 Vector Exporters
- **Decision**: Generate exact millimeter SVG, AutoCAD R12 ASCII DXF (`$INSUNITS = 4`), and pure-TS PDF 1.4 tiled output (`1 mm = 72/25.4 pt`) with a `100.0 × 100.0 mm` (`283.465 × 283.465 pt`) calibration square on Page 1 and verified byte-offset `xref`.

## ADR-010: Multi-Strategy 2D Non-Convex Sheet Auto-Nester
- **Decision**: Use exact non-convex polygon edge-to-edge distance and evaluate Hex-X, Hex-Y, Orthogonal Grid, and Wedge-Interlock strategies picking the highest overlap-free count.

## ADR-011: Plain-English `i` Tooltip Guide + Live Partial 3D Spoke Preview
- **Decision**:
  1. Attach a plain-English `i` button next to every field displaying a viewport-clamped floating popover on hover/focus/tap with mini-SVG diagrams and a jump to the Measuring Guide.
  2. Maintain `buildSpokePreview3D` strictly separate from `buildSpokeModel3D` and `exportGate` so spokes render immediately once `spokes.count >= 2` (including odd counts or one-side crosses) while clearly marking preview-only stand-ins.

## ADR-012: Modular Strict TypeScript + Vite Single-File Compilation
- **Decision**: Migrate the entire app to strict TypeScript (`strict`, `strictNullChecks`, `noUnusedLocals`, `noUnusedParameters`, branded unit types `Mm`, `Mm2`, `Deg`, `Rad`, `Pt`) organized into `src/types/`, `src/math/`, `src/state/`, `src/export/`, `src/help/`, and `src/ui/`, bundled by **Vite + `vite-plugin-singlefile`** into a single zero-CDN offline `dist/index.html`, tested with **Vitest**, and deployed to GitHub Pages via **GitHub Actions** (`.github/workflows/pages.yml`).
- **Rationale**:
  - Preserves the **one self-contained offline `index.html`** output artifact while gaining compile-time unit safety, discriminated unions for shapes/mounts/modes, modular maintainability, and compile-time guaranteed tooltip completeness (`FIELD_HELP: Record<FieldPath, FieldHelpEntry>`).

## ADR-013: Explicit Provenance (`TrackedValue<T>`) & Opt-In Cascading Standard Estimates
- **Decision**:
  - Wrap every numeric wheel dimension in `TrackedValue<T>` with explicit provenance `'unset' | 'derived' | 'standard-estimate' | 'measured'`.
  - Provide opt-in cascading standard estimates clearly labeled with source citations:
    - Disc mount (`6-bolt` ISO 44 mm BCD vs `centerlock` internal/external lockring) + hub OLD (`100/110/130/135/142/148`) → nominal rotor plane (`~15.4 / ~20.4 mm` SRAM spec) & minimum `r_L`.
    - ISO 5775 wheel size (`622 / 584 / 559`) + rim depth → approximate `innerRimDiameter` & `ERD`.
    - Cassette teeth count / freehub standard (`HG Road`, `HG MTB`, `Micro Spline`, `XD`, `XDR`) → approximate largest cog tip diameter & nominal inboard cassette plane.
  - Keep non-derivable dimensions (`caliper.inboardFaceFromLeftLocknut`, `rim.rimWidthAtContact`, `rim.spokeBedOffset`) strictly manual when using individual smart-estimate buttons.
  - Provide an explicit, opt-in **Quick-Fill Best-Guess Baseline** loader (`WHEEL_BASELINES` / `buildWheelBaseline()` covering 6 common wheel sizes & disciplines: Giant PR2 25 mm × 22 mm, 700c Road Aero Disc 50 mm, 700c Road Rim-Brake 40 mm, 700c/29" Gravel Disc 30 mm, 650b/27.5" Boost Disc 25 mm, and 26" MTB/Commuter Disc 25 mm) for either the active wheel or both Front & Rear. Startup remains 100% blank (ADR-002), every field populated by Quick-Fill is explicitly tagged `'standard-estimate'` (never `'measured'`), `estimatesAcknowledged` resets to `false`, and the entire load is a single Undoable `ProjectStore` commit (`Ctrl/Cmd+Z`).
  - Typing any manual value always overrides and flips provenance to `'measured'`. Unverified `'standard-estimate'` values block export unless individually verified (`✓`) or explicitly acknowledged (`estimatesAcknowledged`).
  - Support lossless backwards-compatible import of legacy `discsmith-project-v1` JSON files into `discsmith-project-v2`.

## ADR-014: Immutable Store with Coalesced Undo / Redo History
- **Decision**: Route every project mutation through a typed immutable `ProjectStore` (`src/state/store.ts`) maintaining a bounded 100-step undo/redo stack with action labels, step counts, topbar controls, and `Ctrl/Cmd+Z`, `Ctrl/Cmd+Shift+Z` / `Ctrl/Cmd+Y` shortcuts.
- **Rationale**: Rapid keystrokes (`"5" → "53" → "533"`) and canvas pointer drags share a `coalesceKey` within a time window (broken explicitly on `blur` / `pointerup`), so users undo logical actions cleanly rather than single characters or single pixels.
