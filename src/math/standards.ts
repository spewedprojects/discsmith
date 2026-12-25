import {
  deg,
  isNum,
  mm,
  type BrakeType,
  type CenterlockLockringType,
  type DiscMountType,
  type FreehubStandard,
  type Mm,
  type WheelConfig,
  type WheelKey,
  type WheelSizeBSD
} from '../types';
import { createBlankWheel, tracked } from './defaults';

export interface PublishedReference {
  id: string;
  authors: string;
  title: string;
  year: string;
  usedFor: string;
  url: string;
}

export const PUBLISHED_REFERENCES: PublishedReference[] = [
  {
    id: 'brandt-1993',
    authors: 'Jobst Brandt',
    title: 'The Bicycle Wheel (3rd Edition, Avocet)',
    year: '1993',
    usedFor: '3D spoked-wheel truss mechanics, flange dish asymmetry, and radial/tangential spoke geometry.',
    url: 'https://www.sheldonbrown.com/brandt/'
  },
  {
    id: 'rinard-spocalc',
    authors: 'Damon Rinard',
    title: 'Spocalc — Bicycle Spoke Length Calculator & Geometry Derivation (Sheldon Brown Archive)',
    year: '1997–2024',
    usedFor: '3D Law-of-Cosines spoke length formula, spoke-hole diameter deduction, and crossing angle = 720 × crosses / spokes (deg).',
    url: 'https://www.sheldonbrown.com/rinard/spocalc.htm'
  },
  {
    id: 'musson-wheelpro',
    authors: 'Roger Musson',
    title: 'The Professional Guide to Wheel Building (7th Edition)',
    year: '2020',
    usedFor: 'Direct ERD, flange PCD, and left/right centre-to-flange (CTF) measurement procedures and DS/NDS separation.',
    url: 'https://www.wheelpro.co.uk/wheelbuilding/book.php'
  },
  {
    id: 'iso-5775',
    authors: 'ISO / ETRTO',
    title: 'ISO 5775-2: Bicycle tyres and rims — Part 2: Rims (Bead Seat Diameters 622, 584, 559 mm)',
    year: '2021',
    usedFor: 'Standardized bead seat diameters (BSD) used solely for opt-in standard rim depth estimates.',
    url: 'https://www.iso.org/standard/79396.html'
  },
  {
    id: 'sram-shimano-disc',
    authors: 'SRAM & Shimano Technical Specifications',
    title: 'SRAM Frame Fit Specifications & Shimano Dealer Manuals (ISO 6-Bolt 44 mm BCD, Centerlock 35 mm spline, Hub OLD)',
    year: '2023–2025',
    usedFor: 'Reference hub OLD standards (100/110/130/135/142/148 mm), nominal rotor planes (15.4 mm standard, 20.4 mm Boost), and HG/Micro Spline/XD/XDR cassette envelopes.',
    url: 'https://www.sram.com/en/service/manuals--documents/frame-fit-specifications'
  },
  {
    id: 'wheelbuilder-aerojacket',
    authors: 'Wheelbuilder.com',
    title: 'AeroJacket Disc Cover Installation & Fit Guide',
    year: '2024',
    usedFor: 'Published 5 mm minimum drive-side spoke-to-largest-cog clearance rule, valve cutout indexing, progressive perimeter fastening, and Loctite stress-cracking warning on polymer covers.',
    url: 'https://wheelbuilder.com/aerojacket-disc-cover/'
  },
  {
    id: 'machinerys-frustum',
    authors: "Oberg et al. (Machinery's Handbook)",
    title: 'Development of Right Circular Conical Frustum Flat Patterns',
    year: '31st Ed.',
    usedFor: 'Exact annular-sector development (L, P, p, wedge angle), lateral surface area identity π(R+r)L, and neutral-axis bend allowance note.',
    url: 'https://en.wikipedia.org/wiki/Frustum'
  }
];

export interface RimDepthPreset {
  id: string;
  label: string;
  bsd: WheelSizeBSD;
  rimDepth: Mm;
  innerRimDiameter: Mm;
  erd: Mm;
}

