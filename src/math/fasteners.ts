import {
  angleDiffDeg,
  deg,
  degToRad,
  fmt,
  isNum,
  mm,
  mm2,
  normDeg,
  radToDeg,
  type AttachmentHoleMapped,
  type BackingStripGeometry,
  type BarrelSolution,
  type ChicagoScrewResult,
  type ComponentClearanceCheck,
  type ComponentClearanceResult,
  type ConeFrustumResult,
  type DerivedHubRimResult,
  type FormulaEntry,
  type MissingInputEntry,
  type PlacedChicagoScrew,
  type SeamEdgeHole,
  type SeamStripResult,
  type SideKey,
  type SpokeModelResult,
  type StripHoleLocal,
  type ValveAttachmentResult,
  type ValveHoleMapped,
  type WheelConfig
} from '../types';
import { mapWheelPointToFlat } from './cone';
import { segmentToSegmentDistance3D, solveSpokeAtRadius } from './spokes';

/**
 * Solve Chicago screws joining Left and Right covers:
 *   grip(x) = z_inner,L(x) + z_inner,R(x) + 2*t = G0 - Gslope*x
 * Solves exact radius x for each available barrel length, checks 3D spoke/valve/seam clearance,
 * optimizes balanced spacing, and maps holes to mirrored Left & Right flat patterns.
 */
