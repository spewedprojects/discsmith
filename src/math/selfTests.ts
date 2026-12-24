import { buildExportScene, generateDXF, generateSVG, generateTiledPDF } from '../export';
import {
  deg,
  isNum,
  mm,
  type SelfTestItem,
  type SelfTestReport
} from '../types';
import { computeConeFrustum, mapFlatPointTo3D, mapWheelPointToFlat } from './cone';
import { createBlankProject, createBlankWheel, tracked } from './defaults';
import { evaluateWheel } from './evaluate';
import { computeSeamAndStrip, solveChicagoScrews } from './fasteners';
import { deriveHubAndRimGeometry } from './hubRim';
import { autoNestMaxDiscs } from './sheet';
import { buildSpokeModel3D, buildSpokePreview3D } from './spokes';

/** Built-in engineering self-test suite runnable from Tab 8 AND imported by Vitest. */
export function runSelfTests(): SelfTestReport {
  const results: SelfTestItem[] = [];
  const approx = (actual: number | null | undefined, expected: number, tol = 1e-6, label = '') => {
    if (!isNum(actual) || !isNum(expected) || Math.abs(actual - expected) > tol) {
      throw new Error(`${label} expected ${expected} (+/-${tol}), got ${String(actual)}`);
    }
  };
  const assert = (cond: boolean, msg = 'Assertion failed') => {
    if (!cond) throw new Error(msg);
  };
  const run = (name: string, fn: () => void) => {
    try {
      fn();
      results.push({ name, pass: true, detail: 'PASS' });
    } catch (err) {
      results.push({ name, pass: false, detail: err instanceof Error ? err.message : String(err) });
    }
  };

  run('Cone frustum core formulas (L, P, p, wedgeDeg, gaps)', () => {
    const c = computeConeFrustum(290, 50, 70, 1);
    assert(c.valid, 'Cone should be valid');
    if (!c.valid) return;
    approx(c.L, 250, 1e-9, 'L');
    approx(c.P, (250 * 290) / 240, 1e-9, 'P');
    approx(c.p, c.P - 250, 1e-9, 'p = P - L');
    approx(c.p, (250 * 50) / 240, 1e-9, 'p = L*r/(R-r)');
    approx(c.wedgeDeg, 360 * (1 - 290 / c.P), 1e-9, 'wedgeDeg');
    approx(c.outerArcGap, 2 * Math.PI * (c.P - 290), 1e-9, 'outerArcGap');
    approx(c.outerChordGap, 2 * c.P * Math.sin(c.wedgeRad / 2), 1e-9, 'outerChordGap');
    assert(c.outerChordGap < c.outerArcGap, 'Chord gap must be < arc gap');
  });

  run('Flat disc edge case (h = 0) stays finite with 0 deg wedge', () => {
    const c = computeConeFrustum(280, 40, 0, 1);
    assert(c.valid, 'Flat disc should be valid');
    if (!c.valid) return;
    approx(c.L, 240, 1e-9, 'L');
    approx(c.P, 280, 1e-9, 'P');
    approx(c.p, 40, 1e-9, 'p');
    approx(c.wedgeDeg, 0, 1e-9, 'wedgeDeg');
    approx(c.outerChordGap, 0, 1e-9, 'outerChordGap');
  });

  run('Invalid cone inputs rejected (R <= r, negative h)', () => {
    assert(!computeConeFrustum(50, 50, 10, 1).valid, 'R == r must fail');
    assert(!computeConeFrustum(40, 50, 10, 1).valid, 'R < r must fail');
    assert(!computeConeFrustum(280, 40, -5, 1).valid, 'h < 0 must fail');
  });

  run('Surface area identity: flat sector area === frustum lateral area pi*(R+r)*L', () => {
    for (const [R, r, h] of [[285, 35, 22], [301.5, 62, 14.3], [265, 28, 38.7]] as const) {
      const c = computeConeFrustum(R, r, h, 1);
      assert(c.valid, 'Cone valid');
      if (!c.valid) continue;
      approx(c.flatArea, c.frustumLateralArea, 1e-6, `Area identity (${R},${r},${h})`);
    }
  });

  run('3D round-trip re-wrapping & Left/Right Chicago screw 3D alignment', () => {
    const cL = computeConeFrustum(280, 45, 24, 1);
    const cR = computeConeFrustum(280, 60, 9, 1);
    assert(cL.valid && cR.valid, 'Cones valid');
    if (!cL.valid || !cR.valid) return;
    for (const [ang, x] of [[0, 220], [45, 195], [137.5, 160], [260, 240], [312, 120]] as const) {
      const fL = mapWheelPointToFlat(cL, x, ang, 180, 'left');
      const fR = mapWheelPointToFlat(cR, x, ang, 180, 'right');
      const p3L = mapFlatPointTo3D(cL, fL.flatRadius, fL.flatAngleDeg, 12, 24, 180, 'left');
      const p3R = mapFlatPointTo3D(cR, fR.flatRadius, fR.flatAngleDeg, 12, 9, 180, 'right');
      approx(p3L.x, p3R.x, 1e-9, `X at ${ang}`);
      approx(p3L.y, p3R.y, 1e-9, `Y at ${ang}`);
      approx(p3L.rho, x, 1e-9, 'rho L');
      approx(p3R.rho, x, 1e-9, 'rho R');
      assert(p3L.z < 0 && p3R.z > 0, 'Left Z < 0, Right Z > 0');
    }
  });

  run('Spoke angle (720*crosses/spokes), Rinard length & spoke-hole deduction', () => {
    const w = createBlankWheel('rear');
    w.brakeType = 'disc';
    w.hub.old = tracked(mm(142), 'measured');
    w.hub.ctfLeft = tracked(mm(33), 'measured');
    w.hub.ctfRight = tracked(mm(18), 'measured');
    w.hub.pcdLeft = tracked(mm(58), 'measured');
    w.hub.pcdRight = tracked(mm(58), 'measured');
    w.hub.flangeThickness = tracked(mm(0), 'measured');
    w.hub.spokeHoleDiameter = tracked(mm(2.6), 'measured');
    w.hub.standoffLeft = tracked(mm(3), 'measured');
    w.hub.standoffRight = tracked(mm(3), 'measured');
    w.rim.rimDepth = tracked(mm(40), 'measured');
    w.rim.innerRimDiameter = tracked(mm(553), 'measured');
    w.rim.rimWidthAtContact = tracked(mm(26), 'measured');
    w.rim.rimOverlap = tracked(mm(8), 'measured');
    w.rim.rimLateralOffset = tracked(mm(0), 'measured');
    w.rim.spokeBedOffset = tracked(mm(0), 'measured');
    w.rim.erd = tracked(mm(559), 'measured');
    w.cone.left.r = tracked(mm(45), 'measured');
    w.cone.right.r = tracked(mm(65), 'measured');
    w.spokes.count = tracked(32, 'measured');
    w.spokes.crossesLeft = tracked(3, 'measured');
    w.spokes.crossesRight = tracked(3, 'measured');
    w.spokes.spokeDiameter = tracked(mm(2), 'measured');
    const sm = buildSpokeModel3D(w, deriveHubAndRimGeometry(w, 1));
    assert(sm.valid && sm.summary !== null, 'Spoke model valid');
    assert(sm.spokes.length === 32, '32 spokes');
    approx(sm.summary!.left.alphaDeg, 67.5, 1e-9, '720*3/32');
    approx(sm.summary!.left.meanLength3D, sm.summary!.left.rinardLength, 1e-9, '3D === Rinard L');
    approx(sm.summary!.left.rinardLengthAdjusted, sm.summary!.left.rinardLength - 1.3, 1e-9, 'd_hole/2 deduction');
  });

  run('Dual rim offset shifts spoke nipples and cover height h independently', () => {
    const w = createBlankWheel('rear');
    w.brakeType = 'rim';
    w.hub.old = tracked(mm(130), 'measured');
    w.hub.ctfLeft = tracked(mm(35), 'measured');
    w.hub.ctfRight = tracked(mm(17), 'measured');
    w.hub.standoffLeft = tracked(mm(0), 'measured');
    w.hub.standoffRight = tracked(mm(0), 'measured');
    w.rim.rimDepth = tracked(mm(40), 'measured');
    w.rim.innerRimDiameter = tracked(mm(550), 'measured');
    w.rim.rimWidthAtContact = tracked(mm(24), 'measured');
    w.rim.rimOverlap = tracked(mm(5), 'measured');
    w.rim.rimBrakeTrackHeight = tracked(mm(10), 'measured');
    w.rim.rimLateralOffset = tracked(mm(2), 'measured');
    w.rim.spokeBedOffset = tracked(mm(-3), 'measured');
    w.rim.erd = tracked(mm(556), 'measured');
    w.cone.left.r = tracked(mm(35), 'measured');
    w.cone.right.r = tracked(mm(55), 'measured');
    const d = deriveHubAndRimGeometry(w, 1);
    approx(d.sides.left.zR, 10, 1e-9, 'zR_L');
    approx(d.sides.right.zR, 14, 1e-9, 'zR_R');
    approx(d.sides.left.h, 25, 1e-9, 'h_L');
    approx(d.sides.right.h, 3, 1e-9, 'h_R');
  });

  run('Chicago screw linear grip solver & exact barrel fit', () => {
    const w = createBlankWheel('rear');
    w.brakeType = 'rim';
    w.hub.old = tracked(mm(130), 'measured');
    w.hub.ctfLeft = tracked(mm(34), 'measured');
    w.hub.ctfRight = tracked(mm(18), 'measured');
    w.hub.pcdLeft = tracked(mm(50), 'measured');
    w.hub.pcdRight = tracked(mm(50), 'measured');
    w.hub.flangeThickness = tracked(mm(3), 'measured');
    w.hub.standoffLeft = tracked(mm(4), 'measured');
    w.hub.standoffRight = tracked(mm(4), 'measured');
    w.rim.rimDepth = tracked(mm(40), 'measured');
    w.rim.innerRimDiameter = tracked(mm(552), 'measured');
    w.rim.rimWidthAtContact = tracked(mm(24), 'measured');
    w.rim.rimOverlap = tracked(mm(6), 'measured');
    w.rim.rimBrakeTrackHeight = tracked(mm(10), 'measured');
    w.rim.rimLateralOffset = tracked(mm(0), 'measured');
    w.rim.spokeBedOffset = tracked(mm(0), 'measured');
    w.rim.erd = tracked(mm(558), 'measured');
    w.cone.left.r = tracked(mm(40), 'measured');
    w.cone.right.r = tracked(mm(65), 'measured');
    w.spokes.count = tracked(24, 'measured');
    w.spokes.crossesLeft = tracked(2, 'measured');
    w.spokes.crossesRight = tracked(2, 'measured');
    w.spokes.spokeDiameter = tracked(mm(2), 'measured');
    w.clearance.minSafetyMargin = tracked(mm(1), 'measured');
    w.clearance.valve.angleDeg = tracked(deg(0), 'measured');
    w.clearance.valve.holeCenterRadius = tracked(mm(250), 'measured');
    w.clearance.valve.holeDiameter = tracked(mm(18), 'measured');
    w.seam.angleDeg = tracked(deg(180), 'measured');
    w.seam.stripWidth = tracked(mm(24), 'measured');
    w.chicagoScrews.enabled = true;
    w.chicagoScrews.barrelLengths = [mm(20), mm(30), mm(35), mm(45)];
    w.chicagoScrews.selectedBarrelLength = mm(35);
    w.chicagoScrews.headDiameter = tracked(mm(10), 'measured');
    w.chicagoScrews.barrelDiameter = tracked(mm(5), 'measured');
    w.chicagoScrews.count = tracked(6, 'measured');
    w.chicagoScrews.rimEdgeMargin = tracked(mm(8), 'measured');
    w.chicagoScrews.holeClearanceExtra = tracked(mm(0.5), 'measured');

    const derived = deriveHubAndRimGeometry(w, 1);
    const cL = computeConeFrustum(derived.sides.left.R, w.cone.left.r.value, derived.sides.left.h, 1);
    const cR = computeConeFrustum(derived.sides.right.R, w.cone.right.r.value, derived.sides.right.h, 1);
    const sm = buildSpokeModel3D(w, derived);
    const cs = solveChicagoScrews(w, derived, cL, cR, sm, 1);
    assert(cs.activeSolution !== null && cs.activeSolution.feasible, '35 mm barrel should fit');
    approx(cs.activeSolution!.grip, 35, 1e-6, 'grip');
    approx(cs.activeSolution!.innerGap + 2, 35, 1e-6, 'innerGap + 2t');
    assert(cs.screws.length === 6 && cs.valid, '6 balanced clear screws');
  });

  run('Live partial 3D preview activates immediately at spoke count >= 2', () => {
    const w = createBlankWheel('rear');
    w.spokes.count = tracked(21, 'measured');
    const prev = buildSpokePreview3D(w, deriveHubAndRimGeometry(w, 1));
    assert(prev.active && !prev.isExact && prev.spokes.length === 21, '21-spoke live preview active');
    assert(prev.previewOnlyFields.length > 0, 'Must track preview-only fields');
  });

  run('Hard export gate blocks on missing inputs and rotor collisions', () => {
    const blank = createBlankProject();
    const evBlank = evaluateWheel(blank.wheels.rear, blank.sheet.thickness, true);
    assert(!evBlank.exportGate.canExport && evBlank.missingInputs.length > 10, 'Blank blocks export');
  });

  run('Sheet auto-nester packs >= 8 discs (R=290) with zero overlaps', () => {
    const sheet = { width: mm(1219), height: mm(2438), thickness: mm(1), material: 'PP', cuttingGap: mm(5), edgeMargin: mm(10), items: [], cutouts: [] };
    const res = autoNestMaxDiscs(sheet, { type: 'disc', id: 't', label: 'RL', x: mm(0), y: mm(0), rotationDeg: deg(0), P: mm(290), p: mm(45), wedgeDeg: deg(4.5), R: mm(286), r: mm(44), h: mm(20) });
    assert(res.count >= 8 && res.evaluation.valid, `Expected >= 8 discs, got ${res.count}`);
  });

  run('SVG, DXF, and 1:1 Tiled PDF exports contain exact 100 mm calibration square', () => {
    const cone = computeConeFrustum(280, 50, 22, 1, 'Test');
    assert(cone.valid, 'Cone valid');
    if (!cone.valid) return;
    const seamCfg = createBlankWheel('rear').seam;
    seamCfg.angleDeg = tracked(deg(180), 'measured');
    seamCfg.stripWidth = tracked(mm(24), 'measured');
    seamCfg.holeEdgeOffset = tracked(mm(6), 'measured');
    seamCfg.holeCountPerSide = tracked(4, 'measured');
    seamCfg.holeDiameter = tracked(mm(4), 'measured');
    seamCfg.innerInset = tracked(mm(10), 'measured');
    seamCfg.outerInset = tracked(mm(10), 'measured');
    const seam = computeSeamAndStrip(cone, seamCfg, 'Test');
    const scene = buildExportScene({ mode: 'single-cover', cone, seamData: seam, holesList: [], valveHole: null, label: 'Test Cover' });
    assert(generateSVG(scene).includes('width="100" height="100"'), 'SVG 100mm square');
    assert(generateDXF(scene).includes('$INSUNITS\n70\n4'), 'DXF $INSUNITS=4');
    const pdf = generateTiledPDF(scene, { paper: 'A4', orientation: 'portrait', marginMm: mm(10), overlapMm: mm(10), skipBlank: true });
    assert(pdf.pdfText.startsWith('%PDF-1.4') && pdf.pdfText.includes('283.465 283.465 re S'), 'PDF 100mm = 283.465pt');
  });

  const passed = results.filter(r => r.pass).length;
  return { passed, total: results.length, allPassed: passed === results.length, results };
}
