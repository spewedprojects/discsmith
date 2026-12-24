import {
  EPS,
  deg,
  degToRad,
  fmt,
  isNum,
  mm,
  mm2,
  type DiscSheetItem,
  type Point2D,
  type SheetConfig,
  type SheetCutout,
  type SheetEvaluation,
  type SheetItem,
  type SheetOverlapIssue
} from '../types';

export interface PolyBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/** Build closed 2D outer contour polygon for any sheet item or cut-out. */
export function getItemPolygon(item: SheetItem | SheetCutout, arcSegments = 48): Point2D[] {
  const rotRad = degToRad('rotationDeg' in item ? item.rotationDeg : 0);
  const cosR = Math.cos(rotRad);
  const sinR = Math.sin(rotRad);
  const xf = (lx: number, ly: number): Point2D => ({
    x: mm(item.x + lx * cosR - ly * sinR),
    y: mm(item.y + lx * sinR + ly * cosR)
  });

  if (item.type === 'circle' || item.type === 'cutout-circle') {
    const pts: Point2D[] = [];
    for (let i = 0; i < arcSegments; i++) {
      const a = (i / arcSegments) * 2 * Math.PI;
      pts.push({ x: mm(item.x + item.radius * Math.cos(a)), y: mm(item.y + item.radius * Math.sin(a)) });
    }
    return pts;
  }
  if (item.type === 'cutout-rect') {
    const hw = item.width / 2;
    const hh = item.height / 2;
    return [xf(-hw, -hh), xf(hw, -hh), xf(hw, hh), xf(-hw, hh)];
  }
  if (item.type === 'strip') {
    if (item.stripType === 'conformal' && isNum(item.pStrip) && isNum(item.PStrip) && isNum(item.halfArcAngleDeg)) {
      const pts: Point2D[] = [];
      const aHalf = degToRad(item.halfArcAngleDeg);
      const nArc = 16;
      const cxOffset = (item.pStrip + item.PStrip) / 2;
      for (let i = 0; i <= nArc; i++) {
        const a = -aHalf + (i / nArc) * 2 * aHalf;
        pts.push(xf(item.PStrip * Math.cos(a) - cxOffset, item.PStrip * Math.sin(a)));
      }
      for (let i = nArc; i >= 0; i--) {
        const a = -aHalf + (i / nArc) * 2 * aHalf;
        pts.push(xf(item.pStrip * Math.cos(a) - cxOffset, item.pStrip * Math.sin(a)));
      }
      return pts;
    }
    const hl = item.length / 2;
    const hw = item.width / 2;
    return [xf(-hl, -hw), xf(hl, -hw), xf(hl, hw), xf(-hl, hw)];
  }
  // Disc annular sector
  const wRad = degToRad(item.wedgeDeg || 0);
  if (wRad < 1e-4) {
    const pts: Point2D[] = [];
    for (let i = 0; i < arcSegments; i++) {
      const a = (i / arcSegments) * 2 * Math.PI;
      pts.push({ x: mm(item.x + item.P * Math.cos(a)), y: mm(item.y + item.P * Math.sin(a)) });
    }
    return pts;
  }
  const startA = wRad / 2;
  const endA = 2 * Math.PI - wRad / 2;
  const pts: Point2D[] = [];
  for (let i = 0; i <= arcSegments; i++) {
    const a = startA + (i / arcSegments) * (endA - startA);
    pts.push(xf(item.P * Math.cos(a), item.P * Math.sin(a)));
  }
  const innerSegs = Math.max(12, Math.round(arcSegments / 3));
  for (let i = innerSegs; i >= 0; i--) {
    const a = startA + (i / innerSegs) * (endA - startA);
    pts.push(xf(item.p * Math.cos(a), item.p * Math.sin(a)));
  }
  return pts;
}

export function polyBounds(pts: Point2D[]): PolyBounds {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  return { minX, minY, maxX, maxY };
}

function pointInPoly(px: number, py: number, poly: Point2D[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const pi = poly[i]!;
    const pj = poly[j]!;
    const intersect = ((pi.y > py) !== (pj.y > py)) &&
      (px < ((pj.x - pi.x) * (py - pi.y)) / (pj.y - pi.y + 1e-18) + pi.x);
    if (intersect) inside = !inside;
  }
  return inside;
}

