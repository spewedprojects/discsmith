import {
  EPS,
  deg,
  degToRad,
  fmt,
  isNum,
  mm,
  normDeg,
  radToDeg,
  type ConeFrustumResult,
  type DerivedHubRimResult,
  type FormulaEntry,
  type MissingInputEntry,
  type Point3D,
  type SideKey,
  type Spoke3D,
  type SpokeClearanceRecord,
  type SpokeClearanceResult,
  type SpokeClearanceSideSummary,
  type SpokeIntersectionHit,
  type SpokeModelResult,
  type SpokePreviewItem,
  type SpokePreviewResult,
  type SpokeSideSummary,
  type WheelConfig
} from '../types';

/**
 * Exact 3D spoke truss builder for all N spokes (N/2 Left, N/2 Right).
 * Flange-to-rim hole angle: alpha = 720 * crosses / spokes (deg).
 * Cross-checks 3D Euclidean length against Damon Rinard's Law of Cosines formula,
 * with optional spoke-hole diameter deduction (subtract d_hole / 2).
 */
export function buildSpokeModel3D(
  wheel: WheelConfig,
  derived: DerivedHubRimResult
): SpokeModelResult {
  const wTag = wheel.key === 'front' ? 'Front' : 'Rear';
  const missing: MissingInputEntry[] = [];
  const errors: string[] = [];
  const formulas: FormulaEntry[] = [];
  const sp = wheel.spokes;
  const hub = wheel.hub;
  const rim = wheel.rim;

  const countVal = sp.count.value;
  const crossL = sp.crossesLeft.value;
  const crossR = sp.crossesRight.value;
  const spokeDia = sp.spokeDiameter.value;
  const pcdL = hub.pcdLeft.value;
  const pcdR = hub.pcdRight.value;
  const flangeThick = hub.flangeThickness.value;
  const spokeHoleDia = hub.spokeHoleDiameter.value;
  const spokeHoleDeduction = isNum(spokeHoleDia) && spokeHoleDia > 0 ? spokeHoleDia / 2 : 0;

  if (!isNum(countVal) || countVal < 4 || countVal % 2 !== 0 || !Number.isInteger(countVal)) {
    missing.push({ field: 'spokes.count', label: `${wTag}: Total spoke count (even integer >= 4)` });
  }
  if (!isNum(crossL) || crossL < 0) missing.push({ field: 'spokes.crossesLeft', label: `${wTag}: Left crosses per side (0, 1, 2, 3, 4)` });
  if (!isNum(crossR) || crossR < 0) missing.push({ field: 'spokes.crossesRight', label: `${wTag}: Right crosses per side (0, 1, 2, 3, 4)` });
  if (!isNum(spokeDia) || spokeDia <= 0) missing.push({ field: 'spokes.spokeDiameter', label: `${wTag}: Spoke diameter (mm)` });
  if (!isNum(pcdL) || pcdL <= 0) missing.push({ field: 'hub.pcdLeft', label: `${wTag}: Left flange pitch diameter PCD_L (mm)` });
  if (!isNum(pcdR) || pcdR <= 0) missing.push({ field: 'hub.pcdRight', label: `${wTag}: Right flange pitch diameter PCD_R (mm)` });
  if (!isNum(flangeThick) || flangeThick < 0) missing.push({ field: 'hub.flangeThickness', label: `${wTag}: Hub flange thickness (enter 0 if centerline model, mm)` });

  if (
    missing.length > 0 ||
    !isNum(countVal) ||
    !isNum(crossL) ||
    !isNum(crossR) ||
    !isNum(spokeDia) ||
    !isNum(pcdL) ||
    !isNum(pcdR) ||
    !isNum(flangeThick) ||
    !isNum(rim.erd.value) ||
    !isNum(rim.spokeBedOffset.value) ||
    !isNum(derived.ctfLeft) ||
    !isNum(derived.ctfRight)
  ) {
    return { valid: false, missing, errors, spokes: [], summary: null, formulas };
  }

  const N = countVal;
  const perSide = N / 2;
  const rimR = rim.erd.value / 2;
  const zNipple = rim.spokeBedOffset.value;
  const valveAngle = isNum(wheel.clearance.valve.angleDeg.value) ? wheel.clearance.valve.angleDeg.value : 0;
  const stepAll = 360 / N;
  const stepSide = 720 / N;

  const alphaLeft = (720 * crossL) / N;
  const alphaRight = (720 * crossR) / N;

  formulas.push({
    name: `${wTag} Left — Flange-to-rim hole angle`,
    symbol: 'alpha_L = 720 * crosses_L / spokes',
    substituted: `alpha_L = 720 * ${fmt(crossL, 2)} / ${N} = ${fmt(alphaLeft, 3)} deg`,
    value: alphaLeft,
    unit: 'deg'
  });
  formulas.push({
    name: `${wTag} Right — Flange-to-rim hole angle`,
    symbol: 'alpha_R = 720 * crosses_R / spokes',
    substituted: `alpha_R = 720 * ${fmt(crossR, 2)} / ${N} = ${fmt(alphaRight, 3)} deg`,
    value: alphaRight,
    unit: 'deg'
  });

  if (alphaLeft >= 175 || alphaRight >= 175) {
    errors.push(`${wTag}: Cross count is geometrically impossible for ${N} spokes (alpha >= 175 deg).`);
  }

  const elbowAxialShift = flangeThick / 2 + spokeDia / 2;
  const spokes: Spoke3D[] = [];
  const summaryBySide = {} as { left: SpokeSideSummary; right: SpokeSideSummary };

  for (const sideKey of ['left', 'right'] as const) {
    const sideSign = sideKey === 'left' ? -1 : 1;
    const flangeR = (sideKey === 'left' ? pcdL : pcdR) / 2;
    const ctf = sideKey === 'left' ? derived.ctfLeft : derived.ctfRight;
    const alpha = sideKey === 'left' ? alphaLeft : alphaRight;
    const crosses = sideKey === 'left' ? crossL : crossR;
    const sideRimBaseOffset = valveAngle + (sideKey === 'left' ? stepAll * 0.5 : stepAll * 1.5);

    const effFlangeOffset = Math.abs(sideSign * ctf - zNipple);
    const alphaRad = degToRad(alpha);
    const rinardA = flangeR * Math.sin(alphaRad);
    const rinardB = rimR - flangeR * Math.cos(alphaRad);
    const rinardLength = Math.sqrt(rinardA * rinardA + rinardB * rinardB + effFlangeOffset * effFlangeOffset);
    const rinardLengthAdjusted = Math.max(0, rinardLength - spokeHoleDeduction);

    const deductNote = spokeHoleDeduction > 0
      ? ` - ${fmt(spokeHoleDia, 2)}/2 = ${fmt(rinardLengthAdjusted, 2)} mm`
      : '';
    formulas.push({
      name: `${wTag} ${sideKey === 'left' ? 'Left' : 'Right'} — Rinard 3D spoke length`,
      symbol: spokeHoleDeduction > 0
        ? 'S = sqrt((r_f*sin(alpha))^2 + (ERD/2 - r_f*cos(alpha))^2 + CTF_eff^2) - d_hole/2'
        : 'S = sqrt((r_f*sin(alpha))^2 + (ERD/2 - r_f*cos(alpha))^2 + CTF_eff^2)',
      substituted: `S = sqrt((${fmt(flangeR, 2)}*sin(${fmt(alpha, 2)}))^2 + (${fmt(rimR, 2)} - ${fmt(flangeR, 2)}*cos(${fmt(alpha, 2)}))^2 + ${fmt(effFlangeOffset, 2)}^2) = ${fmt(rinardLength, 2)} mm${deductNote}`,
      value: rinardLengthAdjusted,
      unit: 'mm'
    });

    const sideSpokes: Spoke3D[] = [];
    for (let i = 0; i < perSide; i++) {
      const dirSign = i % 2 === 0 ? 1 : -1;
      const rimAngleDeg = normDeg(sideRimBaseOffset + i * stepSide);
      const flangeAngleDeg = normDeg(rimAngleDeg - dirSign * alpha);

      let exitShift = 0;
      let headType = 'centerline';
      if (flangeThick > 0) {
        if (sp.lacingStyle === 'heads-in') {
          exitShift = elbowAxialShift;
          headType = 'heads-in (outboard shaft)';
        } else if (sp.lacingStyle === 'heads-out') {
          exitShift = -elbowAxialShift;
          headType = 'heads-out (inboard shaft)';
        } else {
          exitShift = i % 2 === 0 ? elbowAxialShift : -elbowAxialShift;
          headType = i % 2 === 0 ? 'heads-in (outboard shaft)' : 'heads-out (inboard shaft)';
        }
      }

      const zA = sideSign * (ctf + exitShift);
      const zB = zNipple;
      const aRad = degToRad(flangeAngleDeg);
      const bRad = degToRad(rimAngleDeg);
      const A: Point3D = { x: mm(flangeR * Math.sin(aRad)), y: mm(flangeR * Math.cos(aRad)), z: mm(zA) };
      const B: Point3D = { x: mm(rimR * Math.sin(bRad)), y: mm(rimR * Math.cos(bRad)), z: mm(zB) };
      const length3D = Math.hypot(B.x - A.x, B.y - A.y, B.z - A.z);

      const sObj: Spoke3D = {
        id: `${sideKey[0]!.toUpperCase()}${i + 1}`,
        side: sideKey,
        index: i,
        direction: dirSign > 0 ? 'leading' : 'trailing',
        headType,
        flangeAngleDeg,
        rimAngleDeg,
        flangeToRimAngleDeg: deg(alpha),
        crosses,
        flangeR: mm(flangeR),
        rimR: mm(rimR),
        A,
        B,
        length3D: mm(length3D),
        rinardLength: mm(rinardLength),
        rinardLengthAdjusted: mm(rinardLengthAdjusted)
      };
      spokes.push(sObj);
      sideSpokes.push(sObj);
    }

    summaryBySide[sideKey] = {
      count: perSide,
      crosses,
      alphaDeg: deg(alpha),
      flangeR: mm(flangeR),
      rimR: mm(rimR),
      rinardLength: mm(rinardLength),
      rinardLengthAdjusted: mm(rinardLengthAdjusted),
      spokeHoleDeduction: mm(spokeHoleDeduction),
      meanLength3D: mm(sideSpokes.reduce((s, x) => s + x.length3D, 0) / sideSpokes.length)
    };
  }

  return {
    valid: errors.length === 0,
    missing: [],
    errors,
    spokes,
    summary: summaryBySide,
    formulas
  };
}

