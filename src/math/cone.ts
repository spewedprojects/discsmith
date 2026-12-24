import {
  deg,
  degToRad,
  fmt,
  isNum,
  mm,
  mm2,
  normDeg,
  rad,
  radToDeg,
  type ConeFrustumResult,
  type ConeFrustumValid,
  type FlatPoint,
  type FormulaEntry,
  type Rewrapped3DPoint,
  type SideKey
} from '../types';

/**
 * Exact conical frustum flat-pattern development:
 *   L = sqrt((R - r)^2 + h^2)
 *   P = L * R / (R - r)
 *   p = P - L  (= L * r / (R - r))
 *   wedgeDeg = 360 * (1 - R / P)
 * Handles the flat disc limit h = 0 smoothly without division by zero.
 */
export function computeConeFrustum(
  R: number | null,
  r: number | null,
  h: number | null,
  sheetThickness?: number | null,
  label = 'Cover'
): ConeFrustumResult {
  const errors: string[] = [];
  if (!isNum(R) || R <= 0) errors.push(`${label}: Outer radius R must be > 0 mm`);
  if (!isNum(r) || r < 0) errors.push(`${label}: Inner hole radius r must be >= 0 mm`);
  if (!isNum(h) || h < 0) errors.push(`${label}: Cone height h must be >= 0 mm`);
  if (isNum(R) && isNum(r) && R <= r) {
    errors.push(`${label}: Outer radius R (${fmt(R)}) must be greater than inner radius r (${fmt(r)})`);
  }

  if (errors.length > 0 || !isNum(R) || !isNum(r) || !isNum(h)) {
    return { valid: false, errors, R: R ?? undefined, r: r ?? undefined, h: h ?? undefined, formulas: [] };
  }

  const radialSpan = R - r;
  const L = Math.hypot(radialSpan, h);
  const P = (L * R) / radialSpan;
  const p = P - L;
  const ratioRP = R / P;
  const wedgeDegVal = 360 * (1 - ratioRP);
  const wedgeRadVal = degToRad(wedgeDegVal);
  const keepDegVal = 360 - wedgeDegVal;
  const keepRadVal = degToRad(keepDegVal);

  const slopeRadVal = Math.atan2(h, radialSpan);
  const slopeDegVal = radToDeg(slopeRadVal);
  const cosPhi = radialSpan / L;
  const sinPhi = h / L;

  const outerArcGap = 2 * Math.PI * (P - R);
  const outerChordGap = 2 * P * Math.sin(wedgeRadVal / 2);
  const innerArcGap = 2 * Math.PI * (p - r);
  const innerChordGap = 2 * p * Math.sin(wedgeRadVal / 2);

  const flatAreaVal = (keepDegVal / 360) * Math.PI * (P * P - p * p);
  const frustumLateralAreaVal = Math.PI * (R + r) * L;
  const t = isNum(sheetThickness) && sheetThickness > 0 ? sheetThickness : 0;
  const axialSheetThickness = t / cosPhi;
  const neutralAxisDeltaP = 0.5 * t * Math.tan(slopeRadVal);

  const formulas: FormulaEntry[] = [
    {
      name: `${label} — Slant length L`,
      symbol: 'L = sqrt((R - r)^2 + h^2)',
      substituted: `L = sqrt((${fmt(R, 3)} - ${fmt(r, 3)})^2 + ${fmt(h, 3)}^2) = sqrt(${fmt(radialSpan, 3)}^2 + ${fmt(h, 3)}^2) = ${fmt(L, 3)} mm`,
      value: L,
      unit: 'mm'
    },
    {
      name: `${label} — Flat outer radius P`,
      symbol: 'P = L * R / (R - r)',
      substituted: `P = ${fmt(L, 3)} * ${fmt(R, 3)} / (${fmt(R, 3)} - ${fmt(r, 3)}) = ${fmt(P, 3)} mm`,
      value: P,
      unit: 'mm'
    },
    {
      name: `${label} — Flat inner radius p`,
      symbol: 'p = P - L',
      substituted: `p = ${fmt(P, 3)} - ${fmt(L, 3)} = ${fmt(p, 3)} mm`,
      value: p,
      unit: 'mm'
    },
    {
      name: `${label} — Wedge angle to remove`,
      symbol: 'theta_wedge = 360 * (1 - R / P)',
      substituted: `theta_wedge = 360 * (1 - ${fmt(R, 3)} / ${fmt(P, 3)}) = ${fmt(wedgeDegVal, 3)} deg (retained sector = ${fmt(keepDegVal, 3)} deg)`,
      value: wedgeDegVal,
      unit: 'deg'
    },
    {
      name: `${label} — Butt-seam outer gap width`,
      symbol: 'gap_chord = 2 * P * sin(theta_wedge / 2) ; gap_arc = 2 * pi * (P - R)',
      substituted: `chord = 2 * ${fmt(P, 3)} * sin(${fmt(wedgeDegVal / 2, 3)} deg) = ${fmt(outerChordGap, 3)} mm ; arc = 2*pi*(${fmt(P, 3)} - ${fmt(R, 3)}) = ${fmt(outerArcGap, 3)} mm`,
      value: outerChordGap,
      unit: 'mm'
    },
    {
      name: `${label} — Butt-seam inner gap width`,
      symbol: 'gap_inner_chord = 2 * p * sin(theta_wedge / 2) ; gap_inner_arc = 2 * pi * (p - r)',
      substituted: `chord = ${fmt(innerChordGap, 3)} mm ; arc = ${fmt(innerArcGap, 3)} mm`,
      value: innerChordGap,
      unit: 'mm'
    },
    {
      name: `${label} — Cone slope & surface area`,
      symbol: 'phi = atan(h / (R - r)) ; Area = pi * (R + r) * L',
      substituted: `phi = ${fmt(slopeDegVal, 3)} deg ; Area = pi * (${fmt(R, 2)} + ${fmt(r, 2)}) * ${fmt(L, 2)} = ${fmt(frustumLateralAreaVal, 1)} mm^2 (neutral-axis bend note: +/-${fmt(neutralAxisDeltaP, 3)} mm)`,
      value: frustumLateralAreaVal,
      unit: 'mm^2'
    }
  ];

  return {
    valid: true,
    errors: [],
    R: mm(R),
    r: mm(r),
    h: mm(h),
    radialSpan: mm(radialSpan),
    L: mm(L),
    P: mm(P),
    p: mm(p),
    ratioRP,
    wedgeDeg: deg(wedgeDegVal),
    wedgeRad: wedgeRadVal,
    keepDeg: deg(keepDegVal),
    keepRad: keepRadVal,
    slopeRad: rad(slopeRadVal),
    slopeDeg: slopeDegVal,
    cosPhi,
    sinPhi,
    outerArcGap: mm(outerArcGap),
    outerChordGap: mm(outerChordGap),
    innerArcGap: mm(innerArcGap),
    innerChordGap: mm(innerChordGap),
    flatArea: mm2(flatAreaVal),
    frustumLateralArea: mm2(frustumLateralAreaVal),
    axialSheetThickness: mm(axialSheetThickness),
    neutralAxisDeltaP: mm(neutralAxisDeltaP),
    formulas
  };
}

