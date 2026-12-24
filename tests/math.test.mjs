/**
 * @fileoverview Zero-dependency Node test suite for Wheel Disc Planner (DiscSmith).
 * Extracts the exact <script id="discsmith-math"> engine directly from index.html
 * and runs both the built-in self-test suite and exhaustive edge-case assertions.
 *
 * Run with: node --test tests/math.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const indexPath = path.resolve(__dirname, '..', 'index.html');

function loadMathEngine() {
  const html = fs.readFileSync(indexPath, 'utf8');
  const match = html.match(/<script\s+id="discsmith-math">([\s\S]*?)<\/script>/);
  assert.ok(match, 'Could not locate <script id="discsmith-math"> inside index.html');
  const sandbox = { Math, Number, Array, Object, Set, Map, JSON, String, Error, parseFloat, parseInt, isFinite };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(match[1], sandbox, { filename: 'index.html#discsmith-math' });
  assert.ok(sandbox.DiscSmithMath, 'DiscSmithMath was not attached to global scope');
  return sandbox.DiscSmithMath;
}

const M = loadMathEngine();

function approx(actual, expected, tol = 1e-6, label = '') {
  assert.ok(
    typeof actual === 'number' && Number.isFinite(actual) && Math.abs(actual - expected) <= tol,
    `${label}: expected ${expected} (+/-${tol}), received ${actual}`
  );
}

function makeReferenceDiscWheel() {
  const w = M.createBlankWheel('rear');
  w.brakeType = 'disc';
  w.hub.old = 142;
  w.hub.flangeEntryMode = 'ctf';
  w.hub.ctfLeft = 33;
  w.hub.ctfRight = 18;
  w.hub.pcdLeft = 58;
  w.hub.pcdRight = 58;
  w.hub.flangeThickness = 3.2;
  w.hub.standoffLeft = 4.5;
  w.hub.standoffRight = 4.5;
  w.rim.rimDepth = 50;
  w.rim.innerRimDiameter = 533;
  w.rim.rimWidthAtContact = 27;
  w.rim.rimOverlap = 8;
  w.rim.rimLateralOffset = 0;
  w.rim.spokeBedOffset = 0;
  w.rim.erd = 539;
  w.cone.left.r = 90;
  w.cone.right.r = 80;
  w.spokes.count = 28;
  w.spokes.crossesLeft = 2;
  w.spokes.crossesRight = 2;
  w.spokes.spokeDiameter = 2.0;
  w.clearance.minSafetyMargin = 1.0;
  w.clearance.rotor.diameter = 160;
  w.clearance.rotor.innerFaceFromLeftLocknut = 15.4;
  w.clearance.caliper.innerRadius = 58;
  w.clearance.caliper.outerRadius = 88;
  w.clearance.caliper.inboardFaceFromLeftLocknut = 26;
  w.clearance.cassette.largestCogDiameter = 140;
  w.clearance.cassette.inboardFaceFromRightLocknut = 40;
  w.clearance.cassette.derailleurClearanceMargin = 2;
  w.clearance.valve.angleDeg = 0;
  w.clearance.valve.holeCenterRadius = 246;
  w.clearance.valve.holeDiameter = 18;
  w.clearance.valve.accessSide = 'left';
  w.clearance.attachmentHoles.enabled = true;
  w.clearance.attachmentHoles.radius = 250;
  w.clearance.attachmentHoles.holeDiameter = 3;
  w.clearance.attachmentHoles.pattern = 'flanking-pair';
  w.clearance.attachmentHoles.flankOffset = 4;
  w.clearance.attachmentHoles.everyNthSpoke = 2;
  w.chicagoScrews.enabled = true;
  w.chicagoScrews.barrelLengths = [20, 28, 34, 40, 48];
  w.chicagoScrews.selectedBarrelLength = 34;
  w.chicagoScrews.headDiameter = 10;
  w.chicagoScrews.barrelDiameter = 5;
  w.chicagoScrews.count = 7;
  w.chicagoScrews.rimEdgeMargin = 8;
  w.chicagoScrews.holeClearanceExtra = 0.5;
  w.seam.angleDeg = 180;
  w.seam.stripType = 'conformal';
  w.seam.stripWidth = 24;
  w.seam.holeEdgeOffset = 6;
  w.seam.holeCountPerSide = 4;
  w.seam.holeDiameter = 4;
  w.seam.innerInset = 10;
  w.seam.outerInset = 10;
  return w;
}

test('Built-in browser self-test suite passes 100%', () => {
  const report = M.runSelfTests();
  for (const r of report.results) {
    assert.equal(r.pass, true, `Built-in test failed: ${r.name} -> ${r.detail}`);
  }
  assert.equal(report.allPassed, true);
  assert.ok(report.total >= 10, `Expected at least 10 built-in tests, got ${report.total}`);
});

test('Blank project contains zero hidden bike defaults', () => {
  const p = M.createBlankProject();
  assert.equal(p.sheet.width, 1219);
  assert.equal(p.sheet.height, 2438);
  assert.equal(p.sheet.thickness, 1);
  assert.equal(p.sheet.cuttingGap, null);
  assert.equal(p.sheet.edgeMargin, null);
  for (const wk of ['front', 'rear']) {
    const w = p.wheels[wk];
    assert.equal(w.brakeType, null);
    assert.equal(w.hub.old, null);
    assert.equal(w.hub.ctfLeft, null);
    assert.equal(w.hub.ctfRight, null);
    assert.equal(w.rim.innerRimDiameter, null);
    assert.equal(w.rim.rimDepth, null);
    assert.equal(w.rim.erd, null);
    assert.equal(w.cone.left.r, null);
    assert.equal(w.cone.right.r, null);
    assert.equal(w.spokes.count, null);
  }
});

test('LTF derivation mode produces identical CTF and h to direct CTF entry', () => {
  const wCtf = makeReferenceDiscWheel();
  const wLtf = JSON.parse(JSON.stringify(wCtf));
  wLtf.hub.flangeEntryMode = 'ltf';
  wLtf.hub.ctfLeft = null;
  wLtf.hub.ctfRight = null;
  wLtf.hub.ltfLeft = 142 / 2 - 33;  // 38 mm
  wLtf.hub.ltfRight = 142 / 2 - 18; // 53 mm

  const d1 = M.deriveHubAndRimGeometry(wCtf, 1);
  const d2 = M.deriveHubAndRimGeometry(wLtf, 1);
  approx(d1.ctfLeft, d2.ctfLeft, 1e-9, 'CTF_L');
  approx(d1.ctfRight, d2.ctfRight, 1e-9, 'CTF_R');
  approx(d1.sides.left.h, d2.sides.left.h, 1e-9, 'h_L');
  approx(d1.sides.right.h, d2.sides.right.h, 1e-9, 'h_R');
});

test('3D spoke-aligned attachment holes land precisely on crossed spoke path at r_attach', () => {
  const w = makeReferenceDiscWheel();
  const ev = M.evaluateWheel(w, 1, true);
  assert.ok(ev.spokeModel.valid);
  const sp0 = ev.spokeModel.spokes.find(s => s.side === 'left' && s.index === 0);
  const hits = M.solveSpokeAtRadius(sp0, 250);
  assert.equal(hits.length, 1);
  approx(hits[0].rho, 250, 1e-9, 'Solved intersection radius');
  // Crossed spoke angle at r=250 must differ from hub flange angle
  assert.ok(Math.abs(M.angleDiffDeg(hits[0].wheelAngleDeg, sp0.flangeAngleDeg)) > 5);
  // Flanking pair attachment holes should exist on both left and right covers
  assert.equal(ev.valveAndAttachment.attachmentHoles.left.length, 14); // 14 spokes / stride 2 * 2 flanking = 14
  assert.equal(ev.valveAndAttachment.attachmentHoles.right.length, 14);
});

test('Straight and conformal backing strips produce paired holes matching cover edge holes', () => {
  const cone = M.computeConeFrustum(274.5, 80, 24, 1, 'Rear Left');
  const cfg = {
    angleDeg: 180, stripType: 'conformal', stripWidth: 24,
    holeEdgeOffset: 6, holeCountPerSide: 5, holeDiameter: 4, innerInset: 10, outerInset: 10
  };
  const sConf = M.computeSeamAndStrip(cone, cfg, 'Left');
  assert.equal(sConf.valid, true);
  assert.equal(sConf.edgeAHoles.length, 5);
  assert.equal(sConf.edgeBHoles.length, 5);
  assert.equal(sConf.strip.holes.length, 10);

  // Verify conformal strip hole spacing matches cover edge hole radius identically
  for (let i = 0; i < 5; i++) {
    approx(sConf.strip.holes[i * 2].flatRadius, sConf.edgeAHoles[i].flatRadius, 1e-9, `Conformal hole ${i} radius`);
  }

  const sRect = M.computeSeamAndStrip(cone, { ...cfg, stripType: 'straight' }, 'Left');
  assert.equal(sRect.valid, true);
  assert.equal(sRect.strip.holes.length, 10);
  approx(sRect.strip.area, 24 * sRect.strip.length, 1e-6, 'Straight strip area');
});

test('+/-1 mm measurement sensitivity detects large Chicago screw radius leverage', () => {
  const w = makeReferenceDiscWheel();
  const ev = M.evaluateWheel(w, 1, false);
  assert.ok(Array.isArray(ev.sensitivity) && ev.sensitivity.length >= 10);

  const rimWidthRow = ev.sensitivity.find(r => r.key === 'rim.rimWidthAtContact');
  assert.ok(rimWidthRow, 'rimWidthAtContact sensitivity row present');
  assert.ok(rimWidthRow.dScrewX.max > 3, `Expected +/-1 mm rim width to shift screw radius by > 3 mm, got ${rimWidthRow.dScrewX.max}`);

  const overlapRow = ev.sensitivity.find(r => r.key === 'rim.rimOverlap');
  assert.ok(overlapRow);
  approx(overlapRow.dL_L.plus, 1.0, 0.05, 'Overlap +1 mm increases slant L by ~1 mm');
});

test('Sheet overlap detection catches margin violation, cut-out overlap, and pair collision', () => {
  const baseSheet = { width: 1219, height: 2438, thickness: 1, cuttingGap: 5, edgeMargin: 10, items: [], cutouts: [] };

  // Violating margin
  const mEval = M.evaluateSheetLayout({
    ...baseSheet,
    items: [{ id: 'c1', type: 'circle', x: 100, y: 100, radius: 95, label: 'Near Edge' }]
  });
  assert.equal(mEval.valid, false);
  assert.ok(mEval.overlaps.some(o => o.type === 'margin'));

  // Overlapping cut-out
  const cutEval = M.evaluateSheetLayout({
    ...baseSheet,
    items: [{ id: 'c1', type: 'circle', x: 300, y: 300, radius: 100, label: 'Disc' }],
    cutouts: [{ id: 'x1', type: 'cutout-rect', x: 380, y: 300, width: 60, height: 60, label: 'Damaged' }]
  });
  assert.equal(cutEval.valid, false);
  assert.ok(cutEval.overlaps.some(o => o.type === 'cutout'));

  // Pair gap < 5 mm
  const pairEval = M.evaluateSheetLayout({
    ...baseSheet,
    items: [
      { id: 'c1', type: 'circle', x: 300, y: 300, radius: 100, label: 'A' },
      { id: 'c2', type: 'circle', x: 503, y: 300, radius: 100, label: 'B' } // gap = 3 mm < 5 mm
    ]
  });
  assert.equal(pairEval.valid, false);
  assert.ok(pairEval.overlaps.some(o => o.type === 'pair'));

  // Clean layout with 6 mm gap passes
  const okEval = M.evaluateSheetLayout({
    ...baseSheet,
    items: [
      { id: 'c1', type: 'circle', x: 300, y: 300, radius: 100, label: 'A' },
      { id: 'c2', type: 'circle', x: 506, y: 300, radius: 100, label: 'B' } // gap = 6 mm >= 5 mm
    ]
  });
  assert.equal(okEval.valid, true);
  assert.equal(okEval.pieceCount, 2);
});

test('PDF xref byte offsets point accurately to every obj header', () => {
  const cone = M.computeConeFrustum(275, 60, 20, 1, 'Rear Left');
  const scene = M.buildExportScene('single-cover', { cone, seamData: null, holesList: [], valveHole: null, label: 'Rear Left' });
  const { pdfText, pageCount } = M.generateTiledPDF(scene, { paper: 'A4', orientation: 'portrait', marginMm: 10, overlapMm: 10, skipBlank: true });
  assert.ok(pageCount >= 2);
  const xrefIdx = pdfText.indexOf('xref\n');
  assert.ok(xrefIdx > 0);
  const startxrefMatch = pdfText.match(/startxref\n(\d+)\n%%EOF/);
  assert.ok(startxrefMatch);
  assert.equal(Number(startxrefMatch[1]), xrefIdx, 'startxref byte offset must match xref position');

  const lines = pdfText.slice(xrefIdx).split('\n');
  const count = Number(lines[1].split(' ')[1]);
  for (let i = 1; i < count; i++) {
    const off = Number(lines[i + 2].slice(0, 10));
    assert.ok(pdfText.slice(off, off + 20).startsWith(`${i} 0 obj\n`), `Object ${i} offset ${off} mismatch`);
  }
});

test('Embedded <script id="discsmith-app"> parses with zero syntax errors', () => {
  const html = fs.readFileSync(indexPath, 'utf8');
  const match = html.match(/<script\s+id="discsmith-app">([\s\S]*?)<\/script>/);
  assert.ok(match, 'Could not locate <script id="discsmith-app"> inside index.html');
  assert.doesNotThrow(() => new vm.Script(match[1], { filename: 'index.html#discsmith-app' }));
});

test('Live 3D spoke preview updates immediately as spokes and crosses are entered (without affecting exportGate)', () => {
  const p = M.createBlankProject();
  const w = p.wheels.rear;

  // Before spoke count: inactive
  const p0 = M.buildSpokePreview3D(w, M.deriveHubAndRimGeometry(w, 1));
  assert.equal(p0.active, false);

  // As soon as user enters ONLY spoke count = 24, 24 preview spokes render immediately!
  w.spokes.count = 24;
  const d1 = M.deriveHubAndRimGeometry(w, 1);
  const p1 = M.buildSpokePreview3D(w, d1);
  assert.equal(p1.active, true);
  assert.equal(p1.isExact, false);
  assert.equal(p1.spokes.length, 24);
  assert.ok(p1.previewOnlyFields.length > 0, 'Must clearly track preview stand-in fields');
  // Export gate must STILL block strictly!
  const evStrict = M.evaluateWheel(w, 1, true);
  assert.equal(evStrict.exportGate.canExport, false);
  assert.equal(evStrict.spokeModel.valid, false);

  // Adding crossesLeft = 2 immediately updates Left spoke angle while Right stays preview radial
  w.spokes.crossesLeft = 2;
  const p2 = M.buildSpokePreview3D(w, d1);
  approx(p2.alphaLeft, (720 * 2) / 24, 1e-9, 'Live Left angle 720*2/24 = 60 deg');
  approx(p2.alphaRight, 0, 1e-9, 'Right angle still 0 until set');
  assert.equal(p2.spokes.find(s => s.side === 'left').isSideCrossSet, true);
  assert.equal(p2.spokes.find(s => s.side === 'right').isSideCrossSet, false);

  // Odd custom spoke count (e.g. 21) previews cleanly without throwing
  w.spokes.count = 21;
  const pOdd = M.buildSpokePreview3D(w, d1);
  assert.equal(pOdd.spokes.length, 21);

  // Full valid wheel flips preview isExact === true
  const full = makeReferenceDiscWheel();
  const pFull = M.buildSpokePreview3D(full, M.deriveHubAndRimGeometry(full, 1));
  assert.equal(pFull.isExact, true);
  assert.equal(pFull.previewOnlyFields.length, 0);
  assert.equal(pFull.spokes.length, 28);
});

test('Every form field in index.html has a matching plain-English FIELD_HELP tooltip entry', () => {
  const html = fs.readFileSync(indexPath, 'utf8');
  const helpBlockMatch = html.match(/const FIELD_HELP = \{([\s\S]*?)\n  \};/);
  assert.ok(helpBlockMatch, 'FIELD_HELP dictionary must exist');
  const helpKeys = new Set([...helpBlockMatch[1].matchAll(/^\s*'([^']+)':\s*\{/gm)].map(m => m[1]));

  const numPaths = [...html.matchAll(/numFieldHTML\(\{[^}]*path:\s*'([^']+)'/g)].map(m => m[1]);
  assert.ok(numPaths.length >= 30, `Expected >= 30 numFieldHTML fields, found ${numPaths.length}`);
  for (const p of numPaths) {
    assert.ok(helpKeys.has(p), `Missing FIELD_HELP entry for field "${p}"`);
  }

  const explicitHelp = [...html.matchAll(/infoBtnHTML\('([^']+)'/g)].map(m => m[1]);
  for (const k of explicitHelp) {
    assert.ok(helpKeys.has(k), `Missing FIELD_HELP entry for info button "${k}"`);
  }
});