function pointToSegDist2D(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const l2 = dx * dx + dy * dy;
  if (l2 < EPS) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function segsIntersect2D(a: Point2D, b: Point2D, c: Point2D, d: Point2D): boolean {
  const cross = (p: Point2D, q: Point2D, r: Point2D) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  const d1 = cross(c, d, a), d2 = cross(c, d, b);
  const d3 = cross(a, b, c), d4 = cross(a, b, d);
  if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) return true;
  const onSeg = (p: Point2D, q: Point2D, r: Point2D) =>
    Math.min(p.x, q.x) - EPS <= r.x && r.x <= Math.max(p.x, q.x) + EPS &&
    Math.min(p.y, q.y) - EPS <= r.y && r.y <= Math.max(p.y, q.y) + EPS;
  if (Math.abs(d1) < EPS && onSeg(c, d, a)) return true;
  if (Math.abs(d2) < EPS && onSeg(c, d, b)) return true;
  if (Math.abs(d3) < EPS && onSeg(a, b, c)) return true;
  if (Math.abs(d4) < EPS && onSeg(a, b, d)) return true;
  return false;
}

/** Exact minimum edge-to-edge distance between two simple (including non-convex) polygons. */
export function polygonDistance2D(
  polyA: Point2D[],
  polyB: Point2D[],
  bbA: PolyBounds,
  bbB: PolyBounds,
  maxGapNeeded: number
): number {
  if (
    bbA.maxX + maxGapNeeded < bbB.minX ||
    bbB.maxX + maxGapNeeded < bbA.minX ||
    bbA.maxY + maxGapNeeded < bbB.minY ||
    bbB.maxY + maxGapNeeded < bbA.minY
  ) {
    return Infinity;
  }
  for (let i = 0; i < polyA.length; i++) {
    const a1 = polyA[i]!;
    const a2 = polyA[(i + 1) % polyA.length]!;
    for (let j = 0; j < polyB.length; j++) {
      const b1 = polyB[j]!;
      const b2 = polyB[(j + 1) % polyB.length]!;
      if (segsIntersect2D(a1, a2, b1, b2)) return 0;
    }
  }
  if (polyA[0] && polyB[0] && (pointInPoly(polyA[0].x, polyA[0].y, polyB) || pointInPoly(polyB[0].x, polyB[0].y, polyA))) {
    return 0;
  }

  let minD = Infinity;
  for (const p of polyA) {
    for (let j = 0; j < polyB.length; j++) {
      const b1 = polyB[j]!;
      const b2 = polyB[(j + 1) % polyB.length]!;
      const d = pointToSegDist2D(p.x, p.y, b1.x, b1.y, b2.x, b2.y);
      if (d < minD) minD = d;
    }
  }
  for (const p of polyB) {
    for (let i = 0; i < polyA.length; i++) {
      const a1 = polyA[i]!;
      const a2 = polyA[(i + 1) % polyA.length]!;
      const d = pointToSegDist2D(p.x, p.y, a1.x, a1.y, a2.x, a2.y);
      if (d < minD) minD = d;
    }
  }
  return minD;
}

export function getItemArea(item: SheetItem | SheetCutout): number {
  if (item.type === 'circle') {
    return Math.PI * (item.radius * item.radius - item.innerRadius * item.innerRadius);
  }
  if (item.type === 'cutout-circle') return Math.PI * item.radius * item.radius;
  if (item.type === 'cutout-rect') return item.width * item.height;
  if (item.type === 'disc') {
    const keep = (360 - item.wedgeDeg) / 360;
    return keep * Math.PI * (item.P * item.P - item.p * item.p);
  }
  if (item.stripType === 'conformal' && isNum(item.pStrip) && isNum(item.PStrip) && isNum(item.halfArcAngleDeg)) {
    return degToRad(item.halfArcAngleDeg) * (item.PStrip * item.PStrip - item.pStrip * item.pStrip);
  }
  return item.width * item.length;
}

