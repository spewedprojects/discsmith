import { buildSpokePreview3D } from '../math';
import {
  degToRad,
  fmt,
  isNum,
  type WheelConfig,
  type WheelEvaluation
} from '../types';

export interface Camera3DState {
  yaw: number;
  pitch: number;
  zoom: number;
  highlightedSpokeId?: string | null;
  layers: {
    leftCone: boolean;
    rightCone: boolean;
    spokes: boolean;
    rim: boolean;
    hub: boolean;
    brakes: boolean;
    cassette: boolean;
    screws: boolean;
    valve: boolean;
  };
}

let bound3dCanvas: HTMLCanvasElement | null = null;

export function draw3DPreview(
  canvas: HTMLCanvasElement | null,
  wheel: WheelConfig,
  ev: WheelEvaluation,
  cam: Camera3DState
): void {
  if (!canvas) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const rect = canvas.getBoundingClientRect();
  const w = Math.max(300, Math.round(rect.width));
  const h = Math.max(320, Math.round(rect.height || 440));
  if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
    canvas.width = w * dpr;
    canvas.height = h * dpr;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#0b1120';
  ctx.fillRect(0, 0, w, h);

  const layers = cam.layers;
  const spPreview = buildSpokePreview3D(wheel, ev.derived);
  const exactSpokes = ev.spokeModel.valid && ev.spokeModel.summary !== null;

  const maxR = Math.max(
    isNum(wheel.rim.innerRimDiameter.value) ? wheel.rim.innerRimDiameter.value / 2 + (wheel.rim.rimDepth.value ?? 30) : 0,
    isNum(wheel.rim.erd.value) ? wheel.rim.erd.value / 2 + 12 : 0,
    ev.cones.left.valid ? ev.cones.left.R : 0,
    ev.cones.right.valid ? ev.cones.right.R : 0,
    spPreview.active ? spPreview.rimR + 14 : 0,
    280
  );
  const baseScale = (Math.min(w, h) * 0.42 / maxR) * cam.zoom;
  const fov = 1400;
  const cyaw = Math.cos(cam.yaw), syaw = Math.sin(cam.yaw);
  const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);

  const proj = (x: number, y: number, z: number) => {
    const x1 = x * cyaw + z * syaw;
    const z1 = -x * syaw + z * cyaw;
    const y2 = y * cp - z1 * sp;
    const z2 = y * sp + z1 * cp;
    const persp = fov / (fov - z2 * 0.65);
    return { sx: w / 2 + x1 * baseScale * persp, sy: h / 2 - y2 * baseScale * persp, depth: z2 };
  };

  interface Drawable { depth: number; draw: (c: CanvasRenderingContext2D) => void; }
  const drawables: Drawable[] = [];
  const addLine = (
    A: { x: number; y: number; z: number },
    B: { x: number; y: number; z: number },
    color: string,
    width: number,
    dash?: number[] | null
  ) => {
    const p1 = proj(A.x, A.y, A.z);
    const p2 = proj(B.x, B.y, B.z);
    drawables.push({
      depth: (p1.depth + p2.depth) / 2,
      draw: c => {
        c.save();
        c.strokeStyle = color;
        c.lineWidth = width;
        if (dash) c.setLineDash(dash);
        c.beginPath();
        c.moveTo(p1.sx, p1.sy);
        c.lineTo(p2.sx, p2.sy);
        c.stroke();
        c.restore();
      }
    });
  };
  const addPoly = (pts3: { x: number; y: number; z: number }[], fill: string, stroke: string, lineWidth = 1) => {
    const pts2 = pts3.map(p => proj(p.x, p.y, p.z));
    const depth = pts2.reduce((s, p) => s + p.depth, 0) / pts2.length;
    drawables.push({
      depth,
      draw: c => {
        c.beginPath();
        c.moveTo(pts2[0]!.sx, pts2[0]!.sy);
        for (let i = 1; i < pts2.length; i++) c.lineTo(pts2[i]!.sx, pts2[i]!.sy);
        c.closePath();
        c.fillStyle = fill; c.fill();
        c.strokeStyle = stroke; c.lineWidth = lineWidth; c.stroke();
      }
    });
  };
  const addRing = (radius: number, z: number, segs: number, color: string, width: number) => {
    for (let i = 0; i < segs; i++) {
      const a1 = (i / segs) * 2 * Math.PI;
      const a2 = ((i + 1) / segs) * 2 * Math.PI;
      addLine(
        { x: radius * Math.sin(a1), y: radius * Math.cos(a1), z },
        { x: radius * Math.sin(a2), y: radius * Math.cos(a2), z },
        color,
        width
      );
    }
  };

  // Hub & Flanges
  const oldReal = wheel.hub.old.value;
  const old = isNum(oldReal) ? oldReal : (spPreview.active ? spPreview.old : null);
  const d = ev.derived;
  if (layers.hub && isNum(old)) {
    addLine({ x: 0, y: 0, z: -old / 2 }, { x: 0, y: 0, z: old / 2 }, isNum(oldReal) ? '#cbd5e1' : 'rgba(203,213,225,0.45)', 3.5);
    const zFL = isNum(d.ctfLeft) ? d.ctfLeft : (spPreview.active ? spPreview.ctfLeft : null);
    const zFR = isNum(d.ctfRight) ? d.ctfRight : (spPreview.active ? spPreview.ctfRight : null);
    const rFL = isNum(wheel.hub.pcdLeft.value) ? wheel.hub.pcdLeft.value / 2 : (spPreview.active ? spPreview.flangeRLeft : null);
    const rFR = isNum(wheel.hub.pcdRight.value) ? wheel.hub.pcdRight.value / 2 : (spPreview.active ? spPreview.flangeRRight : null);
    if (isNum(zFL) && isNum(rFL)) {
      addRing(rFL, -zFL, 28, isNum(d.ctfLeft) && isNum(wheel.hub.pcdLeft.value) ? '#60a5fa' : 'rgba(96,165,250,0.45)', 2.2);
    }
    if (isNum(zFR) && isNum(rFR)) {
      addRing(rFR, zFR, 28, isNum(d.ctfRight) && isNum(wheel.hub.pcdRight.value) ? '#f87171' : 'rgba(248,113,113,0.45)', 2.2);
    }
    if (isNum(zFL) && isNum(zFR)) {
      const shellR = Math.min(18, (rFL ?? 18) * 0.6, (rFR ?? 18) * 0.6);
      addRing(shellR, -zFL, 16, 'rgba(148,163,184,0.35)', 1.2);
      addRing(shellR, zFR, 16, 'rgba(148,163,184,0.35)', 1.2);
    }
  }

  // Rim
  if (layers.rim) {
    if (isNum(wheel.rim.innerRimDiameter.value) && isNum(wheel.rim.rimWidthAtContact.value)) {
      const rIn = wheel.rim.innerRimDiameter.value / 2;
      const rOut = rIn + (wheel.rim.rimDepth.value ?? 30);
      const lat = wheel.rim.rimLateralOffset.value ?? 0;
      const hw = wheel.rim.rimWidthAtContact.value / 2;
      const segs = 48;
      for (let i = 0; i < segs; i++) {
        const a1 = (i / segs) * 2 * Math.PI;
        const a2 = ((i + 1) / segs) * 2 * Math.PI;
        const s1 = Math.sin(a1), c1 = Math.cos(a1), s2 = Math.sin(a2), c2 = Math.cos(a2);
        addPoly([
          { x: rIn * s1, y: rIn * c1, z: lat - hw }, { x: rOut * s1, y: rOut * c1, z: lat - hw },
          { x: rOut * s2, y: rOut * c2, z: lat - hw }, { x: rIn * s2, y: rIn * c2, z: lat - hw }
        ], 'rgba(148,163,184,0.18)', 'rgba(203,213,225,0.45)', 0.8);
        addPoly([
          { x: rIn * s1, y: rIn * c1, z: lat + hw }, { x: rOut * s1, y: rOut * c1, z: lat + hw },
          { x: rOut * s2, y: rOut * c2, z: lat + hw }, { x: rIn * s2, y: rIn * c2, z: lat + hw }
        ], 'rgba(148,163,184,0.18)', 'rgba(203,213,225,0.45)', 0.8);
      }
    } else if (spPreview.active || isNum(wheel.rim.erd.value)) {
      const rHoop = isNum(wheel.rim.erd.value) ? wheel.rim.erd.value / 2 : spPreview.rimR;
      addRing(rHoop, spPreview.zNipple, 56, 'rgba(203,213,225,0.5)', 2.4);
      addRing(rHoop + 12, spPreview.zNipple, 56, 'rgba(148,163,184,0.28)', 1.4);
    }
  }

  // Every 3D Spoke (exact or live preview!)
  if (layers.spokes && (exactSpokes || spPreview.active)) {
    const safety = wheel.clearance.minSafetyMargin.value ?? 0;
    const list = exactSpokes ? ev.spokeModel.spokes : spPreview.spokes;
    const widthScale = Math.max(1.0, Math.min(2.8, ((exactSpokes ? wheel.spokes.spokeDiameter.value : spPreview.spokeDiameter) ?? 2.0) * 0.65));

    for (const sp of list) {
      const rec = exactSpokes ? ev.spokeClearances?.perSpoke.find(x => x.spokeId === sp.id) : null;
      const bad = Boolean(rec && rec.minClearance < safety);
      const isHit = Boolean(cam.highlightedSpokeId && sp.id.toUpperCase() === cam.highlightedSpokeId.toUpperCase());
      const isPrev = !exactSpokes || ('isPreview' in sp && sp.isPreview);
      const sideCrossSet = !('isSideCrossSet' in sp) || sp.isSideCrossSet;
      let col = sp.side === 'left' ? '#93c5fd' : '#fda4af';
      if (isHit) col = '#facc15';
      else if (bad) col = '#ef4444';
      else if (isPrev && !sideCrossSet) col = sp.side === 'left' ? 'rgba(147,197,253,0.48)' : 'rgba(253,164,175,0.48)';
      else if (isPrev) col = sp.side === 'left' ? '#60a5fa' : '#fb7185';
      addLine(sp.A, sp.B, col, isHit ? 4.4 : (bad ? 2.6 : widthScale), isPrev && !sideCrossSet && !isHit ? [4, 3] : null);

      const pA = proj(sp.A.x, sp.A.y, sp.A.z);
      const pB = proj(sp.B.x, sp.B.y, sp.B.z);
      if (isHit) {
        const pMid = proj((sp.A.x + sp.B.x) / 2, (sp.A.y + sp.B.y) / 2, (sp.A.z + sp.B.z) / 2);
        drawables.push({
          depth: pMid.depth + 200,
          draw: c => {
            c.save();
            const tag = `★ ${sp.id}`;
            c.font = '700 12px ui-monospace, SFMono-Regular, Menlo, monospace';
            const tw = c.measureText(tag).width + 12;
            const bx = pMid.sx - tw / 2;
            const by = pMid.sy - 24;
            c.fillStyle = '#fef08a';
            c.strokeStyle = '#ca8a04';
            c.lineWidth = 1.6;
            c.beginPath();
            c.roundRect(bx, by, tw, 20, 5);
            c.fill();
            c.stroke();
            c.fillStyle = '#713f12';
            c.textAlign = 'center';
            c.textBaseline = 'middle';
            c.fillText(tag, pMid.sx, by + 10);
            c.restore();
          }
        });
      }
      drawables.push({
        depth: pA.depth + 0.5,
        draw: c => { c.fillStyle = sp.side === 'left' ? '#bfdbfe' : '#fecdd3'; c.beginPath(); c.arc(pA.sx, pA.sy, 2.0, 0, Math.PI * 2); c.fill(); }
      });
      drawables.push({
        depth: pB.depth + 0.5,
        draw: c => { c.fillStyle = '#e2e8f0'; c.beginPath(); c.arc(pB.sx, pB.sy, 1.8, 0, Math.PI * 2); c.fill(); }
      });
      if (bad && rec?.point) {
        const pt = proj(rec.point.x, rec.point.y, rec.point.z);
        drawables.push({
          depth: pt.depth + 5,
          draw: c => {
            c.fillStyle = '#ef4444'; c.beginPath(); c.arc(pt.sx, pt.sy, 4.5, 0, Math.PI * 2); c.fill();
            c.strokeStyle = '#fff'; c.lineWidth = 1.2; c.stroke();
          }
        });
      }
    }
  }

  // Brake rotor & caliper
  if (layers.brakes && wheel.brakeType === 'disc' && isNum(oldReal)) {
    const rotDia = wheel.clearance.rotor.diameter.value;
    const rotFromL = wheel.clearance.rotor.innerFaceFromLeftLocknut.value;
    if (isNum(rotDia) && isNum(rotFromL)) {
      const zRot = -(oldReal / 2 - rotFromL);
      const rRot = rotDia / 2;
      for (let i = 0; i < 32; i++) {
        const a1 = (i / 32) * 2 * Math.PI, a2 = ((i + 1) / 32) * 2 * Math.PI;
        addPoly([
          { x: 22 * Math.sin(a1), y: 22 * Math.cos(a1), z: zRot }, { x: rRot * Math.sin(a1), y: rRot * Math.cos(a1), z: zRot },
          { x: rRot * Math.sin(a2), y: rRot * Math.cos(a2), z: zRot }, { x: 22 * Math.sin(a2), y: 22 * Math.cos(a2), z: zRot }
        ], 'rgba(245,158,11,0.22)', 'rgba(251,191,36,0.7)', 0.8);
      }
    }
    const calIn = wheel.clearance.caliper.innerRadius.value;
    const calOut = wheel.clearance.caliper.outerRadius.value;
    const calFromL = wheel.clearance.caliper.inboardFaceFromLeftLocknut.value;
    if (isNum(calIn) && isNum(calOut) && isNum(calFromL)) {
      const zIn = -(oldReal / 2 - calFromL);
      const a1 = degToRad(210), a2 = degToRad(240);
      addPoly([
        { x: calIn * Math.sin(a1), y: calIn * Math.cos(a1), z: zIn }, { x: calOut * Math.sin(a1), y: calOut * Math.cos(a1), z: zIn },
        { x: calOut * Math.sin(a2), y: calOut * Math.cos(a2), z: zIn }, { x: calIn * Math.sin(a2), y: calIn * Math.cos(a2), z: zIn }
      ], 'rgba(234,88,12,0.45)', '#fb923c', 1.4);
    }
  }

  // Cassette
  if (layers.cassette && wheel.key === 'rear' && isNum(oldReal)) {
    const cogDia = wheel.clearance.cassette.largestCogDiameter.value;
    const cogFromR = wheel.clearance.cassette.inboardFaceFromRightLocknut.value;
    if (isNum(cogDia) && isNum(cogFromR)) {
      const zCog = oldReal / 2 - cogFromR;
      const rCog = cogDia / 2;
      for (let i = 0; i < 28; i++) {
        const a1 = (i / 28) * 2 * Math.PI, a2 = ((i + 1) / 28) * 2 * Math.PI;
        addPoly([
          { x: rCog * Math.sin(a1), y: rCog * Math.cos(a1), z: zCog }, { x: 24 * Math.sin(a1), y: 24 * Math.cos(a1), z: oldReal / 2 - 4 },
          { x: 24 * Math.sin(a2), y: 24 * Math.cos(a2), z: oldReal / 2 - 4 }, { x: rCog * Math.sin(a2), y: rCog * Math.cos(a2), z: zCog }
        ], 'rgba(20,184,166,0.22)', 'rgba(45,212,191,0.65)', 0.8);
      }
    }
  }

  // Cones
  const seamAng = wheel.seam.angleDeg.value ?? 180;
  for (const sideKey of ['left', 'right'] as const) {
    if ((sideKey === 'left' && !layers.leftCone) || (sideKey === 'right' && !layers.rightCone)) continue;
    const cone = ev.cones[sideKey];
    const sInfo = d.sides[sideKey];
    if (!cone.valid || !isNum(sInfo.zR) || !isNum(sInfo.zr)) continue;
    const sgn = sideKey === 'left' ? -1 : 1;
    const zR = sgn * sInfo.zR;
    const zr = sgn * sInfo.zr;
    const fill = sideKey === 'left' ? 'rgba(59,130,246,0.20)' : 'rgba(239,68,68,0.20)';
    const stroke = sideKey === 'left' ? 'rgba(96,165,250,0.45)' : 'rgba(248,113,113,0.45)';
    for (let i = 0; i < 36; i++) {
      const a1 = (i / 36) * 2 * Math.PI, a2 = ((i + 1) / 36) * 2 * Math.PI;
      addPoly([
        { x: cone.r * Math.sin(a1), y: cone.r * Math.cos(a1), z: zr }, { x: cone.R * Math.sin(a1), y: cone.R * Math.cos(a1), z: zR },
        { x: cone.R * Math.sin(a2), y: cone.R * Math.cos(a2), z: zR }, { x: cone.r * Math.sin(a2), y: cone.r * Math.cos(a2), z: zr }
      ], fill, stroke, 0.7);
    }
    const sr = degToRad(seamAng);
    addLine({ x: cone.r * Math.sin(sr), y: cone.r * Math.cos(sr), z: zr }, { x: cone.R * Math.sin(sr), y: cone.R * Math.cos(sr), z: zR }, '#c084fc', 2.4);
  }

  // Chicago screws
  const sol = ev.chicagoScrews.activeSolution;
  if (layers.screws && ev.chicagoScrews.enabled && sol && sol.feasible && isNum(sol.zLeft) && isNum(sol.zRight)) {
    for (const sc of ev.chicagoScrews.screws) {
      const a = degToRad(sc.wheelAngleDeg);
      const x = sc.x * Math.sin(a), y = sc.x * Math.cos(a);
      addLine({ x, y, z: -sol.zLeft - 2 }, { x, y, z: sol.zRight + 2 }, sc.issues.length > 0 ? '#ef4444' : '#34d399', 2.8);
    }
  }

  // Valve
  const va = wheel.clearance.valve.angleDeg.value;
  const vr = wheel.clearance.valve.holeCenterRadius.value;
  if (layers.valve && isNum(va) && isNum(vr)) {
    const a = degToRad(va);
    const rIn = isNum(wheel.rim.innerRimDiameter.value) ? wheel.rim.innerRimDiameter.value / 2 : vr + 20;
    addLine({ x: vr * Math.sin(a), y: vr * Math.cos(a), z: 0 }, { x: rIn * Math.sin(a), y: rIn * Math.cos(a), z: 0 }, '#facc15', 3.2);
  }

  drawables.sort((a, b) => a.depth - b.depth);
  for (const item of drawables) item.draw(ctx);

  // HUD
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 12px system-ui';
  ctx.fillText(`3D Wheel Model (${wheel.key === 'front' ? 'Front' : 'Rear'}) — Drag to orbit, wheel/buttons to zoom`, 12, 20);
  ctx.font = '11px ui-monospace, monospace';
  if (exactSpokes) {
    ctx.fillStyle = '#86efac';
    const minL = ev.spokeClearances?.summary.left ? `${fmt(ev.spokeClearances.summary.left.minClearance, 2)} mm` : '—';
    const minR = ev.spokeClearances?.summary.right ? `${fmt(ev.spokeClearances.summary.right.minClearance, 2)} mm` : '—';
    ctx.fillText(`EXACT 3D: ${ev.spokeModel.spokes.length} spokes | α L/R: ${fmt(ev.spokeModel.summary!.left.alphaDeg, 1)}°/${fmt(ev.spokeModel.summary!.right.alphaDeg, 1)}° | Min clr L: ${minL} R: ${minR}`, 12, h - 12);
  } else if (spPreview.active) {
    ctx.fillStyle = '#fcd34d';
    ctx.fillText(`LIVE PREVIEW (${spPreview.count} spokes, α L/R: ${fmt(spPreview.alphaLeft, 1)}°/${fmt(spPreview.alphaRight, 1)}°) — missing: ${spPreview.previewOnlyFields.join(', ')}`, 12, h - 12);
  } else {
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('Enter Total Spoke Count (e.g. 24, 28, 32, 36) to preview spokes live in 3D', 12, h - 12);
  }

  if (!ev.cones.left.valid && !ev.cones.right.valid && !exactSpokes && !spPreview.active) {
    ctx.fillStyle = 'rgba(15,23,42,0.78)';
    ctx.fillRect(w / 2 - 195, h / 2 - 30, 390, 60);
    ctx.strokeStyle = '#475569';
    ctx.strokeRect(w / 2 - 195, h / 2 - 30, 390, 60);
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.font = '600 13px system-ui';
    ctx.fillText('Type a Spoke Count to watch the 3D wheel build live', w / 2, h / 2 - 3);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '11px system-ui';
    ctx.fillText('Add PCD, ERD, CTF & crosses for exact clearances', w / 2, h / 2 + 16);
    ctx.textAlign = 'left';
  }
}

export function attach3DCanvasEvents(
  canvas: HTMLCanvasElement | null,
  cam: Camera3DState,
  onRedraw: () => void
): void {
  if (!canvas || bound3dCanvas === canvas) return;
  bound3dCanvas = canvas;
  let dragging = false;
  let lastX = 0;
  let lastY = 0;

  canvas.addEventListener('pointerdown', e => {
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', e => {
    if (!dragging) return;
    cam.yaw += (e.clientX - lastX) * 0.008;
    cam.pitch = Math.max(-1.45, Math.min(1.45, cam.pitch + (e.clientY - lastY) * 0.008));
    lastX = e.clientX;
    lastY = e.clientY;
    onRedraw();
  });
  const end = () => { dragging = false; };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('wheel', e => {
    e.preventDefault();
    cam.zoom = Math.max(0.45, Math.min(3.5, cam.zoom * (e.deltaY > 0 ? 0.92 : 1.08)));
    onRedraw();
  }, { passive: false });
}