export const RIM_DEPTH_PRESETS: RimDepthPreset[] = [
  { id: '700c-25', label: '700c (622) · 25 mm', bsd: 622, rimDepth: mm(25), innerRimDiameter: mm(583), erd: mm(589) },
  { id: '700c-30', label: '700c (622) · 30 mm', bsd: 622, rimDepth: mm(30), innerRimDiameter: mm(573), erd: mm(579) },
  { id: '700c-40', label: '700c (622) · 40 mm', bsd: 622, rimDepth: mm(40), innerRimDiameter: mm(553), erd: mm(559) },
  { id: '700c-50', label: '700c (622) · 50 mm', bsd: 622, rimDepth: mm(50), innerRimDiameter: mm(533), erd: mm(539) },
  { id: '700c-60', label: '700c (622) · 60 mm', bsd: 622, rimDepth: mm(60), innerRimDiameter: mm(513), erd: mm(519) },
  { id: '700c-80', label: '700c (622) · 80 mm', bsd: 622, rimDepth: mm(80), innerRimDiameter: mm(473), erd: mm(479) },
  { id: '650b-25', label: '650b (584) · 25 mm', bsd: 584, rimDepth: mm(25), innerRimDiameter: mm(545), erd: mm(551) },
  { id: '650b-40', label: '650b (584) · 40 mm', bsd: 584, rimDepth: mm(40), innerRimDiameter: mm(515), erd: mm(521) },
  { id: '26in-25', label: '26" (559) · 25 mm', bsd: 559, rimDepth: mm(25), innerRimDiameter: mm(520), erd: mm(526) }
];

export interface HubOldPreset {
  id: string;
  wheel: WheelKey;
  label: string;
  old: Mm;
  isBoost: boolean;
}

export const HUB_OLD_PRESETS: HubOldPreset[] = [
  { id: 'front-100', wheel: 'front', label: 'Front 100 mm (QR / 12×100 TA)', old: mm(100), isBoost: false },
  { id: 'front-110', wheel: 'front', label: 'Front 110 mm (15×110 Boost)', old: mm(110), isBoost: true },
  { id: 'rear-130', wheel: 'rear', label: 'Rear 130 mm (Road Rim QR)', old: mm(130), isBoost: false },
  { id: 'rear-135', wheel: 'rear', label: 'Rear 135 mm (Disc QR)', old: mm(135), isBoost: false },
  { id: 'rear-142', wheel: 'rear', label: 'Rear 142 mm (12×142 TA)', old: mm(142), isBoost: false },
  { id: 'rear-148', wheel: 'rear', label: 'Rear 148 mm (12×148 Boost)', old: mm(148), isBoost: true }
];

export interface FreehubSpec {
  id: FreehubStandard;
  label: string;
  stackWidthMm: number;
  estimatedInboardFromRightLocknut: Mm;
  source: string;
}

export const FREEHUB_SPECS: Record<FreehubStandard, FreehubSpec> = {
  'hg-road-11-12': {
    id: 'hg-road-11-12',
    label: 'Shimano HG Road (11/12-sp)',
    stackWidthMm: 34.9,
    estimatedInboardFromRightLocknut: mm(40.5),
    source: 'Shimano HG Road 11/12-sp (~34.9 mm stack) — verify with calipers'
  },
  'hg-mtb': {
    id: 'hg-mtb',
    label: 'Shimano HG MTB (8–11-sp)',
    stackWidthMm: 34.9,
    estimatedInboardFromRightLocknut: mm(39.5),
    source: 'Shimano HG MTB freehub spec — verify with calipers'
  },
  'micro-spline': {
    id: 'micro-spline',
    label: 'Shimano Micro Spline (12-sp)',
    stackWidthMm: 35.0,
    estimatedInboardFromRightLocknut: mm(39.0),
    source: 'Shimano Micro Spline 12-sp spec — verify with calipers'
  },
  'xd': {
    id: 'xd',
    label: 'SRAM XD (11/12-sp MTB)',
    stackWidthMm: 35.0,
    estimatedInboardFromRightLocknut: mm(39.5),
    source: 'SRAM XD Frame Fit Spec — verify with calipers'
  },
  'xdr': {
    id: 'xdr',
    label: 'SRAM XDR (12-sp Road)',
    stackWidthMm: 36.85,
    estimatedInboardFromRightLocknut: mm(41.0),
    source: 'SRAM XDR Road Frame Fit Spec — verify with calipers'
  }
};