export function evaluateSheetLayout(sheet: SheetConfig): SheetEvaluation {
  const W = sheet.width;
  const H = sheet.height;
  const gap = isNum(sheet.cuttingGap) ? sheet.cuttingGap : 0;
  const margin = isNum(sheet.edgeMargin) ? sheet.edgeMargin : 0;
  const itemPolys = sheet.items.map(it => {
    const poly = getItemPolygon(it, 40);
    return { it, poly, bb: polyBounds(poly) };
  });
  const cutPolys = sheet.cutouts.map(c => {
    const poly = getItemPolygon(c, 32);
    return { c, poly, bb: polyBounds(poly) };
  });

  const overlaps: SheetOverlapIssue[] = [];
  const conflictingIds = new Set<string>();

  for (const p of itemPolys) {
    if (p.bb.minX < margin - 1e-4 || p.bb.minY < margin - 1e-4 || p.bb.maxX > W - margin + 1e-4 || p.bb.maxY > H - margin + 1e-4) {
      conflictingIds.add(p.it.id);
      overlaps.push({ type: 'margin', ids: [p.it.id], message: `"${p.it.label}" violates ${fmt(margin, 1)} mm sheet edge margin.` });
    }
  }

  for (const p of itemPolys) {
    for (const c of cutPolys) {
      const d = polygonDistance2D(p.poly, c.poly, p.bb, c.bb, gap);
      if (d < gap - 1e-3) {
        conflictingIds.add(p.it.id);
        overlaps.push({ type: 'cutout', ids: [p.it.id, c.c.id], gap: mm(d), message: `"${p.it.label}" overlaps sheet cut-out "${c.c.label}" (gap ${fmt(d, 1)} mm < ${fmt(gap, 1)} mm).` });
      }
    }
  }

  for (let i = 0; i < itemPolys.length; i++) {
    for (let j = i + 1; j < itemPolys.length; j++) {
      const A = itemPolys[i]!;
      const B = itemPolys[j]!;
      if (A.it.type === 'circle' && B.it.type === 'circle') {
        const distCenters = Math.hypot(A.it.x - B.it.x, A.it.y - B.it.y);
        const edgeGap = distCenters - A.it.radius - B.it.radius;
        const aInB = B.it.innerRadius >= distCenters + A.it.radius + gap - 1e-3;
        const bInA = A.it.innerRadius >= distCenters + B.it.radius + gap - 1e-3;
        if (edgeGap < gap - 1e-3 && !aInB && !bInA) {
          conflictingIds.add(A.it.id);
          conflictingIds.add(B.it.id);
          overlaps.push({ type: 'pair', ids: [A.it.id, B.it.id], gap: mm(edgeGap), message: `"${A.it.label}" and "${B.it.label}" overlap/violate gap (${fmt(edgeGap, 1)} mm < ${fmt(gap, 1)} mm).` });
        }
        continue;
      }
      const d = polygonDistance2D(A.poly, B.poly, A.bb, B.bb, gap);
      if (d < gap - 1e-3) {
        conflictingIds.add(A.it.id);
        conflictingIds.add(B.it.id);
        overlaps.push({ type: 'pair', ids: [A.it.id, B.it.id], gap: mm(d), message: `"${A.it.label}" and "${B.it.label}" overlap/violate cutting gap (${fmt(d, 1)} mm < ${fmt(gap, 1)} mm).` });
      }
    }
  }

  const totalSheetArea = W * H;
  const cutoutArea = sheet.cutouts.reduce((s, c) => s + getItemArea(c), 0);
  const usableSheetArea = Math.max(1, totalSheetArea - cutoutArea);
  const partsNetArea = sheet.items.reduce((s, it) => s + getItemArea(it), 0);
  const wastePercent = Math.max(0, (1 - partsNetArea / usableSheetArea) * 100);
  const grossWastePercent = Math.max(0, (1 - partsNetArea / Math.max(1, totalSheetArea)) * 100);

  return {
    valid: overlaps.length === 0,
    pieceCount: sheet.items.length,
    discCount: sheet.items.filter(i => i.type === 'disc' || i.type === 'circle').length,
    stripCount: sheet.items.filter(i => i.type === 'strip').length,
    overlaps,
    conflictingIds: Array.from(conflictingIds),
    totalSheetArea: mm2(totalSheetArea),
    cutoutArea: mm2(cutoutArea),
    usableSheetArea: mm2(usableSheetArea),
    partsNetArea: mm2(partsNetArea),
    wastePercent,
    grossWastePercent,
    wasteFormula: `Waste % = (1 - ${fmt(partsNetArea / 1e6, 4)} m^2 / ${fmt(usableSheetArea / 1e6, 4)} m^2) * 100 = ${fmt(wastePercent, 2)}%`
  };
}

export interface AutoNestMaxResult {
  items: SheetItem[];
  count: number;
  strategy: string;
  evaluation: SheetEvaluation;
}

