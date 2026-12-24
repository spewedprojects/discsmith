import type { Deg, Mm, Mm2, Rad } from './units';
import type {
  PaperOrientation,
  PaperSize,
  Provenance,
  SideKey,
  StripHoleLocal,
  StripType,
  TrackedWheelFieldPath,
  WheelKey
} from './project';

export type { Deg, Mm, Mm2, Pt, Rad } from './units';

export interface FormulaEntry {
  name: string;
  symbol: string;
  substituted: string;
  value: number;
  unit: string;
}

export interface MissingInputEntry {
  field: string;
  label: string;
}

export interface UnverifiedEstimateEntry {
  wheel: WheelKey;
  field: TrackedWheelFieldPath;
  label: string;
  value: number;
  source: string;
}

export interface Point2D {
  x: Mm;
  y: Mm;
}

export interface Point3D {
  x: Mm;
  y: Mm;
  z: Mm;
}

export interface FlatPoint {
  localWheelAngleDeg: Deg;
  flatAngleDeg: Deg;
  flatRadius: Mm;
  sheetAngleDeg: Deg;
  x: Mm;
  y: Mm;
}

export interface Rewrapped3DPoint extends Point3D {
  wheelAngleDeg: Deg;
  rho: Mm;
}

export interface ConeFrustumValid {
  valid: true;
  errors: string[];
  R: Mm;
  r: Mm;
  h: Mm;
  radialSpan: Mm;
  L: Mm;
  P: Mm;
  p: Mm;
  ratioRP: number;
  wedgeDeg: Deg;
  wedgeRad: Rad;
  keepDeg: Deg;
  keepRad: Rad;
  slopeRad: Rad;
  slopeDeg: Deg;
  cosPhi: number;
  sinPhi: number;
  outerArcGap: Mm;
  outerChordGap: Mm;
  innerArcGap: Mm;
  innerChordGap: Mm;
  flatArea: Mm2;
  frustumLateralArea: Mm2;
  axialSheetThickness: Mm;
  neutralAxisDeltaP: Mm;
  formulas: FormulaEntry[];
}

export interface ConeFrustumInvalid {
  valid: false;
  errors: string[];
  R?: number;
  r?: number;
  h?: number;
  formulas: FormulaEntry[];
}

export type ConeFrustumResult = ConeFrustumValid | ConeFrustumInvalid;

export interface DerivedSideGeometry {
  sideKey: SideKey;
  sideLabel: string;
  R: Mm | null;
  r: Mm | null;
  h: Mm | null;
  zR: Mm | null;
  zr: Mm | null;
  dzSigned: Mm | null;
  ctf: Mm | null;
  standoff: Mm | null;
  directMode: boolean;
}

export interface DerivedHubRimResult {
  ctfLeft: Mm | null;
  ctfRight: Mm | null;
  ctfLeftProvenance: Provenance;
  ctfRightProvenance: Provenance;
  derivedR: Mm | null;
  sides: {
    left: DerivedSideGeometry;
    right: DerivedSideGeometry;
  };
  missing: MissingInputEntry[];
  errors: string[];
  warnings: string[];
  formulas: FormulaEntry[];
}

export interface Spoke3D {
  id: string;
  side: SideKey;
  index: number;
  direction: 'leading' | 'trailing';
  headType: string;
  flangeAngleDeg: Deg;
  rimAngleDeg: Deg;
  flangeToRimAngleDeg: Deg;
  crosses: number;
  flangeR: Mm;
  rimR: Mm;
  A: Point3D;
  B: Point3D;
  length3D: Mm;
  /** Theoretical Rinard length before spoke-hole diameter deduction. */
  rinardLength: Mm;
  /** Rinard length after subtracting half spoke-hole diameter (when provided). */
  rinardLengthAdjusted: Mm;
}

export interface SpokeSideSummary {
  count: number;
  crosses: number;
  alphaDeg: Deg;
  flangeR: Mm;
  rimR: Mm;
  rinardLength: Mm;
  rinardLengthAdjusted: Mm;
  spokeHoleDeduction: Mm;
  meanLength3D: Mm;
}

export interface SpokeModelResult {
  valid: boolean;
  missing: MissingInputEntry[];
  errors: string[];
  spokes: Spoke3D[];
  summary: { left: SpokeSideSummary; right: SpokeSideSummary } | null;
  formulas: FormulaEntry[];
}