export interface DiscMountEstimate {
  rotorInnerFaceFromLeftLocknut: Mm;
  minCenterHoleRadiusLeft: Mm;
  mountSource: string;
  radiusSource: string;
}

/**
 * Compute nominal SRAM/Shimano disc-mount standard estimates.
 * NEVER applied automatically without user action; always tagged 'standard-estimate'.
 */
export function computeDiscMountEstimate(
  mount: DiscMountType,
  lockring: CenterlockLockringType,
  oldMm: number | null
): DiscMountEstimate {
  const isBoost = isNum(oldMm) && (Math.abs(oldMm - 110) <= 1 || Math.abs(oldMm - 148) <= 1);
  const rotorPlane = isBoost ? 20.4 : 15.4;
  const planeLabel = isBoost
    ? `SRAM Boost (${oldMm} mm OLD) nominal rotor plane ~20.4 mm — verify with calipers`
    : 'SRAM/Shimano standard (100/135/142 mm OLD) nominal rotor plane ~15.4 mm — verify with calipers';

  if (mount === '6-bolt') {
    return {
      rotorInnerFaceFromLeftLocknut: mm(rotorPlane),
      minCenterHoleRadiusLeft: mm(28.0), // ISO 44 mm BCD (22 mm R) + ~6 mm M5 T25 bolt head clearance
      mountSource: planeLabel,
      radiusSource: 'ISO 6-Bolt (44 mm BCD + bolt-head clearance ≈ 28 mm min r_L) — increase past rotor Ø/2 if clearing rotor'
    };
  }
  // Centerlock: 35 mm spline; external lockring ≈ 44 mm OD (BB tool), internal ≈ 31 mm OD
  const minR = lockring === 'external' ? 26.0 : 22.0;
  return {
    rotorInnerFaceFromLeftLocknut: mm(rotorPlane),
    minCenterHoleRadiusLeft: mm(minR),
    mountSource: planeLabel,
    radiusSource: `Shimano Centerlock (35 mm spline, ${lockring} lockring ≈ ${minR} mm min r_L) — increase past rotor Ø/2 if clearing rotor`
  };
}

/**
 * Derive standard caliper radial bounds and rotor-clearing left centre hole radius r_L
 * from a disc rotor diameter (mm).
 */
export function computeRotorDependentEstimates(rotorDiameterMm: number): {
  caliperInnerRadius: Mm;
  caliperOuterRadius: Mm;
  recommendedLeftHoleRadius: Mm;
  source: string;
} | null {
  if (!isNum(rotorDiameterMm) || rotorDiameterMm < 80 || rotorDiameterMm > 300) return null;
  const r = rotorDiameterMm / 2;
  return {
    caliperInnerRadius: mm(+(Math.max(10, r - 22)).toFixed(1)),
    caliperOuterRadius: mm(+(r + 8).toFixed(1)),
    recommendedLeftHoleRadius: mm(+(r + 10).toFixed(1)),
    source: `Derived from Ø${rotorDiameterMm} mm rotor — verify with calipers`
  };
}

/**
 * Cascade rotor diameter changes to related unset or 'standard-estimate' fields
 * (caliper inner/outer radius and left centre hole r_L) without EVER overwriting
 * user-'measured' values. Returns the names of fields that were updated.
 */
