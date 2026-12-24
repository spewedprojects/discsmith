import {
  fmt,
  isNum,
  mm,
  type ConeFrustumResult,
  type SensitivityDelta,
  type SensitivityRow,
  type TrackedWheelFieldPath,
  type UnverifiedEstimateEntry,
  type WheelConfig,
  type WheelEvaluation
} from '../types';
import { computeConeFrustum } from './cone';
import { TRACKED_FIELD_LABELS, getTracked, tracked, withTracked } from './defaults';
import { computeSeamAndStrip, computeValveAndAttachmentHoles, evaluateComponentClearances, solveChicagoScrews } from './fasteners';
import { deriveHubAndRimGeometry } from './hubRim';
import { buildSpokeModel3D, computeSpokeClearances } from './spokes';

const CRITICAL_TRACKED_FIELDS: TrackedWheelFieldPath[] = [
  'hub.old',
  'hub.ctfLeft',
  'hub.ctfRight',
  'hub.ltfLeft',
  'hub.ltfRight',
  'hub.pcdLeft',
  'hub.pcdRight',
  'hub.flangeThickness',
  'hub.spokeHoleDiameter',
  'hub.standoffLeft',
  'hub.standoffRight',
  'rim.rimDepth',
  'rim.innerRimDiameter',
  'rim.rimWidthAtContact',
  'rim.rimOverlap',
  'rim.rimBrakeTrackHeight',
  'rim.rimLateralOffset',
  'rim.spokeBedOffset',
  'rim.erd',
  'cone.left.r',
  'cone.left.directR',
  'cone.left.directH',
  'cone.right.r',
  'cone.right.directR',
  'cone.right.directH',
  'spokes.count',
  'spokes.crossesLeft',
  'spokes.crossesRight',
  'spokes.spokeDiameter',
  'clearance.minSafetyMargin',
  'clearance.rotor.diameter',
  'clearance.rotor.innerFaceFromLeftLocknut',
  'clearance.caliper.innerRadius',
  'clearance.caliper.outerRadius',
  'clearance.caliper.inboardFaceFromLeftLocknut',
  'clearance.cassette.largestCogDiameter',
  'clearance.cassette.inboardFaceFromRightLocknut',
  'clearance.cassette.derailleurClearanceMargin',
  'clearance.valve.angleDeg',
  'clearance.valve.holeCenterRadius',
  'clearance.valve.holeDiameter',
  'chicagoScrews.headDiameter',
  'chicagoScrews.barrelDiameter',
  'chicagoScrews.count',
  'chicagoScrews.rimEdgeMargin',
  'chicagoScrews.holeClearanceExtra',
  'seam.angleDeg',
  'seam.stripWidth',
  'seam.holeEdgeOffset',
  'seam.holeCountPerSide',
  'seam.holeDiameter',
  'seam.innerInset',
  'seam.outerInset'
];

export function collectUnverifiedEstimates(wheel: WheelConfig): UnverifiedEstimateEntry[] {
  const list: UnverifiedEstimateEntry[] = [];
  for (const field of CRITICAL_TRACKED_FIELDS) {
    // Skip inactive mode fields
    if (wheel.hub.flangeEntryMode === 'ctf' && (field === 'hub.ltfLeft' || field === 'hub.ltfRight')) continue;
    if (wheel.hub.flangeEntryMode === 'ltf' && (field === 'hub.ctfLeft' || field === 'hub.ctfRight')) continue;
    if (wheel.brakeType !== 'disc' && field.startsWith('clearance.rotor')) continue;
    if (wheel.brakeType !== 'disc' && field.startsWith('clearance.caliper')) continue;
    if (wheel.brakeType !== 'rim' && field === 'rim.rimBrakeTrackHeight') continue;
    if (wheel.key !== 'rear' && field.startsWith('clearance.cassette')) continue;
    if (!wheel.chicagoScrews.enabled && field.startsWith('chicagoScrews')) continue;
    if (!wheel.cone.left.directMode && (field === 'cone.left.directR' || field === 'cone.left.directH')) continue;
    if (!wheel.cone.right.directMode && (field === 'cone.right.directR' || field === 'cone.right.directH')) continue;

    const tv = getTracked(wheel, field);
    if (tv.provenance === 'standard-estimate' && isNum(tv.value) && !tv.verified) {
      list.push({
        wheel: wheel.key,
        field,
        label: TRACKED_FIELD_LABELS[field],
        value: tv.value,
        source: tv.source ?? 'Standard estimate — verify with calipers'
      });
    }
  }
  return list;
}