/**
 * Live partial 3D spoke preview helper. Strictly visual — NEVER affects exportGate or clearances.
 * Renders immediately once spoke count >= 2 (including odd counts or one-side-only crosses).
 */
export function buildSpokePreview3D(
  wheel: WheelConfig,
  derived: DerivedHubRimResult
): SpokePreviewResult {
  const sp = wheel.spokes;
  const hub = wheel.hub;
  const rim = wheel.rim;
  const previewOnlyFields: string[] = [];

  const rawN = isNum(sp.count.value) ? Math.floor(sp.count.value) : 0;
  if (rawN < 2) {
    return {
      active: false,
      isExact: false,
      count: 0,
      alphaLeft: deg(0),
      alphaRight: deg(0),
      crossesLeftSet: false,
      crossesRightSet: false,
      spokeDiameter: mm(2),
      flangeRLeft: mm(29),
      flangeRRight: mm(29),
      ctfLeft: mm(33),
      ctfRight: mm(20),
      rimR: mm(280),
      old: mm(135),
      zNipple: mm(0),
      previewOnlyFields: ['Spoke Count'],
      spokes: []
    };
  }

  const N = Math.min(rawN, 72);
  const leftCount = Math.ceil(N / 2);
  const rightCount = Math.floor(N / 2);

  const old = isNum(hub.old.value) && hub.old.value > 0
    ? hub.old.value
    : (previewOnlyFields.push('Hub OLD'), wheel.key === 'front' ? 100 : 135);
  const ctfLeft = isNum(derived.ctfLeft) && derived.ctfLeft > 0
    ? derived.ctfLeft
    : (previewOnlyFields.push('Left CTF'), old * 0.25);
  const ctfRight = isNum(derived.ctfRight) && derived.ctfRight > 0
    ? derived.ctfRight
    : (previewOnlyFields.push('Right CTF'), wheel.key === 'front' ? old * 0.25 : old * 0.14);
  const pcdLeft = isNum(hub.pcdLeft.value) && hub.pcdLeft.value > 0
    ? hub.pcdLeft.value
    : (previewOnlyFields.push('Left PCD'), 58);
  const pcdRight = isNum(hub.pcdRight.value) && hub.pcdRight.value > 0
    ? hub.pcdRight.value
    : (previewOnlyFields.push('Right PCD'), 58);
  const flangeThick = isNum(hub.flangeThickness.value) && hub.flangeThickness.value >= 0
    ? hub.flangeThickness.value
    : (previewOnlyFields.push('Flange Thickness'), 0);
  const spokeDia = isNum(sp.spokeDiameter.value) && sp.spokeDiameter.value > 0
    ? sp.spokeDiameter.value
    : (previewOnlyFields.push('Spoke Dia'), 2.0);
  const rimR = isNum(rim.erd.value) && rim.erd.value > 0
    ? rim.erd.value / 2
    : (isNum(rim.innerRimDiameter.value) && rim.innerRimDiameter.value > 0
      ? (previewOnlyFields.push('ERD'), rim.innerRimDiameter.value / 2 + 3)
      : (previewOnlyFields.push('ERD'), 280));
  const zNipple = isNum(rim.spokeBedOffset.value) ? rim.spokeBedOffset.value : 0;
  const crossesLeftSet = isNum(sp.crossesLeft.value) && sp.crossesLeft.value >= 0;
  const crossesRightSet = isNum(sp.crossesRight.value) && sp.crossesRight.value >= 0;
  const crossesLeft = crossesLeftSet ? sp.crossesLeft.value! : (previewOnlyFields.push('Left Crosses'), 0);
  const crossesRight = crossesRightSet ? sp.crossesRight.value! : (previewOnlyFields.push('Right Crosses'), 0);

  const valveAngle = isNum(wheel.clearance.valve.angleDeg.value) ? wheel.clearance.valve.angleDeg.value : 0;
  const stepAll = 360 / N;
  const alphaLeft = (720 * crossesLeft) / N;
  const alphaRight = (720 * crossesRight) / N;
  const elbowAxialShift = flangeThick / 2 + spokeDia / 2;

  const spokes: SpokePreviewItem[] = [];
  for (const sideKey of ['left', 'right'] as const) {
    const count = sideKey === 'left' ? leftCount : rightCount;
    if (count <= 0) continue;
    const sideSign = sideKey === 'left' ? -1 : 1;
    const flangeR = (sideKey === 'left' ? pcdLeft : pcdRight) / 2;
    const ctf = sideKey === 'left' ? ctfLeft : ctfRight;
    const alpha = sideKey === 'left' ? alphaLeft : alphaRight;
    const sideStep = 360 / count;
    const sideRimBaseOffset = valveAngle + (sideKey === 'left' ? stepAll * 0.5 : stepAll * 1.5);
    const sideExactCross = sideKey === 'left' ? crossesLeftSet : crossesRightSet;

    for (let i = 0; i < count; i++) {
      const dirSign = i % 2 === 0 ? 1 : -1;
      const rimAngleDeg = normDeg(sideRimBaseOffset + i * sideStep);
      const flangeAngleDeg = normDeg(rimAngleDeg - dirSign * alpha);

      let exitShift = 0;
      let headType = 'centerline';
      if (flangeThick > 0) {
        if (sp.lacingStyle === 'heads-in') {
          exitShift = elbowAxialShift;
          headType = 'heads-in (outboard shaft)';
        } else if (sp.lacingStyle === 'heads-out') {
          exitShift = -elbowAxialShift;
          headType = 'heads-out (inboard shaft)';
        } else {
          exitShift = i % 2 === 0 ? elbowAxialShift : -elbowAxialShift;
          headType = i % 2 === 0 ? 'heads-in (outboard shaft)' : 'heads-out (inboard shaft)';
        }
      }

      const zA = sideSign * (ctf + exitShift);
      const aRad = degToRad(flangeAngleDeg);
      const bRad = degToRad(rimAngleDeg);
      spokes.push({
        id: `${sideKey[0]!.toUpperCase()}${i + 1}`,
        side: sideKey,
        index: i,
        direction: dirSign > 0 ? 'leading' : 'trailing',
        headType,
        isPreview: previewOnlyFields.length > 0 || !sideExactCross,
        isSideCrossSet: sideExactCross,
        flangeAngleDeg,
        rimAngleDeg,
        flangeToRimAngleDeg: deg(alpha),
        A: { x: mm(flangeR * Math.sin(aRad)), y: mm(flangeR * Math.cos(aRad)), z: mm(zA) },
        B: { x: mm(rimR * Math.sin(bRad)), y: mm(rimR * Math.cos(bRad)), z: mm(zNipple) }
      });
    }
  }

  return {
    active: true,
    isExact: previewOnlyFields.length === 0 && rawN >= 4 && rawN % 2 === 0,
    count: N,
    alphaLeft: deg(alphaLeft),
    alphaRight: deg(alphaRight),
    crossesLeftSet,
    crossesRightSet,
    spokeDiameter: mm(spokeDia),
    flangeRLeft: mm(pcdLeft / 2),
    flangeRRight: mm(pcdRight / 2),
    ctfLeft: mm(ctfLeft),
    ctfRight: mm(ctfRight),
    rimR: mm(rimR),
    old: mm(old),
    zNipple: mm(zNipple),
    previewOnlyFields,
    spokes
  };
}