/** Multi-strategy auto-nester finding maximum overlap-free discs/circles on the sheet. */
export function autoNestMaxDiscs(
  sheet: SheetConfig,
  templateItem: DiscSheetItem | Extract<SheetItem, { type: 'circle' }>
): AutoNestMaxResult {
  const W = sheet.width;
  const H = sheet.height;
  const gap = isNum(sheet.cuttingGap) ? sheet.cuttingGap : 0;
  const margin = isNum(sheet.edgeMargin) ? sheet.edgeMargin : 0;
  const R = templateItem.type === 'disc' ? templateItem.P : templateItem.radius;

  if (!isNum(W) || !isNum(H) || !isNum(R) || R <= 0) {
    return { items: [], count: 0, strategy: 'invalid', evaluation: evaluateSheetLayout({ ...sheet, items: [] }) };
  }

  const cutPolys = sheet.cutouts.map(c => {
    const poly = getItemPolygon(c, 32);
    return { poly, bb: polyBounds(poly) };
  });

  type PlacedEntry = { it: SheetItem; poly: Point2D[]; bb: PolyBounds };
  const isValidPos = (cand: SheetItem, placed: PlacedEntry[]): PlacedEntry | null => {
    const poly = getItemPolygon(cand, 36);
    const bb = polyBounds(poly);
    if (bb.minX < margin - 1e-4 || bb.minY < margin - 1e-4 || bb.maxX > W - margin + 1e-4 || bb.maxY > H - margin + 1e-4) {
      return null;
    }
    for (const cp of cutPolys) {
      if (polygonDistance2D(poly, cp.poly, bb, cp.bb, gap) < gap - 1e-3) return null;
    }
    for (const pp of placed) {
      if (polygonDistance2D(poly, pp.poly, bb, pp.bb, gap) < gap - 1e-3) return null;
    }
    return { it: cand, poly, bb };
  };

  const pitch = 2 * R + gap;
  const hexRowDy = (pitch * Math.sqrt(3)) / 2;
  const minCoord = margin + R;
  const maxX = W - margin - R;
  const maxY = H - margin - R;

  const mkCand = (idx: number, x: number, y: number, rotDeg: number): SheetItem => {
    if (templateItem.type === 'disc') {
      return { ...templateItem, id: `nest-${idx}`, x: mm(x), y: mm(y), rotationDeg: deg(rotDeg) };
    }
    return { ...templateItem, id: `nest-${idx}`, x: mm(x), y: mm(y) };
  };

  const strategies: { name: string; placed: PlacedEntry[] }[] = [];

  for (const oddShift of [0, 1]) {
    const placed: PlacedEntry[] = [];
    let row = 0;
    for (let y = minCoord; y <= maxY + 1e-4; y += hexRowDy, row++) {
      const shift = (row + oddShift) % 2 === 1 ? pitch / 2 : 0;
      for (let x = minCoord + shift; x <= maxX + 1e-4; x += pitch) {
        const ok = isValidPos(mkCand(placed.length + 1, x, y, (row % 2) * 180), placed);
        if (ok) placed.push(ok);
      }
    }
    strategies.push({ name: `Hex-X (phase ${oddShift})`, placed });
  }

  for (const oddShift of [0, 1]) {
    const placed: PlacedEntry[] = [];
    let col = 0;
    for (let x = minCoord; x <= maxX + 1e-4; x += hexRowDy, col++) {
      const shift = (col + oddShift) % 2 === 1 ? pitch / 2 : 0;
      for (let y = minCoord + shift; y <= maxY + 1e-4; y += pitch) {
        const ok = isValidPos(mkCand(placed.length + 1, x, y, (col % 2) * 180 + 90), placed);
        if (ok) placed.push(ok);
      }
    }
    strategies.push({ name: `Hex-Y (phase ${oddShift})`, placed });
  }

  {
    const placed: PlacedEntry[] = [];
    for (let y = minCoord; y <= maxY + 1e-4; y += pitch) {
      for (let x = minCoord; x <= maxX + 1e-4; x += pitch) {
        const ok = isValidPos(mkCand(placed.length + 1, x, y, 0), placed);
        if (ok) placed.push(ok);
      }
    }
    strategies.push({ name: 'Grid', placed });
  }

  if (templateItem.type === 'disc' && templateItem.wedgeDeg > 6) {
    const chordFactor = Math.max(0.82, Math.cos(degToRad(templateItem.wedgeDeg) / 2));
    const tightDx = pitch * chordFactor;
    const placed: PlacedEntry[] = [];
    for (let y = minCoord; y <= maxY + 1e-4; y += hexRowDy * 0.96) {
      let idx = 0;
      for (let x = minCoord; x <= maxX + 1e-4; x += tightDx, idx++) {
        for (const rot of [(idx % 2) * 180, (idx % 2) * 180 + 90, 0, 180]) {
          const ok = isValidPos(mkCand(placed.length + 1, x, y, rot % 360), placed);
          if (ok) { placed.push(ok); break; }
        }
      }
    }
    strategies.push({ name: 'Wedge-Interlock', placed });
  }

  strategies.sort((a, b) => b.placed.length - a.placed.length);
  const best = strategies[0]!;
  const items: SheetItem[] = best.placed.map((p, idx) => ({
    ...p.it,
    id: `disc-${idx + 1}`,
    label: `${templateItem.label || 'Disc'} #${idx + 1}`
  }));

  return {
    items,
    count: items.length,
    strategy: best.name,
    evaluation: evaluateSheetLayout({ ...sheet, items })
  };
}

