import { describe, expect, it } from 'vitest';
import { buildExportScene, generateDXF, generateSVG, generateTiledPDF } from '../src/export';
import { FIELD_HELP, searchApp } from '../src/help';
import {
  FREEHUB_SPECS,
  WHEEL_BASELINES,
  autoNestMaxDiscs,
  buildSpokePreview3D,
  buildWheelBaseline,
  cascadeRotorDiameter,
  computeConeFrustum,
  computeDiscMountEstimate,
  computeRimEstimateFromBSDAndDepth,
  computeSeamAndStrip,
  createBlankProject,
  createBlankWheel,
  deriveHubAndRimGeometry,
  estimateCogDiameterFromTeeth,
  evaluateSheetLayout,
  evaluateWheel,
  mapFlatPointTo3D,
  mapWheelPointToFlat,
  runSelfTests,
  solveSpokeAtRadius,
  tracked,
  withTracked
} from '../src/math';
import { ProjectStore, parseAndMigrateProject } from '../src/state';
import { angleDiffDeg, deg, mm, type WheelConfig } from '../src/types';

function approx(actual: number | null | undefined, expected: number, tol = 1e-6) {
  expect(typeof actual).toBe('number');
  expect(Math.abs((actual as number) - expected)).toBeLessThanOrEqual(tol);
}

function makeReferenceDiscWheel(): WheelConfig {
  const w = createBlankWheel('rear');
  w.brakeType = 'disc';
  w.hub.old = tracked(mm(142), 'measured');
  w.hub.discMount = 'centerlock';
  w.hub.ctfLeft = tracked(mm(33), 'measured');
  w.hub.ctfRight = tracked(mm(18), 'measured');
  w.hub.pcdLeft = tracked(mm(58), 'measured');
  w.hub.pcdRight = tracked(mm(58), 'measured');
  w.hub.flangeThickness = tracked(mm(3.2), 'measured');
  w.hub.spokeHoleDiameter = tracked(mm(2.6), 'measured');
  w.hub.standoffLeft = tracked(mm(4.5), 'measured');
  w.hub.standoffRight = tracked(mm(4.5), 'measured');
  w.rim.rimDepth = tracked(mm(50), 'measured');
  w.rim.innerRimDiameter = tracked(mm(533), 'measured');
  w.rim.rimWidthAtContact = tracked(mm(27), 'measured');
  w.rim.rimOverlap = tracked(mm(8), 'measured');
  w.rim.rimLateralOffset = tracked(mm(0), 'measured');
  w.rim.spokeBedOffset = tracked(mm(0), 'measured');
  w.rim.erd = tracked(mm(539), 'measured');
  w.cone.left.r = tracked(mm(90), 'measured');
  w.cone.right.r = tracked(mm(80), 'measured');
  w.spokes.count = tracked(28, 'measured');
  w.spokes.crossesLeft = tracked(2, 'measured');
  w.spokes.crossesRight = tracked(2, 'measured');
  w.spokes.spokeDiameter = tracked(mm(2), 'measured');
  w.clearance.minSafetyMargin = tracked(mm(1), 'measured');
  w.clearance.rotor.diameter = tracked(mm(160), 'measured');
  w.clearance.rotor.innerFaceFromLeftLocknut = tracked(mm(15.4), 'measured');
  w.clearance.caliper.innerRadius = tracked(mm(58), 'measured');
  w.clearance.caliper.outerRadius = tracked(mm(88), 'measured');
  w.clearance.caliper.inboardFaceFromLeftLocknut = tracked(mm(26), 'measured');
  w.clearance.cassette.largestCogDiameter = tracked(mm(140), 'measured');
  w.clearance.cassette.inboardFaceFromRightLocknut = tracked(mm(40), 'measured');
  w.clearance.cassette.derailleurClearanceMargin = tracked(mm(2), 'measured');
  w.clearance.valve.angleDeg = tracked(deg(0), 'measured');
  w.clearance.valve.holeCenterRadius = tracked(mm(246), 'measured');
  w.clearance.valve.holeDiameter = tracked(mm(18), 'measured');
  w.clearance.attachmentHoles.enabled = true;
  w.clearance.attachmentHoles.radius = tracked(mm(250), 'measured');
  w.clearance.attachmentHoles.holeDiameter = tracked(mm(3), 'measured');
  w.clearance.attachmentHoles.pattern = 'flanking-pair';
  w.clearance.attachmentHoles.flankOffset = tracked(mm(4), 'measured');
  w.clearance.attachmentHoles.everyNthSpoke = tracked(2, 'measured');
  w.chicagoScrews.enabled = true;
  w.chicagoScrews.barrelLengths = [mm(20), mm(28), mm(34), mm(40), mm(48)];
  w.chicagoScrews.selectedBarrelLength = mm(34);
  w.chicagoScrews.headDiameter = tracked(mm(10), 'measured');
  w.chicagoScrews.barrelDiameter = tracked(mm(5), 'measured');
  w.chicagoScrews.count = tracked(7, 'measured');
  w.chicagoScrews.rimEdgeMargin = tracked(mm(8), 'measured');
  w.chicagoScrews.holeClearanceExtra = tracked(mm(0.5), 'measured');
  w.seam.angleDeg = tracked(deg(180), 'measured');
  w.seam.stripType = 'conformal';
  w.seam.stripWidth = tracked(mm(24), 'measured');
  w.seam.holeEdgeOffset = tracked(mm(6), 'measured');
  w.seam.holeCountPerSide = tracked(4, 'measured');
  w.seam.holeDiameter = tracked(mm(4), 'measured');
  w.seam.innerInset = tracked(mm(10), 'measured');
  w.seam.outerInset = tracked(mm(10), 'measured');
  return w;
}

