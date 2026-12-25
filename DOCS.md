# Code & Geometry Documentation (`DOCS.md`)

Technical reference for **Wheel Disc Planner (`discsmith` v2)** — modular strict TypeScript compiled via Vite + `vite-plugin-singlefile` into a single offline `dist/index.html`.

---

## 1. Repository Layout

| Path | Responsibility |
|---|---|
| `index.html` | Minimal Vite HTML entry shell (`src/main.ts` compiles & inlines everything into `dist/index.html`). |
| `src/main.ts` | Mounts the app and imports `src/ui/styles.css`. |
| `src/types/` | Branded units (`Mm`, `Mm2`, `Deg`, `Rad`, `Pt`), `TrackedValue<T>`, `Provenance`, `Project` (`discsmith-project-v2`), discriminated unions (`SheetItem`, `SheetCutout`, `ConeFrustumResult`), `FieldPath`, and math result interfaces. |
| `src/math/standards.ts` | Published citations, ISO 5775 rim presets, hub OLD standards, `computeDiscMountEstimate()`, `computeRimEstimateFromBSDAndDepth()`, `FREEHUB_SPECS`, `estimateCogDiameterFromTeeth()`, and opt-in full-wheel `WHEEL_BASELINES` / `buildWheelBaseline()` (6 wheel-size profiles incl. Giant PR2). |
| `src/math/defaults.ts` | `tracked()`, `unset()`, `createBlankWheel()`, `createBlankProject()`, type-safe `getTracked()` / `withTracked()`, `TRACKED_FIELD_LABELS`. |
| `src/math/cone.ts` | Exact frustum development (`L`, `P`, `p`, wedge angle, gaps, area identity) and mirrored outside-up `mapWheelPointToFlat()` / `mapFlatPointTo3D()`. |
| `src/math/hubRim.ts` | `deriveHubAndRimGeometry()` — `CTF ↔ LTF`, `R = innerDia/2 + overlap`, `z_R`, `z_r`, `h`, dual rim offsets, brake track checks. |
| `src/math/spokes.ts` | `buildSpokeModel3D()` (exact 3D truss + Rinard spoke length with optional `spokeHoleDiameter / 2` deduction), `buildSpokePreview3D()` (instant live partial/odd-count preview), `solveSpokeAtRadius()`, `segmentToSegmentDistance3D()`, `computeSpokeClearances()`. |
| `src/math/fasteners.ts` | `solveChicagoScrews()`, `computeSeamAndStrip()`, `computeValveAndAttachmentHoles()`, `evaluateComponentClearances()`. |
| `src/math/evaluate.ts` | `evaluateWheel()`, `collectUnverifiedEstimates()`, `computeSensitivity1mm()`. |
| `src/math/sheet.ts` | Non-convex polygon geometry, `polygonDistance2D()`, `evaluateSheetLayout()`, `autoNestMaxDiscs()`, `autoNestItemList()`. |
| `src/math/selfTests.ts` | Built-in engineering self-test suite powering Tab 8 and cross-checked in Vitest. |
| `src/state/store.ts` | Immutable `ProjectStore` with Undo/Redo history stack, action labels, step counts, and time-window coalescing. |
| `src/state/migration.ts` | Runtime-validated `parseAndMigrateProject()` supporting `discsmith-project-v2` and legacy `discsmith-project-v1` JSON. |
| `src/export/exporters.ts` | Pure-TS `buildExportScene()`, `generateSVG()`, `generateDXF()` (`$INSUNITS = 4`), `generateTiledPDF()` (`100.0 × 100.0 mm` calibration square, exact `xref`). |
| `src/help/fieldHelp.ts` | Strictly typed `FIELD_HELP: Record<FieldPath, FieldHelpEntry>` + inline `MINI_SVGS`. Missing tooltips fail `npm run typecheck`. |
| `src/ui/` | `styles.css`, `components.ts` (fields, provenance badges, floating `i` popover), `diagrams.ts` (SVG cross-section, flat pattern, Measuring Guide), `canvas3d.ts` (interactive 3D canvas), `sheetCanvas.ts` (drag/resize sheet canvas), `app.ts` (controller & Undo/Redo shortcuts). |
| `tests/discsmith.test.ts` | Comprehensive Vitest suite covering math, previews, auto-calc, provenance gate, Undo/Redo coalescing, nesting, exports, PDF `xref`, and v1 JSON migration. |
| `.github/workflows/pages.yml` | CI workflow running `typecheck`, `test`, `build`, and deploying `dist/` to GitHub Pages on push to `main`. |

---

## 2. Provenance & Export Gate Rules

Every numeric wheel dimension is wrapped in `TrackedValue<T>`:
- `'unset'` — Blank; blocks export if required for the active wheel/mode.
- `'derived'` — Exact mathematical derivation (e.g., `CTF = OLD/2 − LTF`).
- `'standard-estimate'` — Opt-in estimate from published standards (`ISO 5775`, `SRAM Frame Fit Spec`, `Shimano`, `12.7 mm` chain pitch). Requires either manual override, per-field `✓` verification, or the global `"I verified these standard estimates"` acknowledgment checkbox before export unlocks.
- `'measured'` — Explicitly entered by the user (always overrides estimates and clears the estimate warning).

---

## 3. Undo / Redo Store API (`src/state/store.ts`)

- `store.commit(label, draft => { ... }, { coalesceKey?, coalesceWindowMs?, skipHistory? })` — Clones current `Project` immutably, runs `draft` updater, records history (coalescing consecutive matching `coalesceKey` edits within `800 ms` default, or `2000 ms` during drags), clears `future`, emits snapshot.
- `store.breakCoalesce()` — Terminates the active coalescing group (invoked on `blur` and `pointerup`).
- `store.undo()` / `store.redo()` — Steps backward/forward cleanly, preserving action labels and counts.
- `store.replaceProject(project, label)` — Undoable full project replacement (JSON load or Reset).

---

## 4. Development & Build Commands

```bash
npm install        # Install dev-only toolchain (zero runtime dependencies)
npm run dev        # Start local Vite dev server with HMR
npm run typecheck  # Strict TypeScript check (tsc --noEmit)
npm test           # Run Vitest unit test suite
npm run build      # Compile single self-contained offline dist/index.html
npm run preview    # Preview built dist/index.html locally
```
