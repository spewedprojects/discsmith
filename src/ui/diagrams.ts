import { PUBLISHED_REFERENCES } from '../math';
import {
  degToRad,
  fmt,
  isNum,
  type SideKey,
  type WheelConfig,
  type WheelEvaluation
} from '../types';
import { esc } from './components';

export function renderSideViewSVG(wheel: WheelConfig, ev: WheelEvaluation): string {
  const W = 680;
  const H = 410;
  const cx = 340;
  const cy = 340;

  const oldVal = wheel.hub.old.value;
  const innerDia = wheel.rim.innerRimDiameter.value;
  const rimWidth = wheel.rim.rimWidthAtContact.value;
  if (!isNum(oldVal) || !isNum(innerDia) || !isNum(rimWidth)) {
    return `
      <svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Cone height derivation schematic">
        <rect width="${W}" height="${H}" fill="#fff"/>
        <text x="16" y="24" font-family="system-ui" font-size="13" font-weight="700" fill="#0f172a">Side Cross-Section &amp; Cone Height (h) Derivation — Schematic</text>
        <text x="16" y="42" font-family="system-ui" font-size="11" fill="#64748b">Enter Hub OLD, CTF/LTF, Rim Inner Dia, Rim Width &amp; Overlap to switch to live scaled geometry.</text>
        <line x1="${cx}" y1="54" x2="${cx}" y2="375" stroke="#94a3b8" stroke-width="1.2" stroke-dasharray="6,4"/>
        <text x="${cx + 6}" y="66" font-family="monospace" font-size="11" fill="#64748b">Wheel Centreline (z = 0)</text>
        <rect x="${cx - 165}" y="${cy - 8}" width="330" height="16" rx="3" fill="#e2e8f0" stroke="#475569" stroke-width="1.2"/>
        <line x1="${cx - 165}" y1="${cy - 22}" x2="${cx - 165}" y2="${cy + 26}" stroke="#0f172a" stroke-width="2"/>
        <line x1="${cx + 165}" y1="${cy - 22}" x2="${cx + 165}" y2="${cy + 26}" stroke="#0f172a" stroke-width="2"/>
        <line x1="${cx - 165}" y1="382" x2="${cx + 165}" y2="382" stroke="#0f172a" stroke-width="1.3"/>
        <text x="${cx}" y="397" text-anchor="middle" font-family="monospace" font-size="11" font-weight="700" fill="#0f172a">Hub OLD (Over-Locknut Dimension)</text>
        <rect x="${cx - 95}" y="${cy - 54}" width="10" height="54" fill="#bfdbfe" stroke="#1d4ed8" stroke-width="1.4"/>
        <rect x="${cx + 46}" y="${cy - 54}" width="10" height="54" fill="#fecaca" stroke="#dc2626" stroke-width="1.4"/>
        <text x="${cx - 90}" y="${cy - 60}" text-anchor="middle" font-family="monospace" font-size="10.5" fill="#1d4ed8">Left Flange (NDS)</text>
        <text x="${cx + 51}" y="${cy - 60}" text-anchor="middle" font-family="monospace" font-size="10.5" fill="#dc2626">Right Flange (DS)</text>
        <line x1="${cx - 90}" y1="${cy + 16}" x2="${cx}" y2="${cy + 16}" stroke="#1d4ed8" stroke-width="1.4"/>
        <text x="${cx - 45}" y="${cy + 30}" text-anchor="middle" font-family="monospace" font-size="10.5" fill="#1d4ed8">CTF_L</text>
        <line x1="${cx - 165}" y1="${cy + 16}" x2="${cx - 90}" y2="${cy + 16}" stroke="#475569" stroke-width="1.2" stroke-dasharray="3,2"/>
        <text x="${cx - 128}" y="${cy + 30}" text-anchor="middle" font-family="monospace" font-size="10" fill="#475569">LTF_L</text>
        <line x1="${cx}" y1="${cy + 16}" x2="${cx + 51}" y2="${cy + 16}" stroke="#dc2626" stroke-width="1.4"/>
        <text x="${cx + 26}" y="${cy + 30}" text-anchor="middle" font-family="monospace" font-size="10.5" fill="#dc2626">CTF_R</text>
        <line x1="${cx + 51}" y1="${cy + 16}" x2="${cx + 165}" y2="${cy + 16}" stroke="#475569" stroke-width="1.2" stroke-dasharray="3,2"/>
        <text x="${cx + 108}" y="${cy + 30}" text-anchor="middle" font-family="monospace" font-size="10" fill="#475569">LTF_R</text>
        <path d="M ${cx - 32} 78 L ${cx + 32} 78 L ${cx + 26} 135 Q ${cx} 145 ${cx - 26} 135 Z" fill="#f1f5f9" stroke="#334155" stroke-width="1.8"/>
        <line x1="${cx - 28}" y1="115" x2="${cx + 28}" y2="115" stroke="#0f766e" stroke-width="1.4"/>
        <text x="${cx + 42}" y="118" font-family="monospace" font-size="10.5" fill="#0f766e">Rim Width W_rim (at R)</text>
        <text x="${cx - 42}" y="94" text-anchor="end" font-family="monospace" font-size="10.5" fill="#334155">Rim Depth &amp; Overlap → R</text>
        <line x1="${cx - 90}" y1="${cy - 48}" x2="${cx}" y2="132" stroke="#94a3b8" stroke-width="1.5" stroke-dasharray="4,3"/>
        <line x1="${cx + 51}" y1="${cy - 48}" x2="${cx}" y2="132" stroke="#94a3b8" stroke-width="1.5" stroke-dasharray="4,3"/>
        <line x1="${cx - 102}" y1="${cy - 78}" x2="${cx - 28}" y2="115" stroke="#2563eb" stroke-width="3"/>
        <line x1="${cx + 62}" y1="${cy - 92}" x2="${cx + 28}" y2="115" stroke="#dc2626" stroke-width="3"/>
        <line x1="${cx - 102}" y1="154" x2="${cx - 102}" y2="${cy - 78}" stroke="#93c5fd" stroke-width="1" stroke-dasharray="3,2"/>
        <line x1="${cx - 102}" y1="154" x2="${cx - 28}" y2="154" stroke="#2563eb" stroke-width="1.8"/>
        <text x="${cx - 108}" y="158" text-anchor="end" font-family="monospace" font-size="11" font-weight="700" fill="#1d4ed8">h_L = |z_r,L - z_R,L|</text>
        <line x1="${cx + 62}" y1="154" x2="${cx + 62}" y2="${cy - 92}" stroke="#fca5a5" stroke-width="1" stroke-dasharray="3,2"/>
        <line x1="${cx + 28}" y1="154" x2="${cx + 62}" y2="154" stroke="#dc2626" stroke-width="1.8"/>
        <text x="${cx + 70}" y="158" font-family="monospace" font-size="11" font-weight="700" fill="#dc2626">h_R = |z_r,R - z_R,R|</text>
        <line x1="65" y1="${cy}" x2="65" y2="115" stroke="#334155" stroke-width="1.2"/>
        <text x="58" y="228" text-anchor="end" font-family="monospace" font-size="11" font-weight="700" fill="#334155">R</text>
        <line x1="108" y1="${cy}" x2="108" y2="${cy - 78}" stroke="#1d4ed8" stroke-width="1.2"/>
        <text x="102" y="${cy - 36}" text-anchor="end" font-family="monospace" font-size="11" font-weight="700" fill="#1d4ed8">r_L</text>
      </svg>`;
  }

  const innerRimR = innerDia / 2;
  const rimDepth = wheel.rim.rimDepth.value ?? 35;
  const outerRimR = innerRimR + rimDepth;
  const maxR = Math.max(outerRimR, ev.derived.derivedR ?? innerRimR) + 12;
  const topPad = 48;
  const botPad = 56;
  const scaleR = (H - topPad - botPad) / maxR;
  const maxZ = Math.max(oldVal / 2 + 12, 75);
  const scaleZ = (W / 2 - 54) / maxZ;
  const sx = (z: number) => cx + z * scaleZ;
  const sy = (r: number) => (H - botPad) - r * scaleR;

  const p: string[] = [];
  p.push(`<line x1="${cx}" y1="${topPad - 12}" x2="${cx}" y2="${H - botPad + 22}" stroke="#94a3b8" stroke-width="1" stroke-dasharray="5,4"/>`);
  p.push(`<line x1="26" y1="${sy(0)}" x2="${W - 26}" y2="${sy(0)}" stroke="#cbd5e1" stroke-width="1"/>`);

  const xLockL = sx(-oldVal / 2);
  const xLockR = sx(oldVal / 2);
  p.push(`<rect x="${xLockL}" y="${sy(6)}" width="${xLockR - xLockL}" height="${Math.max(8, 12 * scaleR)}" fill="#e2e8f0" stroke="#475569" stroke-width="1.1"/>`);
  p.push(`<line x1="${xLockL}" y1="${sy(0) + 18}" x2="${xLockL}" y2="${sy(20)}" stroke="#0f172a" stroke-width="2"/>`);
  p.push(`<line x1="${xLockR}" y1="${sy(0) + 18}" x2="${xLockR}" y2="${sy(20)}" stroke="#0f172a" stroke-width="2"/>`);
  p.push(`<line x1="${xLockL}" y1="${H - 22}" x2="${xLockR}" y2="${H - 22}" stroke="#0f172a" stroke-width="1.2"/>`);
  p.push(`<text x="${cx}" y="${H - 8}" text-anchor="middle" font-family="monospace" font-size="11" font-weight="700" fill="#0f172a">OLD = ${fmt(oldVal, 1)} mm (Axial scale ${fmt(scaleZ / scaleR, 1)}× radial for clarity)</text>`);

  const d = ev.derived;
  const pcdL = (wheel.hub.pcdLeft.value ?? 56) / 2;
  const pcdR = (wheel.hub.pcdRight.value ?? 56) / 2;
  if (isNum(d.ctfLeft)) {
    p.push(`<line x1="${sx(-d.ctfLeft)}" y1="${sy(0)}" x2="${sx(-d.ctfLeft)}" y2="${sy(pcdL)}" stroke="#1d4ed8" stroke-width="5"/>`);
    p.push(`<text x="${sx(-d.ctfLeft)}" y="${sy(0) + 16}" text-anchor="middle" font-family="monospace" font-size="9.5" fill="#1d4ed8">CTF_L ${fmt(d.ctfLeft, 1)}</text>`);
  }
  if (isNum(d.ctfRight)) {
    p.push(`<line x1="${sx(d.ctfRight)}" y1="${sy(0)}" x2="${sx(d.ctfRight)}" y2="${sy(pcdR)}" stroke="#dc2626" stroke-width="5"/>`);
    p.push(`<text x="${sx(d.ctfRight)}" y="${sy(0) + 16}" text-anchor="middle" font-family="monospace" font-size="9.5" fill="#dc2626">CTF_R ${fmt(d.ctfRight, 1)}</text>`);
  }

  const rimLat = wheel.rim.rimLateralOffset.value ?? 0;
  const rimHalfW = rimWidth / 2;
  const xRimL = sx(rimLat - rimHalfW);
  const xRimR = sx(rimLat + rimHalfW);
  p.push(`<rect x="${xRimL}" y="${sy(outerRimR)}" width="${xRimR - xRimL}" height="${sy(innerRimR) - sy(outerRimR)}" rx="3" fill="#f1f5f9" stroke="#334155" stroke-width="1.6"/>`);
  p.push(`<text x="${xRimR + 6}" y="${sy((outerRimR + innerRimR) / 2) + 3}" font-family="monospace" font-size="10" fill="#334155">Rim W=${fmt(rimWidth, 1)} D=${fmt(rimDepth, 1)}</text>`);

  if (ev.spokeModel.valid) {
    const zNip = wheel.rim.spokeBedOffset.value ?? 0;
    const erdR = (wheel.rim.erd.value ?? innerDia + 6) / 2;
    for (const sp of ev.spokeModel.spokes) {
      const pts: string[] = [];
      for (let k = 0; k <= 16; k++) {
        const u = k / 16;
        const x3 = sp.A.x + u * (sp.B.x - sp.A.x);
        const y3 = sp.A.y + u * (sp.B.y - sp.A.y);
        const z3 = sp.A.z + u * (sp.B.z - sp.A.z);
        pts.push(`${fmt(sx(z3), 1)},${fmt(sy(Math.hypot(x3, y3)), 1)}`);
      }
      const rec = ev.spokeClearances?.perSpoke.find(x => x.spokeId === sp.id);
      const col = rec?.collides ? '#dc2626' : '#94a3b8';
      p.push(`<polyline points="${pts.join(' ')}" fill="none" stroke="${col}" stroke-width="${rec?.collides ? 1.8 : 0.8}" opacity="${rec?.collides ? 0.95 : 0.45}"/>`);
    }
    p.push(`<circle cx="${sx(zNip)}" cy="${sy(erdR)}" r="2.8" fill="#0f766e"/>`);
  }

  if (wheel.brakeType === 'disc') {
    const rotDia = wheel.clearance.rotor.diameter.value;
    const rotFromL = wheel.clearance.rotor.innerFaceFromLeftLocknut.value;
    if (isNum(rotDia) && isNum(rotFromL)) {
      const zRot = -(oldVal / 2 - rotFromL);
      p.push(`<line x1="${sx(zRot)}" y1="${sy(20)}" x2="${sx(zRot)}" y2="${sy(rotDia / 2)}" stroke="#d97706" stroke-width="3.2"/>`);
      p.push(`<text x="${sx(zRot) - 6}" y="${sy(rotDia / 2) - 4}" text-anchor="end" font-family="monospace" font-size="9.5" font-weight="700" fill="#b45309">Rotor Ø${fmt(rotDia, 0)}</text>`);
    }
    const calIn = wheel.clearance.caliper.innerRadius.value;
    const calOut = wheel.clearance.caliper.outerRadius.value;
    const calFromL = wheel.clearance.caliper.inboardFaceFromLeftLocknut.value;
    if (isNum(calIn) && isNum(calOut) && isNum(calFromL)) {
      const zCal = -(oldVal / 2 - calFromL);
      const x0 = Math.min(xLockL, sx(zCal));
      const x1 = Math.max(xLockL, sx(zCal));
      p.push(`<rect x="${x0}" y="${sy(calOut)}" width="${Math.max(6, x1 - x0)}" height="${Math.max(4, sy(calIn) - sy(calOut))}" fill="rgba(245,158,11,0.22)" stroke="#d97706" stroke-width="1.3" stroke-dasharray="3,2"/>`);
      p.push(`<text x="${x0 - 4}" y="${sy((calIn + calOut) / 2)}" text-anchor="end" font-family="monospace" font-size="9.5" fill="#b45309">Caliper</text>`);
    }
  }

  if (wheel.key === 'rear') {
    const cogDia = wheel.clearance.cassette.largestCogDiameter.value;
    const cogFromR = wheel.clearance.cassette.inboardFaceFromRightLocknut.value;
    if (isNum(cogDia) && isNum(cogFromR)) {
      const zCog = oldVal / 2 - cogFromR;
      const cogR = cogDia / 2;
      p.push(`<polygon points="${sx(zCog)},${sy(cogR)} ${xLockR},${sy(24)} ${xLockR},${sy(14)} ${sx(zCog)},${sy(14)}" fill="rgba(15,118,110,0.16)" stroke="#0f766e" stroke-width="1.5"/>`);
      p.push(`<text x="${sx(zCog) + 4}" y="${sy(cogR) - 5}" font-family="monospace" font-size="9.5" font-weight="700" fill="#0f766e">Cassette Ø${fmt(cogDia, 0)}</text>`);
    }
  }

  for (const sideKey of ['left', 'right'] as SideKey[]) {
    const cone = ev.cones[sideKey];
    const sInfo = d.sides[sideKey];
    if (!cone.valid || !isNum(sInfo.zR) || !isNum(sInfo.zr)) continue;
    const sign = sideKey === 'left' ? -1 : 1;
    const col = sideKey === 'left' ? '#2563eb' : '#dc2626';
    const xR = sx(sign * sInfo.zR), yR = sy(cone.R);
    const xr = sx(sign * sInfo.zr), yr = sy(cone.r);
    p.push(`<line x1="${xr}" y1="${yr}" x2="${xR}" y2="${yR}" stroke="${col}" stroke-width="3.4" stroke-linecap="round"/>`);
    p.push(`<circle cx="${xr}" cy="${yr}" r="3.5" fill="${col}"/>`);
    p.push(`<circle cx="${xR}" cy="${yR}" r="3.5" fill="${col}"/>`);
    const labelX = sideKey === 'left' ? Math.min(xr, xR) - 8 : Math.max(xr, xR) + 8;
    const anchor = sideKey === 'left' ? 'end' : 'start';
    p.push(`<text x="${labelX}" y="${(yr + yR) / 2}" text-anchor="${anchor}" font-family="monospace" font-size="10.5" font-weight="700" fill="${col}">${sideKey === 'left' ? 'L' : 'R'}: h=${fmt(cone.h, 2)} mm</text>`);
    p.push(`<text x="${labelX}" y="${(yr + yR) / 2 + 13}" text-anchor="${anchor}" font-family="monospace" font-size="9.5" fill="${col}">R=${fmt(cone.R, 1)} r=${fmt(cone.r, 1)}</text>`);
  }

  const sol = ev.chicagoScrews.activeSolution;
  if (ev.chicagoScrews.enabled && sol && sol.feasible && isNum(sol.x) && isNum(sol.zLeft) && isNum(sol.zRight)) {
    const ySc = sy(sol.x);
    p.push(`<line x1="${sx(-sol.zLeft)}" y1="${ySc}" x2="${sx(sol.zRight)}" y2="${ySc}" stroke="#7c3aed" stroke-width="2.4"/>`);
    p.push(`<circle cx="${sx(-sol.zLeft)}" cy="${ySc}" r="3.5" fill="#7c3aed"/>`);
    p.push(`<circle cx="${sx(sol.zRight)}" cy="${ySc}" r="3.5" fill="#7c3aed"/>`);
    p.push(`<text x="${sx(sol.zRight) + 8}" y="${ySc + 3}" font-family="monospace" font-size="9.5" font-weight="700" fill="#6d28d9">Screw x=${fmt(sol.x, 1)} (grip ${fmt(sol.grip, 1)})</text>`);
  }

  return `
    <svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Live side cross-section">
      <rect width="${W}" height="${H}" fill="#fff"/>
      <text x="14" y="21" font-family="system-ui" font-size="13" font-weight="700" fill="#0f172a">Live Side Cross-Section (${wheel.key === 'front' ? 'Front' : 'Rear'} Wheel)</text>
      <text x="${W - 14}" y="21" text-anchor="end" font-family="monospace" font-size="10.5" fill="#475569">Blue = Left (NDS) | Red = Right (DS)</text>
      ${p.join('\n')}
    </svg>`;
}