/** Master pure wheel evaluation running every subsystem and returning the Export Gate verdict. */
export function evaluateWheel(
  wheel: WheelConfig,
  sheetThickness: number | null,
  skipSensitivity = false,
  estimatesAcknowledged = false
): WheelEvaluation {
  const derived = deriveHubAndRimGeometry(wheel, sheetThickness);
  const wTag = wheel.key === 'front' ? 'Front' : 'Rear';

  const sL = derived.sides.left;
  const sR = derived.sides.right;
  const coneLeft: ConeFrustumResult = isNum(sL.R) && isNum(sL.r) && isNum(sL.h)
    ? computeConeFrustum(sL.R, sL.r, sL.h, sheetThickness, `${wTag} Left (NDS)`)
    : { valid: false, errors: [], formulas: [] };
  const coneRight: ConeFrustumResult = isNum(sR.R) && isNum(sR.r) && isNum(sR.h)
    ? computeConeFrustum(sR.R, sR.r, sR.h, sheetThickness, `${wTag} Right (DS)`)
    : { valid: false, errors: [], formulas: [] };

  const spokeModel = buildSpokeModel3D(wheel, derived);
  const spokeClearances = computeSpokeClearances(spokeModel, coneLeft, coneRight, derived, wheel.spokes.spokeDiameter.value);
  const compClearances = evaluateComponentClearances(wheel, derived, coneLeft, coneRight, sheetThickness);
  const screws = solveChicagoScrews(wheel, derived, coneLeft, coneRight, spokeModel, sheetThickness);
  const valveAndAtt = computeValveAndAttachmentHoles(wheel, coneLeft, coneRight, spokeModel);
  const seamLeft = computeSeamAndStrip(coneLeft, wheel.seam, `${wTag} Left`);
  const seamRight = computeSeamAndStrip(coneRight, wheel.seam, `${wTag} Right`);

  const allMissing = [
    ...derived.missing,
    ...spokeModel.missing,
    ...compClearances.missing,
    ...screws.missing,
    ...valveAndAtt.missing,
    ...seamLeft.missing
  ];
  const seen = new Set<string>();
  const uniqueMissing = allMissing.filter(m => {
    if (seen.has(m.field)) return false;
    seen.add(m.field);
    return true;
  });

  const collisions = [
    ...derived.errors,
    ...coneLeft.errors,
    ...coneRight.errors,
    ...spokeModel.errors,
    ...compClearances.collisions,
    ...screws.errors,
    ...valveAndAtt.errors,
    ...seamLeft.errors,
    ...seamRight.errors
  ];

  const safety = isNum(wheel.clearance.minSafetyMargin.value) ? wheel.clearance.minSafetyMargin.value : 0;
  if (spokeClearances) {
    for (const sideKey of ['left', 'right'] as const) {
      const sc = spokeClearances.summary[sideKey];
      if (sc && sc.worstSpoke && isNum(sc.minClearance) && sc.minClearance < safety) {
        collisions.push(`${wTag} ${sideKey === 'left' ? 'Left' : 'Right'} cover collides/violates spoke clearance: spoke ${sc.worstSpoke.spokeId} gap = ${fmt(sc.minClearance, 2)} mm (< ${fmt(safety, 2)} mm margin) at radius ${fmt(sc.worstSpoke.atRadius, 1)} mm.`);
      }
    }
  }

  const unverifiedEstimates = collectUnverifiedEstimates(wheel);
  const requiresEstimateAck = unverifiedEstimates.length > 0 && !estimatesAcknowledged;

  const warnings = [
    ...derived.warnings,
    ...compClearances.warnings,
    ...screws.warnings,
    ...valveAndAtt.warnings
  ];
  if (unverifiedEstimates.length > 0 && !estimatesAcknowledged) {
    warnings.push(`${unverifiedEstimates.length} field(s) use unverified Standard Estimates — measure with calipers or tick "I verified these estimates" before exporting.`);
  }

  const formulas = [
    ...derived.formulas,
    ...coneLeft.formulas,
    ...coneRight.formulas,
    ...spokeModel.formulas,
    ...compClearances.formulas,
    ...screws.formulas,
    ...valveAndAtt.formulas,
    ...seamLeft.formulas,
    ...seamRight.formulas
  ];

  const canExport =
    uniqueMissing.length === 0 &&
    collisions.length === 0 &&
    coneLeft.valid &&
    coneRight.valid &&
    !requiresEstimateAck;

  const result: WheelEvaluation = {
    wheelKey: wheel.key,
    derived,
    cones: { left: coneLeft, right: coneRight },
    spokeModel,
    spokeClearances,
    componentClearances: compClearances,
    chicagoScrews: screws,
    valveAndAttachment: valveAndAtt,
    seams: { left: seamLeft, right: seamRight },
    missingInputs: uniqueMissing,
    collisions,
    warnings,
    unverifiedEstimates,
    formulas,
    exportGate: {
      canExport,
      missingCount: uniqueMissing.length,
      collisionCount: collisions.length,
      warningCount: warnings.length,
      unverifiedEstimateCount: unverifiedEstimates.length,
      requiresEstimateAck
    },
    sensitivity: null
  };

  if (!skipSensitivity && coneLeft.valid && coneRight.valid) {
    result.sensitivity = computeSensitivity1mm(wheel, sheetThickness, result);
  }

  return result;
}

