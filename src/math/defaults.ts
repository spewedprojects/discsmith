import {
  mm,
  type Project,
  type Provenance,
  type TrackedValue,
  type TrackedWheelFieldPath,
  type WheelConfig,
  type WheelKey
} from '../types';

export function unset<T>(): TrackedValue<T> {
  return { value: null, provenance: 'unset' };
}

export function tracked<T>(
  value: T | null,
  provenance: Provenance,
  source?: string,
  verified?: boolean
): TrackedValue<T> {
  if (value === null) return { value: null, provenance: 'unset' };
  const out: TrackedValue<T> = { value, provenance };
  if (source !== undefined) out.source = source;
  if (verified !== undefined) out.verified = verified;
  return out;
}

/** Create a completely blank wheel with zero hidden bike dimensions. */
export function createBlankWheel(wheelKey: WheelKey): WheelConfig {
  return {
    key: wheelKey,
    brakeType: null,
    hub: {
      old: unset(),
      flangeEntryMode: 'ctf',
      discMount: null,
      centerlockLockring: 'external',
      ctfLeft: unset(),
      ctfRight: unset(),
      ltfLeft: unset(),
      ltfRight: unset(),
      pcdLeft: unset(),
      pcdRight: unset(),
      flangeThickness: unset(),
      spokeHoleDiameter: unset(),
      standoffLeft: unset(),
      standoffRight: unset()
    },
    rim: {
      wheelSizeBSD: null,
      rimDepth: unset(),
      innerRimDiameter: unset(),
      rimWidthAtContact: unset(),
      rimOverlap: unset(),
      rimBrakeTrackHeight: unset(),
      rimLateralOffset: unset(),
      spokeBedOffset: unset(),
      erd: unset()
    },
    cone: {
      left: { r: unset(), directMode: false, directR: unset(), directH: unset() },
      right: { r: unset(), directMode: false, directR: unset(), directH: unset() }
    },
    spokes: {
      count: unset(),
      crossesLeft: unset(),
      crossesRight: unset(),
      spokeDiameter: unset(),
      lacingStyle: 'alternating'
    },
    clearance: {
      minSafetyMargin: unset(),
      rotor: {
        diameter: unset(),
        innerFaceFromLeftLocknut: unset(),
        mountRadius: unset()
      },
      caliper: {
        innerRadius: unset(),
        outerRadius: unset(),
        inboardFaceFromLeftLocknut: unset()
      },
      cassette: {
        freehubStandard: null,
        largestCogTeeth: unset(),
        largestCogDiameter: unset(),
        inboardFaceFromRightLocknut: unset(),
        derailleurClearanceMargin: unset()
      },
      valve: {
        angleDeg: unset(),
        holeCenterRadius: unset(),
        holeDiameter: unset(),
        accessSide: 'left'
      },
      attachmentHoles: {
        enabled: false,
        radius: unset(),
        holeDiameter: unset(),
        pattern: 'flanking-pair',
        flankOffset: unset(),
        everyNthSpoke: unset()
      }
    },
    chicagoScrews: {
      enabled: false,
      barrelLengthsText: '',
      barrelLengths: [],
      selectedBarrelLength: null,
      headDiameter: unset(),
      barrelDiameter: unset(),
      count: unset(),
      rimEdgeMargin: unset(),
      holeClearanceExtra: unset()
    },
    seam: {
      angleDeg: unset(),
      stripType: 'conformal',
      stripWidth: unset(),
      holeEdgeOffset: unset(),
      holeCountPerSide: unset(),
      holeDiameter: unset(),
      innerInset: unset(),
      outerInset: unset()
    }
  };
}

/**
 * Create a blank project. Only the explicitly user-specified stock sheet baseline
 * (1219 × 2438 mm, 1 mm polypropylene) is populated; every bike dimension starts unset.
 */
export function createBlankProject(): Project {
  return {
    schemaVersion: 'discsmith-project-v2',
    name: 'Untitled Wheel Disc Project',
    activeWheel: 'rear',
    estimatesAcknowledged: false,
    sheet: {
      width: mm(1219),
      height: mm(2438),
      thickness: mm(1),
      material: 'Polypropylene',
      cuttingGap: null,
      edgeMargin: null,
      items: [],
      cutouts: []
    },
    wheels: {
      front: createBlankWheel('front'),
      rear: createBlankWheel('rear')
    }
  };
}

/** Type-safe read of a TrackedValue<number> from a WheelConfig by dot path. */
export function getTracked(wheel: WheelConfig, path: TrackedWheelFieldPath): TrackedValue<number> {
  const parts = path.split('.');
  let cur: unknown = wheel;
  for (const k of parts) {
    cur = (cur as Record<string, unknown>)[k];
  }
  return cur as TrackedValue<number>;
}

