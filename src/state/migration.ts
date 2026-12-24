import { createBlankProject, createBlankWheel, tracked, unset } from '../math/defaults';
import {
  deg,
  isNum,
  mm,
  type BrakeType,
  type CenterlockLockringType,
  type DiscMountType,
  type FlangeEntryMode,
  type FreehubStandard,
  type Project,
  type Provenance,
  type SheetCutout,
  type SheetItem,
  type SpokeLacingStyle,
  type StripType,
  type TrackedValue,
  type ValveAccessSide,
  type WheelConfig,
  type WheelKey,
  type WheelSizeBSD
} from '../types';

export interface ParseProjectResult {
  ok: true;
  project: Project;
  migratedFromV1: boolean;
}

export interface ParseProjectError {
  ok: false;
  error: string;
}

function asObj(v: unknown): Record<string, unknown> | null {
  return v !== null && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
}

function mapLegacyProv(raw: unknown): Provenance {
  if (raw === 'prefilled' || raw === 'standard-estimate') return 'standard-estimate';
  if (raw === 'derived') return 'derived';
  if (raw === 'measured') return 'measured';
  return 'unset';
}

function migrateTracked<T extends number>(
  rawVal: unknown,
  legacyProv: unknown,
  fallbackSource?: string
): TrackedValue<T> {
  // Already v2 TrackedValue object?
  const o = asObj(rawVal);
  if (o && 'value' in o && 'provenance' in o) {
    const val = isNum(o.value) ? (o.value as T) : null;
    const prov = val === null ? 'unset' : mapLegacyProv(o.provenance);
    return tracked(
      val,
      prov,
      typeof o.source === 'string' ? o.source : undefined,
      typeof o.verified === 'boolean' ? o.verified : undefined
    );
  }
  if (!isNum(rawVal)) return unset();
  const prov = mapLegacyProv(legacyProv);
  return tracked(
    rawVal as T,
    prov === 'unset' ? 'measured' : prov,
    prov === 'standard-estimate' ? (fallbackSource ?? 'Migrated from v1 prefill — verify with calipers') : undefined
  );
}