describe('Built-in self-test suite', () => {
  it('passes 100% of built-in math & export checks', () => {
    const report = runSelfTests();
    for (const r of report.results) expect(r.pass, `${r.name}: ${r.detail}`).toBe(true);
    expect(report.allPassed).toBe(true);
  });
});

describe('Cone frustum & 3D alignment', () => {
  it('satisfies exact area identity and round-trip L/R Chicago screw alignment', () => {
    const cL = computeConeFrustum(280, 45, 24, 1);
    const cR = computeConeFrustum(280, 60, 9, 1);
    expect(cL.valid && cR.valid).toBe(true);
    if (!cL.valid || !cR.valid) return;
    approx(cL.flatArea, cL.frustumLateralArea, 1e-6);
    const fL = mapWheelPointToFlat(cL, 220, 137.5, 180, 'left');
    const fR = mapWheelPointToFlat(cR, 220, 137.5, 180, 'right');
    const p3L = mapFlatPointTo3D(cL, fL.flatRadius, fL.flatAngleDeg, 12, 24, 180, 'left');
    const p3R = mapFlatPointTo3D(cR, fR.flatRadius, fR.flatAngleDeg, 12, 9, 180, 'right');
    approx(p3L.x, p3R.x, 1e-9);
    approx(p3L.y, p3R.y, 1e-9);
    expect(p3L.z).toBeLessThan(0);
    expect(p3R.z).toBeGreaterThan(0);
  });

  it('derives identical CTF & h in LTF mode vs direct CTF mode', () => {
    const wCtf = makeReferenceDiscWheel();
    const wLtf = structuredClone(wCtf);
    wLtf.hub.flangeEntryMode = 'ltf';
    wLtf.hub.ltfLeft = tracked(mm(142 / 2 - 33), 'measured');
    wLtf.hub.ltfRight = tracked(mm(142 / 2 - 18), 'measured');
    const d1 = deriveHubAndRimGeometry(wCtf, 1);
    const d2 = deriveHubAndRimGeometry(wLtf, 1);
    approx(d1.ctfLeft, d2.ctfLeft!, 1e-9);
    approx(d1.ctfRight, d2.ctfRight!, 1e-9);
    approx(d1.sides.left.h, d2.sides.left.h!, 1e-9);
    expect(d2.ctfLeftProvenance).toBe('derived');
  });
});