export function cascadeRotorDiameter(wheel: WheelConfig, rotorDiameterMm: number): string[] {
  const est = computeRotorDependentEstimates(rotorDiameterMm);
  if (!est) return [];
  const updated: string[] = [];
  const canUpdate = (prov: string) => prov === 'unset' || prov === 'standard-estimate';

  if (canUpdate(wheel.clearance.caliper.innerRadius.provenance)) {
    wheel.clearance.caliper.innerRadius = tracked(est.caliperInnerRadius, 'standard-estimate', est.source);
    updated.push('caliper.innerRadius');
  }
  if (canUpdate(wheel.clearance.caliper.outerRadius.provenance)) {
    wheel.clearance.caliper.outerRadius = tracked(est.caliperOuterRadius, 'standard-estimate', est.source);
    updated.push('caliper.outerRadius');
  }
  if (canUpdate(wheel.cone.left.r.provenance)) {
    wheel.cone.left.r = tracked(est.recommendedLeftHoleRadius, 'standard-estimate', est.source);
    updated.push('cone.left.r');
  }
  return updated;
}

/**
 * Estimate inner rim diameter and ERD from ISO 5775 BSD and rim depth.
 * Standard approximation: outer lip ≈ BSD + 11 mm (~5.5 mm bead hook wall);
 * innerRimDiameter ≈ (BSD + 11) - 2 * rimDepth; ERD ≈ innerRimDiameter + 6 mm.
 * Note: rimWidthAtContact and spokeBedOffset are intentionally NOT estimated (non-derivable).
 */
export function computeRimEstimateFromBSDAndDepth(
  bsd: WheelSizeBSD,
  rimDepthMm: number
): { innerRimDiameter: Mm; erd: Mm; innerSource: string; erdSource: string } | null {
  if (!isNum(rimDepthMm) || rimDepthMm <= 0 || rimDepthMm >= bsd / 2) return null;
  const inner = +(bsd + 11 - 2 * rimDepthMm).toFixed(1);
  const erd = +(inner + 6).toFixed(1);
  return {
    innerRimDiameter: mm(inner),
    erd: mm(erd),
    innerSource: `ISO 5775 BSD ${bsd} mm + 11 mm bead wall − 2×${rimDepthMm} mm depth — verify with calipers`,
    erdSource: `Est. Inner Rim Ø (${inner} mm) + 6 mm nipple-bed wall — verify with 2-spoke method`
  };
}

/**
 * Estimate largest cassette cog tip-to-tip diameter from tooth count using 1/2" (12.7 mm) chain pitch.
 * Pitch diameter D_p = 12.7 / sin(pi / T); tip diameter ≈ D_p + 5.2 mm.
 */
export function estimateCogDiameterFromTeeth(teeth: number | null): Mm | null {
  if (!isNum(teeth) || teeth < 9) return null;
  const pitchDia = 12.7 / Math.sin(Math.PI / teeth);
  return mm(+(pitchDia + 5.2).toFixed(1));
}

export type WheelBaselineId =
  | 'giant-pr2-25'
  | '700c-aero-disc-50'
  | '700c-road-rim-40'
  | '700c-gravel-disc-30'
  | '650b-boost-disc-25'
  | '26in-disc-25';

export interface WheelBaselineSpec {
  id: WheelBaselineId;
  label: string;
  shortLabel: string;
  bsd: WheelSizeBSD;
  brakeType: BrakeType;
  summary: string;
}