export function renderFlatPatternSVG(wheel: WheelConfig, ev: WheelEvaluation, sideKey: SideKey): string {
  const cone = ev.cones[sideKey];
  const sideLabel = `${wheel.key === 'front' ? 'Front' : 'Rear'} ${sideKey === 'left' ? 'Left (NDS)' : 'Right (DS)'}`;
  if (!cone.valid) {
    return `<div class="callout info">Enter valid outer radius <b>R</b>, centre hole <b>r</b>, and cone height <b>h</b> for <b>${esc(sideLabel)}</b> to preview the 1:1 flat pattern.</div>`;
  }

  const W = 540;
  const H = 510;
  const cx = W / 2;
  const cy = 220;
  const sc = 175 / cone.P;
  const sRad = degToRad(cone.wedgeDeg / 2);
  const eRad = degToRad(360 - cone.wedgeDeg / 2);
  const Ppx = cone.P * sc;
  const ppx = cone.p * sc;
  const pt = (rPx: number, aRad: number) => `${fmt(cx + rPx * Math.cos(aRad), 2)} ${fmt(cy + rPx * Math.sin(aRad), 2)}`;
  const largeArc = cone.keepDeg > 180 ? 1 : 0;

  let discPath: string;
  if (cone.wedgeDeg < 1e-4) {
    discPath = `<circle cx="${cx}" cy="${cy}" r="${fmt(Ppx, 2)}" fill="${sideKey === 'left' ? '#eff6ff' : '#fef2f2'}" stroke="${sideKey === 'left' ? '#1d4ed8' : '#dc2626'}" stroke-width="2"/>
                <circle cx="${cx}" cy="${cy}" r="${fmt(ppx, 2)}" fill="#fff" stroke="#0f172a" stroke-width="1.6"/>`;
  } else {
    const dStr = `M ${pt(Ppx, sRad)} A ${fmt(Ppx, 2)} ${fmt(Ppx, 2)} 0 ${largeArc} 1 ${pt(Ppx, eRad)} L ${pt(ppx, eRad)} A ${fmt(ppx, 2)} ${fmt(ppx, 2)} 0 ${largeArc} 0 ${pt(ppx, sRad)} Z`;
    const wedgePath = `M ${cx} ${cy} L ${pt(Ppx, eRad)} A ${fmt(Ppx, 2)} ${fmt(Ppx, 2)} 0 0 1 ${pt(Ppx, sRad)} Z`;
    discPath = `<path d="${wedgePath}" fill="rgba(245,158,11,0.16)" stroke="#d97706" stroke-width="1" stroke-dasharray="4,3"/>
                <path d="${dStr}" fill="${sideKey === 'left' ? 'rgba(37,99,235,0.09)' : 'rgba(220,38,38,0.09)'}" stroke="${sideKey === 'left' ? '#1d4ed8' : '#dc2626'}" stroke-width="2"/>`;
  }

  const holes: string[] = [];
  const seam = ev.seams[sideKey];
  if (seam.valid) {
    for (const h of [...seam.edgeAHoles, ...seam.edgeBHoles]) {
      holes.push(`<circle cx="${fmt(cx + h.x * sc, 2)}" cy="${fmt(cy + h.y * sc, 2)}" r="${Math.max(2.3, (h.diameter / 2) * sc)}" fill="#fff" stroke="#9333ea" stroke-width="1.3"/>`);
    }
  }
  if (ev.chicagoScrews.enabled) {
    for (const s of ev.chicagoScrews.screws) {
      const f = sideKey === 'left' ? s.leftFlat : s.rightFlat;
      holes.push(`<circle cx="${fmt(cx + f.x * sc, 2)}" cy="${fmt(cy + f.y * sc, 2)}" r="${Math.max(2.8, (s.drillDiameter / 2) * sc)}" fill="#fff" stroke="#059669" stroke-width="1.6"/>`);
    }
  }
  for (const h of ev.valveAndAttachment.attachmentHoles[sideKey]) {
    holes.push(`<circle cx="${fmt(cx + h.x * sc, 2)}" cy="${fmt(cy + h.y * sc, 2)}" r="${Math.max(1.8, (h.diameter / 2) * sc)}" fill="#0f766e"/>`);
  }
  const vh = ev.valveAndAttachment.valveHoles[sideKey];
  if (vh) {
    const vx = cx + vh.x * sc;
    const vy = cy + vh.y * sc;
    if (vh.isCutout) {
      holes.push(`<circle cx="${fmt(vx, 2)}" cy="${fmt(vy, 2)}" r="${Math.max(4, (vh.diameter / 2) * sc)}" fill="#fffbeb" stroke="#b45309" stroke-width="1.8"/>`);
      holes.push(`<text x="${fmt(vx, 2)}" y="${fmt(vy - Math.max(6, (vh.diameter / 2) * sc + 3), 2)}" text-anchor="middle" font-family="monospace" font-size="9" font-weight="700" fill="#b45309">VALVE</text>`);
    } else {
      holes.push(`<line x1="${fmt(vx - 5, 2)}" y1="${fmt(vy, 2)}" x2="${fmt(vx + 5, 2)}" y2="${fmt(vy, 2)}" stroke="#b45309" stroke-width="1.4"/>`);
      holes.push(`<line x1="${fmt(vx, 2)}" y1="${fmt(vy - 5, 2)}" x2="${fmt(vx, 2)}" y2="${fmt(vy + 5, 2)}" stroke="#b45309" stroke-width="1.4"/>`);
      holes.push(`<text x="${fmt(vx, 2)}" y="${fmt(vy - 7, 2)}" text-anchor="middle" font-family="monospace" font-size="8.5" fill="#b45309">VALVE MARK</text>`);
    }
  }

  let stripSVG = '';
  if (seam.valid && seam.strip) {
    const st = seam.strip;
    const stY = 448;
    const stSc = Math.min(360 / Math.max(1, st.length), 36 / Math.max(1, st.width));
    const drawL = st.length * stSc;
    const drawW = st.width * stSc;
    const sx0 = cx - drawL / 2;
    stripSVG += `<text x="${cx}" y="${stY - drawW / 2 - 8}" text-anchor="middle" font-family="monospace" font-size="10" font-weight="700" fill="#6b21a8">Butt-Seam Backing Strip (${st.type}): ${fmt(st.length, 1)} × ${fmt(st.width, 1)} mm (${st.holes.length} paired holes)</text>`;
    stripSVG += `<rect x="${fmt(sx0, 1)}" y="${fmt(stY - drawW / 2, 1)}" width="${fmt(drawL, 1)}" height="${fmt(drawW, 1)}" rx="2" fill="rgba(147,51,234,0.08)" stroke="#9333ea" stroke-width="1.5"/>`;
    stripSVG += `<line x1="${fmt(sx0, 1)}" y1="${stY}" x2="${fmt(sx0 + drawL, 1)}" y2="${stY}" stroke="#9333ea" stroke-width="0.9" stroke-dasharray="4,3"/>`;
    const edgeOff = wheel.seam.holeEdgeOffset.value ?? 6;
    for (const h of st.holes) {
      const hx = sx0 + (st.type === 'conformal' && isNum(h.flatRadius) ? h.flatRadius - st.pStrip : h.x) * stSc;
      const hy = stY + (h.side === 'A' ? 1 : -1) * edgeOff * stSc;
      stripSVG += `<circle cx="${fmt(hx, 1)}" cy="${fmt(hy, 1)}" r="2.2" fill="#fff" stroke="#9333ea" stroke-width="1.2"/>`;
    }
  }

  return `
    <svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Flat pattern ${esc(sideLabel)}">
      <rect width="${W}" height="${H}" fill="#fff"/>
      <text x="14" y="22" font-family="system-ui" font-size="13" font-weight="700" fill="#0f172a">Flat Pattern — ${esc(sideLabel)} (OUTSIDE FACE UP)</text>
      <text x="14" y="38" font-family="monospace" font-size="10.5" fill="#475569">P=${fmt(cone.P, 2)} mm | p=${fmt(cone.p, 2)} mm | L=${fmt(cone.L, 2)} mm | Wedge=${fmt(cone.wedgeDeg, 2)}° | Gap=${fmt(cone.outerChordGap, 2)} mm chord (${fmt(cone.outerArcGap, 2)} mm arc)</text>
      ${discPath}
      ${holes.join('\n')}
      <line x1="${cx - 6}" y1="${cy}" x2="${cx + 6}" y2="${cy}" stroke="#64748b" stroke-width="1"/>
      <line x1="${cx}" y1="${cy - 6}" x2="${cx}" y2="${cy + 6}" stroke="#64748b" stroke-width="1"/>
      <line x1="${cx}" y1="${cy}" x2="${fmt(cx - Ppx * 0.707, 1)}" y2="${fmt(cy - Ppx * 0.707, 1)}" stroke="#0f172a" stroke-width="1.1" stroke-dasharray="3,2"/>
      <text x="${fmt(cx - Ppx * 0.42, 1)}" y="${fmt(cy - Ppx * 0.45, 1)}" font-family="monospace" font-size="10" font-weight="700" fill="#0f172a">P=${fmt(cone.P, 1)}</text>
      <line x1="${cx}" y1="${cy}" x2="${cx}" y2="${fmt(cy + ppx, 1)}" stroke="#334155" stroke-width="1.1"/>
      <text x="${cx + 5}" y="${fmt(cy + ppx * 0.55, 1)}" font-family="monospace" font-size="9.5" fill="#334155">p=${fmt(cone.p, 1)}</text>
      ${cone.wedgeDeg > 0.05
        ? `<line x1="${fmt(cx + Ppx * Math.cos(sRad), 1)}" y1="${fmt(cy + Ppx * Math.sin(sRad), 1)}" x2="${fmt(cx + Ppx * Math.cos(eRad), 1)}" y2="${fmt(cy + Ppx * Math.sin(eRad), 1)}" stroke="#d97706" stroke-width="1.6"/>
           <text x="${fmt(cx + Ppx + 8, 1)}" y="${cy - 4}" font-family="monospace" font-size="10" font-weight="700" fill="#b45309">Wedge ${fmt(cone.wedgeDeg, 2)}°</text>
           <text x="${fmt(cx + Ppx + 8, 1)}" y="${cy + 10}" font-family="monospace" font-size="9.5" fill="#b45309">Gap ${fmt(cone.outerChordGap, 2)} mm</text>`
        : `<text x="${fmt(cx + Ppx + 8, 1)}" y="${cy + 4}" font-family="monospace" font-size="10" fill="#64748b">Flat (0° wedge)</text>`}
      <text x="14" y="408" font-family="monospace" font-size="9.5" fill="#475569">Legend: Purple = Butt-seam holes | Green = Chicago screws | Amber = Valve | Teal = Spoke attachment</text>
      ${stripSVG}
    </svg>`;
}