describe('3D spokes, live preview & sensitivity', () => {
  it('computes Rinard length with spoke-hole deduction and spoke-aligned holes', () => {
    const w = makeReferenceDiscWheel();
    const ev = evaluateWheel(w, 1, false);
    expect(ev.spokeModel.valid && ev.spokeModel.summary !== null).toBe(true);
    const sm = ev.spokeModel.summary!;
    approx(sm.left.rinardLengthAdjusted, sm.left.rinardLength - 1.3, 1e-9);
    const sp0 = ev.spokeModel.spokes.find(s => s.side === 'left' && s.index === 0)!;
    const hits = solveSpokeAtRadius(sp0, 250);
    expect(hits.length).toBe(1);
    expect(Math.abs(angleDiffDeg(hits[0]!.wheelAngleDeg, sp0.flangeAngleDeg))).toBeGreaterThan(5);
    expect(ev.valveAndAttachment.attachmentHoles.left.length).toBe(14);
    expect(ev.sensitivity!.find(r => r.key === 'rim.rimWidthAtContact')!.dScrewX.max!).toBeGreaterThan(3);
  });

  it('updates live partial 3D spoke preview immediately without loosening exportGate', () => {
    const w = createBlankWheel('rear');
    expect(buildSpokePreview3D(w, deriveHubAndRimGeometry(w, 1)).active).toBe(false);
    w.spokes.count = tracked(24, 'measured');
    w.spokes.crossesLeft = tracked(2, 'measured');
    const prev = buildSpokePreview3D(w, deriveHubAndRimGeometry(w, 1));
    expect(prev.active).toBe(true);
    expect(prev.isExact).toBe(false);
    expect(prev.spokes.length).toBe(24);
    approx(prev.alphaLeft, 60, 1e-9);
    approx(prev.alphaRight, 0, 1e-9);
    expect(evaluateWheel(w, 1, true).exportGate.canExport).toBe(false);
  });
});

