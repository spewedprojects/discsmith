import { getItemPolygon, polyBounds } from '../math';
import {
  fmt,
  isNum,
  mm,
  type SheetConfig,
  type SheetCutout,
  type SheetEvaluation,
  type SheetItem
} from '../types';

export interface SheetSelection {
  id: string | null;
  kind: 'item' | 'cutout' | null;
}

let boundSheetCanvas: HTMLCanvasElement | null = null;
let sheetTransform = { ox: 20, oy: 20, scale: 0.25 };

export function drawSheetCanvas(
  canvas: HTMLCanvasElement | null,
  sheet: SheetConfig,
  sheetEval: SheetEvaluation,
  selection: SheetSelection
): void {
  if (!canvas) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const rect = canvas.getBoundingClientRect();
  const w = Math.max(300, Math.round(rect.width));
  const h = Math.max(360, Math.round(rect.height || 520));
  if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
    canvas.width = w * dpr;
    canvas.height = h * dpr;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#e5e7eb';
  ctx.fillRect(0, 0, w, h);

  const sw = Math.max(100, sheet.width || 1219);
  const shH = Math.max(100, sheet.height || 2438);
  const pad = 28;
  const scale = Math.min((w - 2 * pad) / sw, (h - 2 * pad) / shH);
  const ox = (w - sw * scale) / 2;
  const oy = (h - shH * scale) / 2;
  sheetTransform = { ox, oy, scale };
  const tx = (x: number) => ox + x * scale;
  const ty = (y: number) => oy + y * scale;

  ctx.fillStyle = '#fff';
  ctx.fillRect(ox, oy, sw * scale, shH * scale);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(ox, oy, sw * scale, shH * scale);

  ctx.strokeStyle = 'rgba(148,163,184,0.22)';
  ctx.lineWidth = 0.7;
  for (let gx = 100; gx < sw; gx += 100) { ctx.beginPath(); ctx.moveTo(tx(gx), oy); ctx.lineTo(tx(gx), oy + shH * scale); ctx.stroke(); }
  for (let gy = 100; gy < shH; gy += 100) { ctx.beginPath(); ctx.moveTo(ox, ty(gy)); ctx.lineTo(ox + sw * scale, ty(gy)); ctx.stroke(); }

  if (isNum(sheet.edgeMargin) && sheet.edgeMargin > 0) {
    ctx.save();
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1;
    ctx.strokeRect(tx(sheet.edgeMargin), ty(sheet.edgeMargin), (sw - 2 * sheet.edgeMargin) * scale, (shH - 2 * sheet.edgeMargin) * scale);
    ctx.restore();
  }

  ctx.fillStyle = '#334155';
  ctx.font = '600 11px ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`${fmt(sw, 0)} mm`, ox + (sw * scale) / 2, oy - 8);
  ctx.save();
  ctx.translate(ox - 10, oy + (shH * scale) / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText(`${fmt(shH, 0)} mm`, 0, 0);
  ctx.restore();
  ctx.textAlign = 'left';

  const conflictSet = new Set(sheetEval.conflictingIds);

  for (const c of sheet.cutouts) {
    const sel = selection.kind === 'cutout' && selection.id === c.id;
    const poly = getItemPolygon(c, 36);
    ctx.beginPath();
    poly.forEach((p, i) => (i === 0 ? ctx.moveTo(tx(p.x), ty(p.y)) : ctx.lineTo(tx(p.x), ty(p.y))));
    ctx.closePath();
    ctx.fillStyle = 'rgba(239,68,68,0.18)'; ctx.fill();
    ctx.save();
    ctx.setLineDash([4, 3]);
    ctx.strokeStyle = sel ? '#1d4ed8' : '#b91c1c';
    ctx.lineWidth = sel ? 2.4 : 1.4;
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#991b1b';
    ctx.font = '600 10px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(c.label || 'Cut-out', tx(c.x), ty(c.y) + 3);
    ctx.textAlign = 'left';
    if (sel) {
      const hx = c.type === 'cutout-circle' ? tx(c.x + c.radius) : tx(c.x + c.width / 2);
      const hy = c.type === 'cutout-circle' ? ty(c.y) : ty(c.y + c.height / 2);
      ctx.fillStyle = '#1d4ed8';
      ctx.fillRect(hx - 5, hy - 5, 10, 10);
    }
  }

  for (const it of sheet.items) {
    const sel = selection.kind === 'item' && selection.id === it.id;
    const bad = conflictSet.has(it.id);
    const poly = getItemPolygon(it, 48);
    if (poly.length === 0) continue;
    ctx.beginPath();
    poly.forEach((p, i) => (i === 0 ? ctx.moveTo(tx(p.x), ty(p.y)) : ctx.lineTo(tx(p.x), ty(p.y))));
    ctx.closePath();
    ctx.fillStyle = bad
      ? 'rgba(220,38,38,0.24)'
      : it.type === 'strip'
        ? 'rgba(147,51,234,0.16)'
        : it.type === 'disc' && it.sourceSide === 'right'
          ? 'rgba(220,38,38,0.12)'
          : 'rgba(37,99,235,0.13)';
    ctx.fill();
    ctx.strokeStyle = bad ? '#dc2626' : (sel ? '#1d4ed8' : (it.type === 'strip' ? '#7e22ce' : '#0f172a'));
    ctx.lineWidth = sel ? 2.4 : (bad ? 2 : 1.2);
    ctx.stroke();

    if (it.type === 'circle' && it.innerRadius > 0) {
      ctx.beginPath(); ctx.arc(tx(it.x), ty(it.y), it.innerRadius * scale, 0, Math.PI * 2);
      ctx.fillStyle = '#fff'; ctx.fill(); ctx.strokeStyle = '#334155'; ctx.lineWidth = 1; ctx.stroke();
    }
    if (it.type === 'disc' && it.wedgeDeg < 1e-4 && it.p > 0) {
      ctx.beginPath(); ctx.arc(tx(it.x), ty(it.y), it.p * scale, 0, Math.PI * 2);
      ctx.fillStyle = '#fff'; ctx.fill(); ctx.strokeStyle = '#334155'; ctx.lineWidth = 1; ctx.stroke();
    }

    ctx.fillStyle = bad ? '#991b1b' : '#0f172a';
    ctx.font = '600 10px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(it.label || it.id, tx(it.x), ty(it.y) + 3);
    ctx.textAlign = 'left';

    if (sel && it.type === 'circle') {
      ctx.fillStyle = '#1d4ed8';
      ctx.fillRect(tx(it.x + it.radius) - 5, ty(it.y) - 5, 10, 10);
    }
  }
}

export interface SheetCanvasCallbacks {
  getSheet: () => SheetConfig;
  getSelection: () => SheetSelection;
  onSelect: (sel: SheetSelection) => void;
  onMoveItem: (kind: 'item' | 'cutout', id: string, x: number, y: number) => void;
  onResizeItem: (kind: 'item' | 'cutout', id: string, patch: { radius?: number; width?: number; height?: number }) => void;
  onDragEnd: () => void;
}

export function attachSheetCanvasEvents(canvas: HTMLCanvasElement | null, cb: SheetCanvasCallbacks): void {
  if (!canvas || boundSheetCanvas === canvas) return;
  boundSheetCanvas = canvas;
  let mode: 'drag' | 'resize' | null = null;
  let dragOffX = 0;
  let dragOffY = 0;

  const toCoords = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    return {
      sx: (e.clientX - r.left - sheetTransform.ox) / sheetTransform.scale,
      sy: (e.clientY - r.top - sheetTransform.oy) / sheetTransform.scale,
      px: e.clientX - r.left,
      py: e.clientY - r.top
    };
  };

  const getObj = (): SheetItem | SheetCutout | undefined => {
    const sh = cb.getSheet();
    const sel = cb.getSelection();
    if (sel.kind === 'item') return sh.items.find(i => i.id === sel.id);
    if (sel.kind === 'cutout') return sh.cutouts.find(c => c.id === sel.id);
    return undefined;
  };

  canvas.addEventListener('pointerdown', e => {
    const { sx, sy, px, py } = toCoords(e);
    const cur = getObj();
    const sel = cb.getSelection();
    if (cur && sel.kind && sel.id) {
      let hx: number | null = null;
      let hy: number | null = null;
      if (cur.type === 'circle' || cur.type === 'cutout-circle') {
        hx = sheetTransform.ox + (cur.x + cur.radius) * sheetTransform.scale;
        hy = sheetTransform.oy + cur.y * sheetTransform.scale;
      } else if (cur.type === 'cutout-rect') {
        hx = sheetTransform.ox + (cur.x + cur.width / 2) * sheetTransform.scale;
        hy = sheetTransform.oy + (cur.y + cur.height / 2) * sheetTransform.scale;
      }
      if (hx !== null && hy !== null && Math.hypot(px - hx, py - hy) <= 13) {
        mode = 'resize';
        canvas.setPointerCapture(e.pointerId);
        return;
      }
    }

    const sh = cb.getSheet();
    let hit: SheetItem | SheetCutout | null = null;
    let hitKind: 'item' | 'cutout' | null = null;
    for (let i = sh.items.length - 1; i >= 0; i--) {
      const it = sh.items[i]!;
      const bb = polyBounds(getItemPolygon(it, 32));
      if (sx >= bb.minX && sx <= bb.maxX && sy >= bb.minY && sy <= bb.maxY) {
        if (it.type !== 'circle' || Math.hypot(sx - it.x, sy - it.y) <= it.radius) {
          hit = it; hitKind = 'item'; break;
        }
      }
    }
    if (!hit) {
      for (let i = sh.cutouts.length - 1; i >= 0; i--) {
        const c = sh.cutouts[i]!;
        const bb = polyBounds(getItemPolygon(c, 28));
        if (sx >= bb.minX && sx <= bb.maxX && sy >= bb.minY && sy <= bb.maxY) {
          hit = c; hitKind = 'cutout'; break;
        }
      }
    }
    if (hit && hitKind) {
      cb.onSelect({ id: hit.id, kind: hitKind });
      mode = 'drag';
      dragOffX = sx - hit.x;
      dragOffY = sy - hit.y;
      canvas.setPointerCapture(e.pointerId);
    } else {
      cb.onSelect({ id: null, kind: null });
    }
  });

  canvas.addEventListener('pointermove', e => {
    if (!mode) return;
    const sel = cb.getSelection();
    const cur = getObj();
    if (!cur || !sel.kind || !sel.id) return;
    const { sx, sy } = toCoords(e);
    if (mode === 'drag') {
      cb.onMoveItem(sel.kind, sel.id, mm(Math.round((sx - dragOffX) * 2) / 2), mm(Math.round((sy - dragOffY) * 2) / 2));
    } else if (cur.type === 'circle' || cur.type === 'cutout-circle') {
      cb.onResizeItem(sel.kind, sel.id, { radius: mm(Math.max(10, Math.round(Math.hypot(sx - cur.x, sy - cur.y)))) });
    } else if (cur.type === 'cutout-rect') {
      cb.onResizeItem(sel.kind, sel.id, {
        width: mm(Math.max(20, Math.round(Math.abs(sx - cur.x) * 2))),
        height: mm(Math.max(20, Math.round(Math.abs(sy - cur.y) * 2)))
      });
    }
  });

  const end = () => {
    if (mode) {
      mode = null;
      cb.onDragEnd();
    }
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
}