export function solveChicagoScrews(
  wheel: WheelConfig,
  derived: DerivedHubRimResult,
  coneLeft: ConeFrustumResult,
  coneRight: ConeFrustumResult,
  spokeModel: SpokeModelResult | null,
  sheetThickness: number | null
): ChicagoScrewResult {
  const cfg = wheel.chicagoScrews;
  const wTag = wheel.key === 'front' ? 'Front' : 'Rear';
  if (!cfg.enabled) {
    return { enabled: false, valid: true, missing: [], errors: [], warnings: [], barrelSolutions: [], activeSolution: null, screws: [], formulas: [] };
  }

  const missing: MissingInputEntry[] = [];
  const errors: string[] = [];
  const warnings: string[] = [];
  const formulas: FormulaEntry[] = [];

  const barrelLengths = cfg.barrelLengths.filter(v => isNum(v) && v > 0);
  const headDia = cfg.headDiameter.value;
  const barrelDia = cfg.barrelDiameter.value;
  const countVal = cfg.count.value;
  const rimEdgeMargin = cfg.rimEdgeMargin.value;
  const holeClearExtra = cfg.holeClearanceExtra.value;

  if (barrelLengths.length === 0) missing.push({ field: 'chicagoScrews.barrelLengths', label: `${wTag}: Available Chicago screw barrel lengths (comma-separated mm)` });
  if (!isNum(headDia) || headDia <= 0) missing.push({ field: 'chicagoScrews.headDiameter', label: `${wTag}: Chicago screw head diameter (mm)` });
  if (!isNum(barrelDia) || barrelDia <= 0) missing.push({ field: 'chicagoScrews.barrelDiameter', label: `${wTag}: Chicago screw barrel diameter (mm)` });
  if (!isNum(countVal) || countVal < 1 || !Number.isInteger(countVal)) missing.push({ field: 'chicagoScrews.count', label: `${wTag}: Number of Chicago screws (integer >= 1)` });
  if (!isNum(rimEdgeMargin) || rimEdgeMargin < 0) missing.push({ field: 'chicagoScrews.rimEdgeMargin', label: `${wTag}: Chicago screw clearance from inner rim edge (mm)` });
  if (!isNum(holeClearExtra) || holeClearExtra < 0) missing.push({ field: 'chicagoScrews.holeClearanceExtra', label: `${wTag}: Drill hole extra clearance over barrel diameter (enter 0 for nominal, mm)` });

  if (
    missing.length > 0 ||
    !coneLeft.valid ||
    !coneRight.valid ||
    !isNum(sheetThickness) ||
    !isNum(headDia) ||
    !isNum(barrelDia) ||
    !isNum(countVal) ||
    !isNum(rimEdgeMargin) ||
    !isNum(holeClearExtra)
  ) {
    return { enabled: true, valid: false, missing, errors, warnings, barrelSolutions: [], activeSolution: null, screws: [], formulas };
  }

  const sL = derived.sides.left;
  const sR = derived.sides.right;
  if (!isNum(sL.zR) || !isNum(sL.dzSigned) || !isNum(sR.zR) || !isNum(sR.dzSigned)) {
    return {
      enabled: true, valid: false, missing,
      errors: [`${wTag}: Both left and right axial cover profiles are required for Chicago screw grip solving.`],
      warnings, barrelSolutions: [], activeSolution: null, screws: [], formulas
    };
  }

  const bL = sL.dzSigned / (coneLeft.R - coneLeft.r);
  const aL = sL.zR + bL * coneLeft.R;
  const bR = sR.dzSigned / (coneRight.R - coneRight.r);
  const aR = sR.zR + bR * coneRight.R;

  const G0 = aL + aR + 2 * sheetThickness;
  const Gslope = bL + bR;

  const innerRimR = isNum(wheel.rim.innerRimDiameter.value)
    ? wheel.rim.innerRimDiameter.value / 2
    : Math.min(coneLeft.R, coneRight.R);
  const xMinAllowed = Math.max(coneLeft.r, coneRight.r) + headDia / 2 + 1;
  const xMaxAllowed = Math.min(coneLeft.R, coneRight.R, innerRimR - rimEdgeMargin) - headDia / 2;

  const gripAtMinX = G0 - Gslope * xMinAllowed;
  const gripAtMaxX = G0 - Gslope * xMaxAllowed;
  const feasibleGripMin = Math.min(gripAtMinX, gripAtMaxX);
  const feasibleGripMax = Math.max(gripAtMinX, gripAtMaxX);

  formulas.push({
    name: `${wTag} — Chicago screw grip equation`,
    symbol: 'grip(x) = z_inner,L(x) + z_inner,R(x) + 2 * t = G0 - slope * x',
    substituted: `grip(x) = (${fmt(aL, 3)} - ${fmt(bL, 5)}*x) + (${fmt(aR, 3)} - ${fmt(bR, 5)}*x) + 2*${fmt(sheetThickness, 2)} = ${fmt(G0, 3)} - ${fmt(Gslope, 5)}*x mm (feasible range [${fmt(feasibleGripMin, 2)}, ${fmt(feasibleGripMax, 2)}] mm for x in [${fmt(xMinAllowed, 1)}, ${fmt(xMaxAllowed, 1)}] mm)`,
    value: G0,
    unit: 'mm'
  });

  const barrelSolutions: BarrelSolution[] = barrelLengths.map(B => {
    if (Math.abs(Gslope) < 1e-7) {
      const match = Math.abs(G0 - B) <= 0.5;
      return {
        barrelLength: B,
        x: match ? mm((xMinAllowed + xMaxAllowed) / 2) : null,
        feasible: match && xMaxAllowed > xMinAllowed,
        status: match ? 'Constant grip (parallel covers)' : `Covers are parallel (constant grip ${fmt(G0, 2)} mm != ${fmt(B, 2)} mm)`,
        innerGap: mm(G0 - 2 * sheetThickness),
        grip: mm(G0)
      };
    }
    const x = (G0 - B) / Gslope;
    const innerGap = (aL - bL * x) + (aR - bR * x);
    const grip = innerGap + 2 * sheetThickness;
    let feasible = true;
    let status = 'Fits';
    if (x < xMinAllowed) {
      feasible = false;
      status = `Solved x = ${fmt(x, 1)} mm is inside inner hole limit (${fmt(xMinAllowed, 1)} mm) — barrel too long`;
    } else if (x > xMaxAllowed) {
      feasible = false;
      status = `Solved x = ${fmt(x, 1)} mm hits rim/outer edge limit (${fmt(xMaxAllowed, 1)} mm) — barrel too short`;
    }
    return {
      barrelLength: B,
      x: mm(x),
      feasible,
      status,
      innerGap: mm(innerGap),
      grip: mm(grip),
      zLeft: mm(aL - bL * x),
      zRight: mm(aR - bR * x),
      drillDiameter: mm(barrelDia + holeClearExtra),
      elongatedBoreLeft: mm((barrelDia + holeClearExtra) / coneLeft.cosPhi),
      elongatedBoreRight: mm((barrelDia + holeClearExtra) / coneRight.cosPhi)
    };
  });

  let activeSol = barrelSolutions.find(
    s => isNum(cfg.selectedBarrelLength) && Math.abs(s.barrelLength - cfg.selectedBarrelLength) < 1e-6
  ) ?? null;
  if (!activeSol) activeSol = barrelSolutions.find(s => s.feasible) ?? barrelSolutions[0] ?? null;

  if (!activeSol || !activeSol.feasible || !isNum(activeSol.x) || !isNum(activeSol.zLeft) || !isNum(activeSol.zRight)) {
    errors.push(`${wTag}: Selected Chicago screw barrel length (${activeSol ? fmt(activeSol.barrelLength, 1) : 'none'} mm) does not fit inside [${fmt(xMinAllowed, 1)}, ${fmt(xMaxAllowed, 1)}] mm (feasible barrel lengths: ${fmt(feasibleGripMin, 1)}–${fmt(feasibleGripMax, 1)} mm).`);
    return {
      enabled: true, valid: false, missing: [], errors, warnings,
      xMinAllowed: mm(xMinAllowed), xMaxAllowed: mm(xMaxAllowed),
      feasibleGripMin: mm(feasibleGripMin), feasibleGripMax: mm(feasibleGripMax),
      G0: mm(G0), Gslope,
      barrelSolutions, activeSolution: activeSol, screws: [], formulas
    };
  }

  const x = activeSol.x;
  const zLeft = activeSol.zLeft;
  const zRight = activeSol.zRight;
  const drillDia = activeSol.drillDiameter ?? mm(barrelDia + holeClearExtra);

  formulas.push({
    name: `${wTag} — Solved radius x for ${fmt(activeSol.barrelLength, 1)} mm barrel`,
    symbol: 'x = (G0 - B) / slope',
    substituted: `x = (${fmt(G0, 3)} - ${fmt(activeSol.barrelLength, 2)}) / ${fmt(Gslope, 5)} = ${fmt(x, 3)} mm (inner gap = ${fmt(activeSol.innerGap, 2)} mm + 2*${fmt(sheetThickness, 2)} = ${fmt(activeSol.grip, 2)} mm)`,
    value: x,
    unit: 'mm'
  });

  const spokeRad = isNum(wheel.spokes.spokeDiameter.value) ? wheel.spokes.spokeDiameter.value / 2 : 0;
  const barrelRad = barrelDia / 2;
  const headRad = headDia / 2;
  const seamAngle = wheel.seam.angleDeg.value;
  const seamHalfWidth = isNum(wheel.seam.stripWidth.value) ? wheel.seam.stripWidth.value / 2 : 0;
  const valveAngle = wheel.clearance.valve.angleDeg.value;
  const valveR = wheel.clearance.valve.holeCenterRadius.value;
  const valveRad = isNum(wheel.clearance.valve.holeDiameter.value) ? wheel.clearance.valve.holeDiameter.value / 2 : 0;
  const safety = isNum(wheel.clearance.minSafetyMargin.value) ? wheel.clearance.minSafetyMargin.value : 0;

  const evalAngle = (thetaDeg: number) => {
    const tNorm = normDeg(thetaDeg);
    const r = degToRad(tNorm);
    const sx = mm(x * Math.sin(r));
    const sy = mm(x * Math.cos(r));
    const P1 = { x: sx, y: sy, z: mm(-zLeft) };
    const P2 = { x: sx, y: sy, z: mm(zRight) };

    let minSpokeClear = Infinity;
    let nearestSpoke: string | null = null;
    if (spokeModel && spokeModel.valid) {
      for (const sp of spokeModel.spokes) {
        const d3 = segmentToSegmentDistance3D(P1, P2, sp.A, sp.B);
        const clr = d3 - barrelRad - spokeRad;
        if (clr < minSpokeClear) {
          minSpokeClear = clr;
          nearestSpoke = sp.id;
        }
      }
    }

    let valveClear = Infinity;
    if (isNum(valveAngle) && isNum(valveR)) {
      const vr = degToRad(valveAngle);
      valveClear = Math.hypot(sx - valveR * Math.sin(vr), sy - valveR * Math.cos(vr)) - headRad - valveRad;
    }

    let seamClear = Infinity;
    if (isNum(seamAngle)) {
      const dAngRad = Math.abs(angleDiffDeg(tNorm, seamAngle)) * (Math.PI / 180);
      seamClear = x * dAngRad - headRad - seamHalfWidth;
    }

    return {
      thetaDeg: tNorm,
      minSpokeClear,
      nearestSpoke,
      valveClear,
      seamClear,
      minClear: Math.min(minSpokeClear, valveClear, seamClear)
    };
  };

  type AngleEval = ReturnType<typeof evalAngle>;
  const K = countVal;
  const pitch = 360 / K;
  let bestReg: { base: number; worstClear: number; evals: AngleEval[] } | null = null;

  for (let base = 0; base < pitch; base += 0.25) {
    let worst = Infinity;
    const evals: AngleEval[] = [];
    for (let k = 0; k < K; k++) {
      const ev = evalAngle(base + k * pitch);
      evals.push(ev);
      if (ev.minClear < worst) worst = ev.minClear;
    }
    if (!bestReg || worst > bestReg.worstClear) {
      bestReg = { base, worstClear: worst, evals };
    }
  }

  let chosenEvals = bestReg!.evals;
  let isPerfectlyBalanced = true;

  if (bestReg!.worstClear < safety) {
    const adjusted: AngleEval[] = [];
    for (let k = 0; k < K; k++) {
      const orig = bestReg!.evals[k]!;
      if (orig.minClear >= safety) {
        adjusted.push(orig);
      } else {
        let bestCand = orig;
        let foundSafe = false;
        for (let delta = 0.5; delta <= pitch * 0.48; delta += 0.5) {
          for (const sgn of [1, -1]) {
            const cand = evalAngle(orig.thetaDeg + sgn * delta);
            if (cand.minClear >= safety) {
              bestCand = cand;
              foundSafe = true;
              break;
            }
            if (cand.minClear > bestCand.minClear) bestCand = cand;
          }
          if (foundSafe) break;
        }
        if (Math.abs(angleDiffDeg(bestCand.thetaDeg, orig.thetaDeg)) > 1e-4) isPerfectlyBalanced = false;
        adjusted.push(bestCand);
      }
    }
    chosenEvals = adjusted;
  }

  let sumSin = 0;
  let sumCos = 0;
  const screwCollisions: string[] = [];
  const screws: PlacedChicagoScrew[] = chosenEvals.map((ev, idx) => {
    const r = degToRad(ev.thetaDeg);
    sumSin += Math.sin(r);
    sumCos += Math.cos(r);
    const leftFlat = mapWheelPointToFlat(coneLeft, x, ev.thetaDeg, seamAngle, 'left');
    const rightFlat = mapWheelPointToFlat(coneRight, x, ev.thetaDeg, seamAngle, 'right');

    const issues: string[] = [];
    if (ev.minSpokeClear < safety) issues.push(`Spoke ${ev.nearestSpoke} clearance ${fmt(ev.minSpokeClear, 2)} mm < ${fmt(safety, 2)} mm`);
    if (ev.valveClear < safety) issues.push(`Valve clearance ${fmt(ev.valveClear, 2)} mm < ${fmt(safety, 2)} mm`);
    if (ev.seamClear < safety) issues.push(`Seam strip clearance ${fmt(ev.seamClear, 2)} mm < ${fmt(safety, 2)} mm`);
    if (issues.length > 0) {
      screwCollisions.push(`${wTag} Chicago screw #${idx + 1} (${fmt(ev.thetaDeg, 1)} deg): ${issues.join('; ')}`);
    }
    return {
      index: idx + 1,
      wheelAngleDeg: ev.thetaDeg,
      x,
      minSpokeClear: mm(ev.minSpokeClear),
      nearestSpoke: ev.nearestSpoke,
      valveClear: mm(ev.valveClear),
      seamClear: mm(ev.seamClear),
      minClear: mm(ev.minClear),
      drillDiameter: drillDia,
      leftFlat,
      rightFlat,
      issues
    };
  });

  for (let i = 0; i < screws.length; i++) {
    for (let j = i + 1; j < screws.length; j++) {
      const sA = screws[i]!;
      const sB = screws[j]!;
      const dAngRad = Math.abs(angleDiffDeg(sA.wheelAngleDeg, sB.wheelAngleDeg)) * (Math.PI / 180);
      const chord = 2 * x * Math.sin(dAngRad / 2);
      if (chord < headDia + 1) {
        screwCollisions.push(`${wTag} Chicago screws #${i + 1} and #${j + 1} heads overlap (center spacing ${fmt(chord, 1)} mm < ${fmt(headDia + 1, 1)} mm).`);
      }
    }
  }

  const imbalanceMagnitude = Math.hypot(sumSin, sumCos) / K;
  if (!isPerfectlyBalanced) {
    warnings.push(`${wTag}: Even ${K}-screw spacing was obstructed; adjusted screw angles (normalized static imbalance = ${(imbalanceMagnitude * 100).toFixed(1)}%). Consider adding counterweight or changing screw count.`);
  }

  const firstScrew = screws[0];
  if (firstScrew) {
    formulas.push({
      name: `${wTag} — Flat pattern mapping (Screw #1 example, Right cover)`,
      symbol: 'flatAngle = localWheelAngle * (R / P) ; flatRadius = P - (R - x) * L / (R - r)',
      substituted: `flatAngle = ${fmt(firstScrew.rightFlat.localWheelAngleDeg, 2)} * (${fmt(coneRight.R, 2)} / ${fmt(coneRight.P, 2)}) = ${fmt(firstScrew.rightFlat.flatAngleDeg, 2)} deg ; flatRadius = ${fmt(coneRight.P, 2)} - (${fmt(coneRight.R, 2)} - ${fmt(x, 2)}) * ${fmt(coneRight.L, 2)} / ${fmt(coneRight.R - coneRight.r, 2)} = ${fmt(firstScrew.rightFlat.flatRadius, 2)} mm`,
      value: firstScrew.rightFlat.flatRadius,
      unit: 'mm'
    });
  }

  errors.push(...screwCollisions);

  return {
    enabled: true,
    valid: errors.length === 0,
    missing: [],
    errors,
    warnings,
    xMinAllowed: mm(xMinAllowed),
    xMaxAllowed: mm(xMaxAllowed),
    feasibleGripMin: mm(feasibleGripMin),
    feasibleGripMax: mm(feasibleGripMax),
    G0: mm(G0),
    Gslope,
    barrelSolutions,
    activeSolution: activeSol,
    screws,
    isPerfectlyBalanced,
    imbalanceMagnitude,
    formulas
  };
}