describe('Smart auto-calc, provenance & export gate', () => {
  it('computes accurate disc-mount, ISO 5775 rim, and freehub standard estimates', () => {
    const std6 = computeDiscMountEstimate('6-bolt', 'external', 142);
    expect(std6.rotorInnerFaceFromLeftLocknut).toBe(15.4);
    expect(std6.minCenterHoleRadiusLeft).toBe(28);
    const boostCL = computeDiscMountEstimate('centerlock', 'internal', 148);
    expect(boostCL.rotorInnerFaceFromLeftLocknut).toBe(20.4);
    expect(boostCL.minCenterHoleRadiusLeft).toBe(22);

    const rimEst = computeRimEstimateFromBSDAndDepth(622, 50)!;
    expect(rimEst.innerRimDiameter).toBe(533);
    expect(rimEst.erd).toBe(539);
    expect(FREEHUB_SPECS.xdr.estimatedInboardFromRightLocknut).toBe(41);
    approx(estimateCogDiameterFromTeeth(34), 142.8, 0.5);
  });

  it('blocks export for unverified standard-estimate values until verified or acknowledged', () => {
    let w = makeReferenceDiscWheel();
    w = withTracked(w, 'hub.old', tracked(mm(142), 'standard-estimate', 'Rear 142 mm TA spec'));
    const blocked = evaluateWheel(w, 1, true, false);
    expect(blocked.exportGate.requiresEstimateAck).toBe(true);
    expect(blocked.exportGate.canExport).toBe(false);

    const acked = evaluateWheel(w, 1, true, true);
    expect(acked.exportGate.canExport).toBe(true);

    const overridden = withTracked(w, 'hub.old', tracked(mm(142), 'measured'));
    expect(evaluateWheel(overridden, 1, true, false).exportGate.canExport).toBe(true);
  });

  it('cascades rotor diameter changes to estimate/unset caliper & r_L fields without overwriting measured fields', () => {
    const pr2 = buildWheelBaseline('giant-pr2-25', 'rear');
    expect(pr2.clearance.rotor.diameter.value).toBe(140);
    expect(pr2.clearance.caliper.innerRadius.value).toBe(48);
    expect(pr2.clearance.caliper.outerRadius.value).toBe(78);
    expect(pr2.cone.left.r.value).toBe(80);

    // Changing rotor to 160 updates all three estimate fields
    const updated1 = cascadeRotorDiameter(pr2, 160);
    expect(updated1).toEqual(['caliper.innerRadius', 'caliper.outerRadius', 'cone.left.r']);
    expect(pr2.clearance.caliper.innerRadius.value).toBe(58);
    expect(pr2.clearance.caliper.outerRadius.value).toBe(88);
    expect(pr2.cone.left.r.value).toBe(90);

    // If user explicitly measured cone.left.r, cascading must NOT overwrite it
    pr2.cone.left.r = tracked(mm(95), 'measured');
    const updated2 = cascadeRotorDiameter(pr2, 140);
    expect(updated2).toEqual(['caliper.innerRadius', 'caliper.outerRadius']);
    expect(pr2.clearance.caliper.innerRadius.value).toBe(48);
    expect(pr2.clearance.caliper.outerRadius.value).toBe(78);
    expect(pr2.cone.left.r.value).toBe(95);
    expect(pr2.cone.left.r.provenance).toBe('measured');
  });

  it('blocks export on rotor collision', () => {
    const w = makeReferenceDiscWheel();
    w.cone.left.r = tracked(mm(45), 'measured');
    w.clearance.rotor.innerFaceFromLeftLocknut = tracked(mm(42), 'measured');
    const ev = evaluateWheel(w, 1, true);
    expect(ev.exportGate.canExport).toBe(false);
    expect(ev.collisions.some(c => c.includes('Brake Rotor'))).toBe(true);
  });

  it('provides complete, collision-free best-guess baselines for all 6 wheel sizes (Front & Rear) tagged standard-estimate and undoable', () => {
    expect(WHEEL_BASELINES.length).toBe(6);
    for (const spec of WHEEL_BASELINES) {
      for (const wk of ['front', 'rear'] as const) {
        const w = buildWheelBaseline(spec.id, wk);
        const ev = evaluateWheel(w, 1, true, false);
        expect(ev.missingInputs, `${spec.id} ${wk} missing`).toEqual([]);
        expect(ev.collisions, `${spec.id} ${wk} collisions`).toEqual([]);
        expect(ev.cones.left.valid, `${spec.id} ${wk} left cone`).toBe(true);
        expect(ev.cones.right.valid, `${spec.id} ${wk} right cone`).toBe(true);
        expect(ev.spokeModel.valid, `${spec.id} ${wk} spokeModel`).toBe(true);
        expect(ev.chicagoScrews.valid, `${spec.id} ${wk} chicagoScrews`).toBe(true);
        expect(ev.unverifiedEstimates.length, `${spec.id} ${wk} estimates`).toBeGreaterThan(20);
        expect(ev.exportGate.requiresEstimateAck).toBe(true);
        expect(ev.exportGate.canExport).toBe(false);

        const evAck = evaluateWheel(w, 1, true, true);
        expect(evAck.exportGate.canExport, `${spec.id} ${wk} acked export`).toBe(true);
      }
    }

    // Verify 1-step Undo reverts a Quick-Fill baseline load back to blank
    const store = new ProjectStore(createBlankProject());
    expect(store.project.wheels.rear.hub.old.value).toBeNull();
    store.commit('Load 650b Boost (Rear)', d => {
      d.wheels.rear = buildWheelBaseline('650b-boost-disc-25', 'rear');
      d.estimatesAcknowledged = false;
    });
    expect(store.project.wheels.rear.hub.old.value).toBe(148);
    expect(store.project.wheels.rear.hub.old.provenance).toBe('standard-estimate');
    expect(store.undo()).toBe(true);
    expect(store.project.wheels.rear.hub.old.value).toBeNull();
    expect(store.project.wheels.rear.hub.old.provenance).toBe('unset');
  });
});

