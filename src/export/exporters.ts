import {
  MM_TO_PT,
  deg,
  degToRad,
  fmt,
  isNum,
  mm,
  normDeg,
  type BackingStripGeometry,
  type ConeFrustumValid,
  type ExportLayer,
  type ExportScene,
  type PdfOptions,
  type PdfResult,
  type SeamStripResult,
  type SheetConfig,
  type ValveHoleMapped,
  type WheelEvaluation,
  type WheelKey
} from '../types';

export interface SimpleFlatHole {
  x: number;
  y: number;
  diameter: number;
}

export type ExportSceneInput =
  | {
      mode: 'single-cover';
      cone: Pick<ConeFrustumValid, 'P' | 'p' | 'wedgeDeg' | 'R' | 'r' | 'h'>;
      seamData: SeamStripResult | null;
      holesList: SimpleFlatHole[];
      valveHole: ValveHoleMapped | null;
      label: string;
    }
  | {
      mode: 'sheet';
      sheet: SheetConfig;
      wheelEvals: Record<WheelKey, WheelEvaluation>;
    };

/** Build canonical 1:1 mm vector scene for single cover (+ strip) or full sheet. */
export function buildExportScene(input: ExportSceneInput): ExportScene {
  const arcs: ExportScene['arcs'] = [];
  const circles: ExportScene['circles'] = [];
  const lines: ExportScene['lines'] = [];
  const texts: ExportScene['texts'] = [];
  let width = 0;
  let height = 0;
  let title = '';

  const addDiscAt = (
    cx: number,
    cy: number,
    rotDeg: number,
    cone: Pick<ConeFrustumValid, 'P' | 'p' | 'wedgeDeg' | 'R' | 'r' | 'h'>,
    label: string,
    seamData: SeamStripResult | null,
    holesList: SimpleFlatHole[],
    valveHole: ValveHoleMapped | null
  ) => {
    const wHalf = cone.wedgeDeg / 2;
    const startDeg = rotDeg + wHalf;
    const endDeg = rotDeg + 360 - wHalf;

    if (cone.wedgeDeg < 1e-4) {
      circles.push({ cx: mm(cx), cy: mm(cy), r: cone.P, layer: 'CUT_OUTER' });
      if (cone.p > 0) circles.push({ cx: mm(cx), cy: mm(cy), r: cone.p, layer: 'CUT_INNER' });
    } else {
      arcs.push({ cx: mm(cx), cy: mm(cy), r: cone.P, startDeg: deg(startDeg), endDeg: deg(endDeg), layer: 'CUT_OUTER' });
      if (cone.p > 0) arcs.push({ cx: mm(cx), cy: mm(cy), r: cone.p, startDeg: deg(startDeg), endDeg: deg(endDeg), layer: 'CUT_INNER' });
      const sRad = degToRad(startDeg);
      const eRad = degToRad(endDeg);
      lines.push({
        x1: mm(cx + cone.p * Math.cos(sRad)), y1: mm(cy + cone.p * Math.sin(sRad)),
        x2: mm(cx + cone.P * Math.cos(sRad)), y2: mm(cy + cone.P * Math.sin(sRad)),
        layer: 'CUT_OUTER'
      });
      lines.push({
        x1: mm(cx + cone.p * Math.cos(eRad)), y1: mm(cy + cone.p * Math.sin(eRad)),
        x2: mm(cx + cone.P * Math.cos(eRad)), y2: mm(cy + cone.P * Math.sin(eRad)),
        layer: 'CUT_OUTER'
      });
    }

    const rotRad = degToRad(rotDeg);
    const cosR = Math.cos(rotRad);
    const sinR = Math.sin(rotRad);
    const xf = (lx: number, ly: number) => ({ x: cx + lx * cosR - ly * sinR, y: cy + lx * sinR + ly * cosR });

    if (seamData && seamData.valid) {
      for (const h of [...seamData.edgeAHoles, ...seamData.edgeBHoles]) {
        const p = xf(h.x, h.y);
        circles.push({ cx: mm(p.x), cy: mm(p.y), r: mm(h.diameter / 2), layer: 'HOLES' });
      }
    }
    for (const h of holesList) {
      const p = xf(h.x, h.y);
      circles.push({ cx: mm(p.x), cy: mm(p.y), r: mm(h.diameter / 2), layer: 'HOLES' });
    }
    if (valveHole) {
      const p = xf(valveHole.x, valveHole.y);
      if (valveHole.isCutout) {
        circles.push({ cx: mm(p.x), cy: mm(p.y), r: mm(valveHole.diameter / 2), layer: 'HOLES' });
        texts.push({ x: mm(p.x), y: mm(p.y - valveHole.diameter / 2 - 4), text: 'VALVE', size: mm(5), layer: 'ENGRAVE' });
      } else {
        lines.push({ x1: mm(p.x - 5), y1: mm(p.y), x2: mm(p.x + 5), y2: mm(p.y), layer: 'ENGRAVE' });
        lines.push({ x1: mm(p.x), y1: mm(p.y - 5), x2: mm(p.x), y2: mm(p.y + 5), layer: 'ENGRAVE' });
        texts.push({ x: mm(p.x + 6), y: mm(p.y), text: 'ALIGN VALVE HERE', size: mm(4.5), layer: 'ENGRAVE' });
      }
    }

    texts.push({ x: mm(cx), y: mm(cy - cone.p - 12), text: label, size: mm(6), layer: 'ENGRAVE' });
    texts.push({
      x: mm(cx),
      y: mm(cy - cone.p - 4),
      text: `P=${fmt(cone.P, 2)} p=${fmt(cone.p, 2)} W=${fmt(cone.wedgeDeg, 2)}deg R=${fmt(cone.R, 1)} r=${fmt(cone.r, 1)} h=${fmt(cone.h, 2)}`,
      size: mm(4.5),
      layer: 'ENGRAVE'
    });
  };

  const addStripAt = (
    ox: number,
    oy: number,
    rotDeg: number,
    strip: Omit<BackingStripGeometry, 'area' | 'pStrip' | 'PStrip' | 'halfArcAngleDeg'> & {
      pStrip?: number;
      PStrip?: number;
      halfArcAngleDeg?: number;
    },
    label: string
  ) => {
    const rotRad = degToRad(rotDeg);
    const cosR = Math.cos(rotRad);
    const sinR = Math.sin(rotRad);
    const xf = (lx: number, ly: number) => ({ x: ox + lx * cosR - ly * sinR, y: oy + lx * sinR + ly * cosR });

    if (strip.type === 'conformal' && isNum(strip.pStrip) && isNum(strip.PStrip) && isNum(strip.halfArcAngleDeg)) {
      const cxOffset = (strip.pStrip + strip.PStrip) / 2;
      const apex = xf(-cxOffset, 0);
      const startDeg = rotDeg - strip.halfArcAngleDeg;
      const endDeg = rotDeg + strip.halfArcAngleDeg;
      arcs.push({ cx: mm(apex.x), cy: mm(apex.y), r: mm(strip.PStrip), startDeg: deg(startDeg), endDeg: deg(endDeg), layer: 'BACKING_STRIP' });
      arcs.push({ cx: mm(apex.x), cy: mm(apex.y), r: mm(strip.pStrip), startDeg: deg(startDeg), endDeg: deg(endDeg), layer: 'BACKING_STRIP' });
      const sR = degToRad(startDeg);
      const eR = degToRad(endDeg);
      lines.push({
        x1: mm(apex.x + strip.pStrip * Math.cos(sR)), y1: mm(apex.y + strip.pStrip * Math.sin(sR)),
        x2: mm(apex.x + strip.PStrip * Math.cos(sR)), y2: mm(apex.y + strip.PStrip * Math.sin(sR)),
        layer: 'BACKING_STRIP'
      });
      lines.push({
        x1: mm(apex.x + strip.pStrip * Math.cos(eR)), y1: mm(apex.y + strip.pStrip * Math.sin(eR)),
        x2: mm(apex.x + strip.PStrip * Math.cos(eR)), y2: mm(apex.y + strip.PStrip * Math.sin(eR)),
        layer: 'BACKING_STRIP'
      });
      for (const h of strip.holes) {
        const p = xf((h.x + strip.pStrip) - cxOffset, h.y);
        circles.push({ cx: mm(p.x), cy: mm(p.y), r: mm(h.diameter / 2), layer: 'HOLES' });
      }
    } else {
      const hl = strip.length / 2;
      const hw = strip.width / 2;
      const c1 = xf(-hl, -hw), c2 = xf(hl, -hw), c3 = xf(hl, hw), c4 = xf(-hl, hw);
      lines.push({ x1: mm(c1.x), y1: mm(c1.y), x2: mm(c2.x), y2: mm(c2.y), layer: 'BACKING_STRIP' });
      lines.push({ x1: mm(c2.x), y1: mm(c2.y), x2: mm(c3.x), y2: mm(c3.y), layer: 'BACKING_STRIP' });
      lines.push({ x1: mm(c3.x), y1: mm(c3.y), x2: mm(c4.x), y2: mm(c4.y), layer: 'BACKING_STRIP' });
      lines.push({ x1: mm(c4.x), y1: mm(c4.y), x2: mm(c1.x), y2: mm(c1.y), layer: 'BACKING_STRIP' });
      for (const h of strip.holes) {
        const p = xf(h.x - hl, h.y);
        circles.push({ cx: mm(p.x), cy: mm(p.y), r: mm(h.diameter / 2), layer: 'HOLES' });
      }
    }
    texts.push({ x: mm(ox), y: mm(oy), text: label, size: mm(4.5), layer: 'ENGRAVE' });
  };

  if (input.mode === 'single-cover') {
    const pad = 20;
    const stripSpace = input.seamData && input.seamData.valid && input.seamData.strip ? input.seamData.strip.width + 45 : 0;
    width = 2 * input.cone.P + 2 * pad;
    height = 2 * input.cone.P + 2 * pad + stripSpace;
    title = input.label;
    const cx = pad + input.cone.P;
    const cy = pad + input.cone.P;
    addDiscAt(cx, cy, 0, input.cone, `${input.label} — OUTSIDE FACE UP`, input.seamData, input.holesList, input.valveHole);
    if (input.seamData && input.seamData.valid && input.seamData.strip) {
      addStripAt(cx, 2 * input.cone.P + pad + stripSpace * 0.55, 0, input.seamData.strip, `${input.label} BACKING STRIP`);
    }
  } else {
    const sh = input.sheet;
    width = sh.width;
    height = sh.height;
    title = `Sheet ${fmt(width, 0)}x${fmt(height, 0)} mm (${sh.material} ${fmt(sh.thickness, 2)} mm)`;
    lines.push({ x1: mm(0), y1: mm(0), x2: mm(width), y2: mm(0), layer: 'SHEET' });
    lines.push({ x1: mm(width), y1: mm(0), x2: mm(width), y2: mm(height), layer: 'SHEET' });
    lines.push({ x1: mm(width), y1: mm(height), x2: mm(0), y2: mm(height), layer: 'SHEET' });
    lines.push({ x1: mm(0), y1: mm(height), x2: mm(0), y2: mm(0), layer: 'SHEET' });

    for (const c of sh.cutouts) {
      if (c.type === 'cutout-circle') {
        circles.push({ cx: c.x, cy: c.y, r: c.radius, layer: 'ENGRAVE' });
      } else {
        const hw = c.width / 2;
        const hh = c.height / 2;
        lines.push({ x1: mm(c.x - hw), y1: mm(c.y - hh), x2: mm(c.x + hw), y2: mm(c.y - hh), layer: 'ENGRAVE' });
        lines.push({ x1: mm(c.x + hw), y1: mm(c.y - hh), x2: mm(c.x + hw), y2: mm(c.y + hh), layer: 'ENGRAVE' });
        lines.push({ x1: mm(c.x + hw), y1: mm(c.y + hh), x2: mm(c.x - hw), y2: mm(c.y + hh), layer: 'ENGRAVE' });
        lines.push({ x1: mm(c.x - hw), y1: mm(c.y + hh), x2: mm(c.x - hw), y2: mm(c.y - hh), layer: 'ENGRAVE' });
      }
    }

    for (const it of sh.items) {
      if (it.type === 'circle') {
        circles.push({ cx: it.x, cy: it.y, r: it.radius, layer: 'CUT_OUTER' });
        if (it.innerRadius > 0) circles.push({ cx: it.x, cy: it.y, r: it.innerRadius, layer: 'CUT_INNER' });
        texts.push({ x: it.x, y: it.y, text: it.label || `Circle R=${fmt(it.radius, 1)}`, size: mm(5), layer: 'ENGRAVE' });
      } else if (it.type === 'disc') {
        let seamData: SeamStripResult | null = null;
        let holesList: SimpleFlatHole[] = [];
        let valveHole: ValveHoleMapped | null = null;
        if (it.sourceWheel && it.sourceSide) {
          const ev = input.wheelEvals[it.sourceWheel];
          seamData = ev.seams[it.sourceSide];
          valveHole = ev.valveAndAttachment.valveHoles[it.sourceSide];
          const screwHoles = ev.chicagoScrews.screws.map(s => ({
            ...(it.sourceSide === 'left' ? s.leftFlat : s.rightFlat),
            diameter: s.drillDiameter
          }));
          const attHoles = ev.valveAndAttachment.attachmentHoles[it.sourceSide];
          holesList = [...screwHoles, ...attHoles];
        }
        addDiscAt(it.x, it.y, it.rotationDeg, it, it.label, seamData, holesList, valveHole);
      } else {
        addStripAt(it.x, it.y, it.rotationDeg, {
          type: it.stripType,
          width: it.width,
          length: it.length,
          pStrip: it.pStrip,
          PStrip: it.PStrip,
          halfArcAngleDeg: it.halfArcAngleDeg,
          holes: it.holes
        }, it.label);
      }
    }
  }

  return { width: mm(width), height: mm(height), title, arcs, circles, lines, texts };
}