/** Solve where a 3D spoke segment intersects a cylindrical radius targetR (mm). */
export function solveSpokeAtRadius(spoke: Spoke3D, targetR: number): SpokeIntersectionHit[] {
  const ax = spoke.A.x;
  const ay = spoke.A.y;
  const dx = spoke.B.x - ax;
  const dy = spoke.B.y - ay;
  const qa = dx * dx + dy * dy;
  const qb = 2 * (ax * dx + ay * dy);
  const qc = ax * ax + ay * ay - targetR * targetR;
  const disc = qb * qb - 4 * qa * qc;
  if (disc < -EPS || qa < EPS) return [];
  const s = Math.sqrt(Math.max(0, disc));
  const roots = [(-qb - s) / (2 * qa), (-qb + s) / (2 * qa)];
  const out: SpokeIntersectionHit[] = [];
  for (const u of roots) {
    if (u >= -1e-7 && u <= 1 + 1e-7) {
      const uc = Math.max(0, Math.min(1, u));
      const x = ax + uc * dx;
      const y = ay + uc * dy;
      const z = spoke.A.z + uc * (spoke.B.z - spoke.A.z);
      const angleDeg = normDeg(radToDeg(Math.atan2(x, y)));
      out.push({ u: uc, x: mm(x), y: mm(y), z: mm(z), rho: mm(Math.hypot(x, y)), wheelAngleDeg: angleDeg });
    }
  }
  return out;
}

