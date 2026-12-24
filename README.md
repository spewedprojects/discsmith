# DiscSmith — Wheel Disc Planner

A zero-dependency, single-file web tool ([`index.html`](index.html)) for designing, checking clearances, sheet-nesting, and exporting **1:1 cut patterns** for DIY bicycle aero wheel disc covers (e.g., `1 mm` polypropylene sheet). Works on both phone and desktop with **all units in millimeters (mm)** and **no hidden bike defaults**.

## Key Features

- **Hub, Rim & Cone Frustum (Front & Rear, Left & Right Separately)**
  - Derives outer radius $R = \text{innerRimDiameter}/2 + \text{overlap}$ and per-side cone height $h$ from Hub OLD, Centre-to-Flange (`CTF`) or Locknut-to-Flange (`LTF`), rim width at contact, explicit flange-to-cover axial standoff, and dual rim offsets (asymmetric spoke-bed drilling offset + rim lateral body offset).
  - Opt-in rim depth presets (`25, 30, 40, 50, 60, 80 mm`) and hub OLD standards only prefill when clicked and are overridden by measured values.
  - Exact frustum formulas: slant $L = \sqrt{(R - r)^2 + h^2}$, flat outer radius $P = L \cdot R / (R - r)$, inner radius $p = P - L$, wedge removed $360^\circ(1 - R/P)$, outer & inner chord/arc gap widths, live scaled side cross-section, and flat pattern viewer.
- **Plain-English `i` Field Guide Tooltips**
  - Every input field has an interactive **`i`** button (hover on desktop, focus with keyboard, or tap on phone) explaining what the term means in everyday language (e.g., flange, PCD, flange thickness, OLD, CTF/LTF, ERD, spoke crosses), how to measure it, typical reference ranges, and inline mini-diagrams.
- **3D Spoke Truss & Interactive 3D Preview**
  - Updates **live on every keystroke** as you type spoke count, crosses, lacing style, PCD, ERD, or flange thickness — clearly distinguishing partial visual previews (dashed, yellow HUD notice) from exact verified 3D clearance models (`720° × crosses / spokes`, Damon Rinard length cross-check, heads-in/heads-out exits).
- **Clearances, Valve, Attachment Holes, Chicago Screws & Butt Seam**
  - Checks brake rotor, caliper, rim brake track, rear cassette, rear derailleur margin, and 3D spokes — blocking export if any input is missing or any part collides.
  - Solves Chicago screw fit radius $x$ for every available barrel length (`grip(x) = innerGap(x) + 2 × sheetThickness`), optimizes balanced spacing clear of spokes/valve/rim/seam, and maps holes to mirrored Left/Right outside-up flat patterns (`flatAngle = wheelAngle × R/P`, `flatRadius = P - (R - x) × L/(R - r)`).
  - Butt-joint seam (`0 mm` overlap) with paired holes and toggleable **conformal curved** or **straight** backing strip.
  - Valve cutout (with opposite-side alignment mark) and spoke-aligned attachment holes solving exact crossed-spoke trajectories.
- **Sheet Planner & Auto-Nesting**
  - Editable stock sheet (default `1219 × 2438 mm`, `1 mm` polypropylene), add/drag/rotate/resize/delete wheel covers, backing strips, custom circles, and sheet cut-outs.
  - Multi-strategy auto-nester maximizing discs per sheet with editable cutting gap and edge margin, live overlap highlighting, piece count, and waste %.
- **Transparency, Sensitivity & 1:1 Outputs**
  - Live substituted formula audit and `±1 mm` measurement error sensitivity table.
  - Built-in illustrated measuring guide and published references.
  - 100% client-side **1:1 SVG**, **1:1 AutoCAD DXF** (`$INSUNITS = 4`), **1:1 Tiled PDF** (A4 / Letter / A3 with **100.0 × 100.0 mm calibration square** and tile assembly map), and **JSON Save/Load**.

## Running Locally & Running Tests

Open [`index.html`](index.html) directly in any modern phone or desktop browser — no build step or server required.

Run the automated Node test suite (verifies the exact `<script id="discsmith-math">` engine embedded in `index.html`):

```bash
node --test tests/math.test.mjs
```

You can also run the built-in test suite live in the browser via the **8. Math Tests** tab.

## Documentation

- [Code & Geometry Documentation (`DOCS.md`)](DOCS.md)
- [Architectural & Engineering Decisions (`DECISIONS.md`)](DECISIONS.md)

## Hosting on GitHub Pages

1. Push to the `main` branch of `https://github.com/spewedprojects/discsmith`.
2. Open **Settings → Pages** on GitHub.
3. Under **Build and deployment → Source**, select **Deploy from a branch**, pick **`main`** and **`/ (root)`**, and click **Save**.
4. Visit `https://spewedprojects.github.io/discsmith/`.

## License

Licensed under the [GNU GPL v3.0](LICENSE).