/** Generate a true 1:1 mm layered SVG with an embedded 100.0 × 100.0 mm calibration square. */
export function generateSVG(scene: ExportScene): string {
  const calX = 10;
  const calY = 10;
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const byLayer: Record<ExportLayer, string[]> = {
    CUT_OUTER: [], CUT_INNER: [], HOLES: [], BACKING_STRIP: [], ENGRAVE: [], SHEET: []
  };

  for (const a of scene.arcs) {
    const sRad = degToRad(a.startDeg);
    const eRad = degToRad(a.endDeg);
    const x1 = a.cx + a.r * Math.cos(sRad);
    const y1 = a.cy + a.r * Math.sin(sRad);
    const x2 = a.cx + a.r * Math.cos(eRad);
    const y2 = a.cy + a.r * Math.sin(eRad);
    const largeArc = normDeg(a.endDeg - a.startDeg) > 180 ? 1 : 0;
    byLayer[a.layer].push(`<path d="M ${fmt(x1, 4)} ${fmt(y1, 4)} A ${fmt(a.r, 4)} ${fmt(a.r, 4)} 0 ${largeArc} 1 ${fmt(x2, 4)} ${fmt(y2, 4)}" />`);
  }
  for (const c of scene.circles) {
    byLayer[c.layer].push(`<circle cx="${fmt(c.cx, 4)}" cy="${fmt(c.cy, 4)}" r="${fmt(c.r, 4)}" />`);
  }
  for (const l of scene.lines) {
    byLayer[l.layer].push(`<line x1="${fmt(l.x1, 4)}" y1="${fmt(l.y1, 4)}" x2="${fmt(l.x2, 4)}" y2="${fmt(l.y2, 4)}" />`);
  }
  for (const t of scene.texts) {
    byLayer.ENGRAVE.push(`<text x="${fmt(t.x, 3)}" y="${fmt(t.y, 3)}" font-family="monospace" font-size="${fmt(t.size, 2)}" text-anchor="middle" fill="#1e293b" stroke="none">${esc(t.text)}</text>`);
  }

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<svg xmlns="http://www.w3.org/2000/svg" width="${fmt(scene.width, 3)}mm" height="${fmt(scene.height, 3)}mm" viewBox="0 0 ${fmt(scene.width, 3)} ${fmt(scene.height, 3)}">`,
    `  <title>${esc(scene.title)} — DiscSmith 1:1 mm</title>`,
    `  <g id="SHEET" fill="none" stroke="#94a3b8" stroke-width="0.4">${byLayer.SHEET.join('\n    ')}</g>`,
    `  <g id="CUT_OUTER" fill="none" stroke="#dc2626" stroke-width="0.35">${byLayer.CUT_OUTER.join('\n    ')}</g>`,
    `  <g id="CUT_INNER" fill="none" stroke="#2563eb" stroke-width="0.35">${byLayer.CUT_INNER.join('\n    ')}</g>`,
    `  <g id="BACKING_STRIP" fill="none" stroke="#9333ea" stroke-width="0.35">${byLayer.BACKING_STRIP.join('\n    ')}</g>`,
    `  <g id="HOLES" fill="none" stroke="#059669" stroke-width="0.3">${byLayer.HOLES.join('\n    ')}</g>`,
    `  <g id="ENGRAVE" fill="none" stroke="#334155" stroke-width="0.25">${byLayer.ENGRAVE.join('\n    ')}</g>`,
    `  <g id="CALIBRATION_100MM" fill="none" stroke="#0f172a" stroke-width="0.35">`,
    `    <rect x="${calX}" y="${calY}" width="100" height="100" />`,
    `    <line x1="${calX}" y1="${calY + 50}" x2="${calX + 100}" y2="${calY + 50}" stroke-dasharray="2,2" />`,
    `    <line x1="${calX + 50}" y1="${calY}" x2="${calX + 50}" y2="${calY + 100}" stroke-dasharray="2,2" />`,
    `    <text x="${calX + 50}" y="${calY + 46}" font-family="monospace" font-size="5" text-anchor="middle" fill="#0f172a" stroke="none">100.0 x 100.0 mm</text>`,
    `    <text x="${calX + 50}" y="${calY + 57}" font-family="monospace" font-size="4.2" text-anchor="middle" fill="#0f172a" stroke="none">CALIBRATION SQUARE</text>`,
    '  </g>',
    '</svg>'
  ].join('\n');
}

/** Generate a metric AutoCAD R12 ASCII DXF ($INSUNITS = 4) with CAD Y-up flip. */
export function generateDXF(scene: ExportScene): string {
  const out: string[] = [];
  const push = (code: number, val: string | number) => { out.push(String(code), String(val)); };
  const flipY = (y: number) => scene.height - y;
  const layerColors: Record<string, number> = {
    CUT_OUTER: 1, CUT_INNER: 5, HOLES: 3, BACKING_STRIP: 6, ENGRAVE: 7, SHEET: 8, CALIBRATION: 2
  };

  push(0, 'SECTION'); push(2, 'HEADER');
  push(9, '$ACADVER'); push(1, 'AC1009');
  push(9, '$INSUNITS'); push(70, 4);
  push(9, '$MEASUREMENT'); push(70, 1);
  push(0, 'ENDSEC');

  push(0, 'SECTION'); push(2, 'TABLES');
  push(0, 'TABLE'); push(2, 'LAYER'); push(70, Object.keys(layerColors).length);
  for (const [name, color] of Object.entries(layerColors)) {
    push(0, 'LAYER'); push(2, name); push(70, 0); push(62, color); push(6, 'CONTINUOUS');
  }
  push(0, 'ENDTAB');
  push(0, 'ENDSEC');

  push(0, 'SECTION'); push(2, 'ENTITIES');
  for (const a of scene.arcs) {
    push(0, 'ARC'); push(8, a.layer);
    push(10, fmt(a.cx, 4)); push(20, fmt(flipY(a.cy), 4)); push(30, '0.0');
    push(40, fmt(a.r, 4));
    push(50, fmt(normDeg(-a.endDeg), 4)); push(51, fmt(normDeg(-a.startDeg), 4));
  }
  for (const c of scene.circles) {
    push(0, 'CIRCLE'); push(8, c.layer);
    push(10, fmt(c.cx, 4)); push(20, fmt(flipY(c.cy), 4)); push(30, '0.0');
    push(40, fmt(c.r, 4));
  }
  for (const l of scene.lines) {
    push(0, 'LINE'); push(8, l.layer);
    push(10, fmt(l.x1, 4)); push(20, fmt(flipY(l.y1), 4)); push(30, '0.0');
    push(11, fmt(l.x2, 4)); push(21, fmt(flipY(l.y2), 4)); push(31, '0.0');
  }
  for (const t of scene.texts) {
    push(0, 'TEXT'); push(8, 'ENGRAVE');
    push(10, fmt(t.x, 3)); push(20, fmt(flipY(t.y), 3)); push(30, '0.0');
    push(40, fmt(t.size, 2)); push(1, t.text.replace(/[\r\n]+/g, ' '));
  }

  const calLines: [number, number, number, number][] = [
    [10, 10, 110, 10], [110, 10, 110, 110], [110, 110, 10, 110], [10, 110, 10, 10]
  ];
  for (const [x1, y1, x2, y2] of calLines) {
    push(0, 'LINE'); push(8, 'CALIBRATION');
    push(10, fmt(x1, 3)); push(20, fmt(flipY(y1), 3)); push(30, '0.0');
    push(11, fmt(x2, 3)); push(21, fmt(flipY(y2), 3)); push(31, '0.0');
  }
  push(0, 'TEXT'); push(8, 'CALIBRATION');
  push(10, '15.0'); push(20, fmt(flipY(60), 3)); push(30, '0.0');
  push(40, '5.0'); push(1, '100x100mm CALIBRATION');

  push(0, 'ENDSEC');
  push(0, 'EOF');
  return out.join('\n') + '\n';
}

function pdfArcPath(
  cx: number,
  cy: number,
  r: number,
  startDeg: number,
  endDeg: number,
  toPdfX: (x: number) => number,
  toPdfY: (y: number) => number,
  moveFirst: boolean
): string {
  let sweep = endDeg - startDeg;
  if (sweep <= 0) sweep += 360;
  const segs = Math.max(1, Math.ceil(sweep / 45));
  const step = degToRad(sweep) / segs;
  const cmds: string[] = [];
  for (let i = 0; i < segs; i++) {
    const a1 = degToRad(startDeg) + i * step;
    const a2 = a1 + step;
    const k = (4 / 3) * Math.tan((a2 - a1) / 4);
    const x1 = cx + r * Math.cos(a1), y1 = cy + r * Math.sin(a1);
    const x4 = cx + r * Math.cos(a2), y4 = cy + r * Math.sin(a2);
    const x2 = x1 - k * r * Math.sin(a1), y2 = y1 + k * r * Math.cos(a1);
    const x3 = x4 + k * r * Math.sin(a2), y3 = y4 - k * r * Math.cos(a2);
    if (i === 0 && moveFirst) cmds.push(`${fmt(toPdfX(x1), 3)} ${fmt(toPdfY(y1), 3)} m`);
    cmds.push(`${fmt(toPdfX(x2), 3)} ${fmt(toPdfY(y2), 3)} ${fmt(toPdfX(x3), 3)} ${fmt(toPdfY(y3), 3)} ${fmt(toPdfX(x4), 3)} ${fmt(toPdfY(y4), 3)} c`);
  }
  return cmds.join('\n');
}

function pdfEsc(str: string): string {
  return str.replace(/[^\x20-\x7E]/g, '?').replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

/** Generate a pure-JS 1:1 Tiled PDF 1.4 document with exact 100.0 × 100.0 mm calibration square on Page 1. */
export function generateTiledPDF(scene: ExportScene, opts?: Partial<PdfOptions>): PdfResult {
  const papers = {
    A4: { w: 210, h: 297 },
    Letter: { w: 215.9, h: 279.4 },
    A3: { w: 297, h: 420 }
  };
  const cfg: PdfOptions = {
    paper: opts?.paper ?? 'A4',
    orientation: opts?.orientation ?? 'portrait',
    marginMm: isNum(opts?.marginMm) ? opts.marginMm : mm(10),
    overlapMm: isNum(opts?.overlapMm) ? opts.overlapMm : mm(10),
    skipBlank: opts?.skipBlank ?? true
  };
  const basePaper = papers[cfg.paper];
  const pageW = cfg.orientation === 'landscape' ? basePaper.h : basePaper.w;
  const pageH = cfg.orientation === 'landscape' ? basePaper.w : basePaper.h;
  const printW = pageW - 2 * cfg.marginMm;
  const printH = pageH - 2 * cfg.marginMm;
  const stepX = Math.max(20, printW - cfg.overlapMm);
  const stepY = Math.max(20, printH - cfg.overlapMm);

  const cols = Math.max(1, Math.ceil((scene.width - cfg.overlapMm) / stepX));
  const rows = Math.max(1, Math.ceil((scene.height - cfg.overlapMm) / stepY));

  const tileHasContent = (tx0: number, ty0: number, tx1: number, ty1: number): boolean => {
    for (const l of scene.lines) {
      if (Math.max(l.x1, l.x2) >= tx0 && Math.min(l.x1, l.x2) <= tx1 && Math.max(l.y1, l.y2) >= ty0 && Math.min(l.y1, l.y2) <= ty1) return true;
    }
    for (const c of scene.circles) {
      if (c.cx + c.r >= tx0 && c.cx - c.r <= tx1 && c.cy + c.r >= ty0 && c.cy - c.r <= ty1) return true;
    }
    for (const a of scene.arcs) {
      if (a.cx + a.r >= tx0 && a.cx - a.r <= tx1 && a.cy + a.r >= ty0 && a.cy - a.r <= ty1) return true;
    }
    return false;
  };

  const pageStreams: string[] = [];

  // Page 1: Calibration Sheet + Tile Map
  {
    const s: string[] = [];
    const calX = cfg.marginMm + 10;
    const calYTop = cfg.marginMm + 28;
    const calYBotPt = (pageH - calYTop - 100) * MM_TO_PT;
    const calXPt = calX * MM_TO_PT;
    const calSizePt = 100 * MM_TO_PT;

    s.push('0.07 0.09 0.14 RG 0.07 0.09 0.14 rg');
    s.push(`BT /F1 13 Tf ${fmt(cfg.marginMm * MM_TO_PT, 2)} ${fmt((pageH - cfg.marginMm - 8) * MM_TO_PT, 2)} Td (${pdfEsc('DiscSmith 1:1 Tiled Template — ' + scene.title)}) Tj ET`);
    s.push(`BT /F1 8.5 Tf ${fmt(cfg.marginMm * MM_TO_PT, 2)} ${fmt((pageH - cfg.marginMm - 15) * MM_TO_PT, 2)} Td (${pdfEsc(`Print at 100% / Actual Size (NO Fit-to-Page). Paper: ${cfg.paper} ${cfg.orientation} (${fmt(pageW, 1)}x${fmt(pageH, 1)} mm). Grid: ${rows} rows x ${cols} cols.`)}) Tj ET`);
    s.push('0.9 w');
    s.push(`${fmt(calXPt, 3)} ${fmt(calYBotPt, 3)} ${fmt(calSizePt, 3)} ${fmt(calSizePt, 3)} re S`);
    s.push('0.4 w');
    for (let tickMm = 10; tickMm < 100; tickMm += 10) {
      const tick = tickMm === 50 ? 5 : 2.5;
      s.push(`${fmt((calX + tickMm) * MM_TO_PT, 3)} ${fmt(calYBotPt, 3)} m ${fmt((calX + tickMm) * MM_TO_PT, 3)} ${fmt(calYBotPt + tick * MM_TO_PT, 3)} l S`);
      s.push(`${fmt(calXPt, 3)} ${fmt(calYBotPt + tickMm * MM_TO_PT, 3)} m ${fmt(calXPt + tick * MM_TO_PT, 3)} ${fmt(calYBotPt + tickMm * MM_TO_PT, 3)} l S`);
    }
    s.push('[3 3] 0 d');
    s.push(`${fmt(calXPt, 3)} ${fmt(calYBotPt + 50 * MM_TO_PT, 3)} m ${fmt(calXPt + calSizePt, 3)} ${fmt(calYBotPt + 50 * MM_TO_PT, 3)} l S`);
    s.push(`${fmt(calXPt + 50 * MM_TO_PT, 3)} ${fmt(calYBotPt, 3)} m ${fmt(calXPt + 50 * MM_TO_PT, 3)} ${fmt(calYBotPt + calSizePt, 3)} l S`);
    s.push('[] 0 d');
    s.push(`BT /F1 10 Tf ${fmt((calX + 12) * MM_TO_PT, 2)} ${fmt(calYBotPt + 54 * MM_TO_PT, 2)} Td (100.0 mm x 100.0 mm) Tj ET`);
    s.push(`BT /F1 8 Tf ${fmt((calX + 12) * MM_TO_PT, 2)} ${fmt(calYBotPt + 42 * MM_TO_PT, 2)} Td (CALIBRATION SQUARE - VERIFY WITH RULER) Tj ET`);

    const mapMaxW = pageW - 2 * cfg.marginMm - 10;
    const mapMaxH = Math.max(40, pageH - calYTop - 125 - cfg.marginMm);
    const mapScale = Math.min(mapMaxW / Math.max(1, cols * stepX + cfg.overlapMm), mapMaxH / Math.max(1, rows * stepY + cfg.overlapMm));
    const mapX0 = cfg.marginMm + 5;
    const mapYTop = calYTop + 112;
    s.push(`BT /F1 9 Tf ${fmt(mapX0 * MM_TO_PT, 2)} ${fmt((pageH - mapYTop + 4) * MM_TO_PT, 2)} Td (Tile Assembly Map (Row / Column):) Tj ET`);
    s.push('0.45 w 0.35 0.42 0.52 RG');
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const tx0 = c * stepX;
        const ty0 = r * stepY;
        const active = !cfg.skipBlank || tileHasContent(tx0, ty0, tx0 + printW, ty0 + printH);
        const rx = (mapX0 + tx0 * mapScale) * MM_TO_PT;
        const rw = printW * mapScale * MM_TO_PT;
        const rh = printH * mapScale * MM_TO_PT;
        const ry = (pageH - mapYTop - (ty0 + printH) * mapScale) * MM_TO_PT;
        if (!active) s.push(`0.92 0.94 0.96 rg ${fmt(rx, 2)} ${fmt(ry, 2)} ${fmt(rw, 2)} ${fmt(rh, 2)} re f`);
        s.push(`${fmt(rx, 2)} ${fmt(ry, 2)} ${fmt(rw, 2)} ${fmt(rh, 2)} re S`);
        s.push('0.1 0.12 0.18 rg');
        s.push(`BT /F1 6.5 Tf ${fmt(rx + 2, 2)} ${fmt(ry + rh / 2 - 2, 2)} Td (R${r + 1}C${c + 1}${active ? '' : '-'}) Tj ET`);
      }
    }
    pageStreams.push(s.join('\n'));
  }

  let printedTiles = 0;
  const layerRGB: Record<ExportLayer, string> = {
    CUT_OUTER: '0.82 0.12 0.12',
    CUT_INNER: '0.12 0.32 0.85',
    HOLES: '0.02 0.55 0.35',
    BACKING_STRIP: '0.55 0.15 0.82',
    ENGRAVE: '0.25 0.30 0.38',
    SHEET: '0.60 0.65 0.72'
  };

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const tx0 = c * stepX;
      const ty0 = r * stepY;
      const tx1 = tx0 + printW;
      const ty1 = ty0 + printH;
      if (cfg.skipBlank && !tileHasContent(tx0, ty0, tx1, ty1)) continue;
      printedTiles++;

      const toPdfX = (sx: number) => (cfg.marginMm + (sx - tx0)) * MM_TO_PT;
      const toPdfY = (sy: number) => (pageH - cfg.marginMm - (sy - ty0)) * MM_TO_PT;
      const bx = cfg.marginMm * MM_TO_PT;
      const by = cfg.marginMm * MM_TO_PT;
      const bw = printW * MM_TO_PT;
      const bh = printH * MM_TO_PT;

      const s: string[] = [];
      s.push('0.4 w 0.65 0.70 0.78 RG [4 3] 0 d');
      s.push(`${fmt(bx, 2)} ${fmt(by, 2)} ${fmt(bw, 2)} ${fmt(bh, 2)} re S`);
      s.push('[] 0 d 0.5 w 0.15 0.18 0.24 RG');
      const arm = 4 * MM_TO_PT;
      for (const [cxp, cyp] of [[bx, by], [bx + bw, by], [bx, by + bh], [bx + bw, by + bh]] as const) {
        s.push(`${fmt(cxp - arm, 2)} ${fmt(cyp, 2)} m ${fmt(cxp + arm, 2)} ${fmt(cyp, 2)} l S`);
        s.push(`${fmt(cxp, 2)} ${fmt(cyp - arm, 2)} m ${fmt(cxp, 2)} ${fmt(cyp + arm, 2)} l S`);
      }
      s.push('0.15 0.18 0.24 rg');
      s.push(`BT /F1 8 Tf ${fmt(bx + 4, 2)} ${fmt(by + bh + 4, 2)} Td (${pdfEsc(`Tile R${r + 1} C${c + 1} (of ${rows}x${cols}) | X:${fmt(tx0, 0)}..${fmt(tx1, 0)}mm Y:${fmt(ty0, 0)}..${fmt(ty1, 0)}mm | 1:1 Scale`)}) Tj ET`);
      s.push('q');
      s.push(`${fmt(bx, 2)} ${fmt(by, 2)} ${fmt(bw, 2)} ${fmt(bh, 2)} re W n`);

      for (const l of scene.lines) {
        if (Math.max(l.x1, l.x2) < tx0 - 5 || Math.min(l.x1, l.x2) > tx1 + 5 || Math.max(l.y1, l.y2) < ty0 - 5 || Math.min(l.y1, l.y2) > ty1 + 5) continue;
        s.push(`${layerRGB[l.layer]} RG 0.85 w`);
        s.push(`${fmt(toPdfX(l.x1), 3)} ${fmt(toPdfY(l.y1), 3)} m ${fmt(toPdfX(l.x2), 3)} ${fmt(toPdfY(l.y2), 3)} l S`);
      }
      for (const a of scene.arcs) {
        if (a.cx + a.r < tx0 - 5 || a.cx - a.r > tx1 + 5 || a.cy + a.r < ty0 - 5 || a.cy - a.r > ty1 + 5) continue;
        s.push(`${layerRGB[a.layer]} RG 0.9 w`);
        s.push(pdfArcPath(a.cx, a.cy, a.r, a.startDeg, a.endDeg, toPdfX, toPdfY, true) + ' S');
      }
      for (const cr of scene.circles) {
        if (cr.cx + cr.r < tx0 - 5 || cr.cx - cr.r > tx1 + 5 || cr.cy + cr.r < ty0 - 5 || cr.cy - cr.r > ty1 + 5) continue;
        s.push(`${layerRGB[cr.layer]} RG 0.8 w`);
        s.push(pdfArcPath(cr.cx, cr.cy, cr.r, 0, 360, toPdfX, toPdfY, true) + ' S');
      }
      for (const t of scene.texts) {
        if (t.x < tx0 || t.x > tx1 || t.y < ty0 || t.y > ty1) continue;
        s.push('0.18 0.22 0.28 rg');
        s.push(`BT /F1 ${fmt(Math.max(6, t.size * 1.6), 1)} Tf ${fmt(toPdfX(t.x), 2)} ${fmt(toPdfY(t.y), 2)} Td (${pdfEsc(t.text)}) Tj ET`);
      }
      s.push('Q');
      pageStreams.push(s.join('\n'));
    }
  }

  const objects: string[] = [];
  const addObj = (body: string): number => { objects.push(body); return objects.length; };
  const fontId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const pagesId = addObj('');
  const pageIds: number[] = [];
  const wPt = fmt(pageW * MM_TO_PT, 3);
  const hPt = fmt(pageH * MM_TO_PT, 3);

  for (const stream of pageStreams) {
    const contentId = addObj(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
    const pageId = addObj(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${wPt} ${hPt}] /Resources << /Font << /F1 ${fontId} 0 R >> >> /Contents ${contentId} 0 R >>`);
    pageIds.push(pageId);
  }

  objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map(id => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;
  const catalogId = addObj(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`);

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (let i = 0; i < objects.length; i++) {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i++) {
    pdf += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return {
    pdfText: pdf,
    pageCount: pageIds.length,
    tileGrid: { rows, cols, printedTiles, paper: cfg.paper, orientation: cfg.orientation, pageW: mm(pageW), pageH: mm(pageH) }
  };
}