describe('Undo / Redo immutable store & coalescing', () => {
  it('supports undo/redo round-trips, coalesces rapid keystrokes, and clears redo branch', () => {
    let t = 1000;
    const store = new ProjectStore(createBlankProject(), () => t);
    expect(store.snapshot.canUndo).toBe(false);

    // Rapid typing "5" -> "53" -> "533" coalesces into ONE undo step!
    store.commit('Edit Inner Rim Dia', d => { d.wheels.rear.rim.innerRimDiameter = tracked(mm(5), 'measured'); }, { coalesceKey: 'rim.inner' });
    t += 120;
    store.commit('Edit Inner Rim Dia', d => { d.wheels.rear.rim.innerRimDiameter = tracked(mm(53), 'measured'); }, { coalesceKey: 'rim.inner' });
    t += 120;
    store.commit('Edit Inner Rim Dia', d => { d.wheels.rear.rim.innerRimDiameter = tracked(mm(533), 'measured'); }, { coalesceKey: 'rim.inner' });

    expect(store.snapshot.undoCount).toBe(1);
    expect(store.project.wheels.rear.rim.innerRimDiameter.value).toBe(533);

    // Breaking coalesce or waiting > window creates a new step
    store.breakCoalesce();
    store.commit('Set Rim Overlap', d => { d.wheels.rear.rim.rimOverlap = tracked(mm(8), 'measured'); });
    expect(store.snapshot.undoCount).toBe(2);
    expect(store.snapshot.undoLabel).toBe('Set Rim Overlap');

    expect(store.undo()).toBe(true);
    expect(store.project.wheels.rear.rim.rimOverlap.value).toBeNull();
    expect(store.project.wheels.rear.rim.innerRimDiameter.value).toBe(533);
    expect(store.snapshot.canRedo).toBe(true);

    expect(store.redo()).toBe(true);
    expect(store.project.wheels.rear.rim.rimOverlap.value).toBe(8);

    // Undo then commit new branch clears redo stack
    store.undo();
    store.commit('Set Brake Type', d => { d.wheels.rear.brakeType = 'disc'; });
    expect(store.snapshot.canRedo).toBe(false);

    // History lists & multi-step jump (undoSteps / redoSteps)
    store.commit('Set Hub OLD', d => { d.wheels.rear.hub.old = tracked(mm(142), 'measured'); });
    expect(store.snapshot.undoHistory.map(h => h.label)).toEqual([
      'Set Hub OLD',
      'Set Brake Type',
      'Edit Inner Rim Dia'
    ]);
    expect(store.undoSteps(2)).toBe(2);
    expect(store.project.wheels.rear.hub.old.value).toBeNull();
    expect(store.project.wheels.rear.brakeType).toBeNull();
    expect(store.snapshot.redoHistory.map(h => h.label)).toEqual([
      'Set Brake Type',
      'Set Hub OLD'
    ]);
    expect(store.redoSteps(2)).toBe(2);
    expect(store.project.wheels.rear.hub.old.value).toBe(142);
    expect(store.project.wheels.rear.brakeType).toBe('disc');
  });
});