/** Return a shallow-cloned WheelConfig with a single TrackedValue replaced immutably. */
export function withTracked<T extends number>(
  wheel: WheelConfig,
  path: TrackedWheelFieldPath,
  nextVal: TrackedValue<T>
): WheelConfig {
  const copy = structuredClone(wheel);
  const parts = path.split('.');
  let cur: Record<string, unknown> = copy as unknown as Record<string, unknown>;
  for (let i = 0; i < parts.length - 1; i++) {
    const key = parts[i]!;
    cur = cur[key] as Record<string, unknown>;
  }
  cur[parts[parts.length - 1]!] = nextVal;
  return copy;
}

/** Human-readable field labels for export gate unverified-estimate alerts. */
export const TRACKED_FIELD_LABELS: Record<TrackedWheelFieldPath, string> = {
  'hub.old': 'Hub OLD',
  'hub.ctfLeft': 'Left CTF',
  'hub.ctfRight': 'Right CTF',
  'hub.ltfLeft': 'Left LTF',
  'hub.ltfRight': 'Right LTF',
  'hub.pcdLeft': 'Left Flange PCD',
  'hub.pcdRight': 'Right Flange PCD',
  'hub.flangeThickness': 'Flange Thickness',
  'hub.spokeHoleDiameter': 'Spoke-Hole Diameter',
  'hub.standoffLeft': 'Left Standoff',
  'hub.standoffRight': 'Right Standoff',
  'rim.rimDepth': 'Rim Depth',
  'rim.innerRimDiameter': 'Inner Rim Diameter',
  'rim.rimWidthAtContact': 'Rim Width at Contact',
  'rim.rimOverlap': 'Cover Overlap onto Rim',
  'rim.rimBrakeTrackHeight': 'Rim Brake Track Height',
  'rim.rimLateralOffset': 'Rim Lateral Offset',
  'rim.spokeBedOffset': 'Spoke-Bed Offset',
  'rim.erd': 'ERD',
  'cone.left.r': 'Left Centre Hole r_L',
  'cone.left.directR': 'Direct Outer R_L',
  'cone.left.directH': 'Direct Cone Height h_L',
  'cone.right.r': 'Right Centre Hole r_R',
  'cone.right.directR': 'Direct Outer R_R',
  'cone.right.directH': 'Direct Cone Height h_R',
  'spokes.count': 'Spoke Count N',
  'spokes.crossesLeft': 'Left Crosses',
  'spokes.crossesRight': 'Right Crosses',
  'spokes.spokeDiameter': 'Spoke Diameter',
  'clearance.minSafetyMargin': 'Minimum Safety Margin',
  'clearance.rotor.diameter': 'Rotor Diameter',
  'clearance.rotor.innerFaceFromLeftLocknut': 'Rotor Inner Face from L Locknut',
  'clearance.caliper.innerRadius': 'Caliper Inner Radius',
  'clearance.caliper.outerRadius': 'Caliper Outer Radius',
  'clearance.caliper.inboardFaceFromLeftLocknut': 'Caliper Inboard Face from L Locknut',
  'clearance.cassette.largestCogTeeth': 'Largest Cog Teeth',
  'clearance.cassette.largestCogDiameter': 'Largest Cog Diameter',
  'clearance.cassette.inboardFaceFromRightLocknut': 'Cassette Inboard Face from R Locknut',
  'clearance.cassette.derailleurClearanceMargin': 'Derailleur Low-Gear Margin',
  'clearance.valve.angleDeg': 'Valve Angle',
  'clearance.valve.holeCenterRadius': 'Valve Center Radius',
  'clearance.valve.holeDiameter': 'Valve Hole Diameter',
  'clearance.attachmentHoles.radius': 'Attachment Hole Radius',
  'clearance.attachmentHoles.holeDiameter': 'Attachment Hole Diameter',
  'clearance.attachmentHoles.flankOffset': 'Flanking Offset',
  'clearance.attachmentHoles.everyNthSpoke': 'Every Nth Spoke',
  'chicagoScrews.headDiameter': 'Screw Head Diameter',
  'chicagoScrews.barrelDiameter': 'Screw Barrel Diameter',
  'chicagoScrews.count': 'Number of Screws',
  'chicagoScrews.rimEdgeMargin': 'Rim Edge Margin',
  'chicagoScrews.holeClearanceExtra': 'Drill Clearance',
  'seam.angleDeg': 'Seam Angle',
  'seam.stripWidth': 'Backing Strip Width',
  'seam.holeEdgeOffset': 'Hole Edge Offset',
  'seam.holeCountPerSide': 'Paired Holes per Seam',
  'seam.holeDiameter': 'Seam Hole Diameter',
  'seam.innerInset': 'Strip Inner Inset',
  'seam.outerInset': 'Strip Outer Inset'
};