export interface SpokePreviewItem {
  id: string;
  side: SideKey;
  index: number;
  direction: 'leading' | 'trailing';
  headType: string;
  isPreview: boolean;
  isSideCrossSet: boolean;
  flangeAngleDeg: Deg;
  rimAngleDeg: Deg;
  flangeToRimAngleDeg: Deg;
  A: Point3D;
  B: Point3D;
}

export interface SpokePreviewResult {
  active: boolean;
  isExact: boolean;
  count: number;
  alphaLeft: Deg;
  alphaRight: Deg;
  crossesLeftSet: boolean;
  crossesRightSet: boolean;
  spokeDiameter: Mm;
  flangeRLeft: Mm;
  flangeRRight: Mm;
  ctfLeft: Mm;
  ctfRight: Mm;
  rimR: Mm;
  old: Mm;
  zNipple: Mm;
  previewOnlyFields: string[];
  spokes: SpokePreviewItem[];
}

export interface SpokeIntersectionHit extends Point3D {
  u: number;
  rho: Mm;
  wheelAngleDeg: Deg;
}

export interface SpokeClearanceRecord {
  spokeId: string;
  side: SideKey;
  headType?: string;
  direction?: 'leading' | 'trailing';
  overlapsCover: boolean;
  minClearance: Mm;
  axialGap: Mm;
  atRadius?: Mm;
  point: Point3D | null;
  collides: boolean;
}

export interface SpokeClearanceSideSummary {
  spokeCount: number;
  minClearance: Mm | null;
  worstSpoke: SpokeClearanceRecord | null;
  collisionCount: number;
}

export interface SpokeClearanceResult {
  perSpoke: SpokeClearanceRecord[];
  summary: {
    left: SpokeClearanceSideSummary | null;
    right: SpokeClearanceSideSummary | null;
  };
}

export interface BarrelSolution {
  barrelLength: Mm;
  x: Mm | null;
  feasible: boolean;
  status: string;
  innerGap: Mm;
  grip: Mm;
  zLeft?: Mm;
  zRight?: Mm;
  drillDiameter?: Mm;
  elongatedBoreLeft?: Mm;
  elongatedBoreRight?: Mm;
}

export interface PlacedChicagoScrew {
  index: number;
  wheelAngleDeg: Deg;
  x: Mm;
  minSpokeClear: Mm;
  nearestSpoke: string | null;
  valveClear: Mm;
  seamClear: Mm;
  minClear: Mm;
  drillDiameter: Mm;
  leftFlat: FlatPoint;
  rightFlat: FlatPoint;
  issues: string[];
}

export interface ChicagoScrewResult {
  enabled: boolean;
  valid: boolean;
  missing: MissingInputEntry[];
  errors: string[];
  warnings: string[];
  xMinAllowed?: Mm;
  xMaxAllowed?: Mm;
  feasibleGripMin?: Mm;
  feasibleGripMax?: Mm;
  G0?: Mm;
  Gslope?: number;
  barrelSolutions: BarrelSolution[];
  activeSolution: BarrelSolution | null;
  screws: PlacedChicagoScrew[];
  isPerfectlyBalanced?: boolean;
  imbalanceMagnitude?: number;
  formulas: FormulaEntry[];
}

export interface SeamEdgeHole {
  pairIndex: number;
  side: 'A' | 'B';
  flatRadius: Mm;
  sheetAngleDeg: Deg;
  x: Mm;
  y: Mm;
  diameter: Mm;
}

export interface BackingStripGeometry {
  type: StripType;
  width: Mm;
  length: Mm;
  pStrip: Mm;
  PStrip: Mm;
  halfArcAngleDeg: Deg;
  holes: StripHoleLocal[];
  area: Mm2;
}

export interface SeamStripResult {
  valid: boolean;
  missing: MissingInputEntry[];
  errors: string[];
  edgeAHoles: SeamEdgeHole[];
  edgeBHoles: SeamEdgeHole[];
  strip: BackingStripGeometry | null;
  formulas: FormulaEntry[];
}

export interface ValveHoleMapped extends FlatPoint {
  wheelAngleDeg: Deg;
  wheelRadius: Mm;
  diameter: Mm;
  isCutout: boolean;
  side: SideKey;
}

export interface AttachmentHoleMapped extends FlatPoint {
  spokeId: string;
  wheelAngleDeg: Deg;
  wheelRadius: Mm;
  diameter: Mm;
}

export interface ValveAttachmentResult {
  missing: MissingInputEntry[];
  errors: string[];
  warnings: string[];
  valveHoles: { left: ValveHoleMapped | null; right: ValveHoleMapped | null };
  attachmentHoles: { left: AttachmentHoleMapped[]; right: AttachmentHoleMapped[] };
  formulas: FormulaEntry[];
}