/** Minimum 3D Euclidean distance between segments P1-P2 and Q1-Q2. */
export function segmentToSegmentDistance3D(P1: Point3D, P2: Point3D, Q1: Point3D, Q2: Point3D): number {
  const ux = P2.x - P1.x, uy = P2.y - P1.y, uz = P2.z - P1.z;
  const vx = Q2.x - Q1.x, vy = Q2.y - Q1.y, vz = Q2.z - Q1.z;
  const wx = P1.x - Q1.x, wy = P1.y - Q1.y, wz = P1.z - Q1.z;
  const a = ux * ux + uy * uy + uz * uz;
  const b = ux * vx + uy * vy + uz * vz;
  const c = vx * vx + vy * vy + vz * vz;
  const d = ux * wx + uy * wy + uz * wz;
  const e = vx * wx + vy * wy + vz * wz;
  const D = a * c - b * b;
  let sc: number, sN: number, sD = D;
  let tc: number, tN: number, tD = D;

  if (D < EPS) {
    sN = 0; sD = 1; tN = e; tD = c;
  } else {
    sN = b * e - c * d;
    tN = a * e - b * d;
    if (sN < 0) { sN = 0; tN = e; tD = c; }
    else if (sN > sD) { sN = sD; tN = e + b; tD = c; }
  }
  if (tN < 0) {
    tN = 0;
    if (-d < 0) sN = 0;
    else if (-d > a) sN = sD;
    else { sN = -d; sD = a; }
  } else if (tN > tD) {
    tN = tD;
    if (-d + b < 0) sN = 0;
    else if (-d + b > a) sN = sD;
    else { sN = -d + b; sD = a; }
  }
  sc = Math.abs(sN) < EPS ? 0 : sN / sD;
  tc = Math.abs(tN) < EPS ? 0 : tN / tD;
  return Math.hypot(wx + sc * ux - tc * vx, wy + sc * uy - tc * vy, wz + sc * uz - tc * vz);
}

