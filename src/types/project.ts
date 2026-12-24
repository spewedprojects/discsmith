import type { Deg, Mm } from './units';

/** Explicit provenance tracking for every geometric dimension. */
export type Provenance = 'unset' | 'derived' | 'standard-estimate' | 'measured';

/** A value paired with how it was obtained (never silently invented). */
export interface TrackedValue<T> {
  value: T | null;
  provenance: Provenance;
  /** Human-readable explanation when derived or standard-estimate (e.g. "SRAM Boost 148 spec"). */
  source?: string;
  /** User explicitly acknowledged a standard-estimate value without re-measuring. */
  verified?: boolean;
}

export type WheelKey = 'front' | 'rear';
export type SideKey = 'left' | 'right';
export type BrakeType = 'disc' | 'rim';
export type DiscMountType = '6-bolt' | 'centerlock';
export type CenterlockLockringType = 'internal' | 'external';
export type WheelSizeBSD = 622 | 584 | 559;
export type FreehubStandard = 'hg-road-11-12' | 'hg-mtb' | 'micro-spline' | 'xd' | 'xdr';
export type FlangeEntryMode = 'ctf' | 'ltf';
export type SpokeLacingStyle = 'alternating' | 'heads-in' | 'heads-out';
export type ValveAccessSide = 'left' | 'right' | 'both';
export type AttachmentPattern = 'flanking-pair' | 'on-spoke';
export type StripType = 'conformal' | 'straight';
export type ExportScope = 'front-left' | 'front-right' | 'rear-left' | 'rear-right' | 'sheet';
export type TabId = 'cone' | 'spokes3d' | 'clearance' | 'sheet' | 'formulas' | 'export' | 'guide' | 'tests';
export type FlatPreviewSide = 'left' | 'right' | 'both';
export type PaperSize = 'A4' | 'Letter' | 'A3';
export type PaperOrientation = 'portrait' | 'landscape';

export interface HubConfig {
  old: TrackedValue<Mm>;
  flangeEntryMode: FlangeEntryMode;
  discMount: DiscMountType | null;
  centerlockLockring: CenterlockLockringType;
  ctfLeft: TrackedValue<Mm>;
  ctfRight: TrackedValue<Mm>;
  ltfLeft: TrackedValue<Mm>;
  ltfRight: TrackedValue<Mm>;
  pcdLeft: TrackedValue<Mm>;
  pcdRight: TrackedValue<Mm>;
  flangeThickness: TrackedValue<Mm>;
  /** Optional spoke-hole diameter (typ. 2.4–2.7 mm) for exact Rinard elbow deduction. */
  spokeHoleDiameter: TrackedValue<Mm>;
  standoffLeft: TrackedValue<Mm>;
  standoffRight: TrackedValue<Mm>;
}

export interface RimConfig {
  /** ISO 5775 Bead Seat Diameter selector (opt-in standard estimate trigger). */
  wheelSizeBSD: WheelSizeBSD | null;
  rimDepth: TrackedValue<Mm>;
  innerRimDiameter: TrackedValue<Mm>;
  /** Non-derivable — must always be entered explicitly by the user. */
  rimWidthAtContact: TrackedValue<Mm>;
  rimOverlap: TrackedValue<Mm>;
  rimBrakeTrackHeight: TrackedValue<Mm>;
  /** Shifts entire rim exterior laterally (+ Right / DS, 0 = centered). */
  rimLateralOffset: TrackedValue<Mm>;
  /** Asymmetric nipple drilling (+ Right / DS, 0 = symmetric). Non-derivable. */
  spokeBedOffset: TrackedValue<Mm>;
  erd: TrackedValue<Mm>;
}

export interface ConeSideConfig {
  r: TrackedValue<Mm>;
  directMode: boolean;
  directR: TrackedValue<Mm>;
  directH: TrackedValue<Mm>;
}

export interface SpokeConfig {
  count: TrackedValue<number>;
  crossesLeft: TrackedValue<number>;
  crossesRight: TrackedValue<number>;
  spokeDiameter: TrackedValue<Mm>;
  lacingStyle: SpokeLacingStyle;
}

export interface RotorConfig {
  diameter: TrackedValue<Mm>;
  innerFaceFromLeftLocknut: TrackedValue<Mm>;
  mountRadius: TrackedValue<Mm>;
}