export interface ComponentClearanceCheck {
  component: string;
  status: 'clear' | 'collision';
  clearance: Mm;
  atRadius?: Mm;
  note: string;
}

export interface ComponentClearanceResult {
  missing: MissingInputEntry[];
  collisions: string[];
  warnings: string[];
  checks: ComponentClearanceCheck[];
  formulas: FormulaEntry[];
}

export interface SensitivityDelta {
  plus: number | null;
  minus: number | null;
  max: number | null;
}

export interface SensitivityRow {
  key: string;
  label: string;
  nominal: number;
  delta: number;
  dL_L: SensitivityDelta;
  dP_L: SensitivityDelta;
  dWedge_L: SensitivityDelta;
  dGap_L: SensitivityDelta;
  dL_R: SensitivityDelta;
  dP_R: SensitivityDelta;
  dWedge_R: SensitivityDelta;
  dGap_R: SensitivityDelta;
  dSpokeClr_L: SensitivityDelta;
  dSpokeClr_R: SensitivityDelta;
  dScrewX: SensitivityDelta;
}

export interface ExportGate {
  canExport: boolean;
  missingCount: number;
  collisionCount: number;
  warningCount: number;
  unverifiedEstimateCount: number;
  requiresEstimateAck: boolean;
}

export interface WheelEvaluation {
  wheelKey: WheelKey;
  derived: DerivedHubRimResult;
  cones: { left: ConeFrustumResult; right: ConeFrustumResult };
  spokeModel: SpokeModelResult;
  spokeClearances: SpokeClearanceResult | null;
  componentClearances: ComponentClearanceResult;
  chicagoScrews: ChicagoScrewResult;
  valveAndAttachment: ValveAttachmentResult;
  seams: { left: SeamStripResult; right: SeamStripResult };
  missingInputs: MissingInputEntry[];
  collisions: string[];
  warnings: string[];
  unverifiedEstimates: UnverifiedEstimateEntry[];
  formulas: FormulaEntry[];
  exportGate: ExportGate;
  sensitivity: SensitivityRow[] | null;
}

export interface SheetOverlapIssue {
  type: 'margin' | 'cutout' | 'pair';
  ids: string[];
  gap?: Mm;
  message: string;
}

export interface SheetEvaluation {
  valid: boolean;
  pieceCount: number;
  discCount: number;
  stripCount: number;
  overlaps: SheetOverlapIssue[];
  conflictingIds: string[];
  totalSheetArea: Mm2;
  cutoutArea: Mm2;
  usableSheetArea: Mm2;
  partsNetArea: Mm2;
  wastePercent: number;
  grossWastePercent: number;
  wasteFormula: string;
}

export type ExportLayer = 'CUT_OUTER' | 'CUT_INNER' | 'HOLES' | 'BACKING_STRIP' | 'ENGRAVE' | 'SHEET';

export interface SceneArc {
  cx: Mm;
  cy: Mm;
  r: Mm;
  startDeg: Deg;
  endDeg: Deg;
  layer: ExportLayer;
}

export interface SceneCircle {
  cx: Mm;
  cy: Mm;
  r: Mm;
  layer: ExportLayer;
}

export interface SceneLine {
  x1: Mm;
  y1: Mm;
  x2: Mm;
  y2: Mm;
  layer: ExportLayer;
}

export interface SceneText {
  x: Mm;
  y: Mm;
  text: string;
  size: Mm;
  layer: ExportLayer;
}

export interface ExportScene {
  width: Mm;
  height: Mm;
  title: string;
  arcs: SceneArc[];
  circles: SceneCircle[];
  lines: SceneLine[];
  texts: SceneText[];
}

export interface PdfOptions {
  paper: PaperSize;
  orientation: PaperOrientation;
  marginMm: Mm;
  overlapMm: Mm;
  skipBlank: boolean;
}

export interface PdfResult {
  pdfText: string;
  pageCount: number;
  tileGrid: {
    rows: number;
    cols: number;
    printedTiles: number;
    paper: PaperSize;
    orientation: PaperOrientation;
    pageW: Mm;
    pageH: Mm;
  };
}

export interface SelfTestItem {
  name: string;
  pass: boolean;
  detail: string;
}

export interface SelfTestReport {
  passed: number;
  total: number;
  allPassed: boolean;
  results: SelfTestItem[];
}