/** Exact +/-1 mm finite-difference sensitivity analysis across all key measured inputs. */
export function computeSensitivity1mm(
  wheel: WheelConfig,
  sheetThickness: number | null,
  baselineEval?: WheelEvaluation
): SensitivityRow[] {
  const base = baselineEval ?? evaluateWheel(wheel, sheetThickness, true);
  if (!base.cones.left.valid || !base.cones.right.valid || !isNum(sheetThickness)) return [];

  interface Spec {
    key: string;
    label: string;
    delta: number;
    isThickness?: boolean;
    path?: TrackedWheelFieldPath;
  }

  const specs: Spec[] = [
    { key: 'rim.innerRimDiameter', label: 'Inner rim diameter', delta: 1, path: 'rim.innerRimDiameter' },
    { key: 'rim.rimOverlap', label: 'Rim overlap', delta: 1, path: 'rim.rimOverlap' },
    { key: 'rim.rimWidthAtContact', label: 'Rim width at contact', delta: 1, path: 'rim.rimWidthAtContact' },
    { key: 'rim.rimLateralOffset', label: 'Rim lateral body offset', delta: 1, path: 'rim.rimLateralOffset' },
    { key: 'hub.old', label: 'Hub OLD', delta: 1, path: 'hub.old' },
    wheel.hub.flangeEntryMode === 'ltf'
      ? { key: 'hub.flangeLeft', label: 'Left LTF (locknut-to-flange)', delta: 1, path: 'hub.ltfLeft' }
      : { key: 'hub.flangeLeft', label: 'Left CTF (centre-to-flange)', delta: 1, path: 'hub.ctfLeft' },
    wheel.hub.flangeEntryMode === 'ltf'
      ? { key: 'hub.flangeRight', label: 'Right LTF (locknut-to-flange)', delta: 1, path: 'hub.ltfRight' }
      : { key: 'hub.flangeRight', label: 'Right CTF (centre-to-flange)', delta: 1, path: 'hub.ctfRight' },
    { key: 'cone.left.r', label: 'Left centre hole r_L', delta: 1, path: 'cone.left.r' },
    { key: 'cone.right.r', label: 'Right centre hole r_R', delta: 1, path: 'cone.right.r' },
    { key: 'rim.erd', label: 'Effective Rim Diameter (ERD)', delta: 1, path: 'rim.erd' },
    { key: 'hub.pcdLeft', label: 'Left flange PCD', delta: 1, path: 'hub.pcdLeft' },
    { key: 'sheet.thickness', label: 'Sheet thickness (+/- 1 mm; note +/-0.1 mm = 1/10th)', delta: 1, isThickness: true }
  ];

  const extract = (ev: WheelEvaluation) => ({
    L_L: ev.cones.left.valid ? ev.cones.left.L : null,
    P_L: ev.cones.left.valid ? ev.cones.left.P : null,
    wedge_L: ev.cones.left.valid ? ev.cones.left.wedgeDeg : null,
    gap_L: ev.cones.left.valid ? ev.cones.left.outerChordGap : null,
    L_R: ev.cones.right.valid ? ev.cones.right.L : null,
    P_R: ev.cones.right.valid ? ev.cones.right.P : null,
    wedge_R: ev.cones.right.valid ? ev.cones.right.wedgeDeg : null,
    gap_R: ev.cones.right.valid ? ev.cones.right.outerChordGap : null,
    spokeClr_L: ev.spokeClearances?.summary.left?.minClearance ?? null,
    spokeClr_R: ev.spokeClearances?.summary.right?.minClearance ?? null,
    screwX: ev.chicagoScrews.activeSolution?.x ?? null
  });

  const b = extract(base);
  const mkDelta = (plusVal: number | null, minusVal: number | null, baseVal: number | null): SensitivityDelta => {
    const plus = isNum(plusVal) && isNum(baseVal) ? plusVal - baseVal : null;
    const minus = isNum(minusVal) && isNum(baseVal) ? minusVal - baseVal : null;
    const max = isNum(plus) && isNum(minus)
      ? Math.max(Math.abs(plus), Math.abs(minus))
      : (isNum(plus) ? Math.abs(plus) : (isNum(minus) ? Math.abs(minus) : null));
    return { plus, minus, max };
  };

  const rows: SensitivityRow[] = [];
  for (const spec of specs) {
    let nominal: number | null;
    let wPlus: WheelConfig;
    let wMinus: WheelConfig;
    let tPlus = sheetThickness;
    let tMinus = sheetThickness;

    if (spec.isThickness) {
      nominal = sheetThickness;
      wPlus = wheel;
      wMinus = wheel;
      tPlus = sheetThickness + spec.delta;
      tMinus = Math.max(0.05, sheetThickness - spec.delta);
    } else if (spec.path) {
      nominal = getTracked(wheel, spec.path).value;
      if (!isNum(nominal)) continue;
      wPlus = withTracked(wheel, spec.path, tracked(mm(nominal + spec.delta), 'measured'));
      wMinus = withTracked(wheel, spec.path, tracked(mm(nominal - spec.delta), 'measured'));
    } else {
      continue;
    }

    const p = extract(evaluateWheel(wPlus, tPlus, true));
    const m = extract(evaluateWheel(wMinus, tMinus, true));
    rows.push({
      key: spec.key,
      label: spec.label,
      nominal,
      delta: spec.delta,
      dL_L: mkDelta(p.L_L, m.L_L, b.L_L),
      dP_L: mkDelta(p.P_L, m.P_L, b.P_L),
      dWedge_L: mkDelta(p.wedge_L, m.wedge_L, b.wedge_L),
      dGap_L: mkDelta(p.gap_L, m.gap_L, b.gap_L),
      dL_R: mkDelta(p.L_R, m.L_R, b.L_R),
      dP_R: mkDelta(p.P_R, m.P_R, b.P_R),
      dWedge_R: mkDelta(p.wedge_R, m.wedge_R, b.wedge_R),
      dGap_R: mkDelta(p.gap_R, m.gap_R, b.gap_R),
      dSpokeClr_L: mkDelta(p.spokeClr_L, m.spokeClr_L, b.spokeClr_L),
      dSpokeClr_R: mkDelta(p.spokeClr_R, m.spokeClr_R, b.spokeClr_R),
      dScrewX: mkDelta(p.screwX, m.screwX, b.screwX)
    });
  }
  return rows;
}
