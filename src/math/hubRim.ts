import {
  EPS,
  fmt,
  isNum,
  mm,
  type DerivedHubRimResult,
  type DerivedSideGeometry,
  type FormulaEntry,
  type MissingInputEntry,
  type Mm,
  type Provenance,
  type WheelConfig
} from '../types';

/**
 * Derive hub CTF (from direct CTF or OLD/2 - LTF), outer cover radius R,
 * axial positions z_R and z_r, and cone height h independently for Left and Right sides.
 */
export function deriveHubAndRimGeometry(
  wheel: WheelConfig,
  sheetThickness: number | null
): DerivedHubRimResult {
  const missing: MissingInputEntry[] = [];
  const errors: string[] = [];
  const warnings: string[] = [];
  const formulas: FormulaEntry[] = [];
  const wTag = wheel.key === 'front' ? 'Front' : 'Rear';

  if (!wheel.brakeType) {
    missing.push({ field: 'brakeType', label: `${wTag}: Brake type (Disc or Rim) must be selected` });
  }

  const hub = wheel.hub;
  const rim = wheel.rim;

  if (!isNum(sheetThickness) || sheetThickness <= 0) {
    missing.push({ field: 'sheet.thickness', label: 'Sheet thickness (mm) must be > 0' });
  }

  const oldVal = hub.old.value;
  let ctfLeft: Mm | null = null;
  let ctfRight: Mm | null = null;
  let ctfLeftProvenance: Provenance = 'unset';
  let ctfRightProvenance: Provenance = 'unset';

  if (!isNum(oldVal) || oldVal <= 0) {
    missing.push({ field: 'hub.old', label: `${wTag}: Hub OLD (over-locknut dimension, mm)` });
  }

  if (hub.flangeEntryMode === 'ltf') {
    const ltfL = hub.ltfLeft.value;
    const ltfR = hub.ltfRight.value;
    if (!isNum(ltfL) || ltfL < 0) missing.push({ field: 'hub.ltfLeft', label: `${wTag}: Left locknut-to-flange LTF_L (mm)` });
    if (!isNum(ltfR) || ltfR < 0) missing.push({ field: 'hub.ltfRight', label: `${wTag}: Right locknut-to-flange LTF_R (mm)` });
    if (isNum(oldVal) && isNum(ltfL)) {
      ctfLeft = mm(oldVal / 2 - ltfL);
      ctfLeftProvenance = 'derived';
      formulas.push({
        name: `${wTag} Left — Centre-to-flange CTF_L`,
        symbol: 'CTF_L = OLD / 2 - LTF_L',
        substituted: `CTF_L = ${fmt(oldVal, 2)} / 2 - ${fmt(ltfL, 2)} = ${fmt(ctfLeft, 3)} mm`,
        value: ctfLeft,
        unit: 'mm'
      });
    }
    if (isNum(oldVal) && isNum(ltfR)) {
      ctfRight = mm(oldVal / 2 - ltfR);
      ctfRightProvenance = 'derived';
      formulas.push({
        name: `${wTag} Right — Centre-to-flange CTF_R`,
        symbol: 'CTF_R = OLD / 2 - LTF_R',
        substituted: `CTF_R = ${fmt(oldVal, 2)} / 2 - ${fmt(ltfR, 2)} = ${fmt(ctfRight, 3)} mm`,
        value: ctfRight,
        unit: 'mm'
      });
    }
  } else {
    if (!isNum(hub.ctfLeft.value) || hub.ctfLeft.value <= 0) {
      missing.push({ field: 'hub.ctfLeft', label: `${wTag}: Left centre-to-flange CTF_L (mm)` });
    } else {
      ctfLeft = hub.ctfLeft.value;
      ctfLeftProvenance = hub.ctfLeft.provenance;
    }
    if (!isNum(hub.ctfRight.value) || hub.ctfRight.value <= 0) {
      missing.push({ field: 'hub.ctfRight', label: `${wTag}: Right centre-to-flange CTF_R (mm)` });
    } else {
      ctfRight = hub.ctfRight.value;
      ctfRightProvenance = hub.ctfRight.provenance;
    }
  }

  if (isNum(oldVal) && isNum(ctfLeft) && isNum(ctfRight)) {
    if (ctfLeft <= 0 || ctfRight <= 0) {
      errors.push(`${wTag}: Derived centre-to-flange must be positive (CTF_L=${fmt(ctfLeft)}, CTF_R=${fmt(ctfRight)} mm). Check OLD vs LTF.`);
    } else if (ctfLeft + ctfRight >= oldVal) {
      errors.push(`${wTag}: CTF_L + CTF_R (${fmt(ctfLeft + ctfRight)} mm) cannot exceed Hub OLD (${fmt(oldVal)} mm).`);
    }
  }

  // Rim checks
  const rimDepth = rim.rimDepth.value;
  const innerDia = rim.innerRimDiameter.value;
  const rimWidth = rim.rimWidthAtContact.value;
  const overlap = rim.rimOverlap.value;
  const latOffset = rim.rimLateralOffset.value;
  const spokeBed = rim.spokeBedOffset.value;
  const erd = rim.erd.value;
  const brakeTrack = rim.rimBrakeTrackHeight.value;

  if (!isNum(rimDepth) || rimDepth <= 0) missing.push({ field: 'rim.rimDepth', label: `${wTag}: Rim depth (mm)` });
  if (!isNum(innerDia) || innerDia <= 0) missing.push({ field: 'rim.innerRimDiameter', label: `${wTag}: Measured inner rim diameter (mm)` });
  if (!isNum(rimWidth) || rimWidth <= 0) missing.push({ field: 'rim.rimWidthAtContact', label: `${wTag}: Rim width where cover touches (mm)` });
  if (!isNum(overlap) || overlap < 0) missing.push({ field: 'rim.rimOverlap', label: `${wTag}: Cover overlap onto rim (mm)` });
  if (!isNum(latOffset)) missing.push({ field: 'rim.rimLateralOffset', label: `${wTag}: Rim lateral body offset (enter 0 if centered, mm)` });
  if (!isNum(spokeBed)) missing.push({ field: 'rim.spokeBedOffset', label: `${wTag}: Spoke-bed drilling offset (enter 0 if symmetric, mm)` });
  if (!isNum(erd) || erd <= 0) missing.push({ field: 'rim.erd', label: `${wTag}: Effective Rim Diameter ERD (mm)` });
  if (wheel.brakeType === 'rim' && (!isNum(brakeTrack) || brakeTrack < 0)) {
    missing.push({ field: 'rim.rimBrakeTrackHeight', label: `${wTag}: Rim brake track height (mm)` });
  }

  let derivedR: Mm | null = null;
  if (isNum(innerDia) && isNum(overlap)) {
    derivedR = mm(innerDia / 2 + overlap);
    formulas.push({
      name: `${wTag} — Rim-derived disc outer radius R`,
      symbol: 'R = innerRimDiameter / 2 + overlap',
      substituted: `R = ${fmt(innerDia, 2)} / 2 + ${fmt(overlap, 2)} = ${fmt(derivedR, 3)} mm`,
      value: derivedR,
      unit: 'mm'
    });
    if (isNum(rimDepth) && overlap > rimDepth) {
      errors.push(`${wTag}: Rim overlap (${fmt(overlap)} mm) exceeds rim depth (${fmt(rimDepth)} mm).`);
    }
    if (wheel.brakeType === 'rim' && isNum(rimDepth) && isNum(brakeTrack)) {
      const maxSafeOverlap = rimDepth - brakeTrack;
      if (overlap > maxSafeOverlap + EPS) {
        errors.push(`${wTag}: Cover rim overlap (${fmt(overlap)} mm) encroaches on rim brake track (max safe overlap = rimDepth - brakeTrack = ${fmt(maxSafeOverlap)} mm).`);
      }
    }
  }

  const sides = {} as { left: DerivedSideGeometry; right: DerivedSideGeometry };
  for (const sideKey of ['left', 'right'] as const) {
    const cfg = sideKey === 'left' ? wheel.cone.left : wheel.cone.right;
    const sideLabel = sideKey === 'left' ? `${wTag} Left (NDS)` : `${wTag} Right (DS)`;
    const ctf = sideKey === 'left' ? ctfLeft : ctfRight;
    const standoff = sideKey === 'left' ? hub.standoffLeft.value : hub.standoffRight.value;
    const standoffField = sideKey === 'left' ? 'hub.standoffLeft' : 'hub.standoffRight';

    if (!isNum(cfg.r.value) || cfg.r.value <= 0) {
      missing.push({ field: `cone.${sideKey}.r`, label: `${sideLabel}: Centre hole radius r (mm)` });
    }

    let R: Mm | null = null;
    let zR: Mm | null = null;
    let zr: Mm | null = null;
    let dzSigned: Mm | null = null;
    let h: Mm | null = null;

    if (cfg.directMode) {
      if (!isNum(cfg.directR.value) || cfg.directR.value <= 0) {
        missing.push({ field: `cone.${sideKey}.directR`, label: `${sideLabel}: Direct outer radius R (mm)` });
      }
      if (!isNum(cfg.directH.value) || cfg.directH.value < 0) {
        missing.push({ field: `cone.${sideKey}.directH`, label: `${sideLabel}: Direct cone height h (mm)` });
      }
      R = cfg.directR.value;
      h = cfg.directH.value;
      dzSigned = isNum(h) ? h : null;
      if (isNum(rimWidth) && isNum(latOffset)) {
        zR = mm(sideKey === 'left' ? rimWidth / 2 - latOffset : rimWidth / 2 + latOffset);
        zr = isNum(h) ? mm(zR + h) : null;
      }
    } else {
      if (!isNum(standoff)) {
        missing.push({ field: standoffField, label: `${sideLabel}: Flange-to-cover axial standoff (enter 0 for flange centerline, mm)` });
      }
      R = derivedR;
      if (isNum(rimWidth) && isNum(latOffset)) {
        zR = mm(sideKey === 'left' ? rimWidth / 2 - latOffset : rimWidth / 2 + latOffset);
        formulas.push({
          name: `${sideLabel} — Cover axial position at rim z_R`,
          symbol: sideKey === 'left' ? 'z_R,L = W_rim / 2 - rimLateralOffset' : 'z_R,R = W_rim / 2 + rimLateralOffset',
          substituted: sideKey === 'left'
            ? `z_R,L = ${fmt(rimWidth, 2)} / 2 - (${fmt(latOffset, 2)}) = ${fmt(zR, 3)} mm`
            : `z_R,R = ${fmt(rimWidth, 2)} / 2 + (${fmt(latOffset, 2)}) = ${fmt(zR, 3)} mm`,
          value: zR,
          unit: 'mm'
        });
      }
      if (isNum(ctf) && isNum(standoff)) {
        zr = mm(ctf + standoff);
        formulas.push({
          name: `${sideLabel} — Cover axial position at hub z_r`,
          symbol: 'z_r = CTF + flangeStandoff',
          substituted: `z_r = ${fmt(ctf, 3)} + (${fmt(standoff, 2)}) = ${fmt(zr, 3)} mm`,
          value: zr,
          unit: 'mm'
        });
      }
      if (isNum(zR) && isNum(zr)) {
        dzSigned = mm(zr - zR);
        h = mm(Math.abs(dzSigned));
        formulas.push({
          name: `${sideLabel} — Derived cone height h`,
          symbol: 'h = |z_r - z_R|',
          substituted: `h = |${fmt(zr, 3)} - ${fmt(zR, 3)}| = ${fmt(h, 3)} mm${dzSigned < 0 ? ' (inverted concave toward hub!)' : ''}`,
          value: h,
          unit: 'mm'
        });
        if (dzSigned < -EPS) {
          warnings.push(`${sideLabel}: Cover tapers inward toward hub (z_r=${fmt(zr)} < z_R=${fmt(zR)} mm). Check flange standoff or rim width.`);
        }
        if (zR <= 0) {
          errors.push(`${sideLabel}: Rim sidewall position z_R (${fmt(zR)} mm) crosses wheel centerline. Check rimLateralOffset vs rimWidth.`);
        }
      }
    }

    sides[sideKey] = {
      sideKey,
      sideLabel,
      R,
      r: cfg.r.value,
      h,
      zR,
      zr,
      dzSigned,
      ctf,
      standoff,
      directMode: cfg.directMode
    };
  }

  if (wheel.key === 'front') {
    warnings.push('Aerodynamic Safety: Full front disc covers generate high crosswind steering torque — track/velodrome use only.');
  }

  return {
    ctfLeft,
    ctfRight,
    ctfLeftProvenance,
    ctfRightProvenance,
    derivedR,
    sides,
    missing,
    errors,
    warnings,
    formulas
  };
}