/** Exact signed normal clearance from every spoke to its side's conical cover inner surface. */
export function computeSpokeClearances(
  spokeModel: SpokeModelResult | null,
  coneLeft: ConeFrustumResult,
  coneRight: ConeFrustumResult,
  derived: DerivedHubRimResult,
  spokeDiameter: number | null
): SpokeClearanceResult | null {
  if (!spokeModel || !spokeModel.valid) return null;
  const spokeRadius = isNum(spokeDiameter) ? spokeDiameter / 2 : 0;
  const perSpoke: SpokeClearanceRecord[] = [];
  const summary: { left: SpokeClearanceSideSummary | null; right: SpokeClearanceSideSummary | null } = {
    left: null,
    right: null
  };

  for (const sideKey of ['left', 'right'] as SideKey[]) {
    const cone = sideKey === 'left' ? coneLeft : coneRight;
    const sideInfo = derived.sides[sideKey];
    const sideSign = sideKey === 'left' ? -1 : 1;
    if (!cone.valid || !isNum(sideInfo.zR) || !isNum(sideInfo.dzSigned)) continue;

    const sideSpokes = spokeModel.spokes.filter(s => s.side === sideKey);
    let worstClearance = Infinity;
    let worstSpoke: SpokeClearanceRecord | null = null;
    let collisionCount = 0;

    const evalGap = (spoke: Spoke3D, u: number) => {
      const x = spoke.A.x + u * (spoke.B.x - spoke.A.x);
      const y = spoke.A.y + u * (spoke.B.y - spoke.A.y);
      const z = spoke.A.z + u * (spoke.B.z - spoke.A.z);
      const rho = Math.hypot(x, y);
      const zCoverInnerMag = sideInfo.zR! + sideInfo.dzSigned! * ((cone.R - rho) / (cone.R - cone.r));
      const zSpokeMag = sideSign * z;
      const axialGap = zCoverInnerMag - zSpokeMag;
      const normalClearance = axialGap * cone.cosPhi - spokeRadius;
      return { u, x, y, z, rho, axialGap, normalClearance };
    };

    for (const sp of sideSpokes) {
      const samples = 64;
      const validU: number[] = [];
      for (let k = 0; k <= samples; k++) {
        const u = k / samples;
        const x = sp.A.x + u * (sp.B.x - sp.A.x);
        const y = sp.A.y + u * (sp.B.y - sp.A.y);
        const rho = Math.hypot(x, y);
        if (rho >= cone.r - 1e-6 && rho <= cone.R + 1e-6) validU.push(u);
      }
      for (const hit of solveSpokeAtRadius(sp, cone.r)) validU.push(hit.u);
      for (const hit of solveSpokeAtRadius(sp, cone.R)) validU.push(hit.u);
      validU.sort((a, b) => a - b);

      if (validU.length === 0) {
        perSpoke.push({
          spokeId: sp.id,
          side: sideKey,
          overlapsCover: false,
          minClearance: mm(Infinity),
          axialGap: mm(Infinity),
          point: null,
          collides: false
        });
        continue;
      }

      let best = evalGap(sp, validU[0]!);
      let bestIdx = 0;
      for (let idx = 1; idx < validU.length; idx++) {
        const res = evalGap(sp, validU[idx]!);
        if (res.normalClearance < best.normalClearance) {
          best = res;
          bestIdx = idx;
        }
      }

      let uLo = validU[Math.max(0, bestIdx - 1)]!;
      let uHi = validU[Math.min(validU.length - 1, bestIdx + 1)]!;
      const gr = (Math.sqrt(5) - 1) / 2;
      for (let iter = 0; iter < 28 && uHi - uLo > 1e-7; iter++) {
        const u1 = uHi - gr * (uHi - uLo);
        const u2 = uLo + gr * (uHi - uLo);
        const g1 = evalGap(sp, u1);
        const g2 = evalGap(sp, u2);
        if (g1.normalClearance < g2.normalClearance) {
          uHi = u2;
          if (g1.normalClearance < best.normalClearance) best = g1;
        } else {
          uLo = u1;
          if (g2.normalClearance < best.normalClearance) best = g2;
        }
      }

      const collides = best.normalClearance <= 0;
      if (collides) collisionCount++;
      const record: SpokeClearanceRecord = {
        spokeId: sp.id,
        side: sideKey,
        headType: sp.headType,
        direction: sp.direction,
        overlapsCover: true,
        minClearance: mm(best.normalClearance),
        axialGap: mm(best.axialGap),
        atRadius: mm(best.rho),
        point: { x: mm(best.x), y: mm(best.y), z: mm(best.z) },
        collides
      };
      perSpoke.push(record);
      if (record.minClearance < worstClearance) {
        worstClearance = record.minClearance;
        worstSpoke = record;
      }
    }

    summary[sideKey] = {
      spokeCount: sideSpokes.length,
      minClearance: worstSpoke ? mm(worstClearance) : null,
      worstSpoke,
      collisionCount
    };
  }

  return { perSpoke, summary };
}