export function renderMeasuringGuideHTML(): string {
  const refsHTML = PUBLISHED_REFERENCES.map(r => `
    <tr>
      <td><b>${esc(r.authors)}</b> (${esc(r.year)})</td>
      <td><a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.title)}</a></td>
      <td>${esc(r.usedFor)}</td>
    </tr>`).join('');

  return `
    <div class="callout info">
      <b>Measurement Precision Rule:</b> Measure every bike dimension directly with Vernier calipers and a rigid steel rule/straightedge. Standard Estimates are only starting points — check the <b>Formulas &amp; ±1 mm</b> tab to see how a 1 mm error shifts cone height and Chicago screw radius.
    </div>
    <div class="grid-2">
      <div class="card">
        <div class="card-header"><h3>1. Hub OLD, LTF / CTF, Flange PCD &amp; Thickness</h3></div>
        <div class="svg-box">
          <svg viewBox="0 0 540 270" xmlns="http://www.w3.org/2000/svg">
            <rect width="540" height="270" fill="#fff"/>
            <line x1="270" y1="20" x2="270" y2="235" stroke="#94a3b8" stroke-dasharray="5,4"/>
            <text x="275" y="32" font-family="monospace" font-size="10" fill="#64748b">Hub Centre (OLD/2)</text>
            <text x="16" y="32" font-family="monospace" font-size="10" font-weight="700" fill="#1d4ed8">CTF = OLD/2 − LTF</text>
            <rect x="75" y="122" width="390" height="26" rx="3" fill="#e2e8f0" stroke="#334155" stroke-width="1.5"/>
            <rect x="155" y="65" width="12" height="140" rx="2" fill="#bfdbfe" stroke="#1d4ed8" stroke-width="1.6"/>
            <rect x="335" y="65" width="12" height="140" rx="2" fill="#fecaca" stroke="#dc2626" stroke-width="1.6"/>
            <circle cx="161" cy="76" r="3" fill="#1d4ed8"/><circle cx="161" cy="194" r="3" fill="#1d4ed8"/>
            <circle cx="341" cy="76" r="3" fill="#dc2626"/><circle cx="341" cy="194" r="3" fill="#dc2626"/>
            <line x1="126" y1="76" x2="126" y2="194" stroke="#1d4ed8" stroke-width="1.4"/>
            <line x1="122" y1="76" x2="161" y2="76" stroke="#93c5fd" stroke-dasharray="2,2"/>
            <line x1="122" y1="194" x2="161" y2="194" stroke="#93c5fd" stroke-dasharray="2,2"/>
            <text x="120" y="139" text-anchor="end" font-family="monospace" font-size="10.5" font-weight="700" fill="#1d4ed8">PCD_L</text>
            <line x1="75" y1="248" x2="465" y2="248" stroke="#0f172a" stroke-width="1.6"/>
            <line x1="75" y1="148" x2="75" y2="254" stroke="#0f172a"/>
            <line x1="465" y1="148" x2="465" y2="254" stroke="#0f172a"/>
            <text x="270" y="263" text-anchor="middle" font-family="monospace" font-size="11" font-weight="700" fill="#0f172a">OLD (Outer face of Left locknut to Right locknut)</text>
            <line x1="75" y1="224" x2="161" y2="224" stroke="#475569" stroke-width="1.3"/>
            <text x="118" y="218" text-anchor="middle" font-family="monospace" font-size="10" fill="#334155">LTF_L</text>
            <line x1="161" y1="224" x2="270" y2="224" stroke="#1d4ed8" stroke-width="1.5"/>
            <text x="215" y="218" text-anchor="middle" font-family="monospace" font-size="10" font-weight="700" fill="#1d4ed8">CTF_L</text>
            <line x1="270" y1="224" x2="341" y2="224" stroke="#dc2626" stroke-width="1.5"/>
            <text x="306" y="218" text-anchor="middle" font-family="monospace" font-size="10" font-weight="700" fill="#dc2626">CTF_R</text>
            <line x1="341" y1="224" x2="465" y2="224" stroke="#475569" stroke-width="1.3"/>
            <text x="403" y="218" text-anchor="middle" font-family="monospace" font-size="10" fill="#334155">LTF_R</text>
            <line x1="335" y1="54" x2="347" y2="54" stroke="#0f766e" stroke-width="2"/>
            <text x="355" y="57" font-family="monospace" font-size="10" fill="#0f766e">Flange thickness (typ. 3–4 mm)</text>
          </svg>
        </div>
        <p class="muted" style="margin:8px 0 0">Roger Musson method: lay a flat bar across the locknut face and measure down to the flange center to get <b>LTF_L</b> / <b>LTF_R</b>, then switch to <b>From LTF</b> mode so DiscSmith derives <code>CTF = OLD/2 − LTF</code> automatically.</p>
      </div>

      <div class="card">
        <div class="card-header"><h3>2. Rim Inner Diameter, Depth, Width, Overlap &amp; Dual Offsets</h3></div>
        <div class="svg-box">
          <svg viewBox="0 0 540 270" xmlns="http://www.w3.org/2000/svg">
            <rect width="540" height="270" fill="#fff"/>
            <line x1="140" y1="22" x2="140" y2="245" stroke="#94a3b8" stroke-dasharray="5,4"/>
            <text x="145" y="34" font-family="monospace" font-size="9.5" fill="#64748b">Rim Body Centre</text>
            <path d="M 92 48 L 188 48 L 176 175 Q 140 192 104 175 Z" fill="#f1f5f9" stroke="#334155" stroke-width="1.8"/>
            <line x1="106" y1="150" x2="62" y2="245" stroke="#2563eb" stroke-width="3"/>
            <line x1="174" y1="150" x2="210" y2="245" stroke="#dc2626" stroke-width="3"/>
            <line x1="205" y1="150" x2="205" y2="184" stroke="#0f766e" stroke-width="1.6"/>
            <line x1="174" y1="150" x2="209" y2="150" stroke="#0f766e" stroke-dasharray="2,2"/>
            <line x1="140" y1="184" x2="209" y2="184" stroke="#0f766e" stroke-dasharray="2,2"/>
            <text x="212" y="170" font-family="monospace" font-size="10" font-weight="700" fill="#0f766e">Overlap onto rim</text>
            <line x1="106" y1="142" x2="174" y2="142" stroke="#1d4ed8" stroke-width="1.6"/>
            <text x="140" y="136" text-anchor="middle" font-family="monospace" font-size="10" font-weight="700" fill="#1d4ed8">W_rim at R</text>
            <line x1="68" y1="48" x2="68" y2="184" stroke="#334155" stroke-width="1.4"/>
            <text x="62" y="118" text-anchor="end" font-family="monospace" font-size="10" font-weight="700" fill="#334155">Depth</text>
            <circle cx="126" cy="175" r="4" fill="#d97706"/>
            <text x="122" y="212" text-anchor="end" font-family="monospace" font-size="9.5" font-weight="700" fill="#b45309">Spoke-bed offset</text>
            <line x1="126" y1="179" x2="116" y2="202" stroke="#d97706"/>
            <circle cx="405" cy="136" r="88" fill="none" stroke="#334155" stroke-width="14"/>
            <circle cx="405" cy="136" r="81" fill="none" stroke="#0f766e" stroke-width="1.5" stroke-dasharray="4,3"/>
            <line x1="324" y1="136" x2="486" y2="136" stroke="#0f766e" stroke-width="1.8"/>
            <text x="405" y="128" text-anchor="middle" font-family="monospace" font-size="10" font-weight="700" fill="#0f766e">Inner Rim Dia (measured)</text>
            <text x="405" y="252" text-anchor="middle" font-family="monospace" font-size="10" fill="#334155">R = InnerRimDia / 2 + Overlap</text>
          </svg>
        </div>
        <p class="muted" style="margin:8px 0 0">Keep <b>Spoke-bed offset</b> (asymmetric nipple drilling) separate from <b>Rim lateral body offset</b> (whole-rim dish shift).</p>
      </div>

      <div class="card">
        <div class="card-header"><h3>3. Effective Rim Diameter (ERD) — Two-Spoke Method</h3></div>
        <div class="svg-box">
          <svg viewBox="0 0 540 220" xmlns="http://www.w3.org/2000/svg">
            <rect width="540" height="220" fill="#fff"/>
            <circle cx="270" cy="110" r="86" fill="none" stroke="#334155" stroke-width="12"/>
            <rect x="180" y="105" width="12" height="10" fill="#d97706"/>
            <rect x="348" y="105" width="12" height="10" fill="#d97706"/>
            <line x1="192" y1="110" x2="255" y2="110" stroke="#1d4ed8" stroke-width="2.5"/>
            <line x1="285" y1="110" x2="348" y2="110" stroke="#1d4ed8" stroke-width="2.5"/>
            <line x1="255" y1="96" x2="285" y2="96" stroke="#dc2626" stroke-width="1.6"/>
            <text x="270" y="90" text-anchor="middle" font-family="monospace" font-size="10.5" font-weight="700" fill="#dc2626">Gap G</text>
            <text x="223" y="128" text-anchor="middle" font-family="monospace" font-size="10" fill="#1d4ed8">L_spoke1</text>
            <text x="317" y="128" text-anchor="middle" font-family="monospace" font-size="10" fill="#1d4ed8">L_spoke2</text>
            <text x="270" y="210" text-anchor="middle" font-family="monospace" font-size="11" font-weight="700" fill="#0f172a">ERD = L_spoke1 + L_spoke2 + Gap G</text>
          </svg>
        </div>
        <p class="muted" style="margin:8px 0 0">Thread two known-length spokes flush to the slot of opposing nipples, seat firmly in opposite holes, and add the center gap <b>G</b>.</p>
      </div>

      <div class="card">
        <div class="card-header"><h3>4. Rotor, Caliper &amp; Rear Cassette Clearance Envelopes</h3></div>
        <div class="svg-box">
          <svg viewBox="0 0 540 220" xmlns="http://www.w3.org/2000/svg">
            <rect width="540" height="220" fill="#fff"/>
            <line x1="270" y1="18" x2="270" y2="195" stroke="#94a3b8" stroke-dasharray="4,4"/>
            <line x1="50" y1="30" x2="50" y2="195" stroke="#0f172a" stroke-width="2"/>
            <line x1="490" y1="30" x2="490" y2="195" stroke="#0f172a" stroke-width="2"/>
            <text x="50" y="209" text-anchor="middle" font-family="monospace" font-size="9.5" fill="#0f172a">Left Locknut</text>
            <text x="490" y="209" text-anchor="middle" font-family="monospace" font-size="9.5" fill="#0f172a">Right Locknut</text>
            <line x1="100" y1="55" x2="100" y2="178" stroke="#d97706" stroke-width="3.5"/>
            <rect x="65" y="45" width="58" height="44" fill="rgba(245,158,11,0.22)" stroke="#d97706" stroke-dasharray="3,2"/>
            <line x1="50" y1="168" x2="100" y2="168" stroke="#b45309" stroke-width="1.4"/>
            <text x="75" y="162" text-anchor="middle" font-family="monospace" font-size="9" fill="#b45309">Rotor</text>
            <line x1="50" y1="36" x2="123" y2="36" stroke="#b45309" stroke-width="1.4"/>
            <text x="88" y="31" text-anchor="middle" font-family="monospace" font-size="9" fill="#b45309">Caliper inboard</text>
            <line x1="158" y1="145" x2="245" y2="25" stroke="#2563eb" stroke-width="3"/>
            <polygon points="365,68 482,155 482,178 365,178" fill="rgba(15,118,110,0.18)" stroke="#0f766e" stroke-width="1.6"/>
            <line x1="365" y1="190" x2="490" y2="190" stroke="#0f766e" stroke-width="1.4"/>
            <text x="428" y="185" text-anchor="middle" font-family="monospace" font-size="9" fill="#0f766e">Cassette inboard from R locknut</text>
            <line x1="340" y1="140" x2="295" y2="25" stroke="#dc2626" stroke-width="3"/>
            <line x1="336" y1="88" x2="365" y2="88" stroke="#047857" stroke-width="1.6"/>
            <text x="350" y="60" text-anchor="middle" font-family="monospace" font-size="9" font-weight="700" fill="#047857">&gt;= 5 mm rec.</text>
          </svg>
        </div>
        <p class="muted" style="margin:8px 0 0">Measure brake &amp; cassette axial planes inward from the nearest locknut face. Keep ≥ 5 mm drive-side clearance to the largest cog (Wheelbuilder AeroJacket rule).</p>
      </div>
    </div>
    <div class="card">
      <div class="card-header"><h3>5. Published References &amp; Standards Cited</h3></div>
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Author / Standard</th><th>Publication</th><th>Used For in Wheel Disc Planner</th></tr></thead>
          <tbody>${refsHTML}</tbody>
        </table>
      </div>
    </div>`;
}
