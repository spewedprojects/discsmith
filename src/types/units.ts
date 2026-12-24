/**
 * Branded physical unit types to prevent accidental mixing of millimeters,
 * degrees, radians, square millimeters, and PDF points at compile time.
 */
declare const unitBrand: unique symbol;

export type Brand<T, Name extends string> = T & { readonly [unitBrand]: Name };

export type Mm = Brand<number, 'mm'>;
export type Mm2 = Brand<number, 'mm2'>;
export type Deg = Brand<number, 'deg'>;
export type Rad = Brand<number, 'rad'>;
export type Pt = Brand<number, 'pt'>;

export const DEG_TO_RAD = Math.PI / 180;
export const RAD_TO_DEG = 180 / Math.PI;
/** Exact PostScript / PDF points per millimeter (72 / 25.4 ≈ 2.83464567). */
export const MM_TO_PT = 72 / 25.4;
export const EPS = 1e-9;

export function mm(n: number): Mm {
  return n as Mm;
}
export function mm2(n: number): Mm2 {
  return n as Mm2;
}
export function deg(n: number): Deg {
  return n as Deg;
}
export function rad(n: number): Rad {
  return n as Rad;
}
export function pt(n: number): Pt {
  return n as Pt;
}

export function degToRad(angle: number): Rad {
  return (angle * DEG_TO_RAD) as Rad;
}
export function radToDeg(angle: number): Deg {
  return (angle * RAD_TO_DEG) as Deg;
}
export function mmToPt(value: number): Pt {
  return (value * MM_TO_PT) as Pt;
}

/** Strict finite-number guard. */
export function isNum(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

/** Format a number cleanly without "-0.00". */
export function fmt(v: number | null | undefined, digits = 2): string {
  if (!isNum(v)) return '—';
  const rounded = Math.abs(v) < 1e-12 ? 0 : v;
  return rounded.toFixed(digits);
}

/** Normalize angle in degrees into [0, 360). */
export function normDeg(angle: number): Deg {
  const m = angle % 360;
  return (m < 0 ? m + 360 : m) as Deg;
}

/** Shortest signed angular difference a - b in (-180, 180]. */
export function angleDiffDeg(a: number, b: number): Deg {
  let d = (a - b) % 360;
  if (d > 180) d -= 360;
  if (d <= -180) d += 360;
  return d as Deg;
}
