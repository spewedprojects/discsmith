import {
  isNum,
  mm,
  type CenterlockLockringType,
  type DiscMountType,
  type FreehubStandard,
  type Mm,
  type WheelKey,
  type WheelSizeBSD
} from '../types';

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