/**
 * Map a 3D wheel point (wheelRadiusX, universalWheelAngleDeg) onto the OUTSIDE-FACE-UP flat pattern
 * of the given side, mirroring Left (NDS) angular progression so paired holes align in 3D.
 */
export function mapWheelPointToFlat(
  cone: ConeFrustumValid,
  wheelRadiusX: number,
  universalWheelAngleDeg: number,
  seamAngleDeg: number | null,
  side: SideKey
): FlatPoint {
  const seam = isNum(seamAngleDeg) ? seamAngleDeg : 180;
  const localWheelAngleDeg = side === 'left'
    ? normDeg(seam - universalWheelAngleDeg)
    : normDeg(universalWheelAngleDeg - seam);

  const flatAngleDegVal = localWheelAngleDeg * (cone.R / cone.P);
  const flatRadiusVal = cone.P - (cone.R - wheelRadiusX) * (cone.L / (cone.R - cone.r));
  const sheetAngleDegVal = cone.wedgeDeg / 2 + flatAngleDegVal;
  const angleRad = degToRad(sheetAngleDegVal);
  return {
    localWheelAngleDeg,
    flatAngleDeg: deg(flatAngleDegVal),
    flatRadius: mm(flatRadiusVal),
    sheetAngleDeg: deg(sheetAngleDegVal),
    x: mm(flatRadiusVal * Math.cos(angleRad)),
    y: mm(flatRadiusVal * Math.sin(angleRad))
  };
}

/** Exact geometric inverse of mapWheelPointToFlat for 3D verification & round-trip unit tests. */
export function mapFlatPointTo3D(
  cone: ConeFrustumValid,
  flatRadius: number,
  flatAngleDeg: number,
  zR: number,
  dzSigned: number,
  seamAngleDeg: number | null,
  side: SideKey
): Rewrapped3DPoint {
  const seam = isNum(seamAngleDeg) ? seamAngleDeg : 180;
  const localWheelAngleDeg = flatAngleDeg * (cone.P / cone.R);
  const universalWheelAngleDeg = side === 'left'
    ? normDeg(seam - localWheelAngleDeg)
    : normDeg(seam + localWheelAngleDeg);

  const rhoVal = cone.R - (cone.P - flatRadius) * ((cone.R - cone.r) / cone.L);
  const zMag = zR + dzSigned * ((cone.R - rhoVal) / (cone.R - cone.r));
  const sideSign = side === 'left' ? -1 : 1;
  const angleRad = degToRad(universalWheelAngleDeg);
  return {
    wheelAngleDeg: universalWheelAngleDeg,
    rho: mm(rhoVal),
    x: mm(rhoVal * Math.sin(angleRad)),
    y: mm(rhoVal * Math.cos(angleRad)),
    z: mm(sideSign * zMag)
  };
}