/** Butt-seam backing strip (conformal curved or straight rect) & paired holes along slit edges. */
export function computeSeamAndStrip(
  cone: ConeFrustumResult,
  seamCfg: WheelConfig['seam'],
  sideLabel: string
): SeamStripResult {
  const missing: MissingInputEntry[] = [];
  const errors: string[] = [];
  const formulas: FormulaEntry[] = [];

  const angleDeg = seamCfg.angleDeg.value;
  const stripWidth = seamCfg.stripWidth.value;
  const holeEdgeOffset = seamCfg.holeEdgeOffset.value;
  const holeCountPerSide = seamCfg.holeCountPerSide.value;
  const holeDiameter = seamCfg.holeDiameter.value;
  const innerInset = seamCfg.innerInset.value;
  const outerInset = seamCfg.outerInset.value;

  if (!isNum(angleDeg)) missing.push({ field: 'seam.angleDeg', label: 'Seam wheel angle (deg)' });
  if (!isNum(stripWidth) || stripWidth <= 0) missing.push({ field: 'seam.stripWidth', label: 'Seam backing strip width (mm)' });
  if (!isNum(holeEdgeOffset) || holeEdgeOffset <= 0) missing.push({ field: 'seam.holeEdgeOffset', label: 'Seam paired hole offset from cut edge (mm)' });
  if (!isNum(holeCountPerSide) || holeCountPerSide < 2 || !Number.isInteger(holeCountPerSide)) {
    missing.push({ field: 'seam.holeCountPerSide', label: 'Seam hole pairs count (integer >= 2)' });
  }
  if (!isNum(holeDiameter) || holeDiameter <= 0) missing.push({ field: 'seam.holeDiameter', label: 'Seam hole diameter (mm)' });
  if (!isNum(innerInset) || innerInset < 0) missing.push({ field: 'seam.innerInset', label: 'Seam strip inner inset from p (mm)' });
  if (!isNum(outerInset) || outerInset < 0) missing.push({ field: 'seam.outerInset', label: 'Seam strip outer inset from P (mm)' });

  if (
    missing.length > 0 ||
    !cone.valid ||
    !isNum(stripWidth) ||
    !isNum(holeEdgeOffset) ||
    !isNum(holeCountPerSide) ||
    !isNum(holeDiameter) ||
    !isNum(innerInset) ||
    !isNum(outerInset)
  ) {
    return { valid: false, missing, errors, edgeAHoles: [], edgeBHoles: [], strip: null, formulas };
  }

  const pStrip = cone.p + innerInset;
  const PStrip = cone.P - outerInset;
  const stripLength = PStrip - pStrip;

  if (stripLength <= holeDiameter * 2) {
    errors.push(`${sideLabel}: Backing strip length (${fmt(stripLength, 1)} mm) is too short for insets.`);
  }
  if (holeEdgeOffset * 2 + holeDiameter >= stripWidth) {
    errors.push(`${sideLabel}: Seam strip width (${fmt(stripWidth, 1)} mm) is too narrow for paired holes at +/-${fmt(holeEdgeOffset, 1)} mm (dia ${fmt(holeDiameter, 1)} mm).`);
  }
  if (holeEdgeOffset <= holeDiameter * 0.6) {
    errors.push(`${sideLabel}: Seam hole edge offset (${fmt(holeEdgeOffset, 1)} mm) risks tear-out for ${fmt(holeDiameter, 1)} mm hole.`);
  }

  const edgeAHoles: SeamEdgeHole[] = [];
  const edgeBHoles: SeamEdgeHole[] = [];
  const stripHoles: StripHoleLocal[] = [];
  const nPairs = holeCountPerSide;
  const endMargin = Math.min(Math.max(holeDiameter * 1.5, 8), stripLength * 0.25);
  const rStart = pStrip + endMargin;
  const rEnd = PStrip - endMargin;

  for (let i = 0; i < nPairs; i++) {
    const frac = nPairs === 1 ? 0.5 : i / (nPairs - 1);
    const sRad = rStart + frac * (rEnd - rStart);
    const dAngRad = holeEdgeOffset / sRad;
    const dAngDeg = radToDeg(dAngRad);

    const angA = cone.wedgeDeg / 2 + dAngDeg;
    const angB = 360 - cone.wedgeDeg / 2 - dAngDeg;
    const aRad = degToRad(angA);
    const bRad = degToRad(angB);

    edgeAHoles.push({
      pairIndex: i + 1, side: 'A', flatRadius: mm(sRad), sheetAngleDeg: deg(angA),
      x: mm(sRad * Math.cos(aRad)), y: mm(sRad * Math.sin(aRad)), diameter: mm(holeDiameter)
    });
    edgeBHoles.push({
      pairIndex: i + 1, side: 'B', flatRadius: mm(sRad), sheetAngleDeg: deg(angB),
      x: mm(sRad * Math.cos(bRad)), y: mm(sRad * Math.sin(bRad)), diameter: mm(holeDiameter)
    });

    if (seamCfg.stripType === 'conformal') {
      stripHoles.push({
        pairIndex: i + 1, side: 'A', flatRadius: mm(sRad),
        x: mm(sRad * Math.cos(dAngRad) - pStrip), y: mm(sRad * Math.sin(dAngRad)), diameter: mm(holeDiameter)
      });
      stripHoles.push({
        pairIndex: i + 1, side: 'B', flatRadius: mm(sRad),
        x: mm(sRad * Math.cos(-dAngRad) - pStrip), y: mm(sRad * Math.sin(-dAngRad)), diameter: mm(holeDiameter)
      });
    } else {
      const lx = sRad - pStrip;
      stripHoles.push({ pairIndex: i + 1, side: 'A', x: mm(lx), y: mm(holeEdgeOffset), diameter: mm(holeDiameter) });
      stripHoles.push({ pairIndex: i + 1, side: 'B', x: mm(lx), y: mm(-holeEdgeOffset), diameter: mm(holeDiameter) });
    }
  }

  const halfArcAngleRad = (stripWidth / 2) / pStrip;
  const strip: BackingStripGeometry = {
    type: seamCfg.stripType,
    width: mm(stripWidth),
    length: mm(stripLength),
    pStrip: mm(pStrip),
    PStrip: mm(PStrip),
    halfArcAngleDeg: radToDeg(halfArcAngleRad),
    holes: stripHoles,
    area: mm2(seamCfg.stripType === 'conformal'
      ? halfArcAngleRad * (PStrip * PStrip - pStrip * pStrip)
      : stripWidth * stripLength)
  };

  formulas.push({
    name: `${sideLabel} — Butt-seam backing strip`,
    symbol: 'L_strip = (P - outerInset) - (p + innerInset) ; paired holes = 2 * N_pairs',
    substituted: `L_strip = (${fmt(cone.P, 2)} - ${fmt(outerInset, 1)}) - (${fmt(cone.p, 2)} + ${fmt(innerInset, 1)}) = ${fmt(stripLength, 2)} mm ; width = ${fmt(stripWidth, 1)} mm (${seamCfg.stripType}) ; ${nPairs} pairs at +/-${fmt(holeEdgeOffset, 1)} mm`,
    value: stripLength,
    unit: 'mm'
  });

  return { valid: errors.length === 0, missing: [], errors, edgeAHoles, edgeBHoles, strip, formulas };
}