function parseWheel(raw: unknown, key: WheelKey, isV2: boolean): WheelConfig {
  const base = createBlankWheel(key);
  const o = asObj(raw);
  if (!o) return base;
  const prov = asObj(o.provenance) ?? {};
  const g = (section: string, field: string): unknown => asObj(o[section])?.[field];
  const p = (path: string): unknown => (isV2 ? undefined : prov[path]);

  base.brakeType = o.brakeType === 'disc' || o.brakeType === 'rim' ? (o.brakeType as BrakeType) : null;

  // Hub
  const hub = asObj(o.hub);
  if (hub) {
    base.hub.old = migrateTracked(hub.old, p('hub.old'));
    base.hub.flangeEntryMode = (hub.flangeEntryMode === 'ltf' ? 'ltf' : 'ctf') as FlangeEntryMode;
    base.hub.discMount = hub.discMount === '6-bolt' || hub.discMount === 'centerlock' ? (hub.discMount as DiscMountType) : null;
    base.hub.centerlockLockring = (hub.centerlockLockring === 'internal' ? 'internal' : 'external') as CenterlockLockringType;
    base.hub.ctfLeft = migrateTracked(hub.ctfLeft, p('hub.ctfLeft'));
    base.hub.ctfRight = migrateTracked(hub.ctfRight, p('hub.ctfRight'));
    base.hub.ltfLeft = migrateTracked(hub.ltfLeft, p('hub.ltfLeft'));
    base.hub.ltfRight = migrateTracked(hub.ltfRight, p('hub.ltfRight'));
    base.hub.pcdLeft = migrateTracked(hub.pcdLeft, p('hub.pcdLeft'));
    base.hub.pcdRight = migrateTracked(hub.pcdRight, p('hub.pcdRight'));
    base.hub.flangeThickness = migrateTracked(hub.flangeThickness, p('hub.flangeThickness'));
    base.hub.spokeHoleDiameter = migrateTracked(hub.spokeHoleDiameter, p('hub.spokeHoleDiameter'));
    base.hub.standoffLeft = migrateTracked(hub.standoffLeft, p('hub.standoffLeft'));
    base.hub.standoffRight = migrateTracked(hub.standoffRight, p('hub.standoffRight'));
  }

  // Rim
  const rim = asObj(o.rim);
  if (rim) {
    const bsd = rim.wheelSizeBSD;
    base.rim.wheelSizeBSD = bsd === 622 || bsd === 584 || bsd === 559 ? (bsd as WheelSizeBSD) : null;
    base.rim.rimDepth = migrateTracked(rim.rimDepth, p('rim.rimDepth'));
    base.rim.innerRimDiameter = migrateTracked(rim.innerRimDiameter, p('rim.innerRimDiameter'));
    base.rim.rimWidthAtContact = migrateTracked(rim.rimWidthAtContact, p('rim.rimWidthAtContact'));
    base.rim.rimOverlap = migrateTracked(rim.rimOverlap, p('rim.rimOverlap'));
    base.rim.rimBrakeTrackHeight = migrateTracked(rim.rimBrakeTrackHeight, p('rim.rimBrakeTrackHeight'));
    base.rim.rimLateralOffset = migrateTracked(rim.rimLateralOffset, p('rim.rimLateralOffset'));
    base.rim.spokeBedOffset = migrateTracked(rim.spokeBedOffset, p('rim.spokeBedOffset'));
    base.rim.erd = migrateTracked(rim.erd, p('rim.erd'));
  }

  // Cone sides
  for (const sk of ['left', 'right'] as const) {
    const cs = asObj(g('cone', sk));
    if (cs) {
      base.cone[sk].r = migrateTracked(cs.r, p(`cone.${sk}.r`));
      base.cone[sk].directMode = Boolean(cs.directMode);
      base.cone[sk].directR = migrateTracked(cs.directR, p(`cone.${sk}.directR`));
      base.cone[sk].directH = migrateTracked(cs.directH, p(`cone.${sk}.directH`));
    }
  }

  // Spokes
  const sp = asObj(o.spokes);
  if (sp) {
    base.spokes.count = migrateTracked(sp.count, p('spokes.count'));
    base.spokes.crossesLeft = migrateTracked(sp.crossesLeft, p('spokes.crossesLeft'));
    base.spokes.crossesRight = migrateTracked(sp.crossesRight, p('spokes.crossesRight'));
    base.spokes.spokeDiameter = migrateTracked(sp.spokeDiameter, p('spokes.spokeDiameter'));
    const ls = sp.lacingStyle;
    base.spokes.lacingStyle = (ls === 'heads-in' || ls === 'heads-out' ? ls : 'alternating') as SpokeLacingStyle;
  }

  // Clearance
  const clr = asObj(o.clearance);
  if (clr) {
    base.clearance.minSafetyMargin = migrateTracked(clr.minSafetyMargin, p('clearance.minSafetyMargin'));
    const rot = asObj(clr.rotor);
    if (rot) {
      base.clearance.rotor.diameter = migrateTracked(rot.diameter, p('clearance.rotor.diameter'));
      base.clearance.rotor.innerFaceFromLeftLocknut = migrateTracked(rot.innerFaceFromLeftLocknut, p('clearance.rotor.innerFaceFromLeftLocknut'));
      base.clearance.rotor.mountRadius = migrateTracked(rot.mountRadius, p('clearance.rotor.mountRadius'));
    }
    const cal = asObj(clr.caliper);
    if (cal) {
      base.clearance.caliper.innerRadius = migrateTracked(cal.innerRadius, p('clearance.caliper.innerRadius'));
      base.clearance.caliper.outerRadius = migrateTracked(cal.outerRadius, p('clearance.caliper.outerRadius'));
      base.clearance.caliper.inboardFaceFromLeftLocknut = migrateTracked(cal.inboardFaceFromLeftLocknut, p('clearance.caliper.inboardFaceFromLeftLocknut'));
    }
    const cas = asObj(clr.cassette);
    if (cas) {
      const fh = cas.freehubStandard;
      base.clearance.cassette.freehubStandard =
        fh === 'hg-road-11-12' || fh === 'hg-mtb' || fh === 'micro-spline' || fh === 'xd' || fh === 'xdr'
          ? (fh as FreehubStandard)
          : null;
      base.clearance.cassette.largestCogTeeth = migrateTracked(cas.largestCogTeeth, p('clearance.cassette.largestCogTeeth'));
      base.clearance.cassette.largestCogDiameter = migrateTracked(cas.largestCogDiameter, p('clearance.cassette.largestCogDiameter'));
      base.clearance.cassette.inboardFaceFromRightLocknut = migrateTracked(cas.inboardFaceFromRightLocknut, p('clearance.cassette.inboardFaceFromRightLocknut'));
      base.clearance.cassette.derailleurClearanceMargin = migrateTracked(cas.derailleurClearanceMargin, p('clearance.cassette.derailleurClearanceMargin'));
    }
    const v = asObj(clr.valve);
    if (v) {
      base.clearance.valve.angleDeg = migrateTracked(v.angleDeg, p('clearance.valve.angleDeg'));
      base.clearance.valve.holeCenterRadius = migrateTracked(v.holeCenterRadius, p('clearance.valve.holeCenterRadius'));
      base.clearance.valve.holeDiameter = migrateTracked(v.holeDiameter, p('clearance.valve.holeDiameter'));
      const as = v.accessSide;
      base.clearance.valve.accessSide = (as === 'right' || as === 'both' ? as : 'left') as ValveAccessSide;
    }
    const att = asObj(clr.attachmentHoles);
    if (att) {
      base.clearance.attachmentHoles.enabled = Boolean(att.enabled);
      base.clearance.attachmentHoles.radius = migrateTracked(att.radius, p('clearance.attachmentHoles.radius'));
      base.clearance.attachmentHoles.holeDiameter = migrateTracked(att.holeDiameter, p('clearance.attachmentHoles.holeDiameter'));
      base.clearance.attachmentHoles.pattern = att.pattern === 'on-spoke' ? 'on-spoke' : 'flanking-pair';
      base.clearance.attachmentHoles.flankOffset = migrateTracked(att.flankOffset, p('clearance.attachmentHoles.flankOffset'));
      base.clearance.attachmentHoles.everyNthSpoke = migrateTracked(att.everyNthSpoke, p('clearance.attachmentHoles.everyNthSpoke'));
    }
  }

  // Chicago screws
  const cs = asObj(o.chicagoScrews);
  if (cs) {
    base.chicagoScrews.enabled = Boolean(cs.enabled);
    base.chicagoScrews.barrelLengthsText = typeof cs.barrelLengthsText === 'string' ? cs.barrelLengthsText : '';
    base.chicagoScrews.barrelLengths = Array.isArray(cs.barrelLengths)
      ? cs.barrelLengths.filter(isNum).map(mm)
      : [];
    base.chicagoScrews.selectedBarrelLength = isNum(cs.selectedBarrelLength) ? mm(cs.selectedBarrelLength) : null;
    base.chicagoScrews.headDiameter = migrateTracked(cs.headDiameter, p('chicagoScrews.headDiameter'));
    base.chicagoScrews.barrelDiameter = migrateTracked(cs.barrelDiameter, p('chicagoScrews.barrelDiameter'));
    base.chicagoScrews.count = migrateTracked(cs.count, p('chicagoScrews.count'));
    base.chicagoScrews.rimEdgeMargin = migrateTracked(cs.rimEdgeMargin, p('chicagoScrews.rimEdgeMargin'));
    base.chicagoScrews.holeClearanceExtra = migrateTracked(cs.holeClearanceExtra, p('chicagoScrews.holeClearanceExtra'));
  }

  // Seam
  const sm = asObj(o.seam);
  if (sm) {
    base.seam.angleDeg = migrateTracked(sm.angleDeg, p('seam.angleDeg'));
    base.seam.stripType = (sm.stripType === 'straight' ? 'straight' : 'conformal') as StripType;
    base.seam.stripWidth = migrateTracked(sm.stripWidth, p('seam.stripWidth'));
    base.seam.holeEdgeOffset = migrateTracked(sm.holeEdgeOffset, p('seam.holeEdgeOffset'));
    base.seam.holeCountPerSide = migrateTracked(sm.holeCountPerSide, p('seam.holeCountPerSide'));
    base.seam.holeDiameter = migrateTracked(sm.holeDiameter, p('seam.holeDiameter'));
    base.seam.innerInset = migrateTracked(sm.innerInset, p('seam.innerInset'));
    base.seam.outerInset = migrateTracked(sm.outerInset, p('seam.outerInset'));
  }

  return base;
}