export const WHEEL_BASELINES: WheelBaselineSpec[] = [
  {
    id: 'giant-pr2-25',
    label: 'Giant PR2 (700c / 622) · 25 mm Deep, 22 mm Outer Width (100 / 142 TA, Ø140 Disc)',
    shortLabel: 'Giant PR2 (25 mm × 22 mm)',
    bsd: 622,
    brakeType: 'disc',
    summary: 'Giant P-R2 700c disc rim: 25 mm deep, 22 mm outer width, est. 583 mm inner Ø / 589 mm ERD, 24H 2×, 12×100 / 12×142 TA, Ø140 rotor, HG 11/12-sp 34T. Verify ERD, hub CTF & caliper clearance with calipers.'
  },
  {
    id: '700c-aero-disc-50',
    label: '700c (622) Road Aero Disc · 50 mm Rim (100 / 142 TA, Ø160 Centerlock)',
    shortLabel: '700c Road Aero Disc (50 mm)',
    bsd: 622,
    brakeType: 'disc',
    summary: '50 mm deep aero rim, 12×100 / 12×142 thru-axle, Centerlock 160 mm rotor, 24H 2×, 11/12-sp HG 34T.'
  },
  {
    id: '700c-road-rim-40',
    label: '700c (622) Road Rim-Brake · 40 mm Rim (100 / 130 QR)',
    shortLabel: '700c Road Rim-Brake (40 mm)',
    bsd: 622,
    brakeType: 'rim',
    summary: '40 mm rim with 12 mm brake track, 100 / 130 QR hubs, 20H radial front / 24H 2× rear, HG 30T.'
  },
  {
    id: '700c-gravel-disc-30',
    label: '700c / 29" (622) Gravel Disc · 30 mm Rim (100 / 142 TA, Ø160 Centerlock)',
    shortLabel: '700c / 29" Gravel Disc (30 mm)',
    bsd: 622,
    brakeType: 'disc',
    summary: '30 mm wide gravel rim, 12×100 / 12×142 TA, Centerlock 160 mm rotor, 28H 2×, XDR 42T.'
  },
  {
    id: '650b-boost-disc-25',
    label: '650b / 27.5" (584) Boost MTB/Gravel Disc · 25 mm Rim (110 / 148 Boost, Ø180 6-Bolt)',
    shortLabel: '650b / 27.5" Boost Disc (25 mm)',
    bsd: 584,
    brakeType: 'disc',
    summary: '25 mm trail rim, 15×110 / 12×148 Boost hubs, 6-bolt 180 mm rotor, 32H 3×, Micro Spline 50T.'
  },
  {
    id: '26in-disc-25',
    label: '26" (559) MTB / Commuter Disc · 25 mm Rim (100 / 135 QR, Ø160 6-Bolt)',
    shortLabel: '26" MTB / Commuter Disc (25 mm)',
    bsd: 559,
    brakeType: 'disc',
    summary: '25 mm 26" rim, 100 / 135 QR hubs, 6-bolt 160 mm rotor, 32H 3×, HG MTB 36T.'
  }
];

interface BaselineSideParams {
  old: number;
  ctfLeft: number;
  ctfRight: number;
  pcdLeft: number;
  pcdRight: number;
  rLeft: number;
  rRight: number;
  spokeCount: number;
  crossesLeft: number;
  crossesRight: number;
  barrelLengths: number[];
  selectedBarrelLength: number;
}

interface BaselineFullParams {
  spec: WheelBaselineSpec;
  discMount: DiscMountType | null;
  centerlockLockring: CenterlockLockringType;
  rimDepth: number;
  innerRimDiameter: number;
  erd: number;
  rimWidthAtContact: number;
  rimOverlap: number;
  rimBrakeTrackHeight: number | null;
  rotorDia: number | null;
  rotorPlane: number | null;
  caliperInnerR: number | null;
  caliperOuterR: number | null;
  caliperInboard: number | null;
  freehub: FreehubStandard;
  cogTeeth: number;
  cogDia: number;
  cogInboard: number;
  valveCenterRadius: number;
  front: BaselineSideParams;
  rear: BaselineSideParams;
}