/** Map valve hole(s) and spoke-aligned attachment holes onto Left & Right flat patterns. */
export function computeValveAndAttachmentHoles(
  wheel: WheelConfig,
  coneLeft: ConeFrustumResult,
  coneRight: ConeFrustumResult,
  spokeModel: SpokeModelResult | null
): ValveAttachmentResult {
  const wTag = wheel.key === 'front' ? 'Front' : 'Rear';
  const missing: MissingInputEntry[] = [];
  const errors: string[] = [];
  const warnings: string[] = [];
  const formulas: FormulaEntry[] = [];
  const seamAngle = isNum(wheel.seam.angleDeg.value) ? wheel.seam.angleDeg.value : 180;

  const v = wheel.clearance.valve;
  const vAngle = v.angleDeg.value;
  const vRadius = v.holeCenterRadius.value;
  const vDia = v.holeDiameter.value;

  if (!isNum(vAngle)) missing.push({ field: 'clearance.valve.angleDeg', label: `${wTag}: Valve angular position (deg)` });
  if (!isNum(vRadius) || vRadius <= 0) missing.push({ field: 'clearance.valve.holeCenterRadius', label: `${wTag}: Valve cutout center radius from axle (mm)` });
  if (!isNum(vDia) || vDia <= 0) missing.push({ field: 'clearance.valve.holeDiameter', label: `${wTag}: Valve access hole diameter (mm)` });

  const valveHoles: { left: ValveHoleMapped | null; right: ValveHoleMapped | null } = { left: null, right: null };
  if (isNum(vAngle) && isNum(vRadius) && isNum(vDia)) {
    const innerRimR = isNum(wheel.rim.innerRimDiameter.value) ? wheel.rim.innerRimDiameter.value / 2 : null;
    if (isNum(innerRimR) && vRadius + vDia / 2 > innerRimR) {
      errors.push(`${wTag}: Valve hole outer edge (${fmt(vRadius + vDia / 2, 1)} mm) encroaches into rim cavity (inner rim radius ${fmt(innerRimR, 1)} mm).`);
    }
    if (isNum(wheel.seam.angleDeg.value) && isNum(wheel.seam.stripWidth.value)) {
      const dAngRad = Math.abs(angleDiffDeg(vAngle, wheel.seam.angleDeg.value)) * (Math.PI / 180);
      const arcDist = vRadius * dAngRad;
      if (arcDist < vDia / 2 + wheel.seam.stripWidth.value / 2) {
        errors.push(`${wTag}: Valve hole overlaps butt-seam backing strip (arc separation ${fmt(arcDist, 1)} mm). Move seam opposite valve.`);
      }
    }

    for (const sideKey of ['left', 'right'] as SideKey[]) {
      const cone = sideKey === 'left' ? coneLeft : coneRight;
      if (!cone.valid) continue;
      if (vRadius - vDia / 2 <= cone.r) {
        errors.push(`${wTag} ${sideKey}: Valve hole intersects centre cutout r (${fmt(cone.r, 1)} mm).`);
      }
      const mapped = mapWheelPointToFlat(cone, vRadius, vAngle, seamAngle, sideKey);
      valveHoles[sideKey] = {
        ...mapped,
        wheelAngleDeg: normDeg(vAngle),
        wheelRadius: mm(vRadius),
        diameter: mm(vDia),
        isCutout: v.accessSide === 'both' || v.accessSide === sideKey,
        side: sideKey
      };
    }

    if (spokeModel && spokeModel.valid) {
      const vr = degToRad(vAngle);
      const vx = vRadius * Math.sin(vr);
      const vy = vRadius * Math.cos(vr);
      const spokeR = isNum(wheel.spokes.spokeDiameter.value) ? wheel.spokes.spokeDiameter.value / 2 : 0;
      for (const sp of spokeModel.spokes) {
        if (v.accessSide !== 'both' && sp.side !== v.accessSide) continue;
        for (const h of solveSpokeAtRadius(sp, vRadius)) {
          const dist2D = Math.hypot(h.x - vx, h.y - vy) - vDia / 2 - spokeR;
          if (dist2D < 0) {
            warnings.push(`${wTag}: Valve access cutout crosses directly over spoke ${sp.id} at radius ${fmt(vRadius, 1)} mm (overlap ${fmt(-dist2D, 1)} mm). Verify pump head access.`);
            break;
          }
        }
      }
    }
  }

  const att = wheel.clearance.attachmentHoles;
  const attachmentHoles: { left: AttachmentHoleMapped[]; right: AttachmentHoleMapped[] } = { left: [], right: [] };
  if (att.enabled) {
    const attR = att.radius.value;
    const attDia = att.holeDiameter.value;
    const attStride = att.everyNthSpoke.value;
    const attFlank = att.flankOffset.value;

    if (!isNum(attR) || attR <= 0) missing.push({ field: 'clearance.attachmentHoles.radius', label: `${wTag}: Attachment hole radius (mm)` });
    if (!isNum(attDia) || attDia <= 0) missing.push({ field: 'clearance.attachmentHoles.holeDiameter', label: `${wTag}: Attachment hole diameter (mm)` });
    if (!isNum(attStride) || attStride < 1 || !Number.isInteger(attStride)) {
      missing.push({ field: 'clearance.attachmentHoles.everyNthSpoke', label: `${wTag}: Attachment hole spoke stride (integer >= 1)` });
    }
    if (att.pattern === 'flanking-pair' && (!isNum(attFlank) || attFlank <= 0)) {
      missing.push({ field: 'clearance.attachmentHoles.flankOffset', label: `${wTag}: Flanking zip-tie offset from spoke (mm)` });
    }

    if (
      missing.length === 0 &&
      spokeModel &&
      spokeModel.valid &&
      isNum(attR) &&
      isNum(attDia) &&
      isNum(attStride) &&
      (att.pattern !== 'flanking-pair' || isNum(attFlank))
    ) {
      for (const sideKey of ['left', 'right'] as SideKey[]) {
        const cone = sideKey === 'left' ? coneLeft : coneRight;
        if (!cone.valid) continue;
        if (attR <= cone.r + attDia || attR >= cone.R - attDia) {
          errors.push(`${wTag} ${sideKey}: Attachment hole radius (${fmt(attR, 1)} mm) is outside cover span [${fmt(cone.r, 1)}, ${fmt(cone.R, 1)}] mm.`);
          continue;
        }
        const sideSpokes = spokeModel.spokes.filter(s => s.side === sideKey);
        for (let i = 0; i < sideSpokes.length; i += attStride) {
          const sp = sideSpokes[i]!;
          const hits = solveSpokeAtRadius(sp, attR);
          if (hits.length === 0) continue;
          const hit = hits[hits.length - 1]!;
          const offsets = att.pattern === 'flanking-pair'
            ? [-radToDeg(attFlank! / attR), radToDeg(attFlank! / attR)]
            : [0];
          for (const dAng of offsets) {
            const ang = normDeg(hit.wheelAngleDeg + dAng);
            const mapped = mapWheelPointToFlat(cone, attR, ang, seamAngle, sideKey);
            attachmentHoles[sideKey].push({
              spokeId: sp.id,
              wheelAngleDeg: ang,
              wheelRadius: mm(attR),
              diameter: mm(attDia),
              ...mapped
            });
          }
        }
      }
      formulas.push({
        name: `${wTag} — Spoke-aligned attachment holes`,
        symbol: 'Solve rho_spoke(u) = r_attach -> wheelAngle(r_attach) -> flatPattern',
        substituted: `Placed ${attachmentHoles.left.length} Left + ${attachmentHoles.right.length} Right holes at r = ${fmt(attR, 1)} mm (${att.pattern}, every ${attStride} spoke(s))`,
        value: attachmentHoles.left.length + attachmentHoles.right.length,
        unit: 'holes'
      });
    }
  }

  return { missing, errors, warnings, valveHoles, attachmentHoles, formulas };
}