export interface CaliperConfig {
  innerRadius: TrackedValue<Mm>;
  outerRadius: TrackedValue<Mm>;
  /** Non-derivable — depends on frame/fork mount & caliper body geometry. */
  inboardFaceFromLeftLocknut: TrackedValue<Mm>;
}

export interface CassetteConfig {
  freehubStandard: FreehubStandard | null;
  largestCogTeeth: TrackedValue<number>;
  largestCogDiameter: TrackedValue<Mm>;
  inboardFaceFromRightLocknut: TrackedValue<Mm>;
  derailleurClearanceMargin: TrackedValue<Mm>;
}

export interface ValveConfig {
  angleDeg: TrackedValue<Deg>;
  holeCenterRadius: TrackedValue<Mm>;
  holeDiameter: TrackedValue<Mm>;
  accessSide: ValveAccessSide;
}

export interface AttachmentHolesConfig {
  enabled: boolean;
  radius: TrackedValue<Mm>;
  holeDiameter: TrackedValue<Mm>;
  pattern: AttachmentPattern;
  flankOffset: TrackedValue<Mm>;
  everyNthSpoke: TrackedValue<number>;
}

export interface ClearanceConfig {
  minSafetyMargin: TrackedValue<Mm>;
  rotor: RotorConfig;
  caliper: CaliperConfig;
  cassette: CassetteConfig;
  valve: ValveConfig;
  attachmentHoles: AttachmentHolesConfig;
}

export interface ChicagoScrewsConfig {
  enabled: boolean;
  barrelLengthsText: string;
  barrelLengths: Mm[];
  selectedBarrelLength: Mm | null;
  headDiameter: TrackedValue<Mm>;
  barrelDiameter: TrackedValue<Mm>;
  count: TrackedValue<number>;
  rimEdgeMargin: TrackedValue<Mm>;
  holeClearanceExtra: TrackedValue<Mm>;
}

export interface SeamConfig {
  angleDeg: TrackedValue<Deg>;
  stripType: StripType;
  stripWidth: TrackedValue<Mm>;
  holeEdgeOffset: TrackedValue<Mm>;
  holeCountPerSide: TrackedValue<number>;
  holeDiameter: TrackedValue<Mm>;
  innerInset: TrackedValue<Mm>;
  outerInset: TrackedValue<Mm>;
}

export interface WheelConfig {
  key: WheelKey;
  brakeType: BrakeType | null;
  hub: HubConfig;
  rim: RimConfig;
  cone: {
    left: ConeSideConfig;
    right: ConeSideConfig;
  };
  spokes: SpokeConfig;
  clearance: ClearanceConfig;
  chicagoScrews: ChicagoScrewsConfig;
  seam: SeamConfig;
}

export interface StripHoleLocal {
  pairIndex: number;
  side: 'A' | 'B';
  flatRadius?: Mm;
  x: Mm;
  y: Mm;
  diameter: Mm;
}

export interface DiscSheetItem {
  type: 'disc';
  id: string;
  label: string;
  x: Mm;
  y: Mm;
  rotationDeg: Deg;
  P: Mm;
  p: Mm;
  wedgeDeg: Deg;
  R: Mm;
  r: Mm;
  h: Mm;
  sourceWheel?: WheelKey;
  sourceSide?: SideKey;
}

export interface CircleSheetItem {
  type: 'circle';
  id: string;
  label: string;
  x: Mm;
  y: Mm;
  radius: Mm;
  innerRadius: Mm;
}

export interface StripSheetItem {
  type: 'strip';
  id: string;
  label: string;
  x: Mm;
  y: Mm;
  rotationDeg: Deg;
  stripType: StripType;
  width: Mm;
  length: Mm;
  pStrip?: Mm;
  PStrip?: Mm;
  halfArcAngleDeg?: Deg;
  holes: StripHoleLocal[];
}

export type SheetItem = DiscSheetItem | CircleSheetItem | StripSheetItem;

export interface CircleCutout {
  type: 'cutout-circle';
  id: string;
  label: string;
  x: Mm;
  y: Mm;
  radius: Mm;
}

export interface RectCutout {
  type: 'cutout-rect';
  id: string;
  label: string;
  x: Mm;
  y: Mm;
  width: Mm;
  height: Mm;
}

export type SheetCutout = CircleCutout | RectCutout;