describe('Sheet nesting, exporters & v1 JSON migration', () => {
  it('detects sheet overlaps and packs cleanly without collisions', () => {
    const base = { width: mm(1219), height: mm(2438), thickness: mm(1), material: 'PP', cuttingGap: mm(5), edgeMargin: mm(10), items: [], cutouts: [] };
    const hit = evaluateSheetLayout({
      ...base,
      items: [{ id: 'c1', type: 'circle', label: 'A', x: mm(100), y: mm(100), radius: mm(95), innerRadius: mm(0) }]
    });
    expect(hit.valid).toBe(false);
    expect(hit.overlaps.some(o => o.type === 'margin')).toBe(true);

    const nest = autoNestMaxDiscs(base, { type: 'disc', id: 'd', label: 'RL', x: mm(0), y: mm(0), rotationDeg: deg(0), P: mm(290), p: mm(45), wedgeDeg: deg(4.5), R: mm(286), r: mm(44), h: mm(20) });
    expect(nest.count).toBeGreaterThanOrEqual(8);
    expect(nest.evaluation.valid).toBe(true);
  });

  it('produces valid SVG, metric DXF, and PDF with exact 100 mm square & xref byte offsets', () => {
    const cone = computeConeFrustum(275, 60, 20, 1, 'Rear Left');
    expect(cone.valid).toBe(true);
    if (!cone.valid) return;
    const seamCfg = createBlankWheel('rear').seam;
    seamCfg.angleDeg = tracked(deg(180), 'measured');
    seamCfg.stripWidth = tracked(mm(24), 'measured');
    seamCfg.holeEdgeOffset = tracked(mm(6), 'measured');
    seamCfg.holeCountPerSide = tracked(4, 'measured');
    seamCfg.holeDiameter = tracked(mm(4), 'measured');
    seamCfg.innerInset = tracked(mm(10), 'measured');
    seamCfg.outerInset = tracked(mm(10), 'measured');
    const seam = computeSeamAndStrip(cone, seamCfg, 'Left');
    const scene = buildExportScene({ mode: 'single-cover', cone, seamData: seam, holesList: [], valveHole: null, label: 'Rear Left' });

    expect(generateSVG(scene)).toContain('width="100" height="100"');
    expect(generateDXF(scene)).toContain('$INSUNITS\n70\n4');

    const { pdfText, pageCount } = generateTiledPDF(scene, { paper: 'A4', orientation: 'portrait', marginMm: mm(10), overlapMm: mm(10), skipBlank: true });
    expect(pageCount).toBeGreaterThanOrEqual(2);
    expect(pdfText).toContain('283.465 283.465 re S');
    const xrefIdx = pdfText.indexOf('xref\n');
    const startxref = Number(pdfText.match(/startxref\n(\d+)\n%%EOF/)![1]);
    expect(startxref).toBe(xrefIdx);
    const lines = pdfText.slice(xrefIdx).split('\n');
    const count = Number(lines[1]!.split(' ')[1]);
    for (let i = 1; i < count; i++) {
      const off = Number(lines[i + 2]!.slice(0, 10));
      expect(pdfText.slice(off, off + 20).startsWith(`${i} 0 obj\n`)).toBe(true);
    }
  });

  it('migrates legacy discsmith-project-v1 JSON to v2 with provenance preserved', () => {
    const legacy = {
      schemaVersion: 'discsmith-project-v1',
      name: 'My Old TT Wheel',
      activeWheel: 'rear',
      sheet: { width: 1219, height: 2438, thickness: 1, material: 'Polypropylene', cuttingGap: 5, edgeMargin: 10, items: [], cutouts: [] },
      wheels: {
        front: {},
        rear: {
          brakeType: 'disc',
          hub: { old: 142, ctfLeft: 33, ctfRight: 18 },
          rim: { rimDepth: 50, innerRimDiameter: 533 },
          provenance: { 'hub.old': 'prefilled', 'hub.ctfLeft': 'measured', 'rim.rimDepth': 'prefilled' }
        }
      }
    };
    const res = parseAndMigrateProject(JSON.stringify(legacy));
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.migratedFromV1).toBe(true);
    expect(res.project.schemaVersion).toBe('discsmith-project-v2');
    expect(res.project.wheels.rear.hub.old.provenance).toBe('standard-estimate');
    expect(res.project.wheels.rear.hub.old.value).toBe(142);
    expect(res.project.wheels.rear.hub.ctfLeft.provenance).toBe('measured');
    expect(res.project.wheels.rear.rim.rimDepth.provenance).toBe('standard-estimate');
    expect(res.project.wheels.rear.rim.innerRimDiameter.provenance).toBe('measured');

    expect(parseAndMigrateProject('not-json').ok).toBe(false);
    expect(parseAndMigrateProject('{"schemaVersion":"unknown"}').ok).toBe(false);
  });

  it('has complete compile-time checked FIELD_HELP entries', () => {
    expect(Object.keys(FIELD_HELP).length).toBeGreaterThanOrEqual(70);
  });

  it('finds spokes like R9, fields like PCD/r_L, screws, and formulas via searchApp', () => {
    const blank = createBlankProject();
    const blankEval = evaluateWheel(blank.wheels.rear, 1, true);
    const blankR9 = searchApp('R9', blank, blankEval);
    expect(blankR9.length).toBeGreaterThan(0);
    expect(blankR9[0]!.tab).toBe('spokes3d');
    expect(blankR9[0]!.explanation).toContain('Right');

    const proj = createBlankProject();
    proj.wheels.rear = buildWheelBaseline('giant-pr2-25', 'rear');
    const ev = evaluateWheel(proj.wheels.rear, 1, true);

    const liveR9 = searchApp('R9', proj, ev);
    expect(liveR9[0]!.spokeId).toBe('R9');
    expect(liveR9[0]!.selector).toBe('tr[data-spoke-id="R9"]');
    expect(liveR9[0]!.tab).toBe('spokes3d');
    expect(liveR9[0]!.explanation).toContain('3D clearance');

    const pcdHits = searchApp('PCD', proj, ev);
    expect(pcdHits.some(r => r.fieldPath === 'hub.pcdLeft' && r.tab === 'cone')).toBe(true);

    const screwHits = searchApp('Screw #1', proj, ev);
    expect(screwHits.some(r => r.kind === 'screw' && r.tab === 'clearance')).toBe(true);
  });
});