/** Verify axial/radial clearances for brake rotor, caliper, rear cassette, and derailleur margin. */
export function evaluateComponentClearances(
  wheel: WheelConfig,
  derived: DerivedHubRimResult,
  coneLeft: ConeFrustumResult,
  coneRight: ConeFrustumResult,
  sheetThickness: number | null
): ComponentClearanceResult {
  const wTag = wheel.key === 'front' ? 'Front' : 'Rear';
  const missing: MissingInputEntry[] = [];
  const collisions: string[] = [];
  const warnings: string[] = [];
  const checks: ComponentClearanceCheck[] = [];
  const formulas: FormulaEntry[] = [];
  const clr = wheel.clearance;

  if (!isNum(clr.minSafetyMargin.value) || clr.minSafetyMargin.value < 0) {
    missing.push({ field: 'clearance.minSafetyMargin', label: `${wTag}: Minimum clearance safety margin (enter 0 for strict touch check, mm)` });
  }
  const safety = isNum(clr.minSafetyMargin.value) ? clr.minSafetyMargin.value : 0;
  const oldHalf = isNum(wheel.hub.old.value) ? wheel.hub.old.value / 2 : null;

  const coverOuterMag = (sideKey: SideKey, cone: Extract<ConeFrustumResult, { valid: true }>, rho: number): number => {
    const sInfo = derived.sides[sideKey];
    const zIn = sInfo.zR! + sInfo.dzSigned! * ((cone.R - rho) / (cone.R - cone.r));
    return zIn + (isNum(sheetThickness) ? sheetThickness / cone.cosPhi : 0);
  };

  if (wheel.brakeType === 'disc') {
    const rotDia = clr.rotor.diameter.value;
    const rotFromL = clr.rotor.innerFaceFromLeftLocknut.value;
    const calInR = clr.caliper.innerRadius.value;
    const calOutR = clr.caliper.outerRadius.value;
    const calFromL = clr.caliper.inboardFaceFromLeftLocknut.value;

    if (!isNum(rotDia) || rotDia <= 0) missing.push({ field: 'clearance.rotor.diameter', label: `${wTag}: Brake rotor diameter (mm)` });
    if (!isNum(rotFromL) || rotFromL < 0) missing.push({ field: 'clearance.rotor.innerFaceFromLeftLocknut', label: `${wTag}: Rotor inner face distance from left locknut (mm)` });
    if (!isNum(calInR) || calInR <= 0) missing.push({ field: 'clearance.caliper.innerRadius', label: `${wTag}: Caliper inner radial bound from axle (mm)` });
    if (!isNum(calOutR) || calOutR <= 0) missing.push({ field: 'clearance.caliper.outerRadius', label: `${wTag}: Caliper outer radial bound from axle (mm)` });
    if (!isNum(calFromL) || calFromL < 0) missing.push({ field: 'clearance.caliper.inboardFaceFromLeftLocknut', label: `${wTag}: Caliper inboard face distance from left locknut (mm)` });

    if (coneLeft.valid && isNum(oldHalf) && isNum(derived.sides.left.zR)) {
      if (isNum(rotDia) && isNum(rotFromL)) {
        const rotorR = rotDia / 2;
        const zRotorInnerMag = oldHalf - rotFromL;
        const rStart = coneLeft.r;
        const rEnd = Math.min(coneLeft.R, rotorR);
        if (rEnd <= rStart) {
          checks.push({
            component: 'Brake Rotor (Left)',
            status: 'clear',
            clearance: mm(coneLeft.r - rotorR),
            note: `Centre hole r (${fmt(coneLeft.r, 1)} mm) completely clears rotor radius (${fmt(rotorR, 1)} mm).`
          });
        } else {
          const zAtStart = coverOuterMag('left', coneLeft, rStart);
          const zAtEnd = coverOuterMag('left', coneLeft, rEnd);
          const maxCoverZ = Math.max(zAtStart, zAtEnd);
          const worstRho = zAtStart >= zAtEnd ? rStart : rEnd;
          const gap = zRotorInnerMag - maxCoverZ;
          const collides = gap < safety;
          formulas.push({
            name: `${wTag} — Rotor axial clearance (Left)`,
            symbol: 'gap_rotor = (OLD/2 - rotorFromLocknut) - z_coverOuter,L(rho)',
            substituted: `gap_rotor = (${fmt(oldHalf, 2)} - ${fmt(rotFromL, 2)}) - ${fmt(maxCoverZ, 2)} = ${fmt(gap, 2)} mm at rho = ${fmt(worstRho, 1)} mm`,
            value: gap,
            unit: 'mm'
          });
          checks.push({
            component: 'Brake Rotor (Left)',
            status: collides ? 'collision' : 'clear',
            clearance: mm(gap),
            atRadius: mm(worstRho),
            note: `Rotor inner face at z = ${fmt(zRotorInnerMag, 2)} mm vs cover outer face ${fmt(maxCoverZ, 2)} mm across [${fmt(rStart, 1)}, ${fmt(rEnd, 1)}] mm`
          });
          if (collides) {
            collisions.push(`${wTag} Left cover touches/violates Brake Rotor clearance: gap = ${fmt(gap, 2)} mm (< ${fmt(safety, 2)} mm margin) at radius ${fmt(worstRho, 1)} mm. Increase r_L past ${fmt(rotorR, 1)} mm or reduce hub standoff.`);
          }
        }
      }

      if (isNum(calInR) && isNum(calOutR) && isNum(calFromL)) {
        if (calOutR <= calInR) {
          collisions.push(`${wTag}: Caliper outerRadius (${fmt(calOutR, 1)}) must exceed innerRadius (${fmt(calInR, 1)}).`);
        } else {
          const zCalInboardMag = oldHalf - calFromL;
          const rStart = Math.max(coneLeft.r, calInR);
          const rEnd = Math.min(coneLeft.R, calOutR);
          if (rEnd <= rStart) {
            checks.push({
              component: 'Brake Caliper (Left)',
              status: 'clear',
              clearance: mm(Infinity),
              note: 'Cover radial span does not overlap caliper radial zone.'
            });
          } else {
            const zAtStart = coverOuterMag('left', coneLeft, rStart);
            const zAtEnd = coverOuterMag('left', coneLeft, rEnd);
            const maxCoverZ = Math.max(zAtStart, zAtEnd);
            const worstRho = zAtStart >= zAtEnd ? rStart : rEnd;
            const gap = zCalInboardMag - maxCoverZ;
            const collides = gap < safety;
            formulas.push({
              name: `${wTag} — Caliper axial clearance (Left)`,
              symbol: 'gap_caliper = (OLD/2 - caliperInboardFromLocknut) - z_coverOuter,L(rho)',
              substituted: `gap_caliper = (${fmt(oldHalf, 2)} - ${fmt(calFromL, 2)}) - ${fmt(maxCoverZ, 2)} = ${fmt(gap, 2)} mm at rho = ${fmt(worstRho, 1)} mm`,
              value: gap,
              unit: 'mm'
            });
            checks.push({
              component: 'Brake Caliper (Left)',
              status: collides ? 'collision' : 'clear',
              clearance: mm(gap),
              atRadius: mm(worstRho),
              note: `Caliper inboard face at z = ${fmt(zCalInboardMag, 2)} mm vs cover outer face ${fmt(maxCoverZ, 2)} mm across [${fmt(rStart, 1)}, ${fmt(rEnd, 1)}] mm`
            });
            if (collides) {
              collisions.push(`${wTag} Left cover touches/violates Brake Caliper clearance: gap = ${fmt(gap, 2)} mm (< ${fmt(safety, 2)} mm margin) at radius ${fmt(worstRho, 1)} mm.`);
            }
          }
        }
      }
    }
  }

  if (wheel.key === 'rear') {
    const cogDia = clr.cassette.largestCogDiameter.value;
    const cogFromR = clr.cassette.inboardFaceFromRightLocknut.value;
    const derMargin = clr.cassette.derailleurClearanceMargin.value;

    if (!isNum(cogDia) || cogDia <= 0) missing.push({ field: 'clearance.cassette.largestCogDiameter', label: 'Rear: Largest cassette cog outer diameter (mm)' });
    if (!isNum(cogFromR) || cogFromR < 0) missing.push({ field: 'clearance.cassette.inboardFaceFromRightLocknut', label: 'Rear: Cassette innermost face distance from right locknut (mm)' });
    if (!isNum(derMargin) || derMargin < 0) missing.push({ field: 'clearance.cassette.derailleurClearanceMargin', label: 'Rear: Rear derailleur extra inward margin (enter 0 if single-speed/none, mm)' });

    if (coneRight.valid && isNum(oldHalf) && isNum(derived.sides.right.zR) && isNum(cogDia) && isNum(cogFromR) && isNum(derMargin)) {
      const cogR = cogDia / 2;
      const zCogInboardMag = oldHalf - cogFromR;
      const rStart = coneRight.r;
      const rEnd = Math.min(coneRight.R, cogR);
      if (rEnd <= rStart) {
        checks.push({
          component: 'Cassette (Right)',
          status: 'clear',
          clearance: mm(coneRight.r - cogR),
          note: `Centre hole r_R (${fmt(coneRight.r, 1)} mm) clears largest cog radius (${fmt(cogR, 1)} mm).`
        });
      } else {
        const zAtStart = coverOuterMag('right', coneRight, rStart);
        const zAtEnd = coverOuterMag('right', coneRight, rEnd);
        const maxCoverZ = Math.max(zAtStart, zAtEnd);
        const worstRho = zAtStart >= zAtEnd ? rStart : rEnd;
        const rawGap = zCogInboardMag - maxCoverZ;
        const effectiveGap = rawGap - derMargin;
        const collides = effectiveGap < safety;
        formulas.push({
          name: 'Rear — Cassette & derailleur clearance (Right)',
          symbol: 'gap_cassette = (OLD/2 - cassetteFromLocknut) - z_coverOuter,R(rho) - derailleurMargin',
          substituted: `gap_cassette = (${fmt(oldHalf, 2)} - ${fmt(cogFromR, 2)}) - ${fmt(maxCoverZ, 2)} - ${fmt(derMargin, 2)} = ${fmt(effectiveGap, 2)} mm at rho = ${fmt(worstRho, 1)} mm`,
          value: effectiveGap,
          unit: 'mm'
        });
        checks.push({
          component: 'Cassette & Derailleur (Right)',
          status: collides ? 'collision' : 'clear',
          clearance: mm(effectiveGap),
          atRadius: mm(worstRho),
          note: `Cog inboard plane at z = ${fmt(zCogInboardMag, 2)} mm vs cover outer face ${fmt(maxCoverZ, 2)} mm (raw gap ${fmt(rawGap, 2)} mm, derailleur reserve ${fmt(derMargin, 2)} mm)`
        });
        if (collides) {
          collisions.push(`Rear Right cover touches/violates Cassette clearance: effective gap = ${fmt(effectiveGap, 2)} mm (< ${fmt(safety, 2)} mm margin) at radius ${fmt(worstRho, 1)} mm.`);
        } else if (rawGap < 5) {
          warnings.push(`Published Wheelbuilder AeroJacket advisory: Raw cassette-to-cover gap is ${fmt(rawGap, 2)} mm (< 5.0 mm rule of thumb for shifting/derailleur low-limit safety). Verify derailleur low-limit screw carefully.`);
        }
      }
    }
  }

  return { missing, collisions, warnings, checks, formulas };
}
