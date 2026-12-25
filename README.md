# DiscSmith — Wheel Disc Planner

Modular **strict TypeScript** planner for DIY bicycle aero wheel disc covers (e.g., `1 mm` polypropylene sheet), compiled by **Vite + `vite-plugin-singlefile`** into a single self-contained, zero-CDN, offline **`dist/index.html`** usable on both phone and desktop. All units in **millimeters (`mm`)**.

## Key Features

- **Strict Branded TypeScript Architecture** (`src/types/`, `src/math/`, `src/state/`, `src/export/`, `src/help/`, `src/ui/`):
  - Branded unit types (`Mm`, `Mm2`, `Deg`, `Rad`, `Pt`), `strict` + `strictNullChecks`, and compile-time guaranteed tooltips (`FIELD_HELP: Record<FieldPath, FieldHelpEntry>`).
- **Full Undo / Redo History**:
  - Immutable `ProjectStore` routing every mutation (edits, presets, toggles, sheet drags/resizes/rotations/deletes, auto-nest, resets) with topbar Undo/Redo buttons showing step counts & action labels, `Ctrl/Cmd+Z` and `Ctrl/Cmd+Shift+Z` / `Ctrl/Cmd+Y` shortcuts, and automatic coalescing of rapid keystrokes & pointer drags.
- **Smart Auto-Calculation & Explicit Provenance (`unset` | `derived` | `standard-estimate` | `measured`)**:
  - Exact derivations: Damon Rinard spoke length (L & R, with optional hub spoke-hole diameter deduction `d_hole / 2`), `CTF ↔ LTF`, $R$, $z_R$, $z_r$, $h$, slant $L$, flat radii $P, p$, wedge angle, gap width, and Chicago screw fit radius $x$.
  - Opt-in Standard Estimates & **Quick-Fill Best-Guess Baselines** (flagged and never silently applied on startup): one-click full-wheel best-guess profiles for **Giant PR2 (25 mm deep × 22 mm outer width)**, **700c Road Aero Disc (50 mm)**, **700c Road Rim-Brake (40 mm)**, **700c/29" Gravel Disc (30 mm)**, **650b/27.5" Boost Disc (25 mm)**, and **26" MTB/Commuter Disc (25 mm)** (single wheel or both Front & Rear, 1-step Undoable), plus granular opt-in estimates for ISO 6-Bolt vs Centerlock + hub OLD, ISO 5775 BSD + rim depth, and freehub/cassette standards.
  - Non-derivable inputs (`caliperInboard`, `rimWidthAtContact`, `spokeBedOffset`) remain strictly manual.
  - Hard export gate blocks on missing inputs or collisions, and requires explicit verification or acknowledgment when unverified `standard-estimate` values remain.
- **Plain-English `i` Field Guide Tooltips**:
  - Every field and toggle has a hover/focus/tap **`i`** button explaining the term in everyday language with measurement steps, typical ranges, and inline mini-SVG diagrams.
- **Live Partial 3D Spoke Preview + Exact 3D Clearance Engine**:
  - 3D wheel updates live on every keystroke as soon as spoke count ≥ 2 (including odd counts or one-side crosses), visually distinguishing preview stand-ins from exact verified clearance geometry (`720° × crosses / spokes`).
- **Sheet Planner, Auto-Nesting & 1:1 Vector Exports**:
  - Interactive mouse/touch sheet editor (`1219 × 2438 mm`, `1 mm` polypropylene) with cut-outs, overlap highlights, waste %, and multi-strategy auto-nesting.
  - Pure-TS **1:1 SVG**, **metric R12 DXF** (`$INSUNITS = 4`), **1:1 Tiled PDF** (`100.0 × 100.0 mm` calibration square + tile map), and **v2 / legacy v1 JSON Save/Load**.

## Development & Tests

```bash
npm install
npm run typecheck   # Strict tsc check (incl. branded units & FIELD_HELP completeness)
npm test            # Vitest suite (math, previews, auto-calc, Undo/Redo, exports, v1 migration)
npm run build       # Outputs single self-contained dist/index.html
npm run dev         # Local dev server
```

## Documentation

- [Code & Geometry Documentation (`DOCS.md`)](DOCS.md)
- [Architectural & Engineering Decisions (`DECISIONS.md`)](DECISIONS.md)

## Automated GitHub Pages Deployment

The included [`.github/workflows/pages.yml`](.github/workflows/pages.yml) workflow automatically runs `npm run typecheck`, `npm test`, `npm run build`, and deploys `dist/index.html` to GitHub Pages on every push to `main`.

One-time setup in GitHub:
1. Open **Settings → Pages** on `https://github.com/spewedprojects/discsmith`.
2. Under **Build and deployment → Source**, select **GitHub Actions**.
3. Wait ~1 minute after the workflow completes and open `https://spewedprojects.github.io/discsmith/`.

## License

Licensed under the [GNU GPL v3.0](LICENSE).