const BASELINE_PARAMS: Record<WheelBaselineId, BaselineFullParams> = {
  'giant-pr2-25': {
    spec: WHEEL_BASELINES[0]!,
    discMount: '6-bolt',
    centerlockLockring: 'external',
    rimDepth: 25,
    innerRimDiameter: 583,
    erd: 589,
    rimWidthAtContact: 22,
    rimOverlap: 8,
    rimBrakeTrackHeight: null,
    rotorDia: 140,
    rotorPlane: 15.4,
    caliperInnerR: 48,
    caliperOuterR: 78,
    caliperInboard: 26,
    freehub: 'hg-road-11-12',
    cogTeeth: 34,
    cogDia: 142.8,
    cogInboard: 40.5,
    valveCenterRadius: 271,
    front: {
      old: 100, ctfLeft: 22, ctfRight: 32, pcdLeft: 58, pcdRight: 46,
      rLeft: 80, rRight: 60, spokeCount: 24, crossesLeft: 2, crossesRight: 2,
      barrelLengths: [28, 34, 40, 46, 52], selectedBarrelLength: 34
    },
    rear: {
      old: 142, ctfLeft: 33, ctfRight: 18, pcdLeft: 58, pcdRight: 58,
      rLeft: 80, rRight: 80, spokeCount: 24, crossesLeft: 2, crossesRight: 2,
      barrelLengths: [28, 34, 40, 46, 52], selectedBarrelLength: 34
    }
  },
  '700c-aero-disc-50': {
    spec: WHEEL_BASELINES[1]!,
    discMount: 'centerlock',
    centerlockLockring: 'external',
    rimDepth: 50,
    innerRimDiameter: 533,
    erd: 539,
    rimWidthAtContact: 27,
    rimOverlap: 8,
    rimBrakeTrackHeight: null,
    rotorDia: 160,
    rotorPlane: 15.4,
    caliperInnerR: 58,
    caliperOuterR: 88,
    caliperInboard: 26,
    freehub: 'hg-road-11-12',
    cogTeeth: 34,
    cogDia: 142.8,
    cogInboard: 40.5,
    valveCenterRadius: 246,
    front: {
      old: 100, ctfLeft: 22, ctfRight: 32, pcdLeft: 58, pcdRight: 46,
      rLeft: 90, rRight: 60, spokeCount: 24, crossesLeft: 2, crossesRight: 2,
      barrelLengths: [28, 34, 40, 46, 52], selectedBarrelLength: 40
    },
    rear: {
      old: 142, ctfLeft: 33, ctfRight: 18, pcdLeft: 58, pcdRight: 58,
      rLeft: 90, rRight: 80, spokeCount: 24, crossesLeft: 2, crossesRight: 2,
      barrelLengths: [28, 34, 40, 46, 52], selectedBarrelLength: 40
    }
  },
  '700c-road-rim-40': {
    spec: WHEEL_BASELINES[2]!,
    discMount: null,
    centerlockLockring: 'external',
    rimDepth: 40,
    innerRimDiameter: 553,
    erd: 559,
    rimWidthAtContact: 25,
    rimOverlap: 8,
    rimBrakeTrackHeight: 12,
    rotorDia: null,
    rotorPlane: null,
    caliperInnerR: null,
    caliperOuterR: null,
    caliperInboard: null,
    freehub: 'hg-road-11-12',
    cogTeeth: 30,
    cogDia: 126.6,
    cogInboard: 38.0,
    valveCenterRadius: 256,
    front: {
      old: 100, ctfLeft: 35, ctfRight: 35, pcdLeft: 45, pcdRight: 45,
      rLeft: 45, rRight: 45, spokeCount: 20, crossesLeft: 0, crossesRight: 0,
      barrelLengths: [32, 38, 44, 50, 56], selectedBarrelLength: 44
    },
    rear: {
      old: 130, ctfLeft: 36, ctfRight: 19, pcdLeft: 45, pcdRight: 56,
      rLeft: 45, rRight: 76, spokeCount: 24, crossesLeft: 2, crossesRight: 2,
      barrelLengths: [28, 34, 38, 44, 50], selectedBarrelLength: 38
    }
  },
  '700c-gravel-disc-30': {
    spec: WHEEL_BASELINES[3]!,
    discMount: 'centerlock',
    centerlockLockring: 'external',
    rimDepth: 30,
    innerRimDiameter: 573,
    erd: 579,
    rimWidthAtContact: 28,
    rimOverlap: 8,
    rimBrakeTrackHeight: null,
    rotorDia: 160,
    rotorPlane: 15.4,
    caliperInnerR: 58,
    caliperOuterR: 88,
    caliperInboard: 26,
    freehub: 'xdr',
    cogTeeth: 42,
    cogDia: 175.1,
    cogInboard: 41.0,
    valveCenterRadius: 266,
    front: {
      old: 100, ctfLeft: 22, ctfRight: 32, pcdLeft: 58, pcdRight: 48,
      rLeft: 90, rRight: 60, spokeCount: 28, crossesLeft: 2, crossesRight: 2,
      barrelLengths: [28, 34, 40, 46, 52], selectedBarrelLength: 40
    },
    rear: {
      old: 142, ctfLeft: 33, ctfRight: 19, pcdLeft: 58, pcdRight: 58,
      rLeft: 90, rRight: 92, spokeCount: 28, crossesLeft: 2, crossesRight: 2,
      barrelLengths: [28, 34, 40, 46, 52], selectedBarrelLength: 40
    }
  },
  '650b-boost-disc-25': {
    spec: WHEEL_BASELINES[4]!,
    discMount: '6-bolt',
    centerlockLockring: 'external',
    rimDepth: 25,
    innerRimDiameter: 545,
    erd: 551,
    rimWidthAtContact: 30,
    rimOverlap: 8,
    rimBrakeTrackHeight: null,
    rotorDia: 180,
    rotorPlane: 20.4,
    caliperInnerR: 68,
    caliperOuterR: 98,
    caliperInboard: 31,
    freehub: 'micro-spline',
    cogTeeth: 50,
    cogDia: 207.4,
    cogInboard: 39.0,
    valveCenterRadius: 252,
    front: {
      old: 110, ctfLeft: 26, ctfRight: 36, pcdLeft: 58, pcdRight: 58,
      rLeft: 100, rRight: 65, spokeCount: 32, crossesLeft: 3, crossesRight: 3,
      barrelLengths: [34, 40, 46, 52, 58], selectedBarrelLength: 46
    },
    rear: {
      old: 148, ctfLeft: 36, ctfRight: 22, pcdLeft: 58, pcdRight: 58,
      rLeft: 100, rRight: 110, spokeCount: 32, crossesLeft: 3, crossesRight: 3,
      barrelLengths: [34, 40, 46, 52, 58], selectedBarrelLength: 46
    }
  },
  '26in-disc-25': {
    spec: WHEEL_BASELINES[5]!,
    discMount: '6-bolt',
    centerlockLockring: 'external',
    rimDepth: 25,
    innerRimDiameter: 520,
    erd: 526,
    rimWidthAtContact: 26,
    rimOverlap: 8,
    rimBrakeTrackHeight: null,
    rotorDia: 160,
    rotorPlane: 15.4,
    caliperInnerR: 58,
    caliperOuterR: 88,
    caliperInboard: 26,
    freehub: 'hg-mtb',
    cogTeeth: 36,
    cogDia: 150.9,
    cogInboard: 39.5,
    valveCenterRadius: 240,
    front: {
      old: 100, ctfLeft: 22, ctfRight: 33, pcdLeft: 58, pcdRight: 58,
      rLeft: 90, rRight: 60, spokeCount: 32, crossesLeft: 3, crossesRight: 3,
      barrelLengths: [28, 34, 40, 46, 52], selectedBarrelLength: 40
    },
    rear: {
      old: 135, ctfLeft: 33, ctfRight: 20, pcdLeft: 58, pcdRight: 58,
      rLeft: 90, rRight: 80, spokeCount: 32, crossesLeft: 3, crossesRight: 3,
      barrelLengths: [28, 34, 40, 46, 52], selectedBarrelLength: 40
    }
  }
};