export interface SheetConfig {
  width: Mm;
  height: Mm;
  thickness: Mm;
  material: string;
  cuttingGap: Mm | null;
  edgeMargin: Mm | null;
  items: SheetItem[];
  cutouts: SheetCutout[];
}

export interface Project {
  schemaVersion: 'discsmith-project-v2';
  name: string;
  activeWheel: WheelKey;
  /** User explicitly ticked "I verified these standard estimates without re-measuring". */
  estimatesAcknowledged: boolean;
  sheet: SheetConfig;
  wheels: {
    front: WheelConfig;
    rear: WheelConfig;
  };
}

/** Strict union of every numeric tracked wheel field path. */
export type TrackedWheelFieldPath =
  | 'hub.old'
  | 'hub.ctfLeft'
  | 'hub.ctfRight'
  | 'hub.ltfLeft'
  | 'hub.ltfRight'
  | 'hub.pcdLeft'
  | 'hub.pcdRight'
  | 'hub.flangeThickness'
  | 'hub.spokeHoleDiameter'
  | 'hub.standoffLeft'
  | 'hub.standoffRight'
  | 'rim.rimDepth'
  | 'rim.innerRimDiameter'
  | 'rim.rimWidthAtContact'
  | 'rim.rimOverlap'
  | 'rim.rimBrakeTrackHeight'
  | 'rim.rimLateralOffset'
  | 'rim.spokeBedOffset'
  | 'rim.erd'
  | 'cone.left.r'
  | 'cone.left.directR'
  | 'cone.left.directH'
  | 'cone.right.r'
  | 'cone.right.directR'
  | 'cone.right.directH'
  | 'spokes.count'
  | 'spokes.crossesLeft'
  | 'spokes.crossesRight'
  | 'spokes.spokeDiameter'
  | 'clearance.minSafetyMargin'
  | 'clearance.rotor.diameter'
  | 'clearance.rotor.innerFaceFromLeftLocknut'
  | 'clearance.caliper.innerRadius'
  | 'clearance.caliper.outerRadius'
  | 'clearance.caliper.inboardFaceFromLeftLocknut'
  | 'clearance.cassette.largestCogTeeth'
  | 'clearance.cassette.largestCogDiameter'
  | 'clearance.cassette.inboardFaceFromRightLocknut'
  | 'clearance.cassette.derailleurClearanceMargin'
  | 'clearance.valve.angleDeg'
  | 'clearance.valve.holeCenterRadius'
  | 'clearance.valve.holeDiameter'
  | 'clearance.attachmentHoles.radius'
  | 'clearance.attachmentHoles.holeDiameter'
  | 'clearance.attachmentHoles.flankOffset'
  | 'clearance.attachmentHoles.everyNthSpoke'
  | 'chicagoScrews.headDiameter'
  | 'chicagoScrews.barrelDiameter'
  | 'chicagoScrews.count'
  | 'chicagoScrews.rimEdgeMargin'
  | 'chicagoScrews.holeClearanceExtra'
  | 'seam.angleDeg'
  | 'seam.stripWidth'
  | 'seam.holeEdgeOffset'
  | 'seam.holeCountPerSide'
  | 'seam.holeDiameter'
  | 'seam.innerInset'
  | 'seam.outerInset';

/** Strict union of every tooltip-enabled field in the UI — enforced at compile time by FIELD_HELP. */
export type FieldPath =
  | TrackedWheelFieldPath
  | 'brakeType'
  | 'hub.discMount'
  | 'hub.centerlockLockring'
  | 'hub.flangeEntryMode'
  | 'rim.wheelSizeBSD'
  | 'cone.directMode'
  | 'spokes.lacingStyle'
  | 'clearance.cassette.freehubStandard'
  | 'clearance.valve.accessSide'
  | 'clearance.attachmentHoles.enabled'
  | 'clearance.attachmentHoles.pattern'
  | 'chicagoScrews.enabled'
  | 'chicagoScrews.barrelLengths'
  | 'seam.stripType'
  | 'sheet.width'
  | 'sheet.height'
  | 'sheet.thickness'
  | 'sheet.material'
  | 'sheet.cuttingGap'
  | 'sheet.edgeMargin'
  | 'export.scope'
  | 'export.pdfOpts'
  | 'quickFill.baseline';