/** Auto-nest mixed discs, strips, and custom circles largest-first avoiding cut-outs. */
export function autoNestItemList(
  sheet: SheetConfig,
  itemsToPlace: SheetItem[]
): { items: SheetItem[]; unplaced: SheetItem[]; evaluation: SheetEvaluation } {
  const W = sheet.width;
  const H = sheet.height;
  const gap = isNum(sheet.cuttingGap) ? sheet.cuttingGap : 0;
  const margin = isNum(sheet.edgeMargin) ? sheet.edgeMargin : 0;
  const cutPolys = sheet.cutouts.map(c => {
    const poly = getItemPolygon(c, 32);
    return { poly, bb: polyBounds(poly) };
  });

  const sorted = [...itemsToPlace].sort((a, b) => getItemArea(b) - getItemArea(a));
  const placed: { it: SheetItem; poly: Point2D[]; bb: PolyBounds }[] = [];
  const unplaced: SheetItem[] = [];

  for (const item of sorted) {
    const rots = item.type === 'strip' ? [0, 90, 45, 135] : (item.type === 'disc' ? [0, 180, 90, 270] : [0]);
    const step = item.type === 'strip'
      ? Math.max(12, Math.min(item.width, 30))
      : Math.max(18, Math.min((item.type === 'disc' ? item.P : item.radius) * 0.15, 45));

    let found: { it: SheetItem; poly: Point2D[]; bb: PolyBounds } | null = null;
    for (const rot of rots) {
      if (found) break;
      const probeBase: SheetItem = item.type === 'circle'
        ? { ...item, x: mm(0), y: mm(0) }
        : { ...item, x: mm(0), y: mm(0), rotationDeg: deg(rot) };
      const pbb = polyBounds(getItemPolygon(probeBase, 24));
      const startX = margin - pbb.minX;
      const endX = W - margin - pbb.maxX;
      const startY = margin - pbb.minY;
      const endY = H - margin - pbb.maxY;

      for (let y = startY; y <= endY + 1e-3 && !found; y += step) {
        for (let x = startX; x <= endX + 1e-3 && !found; x += step) {
          const cand: SheetItem = item.type === 'circle'
            ? { ...item, x: mm(x), y: mm(y) }
            : { ...item, x: mm(x), y: mm(y), rotationDeg: deg(rot) };
          const poly = getItemPolygon(cand, 32);
          const bb = polyBounds(poly);
          if (bb.minX < margin - 1e-4 || bb.minY < margin - 1e-4 || bb.maxX > W - margin + 1e-4 || bb.maxY > H - margin + 1e-4) continue;

          let ok = true;
          for (const cp of cutPolys) {
            if (polygonDistance2D(poly, cp.poly, bb, cp.bb, gap) < gap - 1e-3) { ok = false; break; }
          }
          if (!ok) continue;
          for (const pp of placed) {
            if (polygonDistance2D(poly, pp.poly, bb, pp.bb, gap) < gap - 1e-3) { ok = false; break; }
          }
          if (ok) found = { it: cand, poly, bb };
        }
      }
    }
    if (found) placed.push(found);
    else unplaced.push(item);
  }

  const placedItems = placed.map(p => p.it);
  return {
    items: placedItems,
    unplaced,
    evaluation: evaluateSheetLayout({ ...sheet, items: placedItems })
  };
}