/**
 * Build a complete, collision-free wheel populated with opt-in best-guess values
 * for a chosen wheel size/discipline. Every populated numeric field is explicitly tagged
 * provenance: 'standard-estimate' (never 'measured'), so the user can adjust from a sane
 * starting point while the export gate still flags unverified estimates.
 */
export function buildWheelBaseline(id: WheelBaselineId, wheelKey: WheelKey): WheelConfig {
  const p = BASELINE_PARAMS[id];
  const s = wheelKey === 'front' ? p.front : p.rear;
  const src = `Best-Guess Baseline (${p.spec.shortLabel}) — verify with calipers`;
  const est = <T,>(v: T) => tracked(v, 'standard-estimate', src);

  const w = createBlankWheel(wheelKey);
  w.brakeType = p.spec.brakeType;

  w.hub.old = est(mm(s.old));
  w.hub.flangeEntryMode = 'ctf';
  w.hub.discMount = p.discMount;
  w.hub.centerlockLockring = p.centerlockLockring;
  w.hub.ctfLeft = est(mm(s.ctfLeft));
  w.hub.ctfRight = est(mm(s.ctfRight));
  w.hub.ltfLeft = est(mm(+(s.old / 2 - s.ctfLeft).toFixed(2)));
  w.hub.ltfRight = est(mm(+(s.old / 2 - s.ctfRight).toFixed(2)));
  w.hub.pcdLeft = est(mm(s.pcdLeft));
  w.hub.pcdRight = est(mm(s.pcdRight));
  w.hub.flangeThickness = est(mm(3.2));
  w.hub.spokeHoleDiameter = est(mm(2.6));
  w.hub.standoffLeft = est(mm(4.5));
  w.hub.standoffRight = est(mm(4.5));

  w.rim.wheelSizeBSD = p.spec.bsd;
  w.rim.rimDepth = est(mm(p.rimDepth));
  w.rim.innerRimDiameter = est(mm(p.innerRimDiameter));
  w.rim.rimWidthAtContact = est(mm(p.rimWidthAtContact));
  w.rim.rimOverlap = est(mm(p.rimOverlap));
  w.rim.rimLateralOffset = est(mm(0));
  w.rim.spokeBedOffset = est(mm(0));
  w.rim.erd = est(mm(p.erd));
  if (p.rimBrakeTrackHeight !== null) {
    w.rim.rimBrakeTrackHeight = est(mm(p.rimBrakeTrackHeight));
  }

  w.cone.left.r = est(mm(s.rLeft));
  w.cone.right.r = est(mm(s.rRight));

  w.spokes.count = est(s.spokeCount);
  w.spokes.crossesLeft = est(s.crossesLeft);
  w.spokes.crossesRight = est(s.crossesRight);
  w.spokes.spokeDiameter = est(mm(2.0));
  w.spokes.lacingStyle = 'alternating';

  w.clearance.minSafetyMargin = est(mm(1.0));
  if (p.spec.brakeType === 'disc') {
    w.clearance.rotor.diameter = est(mm(p.rotorDia!));
    w.clearance.rotor.innerFaceFromLeftLocknut = est(mm(p.rotorPlane!));
    w.clearance.caliper.innerRadius = est(mm(p.caliperInnerR!));
    w.clearance.caliper.outerRadius = est(mm(p.caliperOuterR!));
    w.clearance.caliper.inboardFaceFromLeftLocknut = est(mm(p.caliperInboard!));
  }
  if (wheelKey === 'rear') {
    w.clearance.cassette.freehubStandard = p.freehub;
    w.clearance.cassette.largestCogTeeth = est(p.cogTeeth);
    w.clearance.cassette.largestCogDiameter = est(mm(p.cogDia));
    w.clearance.cassette.inboardFaceFromRightLocknut = est(mm(p.cogInboard));
    w.clearance.cassette.derailleurClearanceMargin = est(mm(2.0));
  }

  w.clearance.valve.angleDeg = est(deg(0));
  w.clearance.valve.holeCenterRadius = est(mm(p.valveCenterRadius));
  w.clearance.valve.holeDiameter = est(mm(18));
  w.clearance.valve.accessSide = 'left';

  w.chicagoScrews.enabled = true;
  w.chicagoScrews.barrelLengths = s.barrelLengths.map(mm);
  w.chicagoScrews.barrelLengthsText = s.barrelLengths.join(', ');
  w.chicagoScrews.selectedBarrelLength = mm(s.selectedBarrelLength);
  w.chicagoScrews.headDiameter = est(mm(10));
  w.chicagoScrews.barrelDiameter = est(mm(5));
  w.chicagoScrews.count = est(7);
  w.chicagoScrews.rimEdgeMargin = est(mm(8));
  w.chicagoScrews.holeClearanceExtra = est(mm(0.5));

  w.seam.angleDeg = est(deg(180));
  w.seam.stripType = 'conformal';
  w.seam.stripWidth = est(mm(24));
  w.seam.holeEdgeOffset = est(mm(6));
  w.seam.holeCountPerSide = est(4);
  w.seam.holeDiameter = est(mm(4));
  w.seam.innerInset = est(mm(10));
  w.seam.outerInset = est(mm(10));

  return w;
}