/** Validate and parse either discsmith-project-v2 OR legacy discsmith-project-v1 JSON. */
export function parseAndMigrateProject(rawText: string): ParseProjectResult | ParseProjectError {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch (err) {
    return { ok: false, error: `Invalid JSON syntax: ${err instanceof Error ? err.message : String(err)}` };
  }

  const root = asObj(parsed);
  if (!root) return { ok: false, error: 'Project file root must be a JSON object.' };
  const ver = root.schemaVersion;
  if (ver !== 'discsmith-project-v2' && ver !== 'discsmith-project-v1') {
    return { ok: false, error: `Unsupported schemaVersion "${String(ver)}". Expected discsmith-project-v2 or discsmith-project-v1.` };
  }
  const sheetRaw = asObj(root.sheet);
  const wheelsRaw = asObj(root.wheels);
  if (!sheetRaw || !wheelsRaw) {
    return { ok: false, error: 'Project JSON must contain "sheet" and "wheels" objects.' };
  }

  const isV2 = ver === 'discsmith-project-v2';
  const blank = createBlankProject();
  const project: Project = {
    schemaVersion: 'discsmith-project-v2',
    name: typeof root.name === 'string' && root.name.trim() ? root.name : blank.name,
    activeWheel: root.activeWheel === 'front' ? 'front' : 'rear',
    estimatesAcknowledged: Boolean(root.estimatesAcknowledged),
    sheet: {
      width: isNum(sheetRaw.width) && sheetRaw.width > 0 ? mm(sheetRaw.width) : blank.sheet.width,
      height: isNum(sheetRaw.height) && sheetRaw.height > 0 ? mm(sheetRaw.height) : blank.sheet.height,
      thickness: isNum(sheetRaw.thickness) && sheetRaw.thickness > 0 ? mm(sheetRaw.thickness) : blank.sheet.thickness,
      material: typeof sheetRaw.material === 'string' ? sheetRaw.material : blank.sheet.material,
      cuttingGap: isNum(sheetRaw.cuttingGap) ? mm(sheetRaw.cuttingGap) : null,
      edgeMargin: isNum(sheetRaw.edgeMargin) ? mm(sheetRaw.edgeMargin) : null,
      items: Array.isArray(sheetRaw.items) ? (sheetRaw.items as SheetItem[]).map(it => ({ ...it, rotationDeg: 'rotationDeg' in it && isNum(it.rotationDeg) ? deg(it.rotationDeg) : deg(0) }) as SheetItem) : [],
      cutouts: Array.isArray(sheetRaw.cutouts) ? (sheetRaw.cutouts as SheetCutout[]) : []
    },
    wheels: {
      front: parseWheel(wheelsRaw.front, 'front', isV2),
      rear: parseWheel(wheelsRaw.rear, 'rear', isV2)
    }
  };

  return { ok: true, project, migratedFromV1: !isV2 };
}
