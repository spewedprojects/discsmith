import { buildSpokePreview3D, getTracked } from '../math';
import {
  fmt,
  isNum,
  type FieldPath,
  type Project,
  type TabId,
  type TrackedWheelFieldPath,
  type WheelEvaluation
} from '../types';
import { FIELD_HELP } from './fieldHelp';

export type SearchResultKind = 'spoke' | 'field' | 'screw' | 'clearance' | 'formula' | 'sheet' | 'guide';

export interface SearchResult {
  id: string;
  kind: SearchResultKind;
  title: string;
  badge: string;
  explanation: string;
  tab: TabId;
  selector?: string;
  fieldPath?: FieldPath;
  spokeId?: string;
  sheetSelect?: { id: string; kind: 'item' | 'cutout' };
  score: number;
}

const TAB_LABELS: Record<TabId, string> = {
  cone: 'Tab 1 · Hub, Rim & Cone',
  spokes3d: 'Tab 2 · Spokes & 3D',
  clearance: 'Tab 3 · Clearance & Screws',
  sheet: 'Tab 4 · Sheet & Nest',
  formulas: 'Tab 5 · Formulas & ±1 mm',
  export: 'Tab 6 · Export & JSON',
  guide: 'Tab 7 · Measuring Guide',
  tests: 'Tab 8 · Math Tests'
};

interface FieldSearchMeta {
  tab: TabId;
  selector: string;
  aliases?: string;
}

const FIELD_META: Record<FieldPath, FieldSearchMeta> = {
  'quickFill.baseline': { tab: 'cone', selector: '#baseline-select', aliases: 'preset default best guess giant pr2 700c 650b 26' },
  brakeType: { tab: 'cone', selector: '[data-action="set-brake"]', aliases: 'disc rim brake system' },
  'hub.old': { tab: 'cone', selector: '[data-bind="wheel.hub.old"]', aliases: 'over locknut dropout spacing 100 110 130 135 142 148 boost' },
  'hub.discMount': { tab: 'cone', selector: '[data-action="set-disc-mount"]', aliases: '6-bolt centerlock rotor mount' },
  'hub.centerlockLockring': { tab: 'cone', selector: '[data-select="hub.centerlockLockring"]', aliases: 'centerlock internal external lockring' },
  'hub.flangeEntryMode': { tab: 'cone', selector: '[data-action="set-flange-mode"]', aliases: 'ctf ltf flange mode' },
  'hub.ctfLeft': { tab: 'cone', selector: '[data-bind="wheel.hub.ctfLeft"]', aliases: 'ctf_l left center to flange nds' },
  'hub.ctfRight': { tab: 'cone', selector: '[data-bind="wheel.hub.ctfRight"]', aliases: 'ctf_r right center to flange ds' },
  'hub.ltfLeft': { tab: 'cone', selector: '[data-bind="wheel.hub.ltfLeft"]', aliases: 'ltf_l left locknut to flange nds' },
  'hub.ltfRight': { tab: 'cone', selector: '[data-bind="wheel.hub.ltfRight"]', aliases: 'ltf_r right locknut to flange ds' },
  'hub.pcdLeft': { tab: 'cone', selector: '[data-bind="wheel.hub.pcdLeft"]', aliases: 'pcd_l left flange pitch circle diameter' },
  'hub.pcdRight': { tab: 'cone', selector: '[data-bind="wheel.hub.pcdRight"]', aliases: 'pcd_r right flange pitch circle diameter' },
  'hub.flangeThickness': { tab: 'cone', selector: '[data-bind="wheel.hub.flangeThickness"]', aliases: 'flange wall thickness' },
  'hub.spokeHoleDiameter': { tab: 'spokes3d', selector: '[data-bind="wheel.hub.spokeHoleDiameter"]', aliases: 'rinard spoke hole deduction' },
  'hub.standoffLeft': { tab: 'cone', selector: '[data-bind="wheel.hub.standoffLeft"]', aliases: 'left spacer axial offset z_r' },
  'hub.standoffRight': { tab: 'cone', selector: '[data-bind="wheel.hub.standoffRight"]', aliases: 'right spacer axial offset z_r' },
  'rim.wheelSizeBSD': { tab: 'cone', selector: '[data-action="set-bsd"]', aliases: 'iso 5775 622 584 559 700c 650b 29 27.5 26' },
  'rim.rimDepth': { tab: 'cone', selector: '[data-bind="wheel.rim.rimDepth"]', aliases: 'rim height profile aero deep' },
  'rim.innerRimDiameter': { tab: 'cone', selector: '[data-bind="wheel.rim.innerRimDiameter"]', aliases: 'inner diameter nose' },
  'rim.rimWidthAtContact': { tab: 'cone', selector: '[data-bind="wheel.rim.rimWidthAtContact"]', aliases: 'outer rim width contact w_rim' },
  'rim.rimOverlap': { tab: 'cone', selector: '[data-bind="wheel.rim.rimOverlap"]', aliases: 'cover overlap outer radius R' },
  'rim.rimBrakeTrackHeight': { tab: 'cone', selector: '[data-bind="wheel.rim.rimBrakeTrackHeight"]', aliases: 'brake track pads' },
  'rim.rimLateralOffset': { tab: 'cone', selector: '[data-bind="wheel.rim.rimLateralOffset"]', aliases: 'dish rim offset lateral' },
  'rim.spokeBedOffset': { tab: 'cone', selector: '[data-bind="wheel.rim.spokeBedOffset"]', aliases: 'asymmetric rim nipple offset' },
  'rim.erd': { tab: 'cone', selector: '[data-bind="wheel.rim.erd"]', aliases: 'effective rim diameter spoke length' },
  'cone.directMode': { tab: 'cone', selector: '[data-toggle="cone.left.directMode"]', aliases: 'direct r h override' },
  'cone.left.r': { tab: 'cone', selector: '[data-bind="wheel.cone.left.r"]', aliases: 'r_l left centre hole cutout radius' },
  'cone.left.directR': { tab: 'cone', selector: '[data-bind="wheel.cone.left.directR"]', aliases: 'R_L direct outer radius' },
  'cone.left.directH': { tab: 'cone', selector: '[data-bind="wheel.cone.left.directH"]', aliases: 'h_L direct cone height' },
  'cone.right.r': { tab: 'cone', selector: '[data-bind="wheel.cone.right.r"]', aliases: 'r_r right centre hole cutout radius' },
  'cone.right.directR': { tab: 'cone', selector: '[data-bind="wheel.cone.right.directR"]', aliases: 'R_R direct outer radius' },
  'cone.right.directH': { tab: 'cone', selector: '[data-bind="wheel.cone.right.directH"]', aliases: 'h_R direct cone height' },
  'spokes.count': { tab: 'spokes3d', selector: '[data-bind="wheel.spokes.count"]', aliases: 'N total spokes 20 24 28 32 36' },
  'spokes.crossesLeft': { tab: 'spokes3d', selector: '[data-bind="wheel.spokes.crossesLeft"]', aliases: 'X_L left cross pattern 0x 2x 3x' },
  'spokes.crossesRight': { tab: 'spokes3d', selector: '[data-bind="wheel.spokes.crossesRight"]', aliases: 'X_R right cross pattern 0x 2x 3x' },
  'spokes.spokeDiameter': { tab: 'spokes3d', selector: '[data-bind="wheel.spokes.spokeDiameter"]', aliases: '14g 2.0mm spoke gauge' },
  'spokes.lacingStyle': { tab: 'spokes3d', selector: '[data-action="set-lacing"]', aliases: 'alternating heads-in heads-out lacing' },
  'clearance.minSafetyMargin': { tab: 'clearance', selector: '[data-bind="wheel.clearance.minSafetyMargin"]', aliases: 'safety margin clearance gap' },
  'clearance.rotor.diameter': { tab: 'clearance', selector: '[data-bind="wheel.clearance.rotor.diameter"]', aliases: 'disc rotor 140 160 180 203' },
  'clearance.rotor.innerFaceFromLeftLocknut': { tab: 'clearance', selector: '[data-bind="wheel.clearance.rotor.innerFaceFromLeftLocknut"]', aliases: 'rotor plane 15.4 20.4' },
  'clearance.caliper.innerRadius': { tab: 'clearance', selector: '[data-bind="wheel.clearance.caliper.innerRadius"]', aliases: 'brake caliper inner bound' },
  'clearance.caliper.outerRadius': { tab: 'clearance', selector: '[data-bind="wheel.clearance.caliper.outerRadius"]', aliases: 'brake caliper outer bound' },
  'clearance.caliper.inboardFaceFromLeftLocknut': { tab: 'clearance', selector: '[data-bind="wheel.clearance.caliper.inboardFaceFromLeftLocknut"]', aliases: 'caliper overhang inboard' },
  'clearance.cassette.freehubStandard': { tab: 'clearance', selector: '[data-select="clearance.cassette.freehubStandard"]', aliases: 'hg micro spline xd xdr freehub' },
  'clearance.cassette.largestCogTeeth': { tab: 'clearance', selector: '[data-bind="wheel.clearance.cassette.largestCogTeeth"]', aliases: 'cassette teeth cog 30t 34t 42t 50t' },
  'clearance.cassette.largestCogDiameter': { tab: 'clearance', selector: '[data-bind="wheel.clearance.cassette.largestCogDiameter"]', aliases: 'cassette cog diameter' },
  'clearance.cassette.inboardFaceFromRightLocknut': { tab: 'clearance', selector: '[data-bind="wheel.clearance.cassette.inboardFaceFromRightLocknut"]', aliases: 'cassette inboard plane' },
  'clearance.cassette.derailleurClearanceMargin': { tab: 'clearance', selector: '[data-bind="wheel.clearance.cassette.derailleurClearanceMargin"]', aliases: 'rear derailleur cage margin' },
  'clearance.valve.angleDeg': { tab: 'clearance', selector: '[data-bind="wheel.clearance.valve.angleDeg"]', aliases: 'valve position 12 oclock' },
  'clearance.valve.holeCenterRadius': { tab: 'clearance', selector: '[data-bind="wheel.clearance.valve.holeCenterRadius"]', aliases: 'valve cutout radius presta schrader' },
  'clearance.valve.holeDiameter': { tab: 'clearance', selector: '[data-bind="wheel.clearance.valve.holeDiameter"]', aliases: 'pump head valve hole size' },
  'clearance.valve.accessSide': { tab: 'clearance', selector: '[data-select="clearance.valve.accessSide"]', aliases: 'valve cutout left right both' },
  'clearance.attachmentHoles.enabled': { tab: 'clearance', selector: '[data-toggle="clearance.attachmentHoles.enabled"]', aliases: 'zip tie spoke attachment holes' },
  'clearance.attachmentHoles.radius': { tab: 'clearance', selector: '[data-bind="wheel.clearance.attachmentHoles.radius"]', aliases: 'zip tie attachment radius' },
  'clearance.attachmentHoles.holeDiameter': { tab: 'clearance', selector: '[data-bind="wheel.clearance.attachmentHoles.holeDiameter"]', aliases: 'zip tie hole size' },
  'clearance.attachmentHoles.everyNthSpoke': { tab: 'clearance', selector: '[data-bind="wheel.clearance.attachmentHoles.everyNthSpoke"]', aliases: 'spoke stride every nth' },
  'clearance.attachmentHoles.pattern': { tab: 'clearance', selector: '[data-select="clearance.attachmentHoles.pattern"]', aliases: 'flanking pair on spoke' },
  'clearance.attachmentHoles.flankOffset': { tab: 'clearance', selector: '[data-bind="wheel.clearance.attachmentHoles.flankOffset"]', aliases: 'flanking zip tie offset' },
  'chicagoScrews.enabled': { tab: 'clearance', selector: '[data-toggle="chicagoScrews.enabled"]', aliases: 'binding posts chicago screws fasteners' },
  'chicagoScrews.barrelLengths': { tab: 'clearance', selector: '[data-bind="wheel.chicagoScrews.barrelLengthsText"]', aliases: 'screw barrel lengths grip' },
  'chicagoScrews.headDiameter': { tab: 'clearance', selector: '[data-bind="wheel.chicagoScrews.headDiameter"]', aliases: 'screw head diameter' },
  'chicagoScrews.barrelDiameter': { tab: 'clearance', selector: '[data-bind="wheel.chicagoScrews.barrelDiameter"]', aliases: 'screw post barrel diameter' },
  'chicagoScrews.count': { tab: 'clearance', selector: '[data-bind="wheel.chicagoScrews.count"]', aliases: 'number of chicago screws balance' },
  'chicagoScrews.rimEdgeMargin': { tab: 'clearance', selector: '[data-bind="wheel.chicagoScrews.rimEdgeMargin"]', aliases: 'screw rim margin' },
  'chicagoScrews.holeClearanceExtra': { tab: 'clearance', selector: '[data-bind="wheel.chicagoScrews.holeClearanceExtra"]', aliases: 'drill clearance extra' },
  'seam.angleDeg': { tab: 'clearance', selector: '[data-bind="wheel.seam.angleDeg"]', aliases: 'slit butt seam angle 180' },
  'seam.stripType': { tab: 'clearance', selector: '[data-action="set-strip-type"]', aliases: 'backing strip conformal straight' },
  'seam.stripWidth': { tab: 'clearance', selector: '[data-bind="wheel.seam.stripWidth"]', aliases: 'backing strip width' },
  'seam.holeEdgeOffset': { tab: 'clearance', selector: '[data-bind="wheel.seam.holeEdgeOffset"]', aliases: 'seam paired hole edge offset' },
  'seam.holeCountPerSide': { tab: 'clearance', selector: '[data-bind="wheel.seam.holeCountPerSide"]', aliases: 'seam hole pairs' },
  'seam.holeDiameter': { tab: 'clearance', selector: '[data-bind="wheel.seam.holeDiameter"]', aliases: 'seam rivet hole diameter' },
  'seam.innerInset': { tab: 'clearance', selector: '[data-bind="wheel.seam.innerInset"]', aliases: 'seam strip inner inset p' },
  'seam.outerInset': { tab: 'clearance', selector: '[data-bind="wheel.seam.outerInset"]', aliases: 'seam strip outer inset P' },
  'sheet.width': { tab: 'sheet', selector: '[data-bind="sheet.width"]', aliases: 'polypropylene sheet stock width 1219' },
  'sheet.height': { tab: 'sheet', selector: '[data-bind="sheet.height"]', aliases: 'polypropylene sheet stock height 2438' },
  'sheet.thickness': { tab: 'sheet', selector: '[data-bind="sheet.thickness"]', aliases: 'sheet thickness 1mm pp' },
  'sheet.material': { tab: 'sheet', selector: '[data-bind="sheet.material"]', aliases: 'polypropylene material' },
  'sheet.cuttingGap': { tab: 'sheet', selector: '[data-bind="sheet.cuttingGap"]', aliases: 'kerf cutting gap nesting' },
  'sheet.edgeMargin': { tab: 'sheet', selector: '[data-bind="sheet.edgeMargin"]', aliases: 'sheet border edge margin' },
  'export.scope': { tab: 'export', selector: '[data-action="set-export-scope"]', aliases: 'svg dxf pdf export target' },
  'export.pdfOpts': { tab: 'export', selector: '[data-pdf-opt="paper"]', aliases: 'tiled pdf a4 a3 letter 100mm calibration square' }
};

function scoreText(queryLower: string, tokens: string[], primary: string, secondary: string): number {
  const p = primary.toLowerCase();
  const s = secondary.toLowerCase();
  if (p === queryLower) return 1000;
  if (p.startsWith(queryLower)) return 750;
  if (p.includes(queryLower)) return 550;
  const combined = `${p} ${s}`;
  if (tokens.every(t => combined.includes(t))) {
    const primaryHits = tokens.filter(t => p.includes(t)).length;
    return 250 + primaryHits * 90 + (s.includes(queryLower) ? 80 : 0);
  }
  return 0;
}

/**
 * Search across live spokes (e.g. "R9", "L4"), all 70+ fields & tooltips,
 * Chicago screws, clearances, formulas, sheet items, and guide/export tools.
 */
export function searchApp(
  rawQuery: string,
  project: Project,
  ev: WheelEvaluation,
  limit = 12
): SearchResult[] {
  const q = rawQuery.trim();
  if (!q) return [];
  const qLower = q.toLowerCase();
  const tokens = qLower.split(/\s+/).filter(Boolean);
  const wheel = project.wheels[project.activeWheel];
  const results: SearchResult[] = [];

  // 1. Live Spoke IDs (e.g., "R9", "L1", "spoke R9") + spoke notation fallback
  const spPreview = buildSpokePreview3D(wheel, ev.derived);
  const exactSpokes = ev.spokeModel.valid && ev.spokeModel.spokes.length > 0;
  const spokeList = exactSpokes ? ev.spokeModel.spokes : (spPreview.active ? spPreview.spokes : []);
  const spokeNotationMatch = q.match(/^(?:spoke\s*)?([lr])(\d{1,2})$/i);
  let matchedExactSpokeId = false;

  for (const sp of spokeList) {
    const sideName = sp.side === 'left' ? 'Left (NDS)' : 'Right (DS)';
    const rec = exactSpokes ? ev.spokeClearances?.perSpoke.find(x => x.spokeId === sp.id) : null;
    const score = scoreText(
      qLower,
      tokens,
      `${sp.id} spoke ${sp.id}`,
      `${sideName} ${sp.direction} ${sp.headType} ${rec ? (rec.minClearance < (wheel.clearance.minSafetyMargin.value ?? 0) ? 'collision' : 'clear') : 'preview'}`
    );
    if (score > 0) {
      if (spokeNotationMatch && sp.id.toLowerCase() === `${spokeNotationMatch[1]!.toLowerCase()}${spokeNotationMatch[2]!}`) {
        matchedExactSpokeId = true;
      }
      const clrText = rec && isNum(rec.minClearance)
        ? `3D clearance ${fmt(rec.minClearance, 2)} mm at ρ = ${fmt(rec.atRadius, 1)} mm`
        : 'Live 3D preview spoke (complete hub/rim/cone inputs for exact clearance)';
      results.push({
        id: `spoke:${sp.id}`,
        kind: 'spoke',
        title: `Spoke ${sp.id} — ${sideName}`,
        badge: TAB_LABELS.spokes3d,
        explanation: `${sideName} spoke #${sp.index + 1} (${sp.direction}, ${sp.headType}). ${clrText}.`,
        tab: 'spokes3d',
        selector: `tr[data-spoke-id="${sp.id}"]`,
        spokeId: sp.id,
        score: sp.id.toLowerCase() === qLower ? 1200 : score
      });
    }
  }

  // Always explain L#/R# spoke notation even if that spoke isn't currently present (e.g. blank wheel or fewer spokes)
  if (spokeNotationMatch && !matchedExactSpokeId) {
    const sideChar = spokeNotationMatch[1]!.toUpperCase();
    const num = Number(spokeNotationMatch[2]!);
    const sideFull = sideChar === 'L' ? 'Left (Non-Drive-Side / rotor side)' : 'Right (Drive-Side / cassette side)';
    const curCount = spokeList.length;
    results.push({
      id: `spoke-notation:${sideChar}${num}`,
      kind: 'spoke',
      title: `Spoke ${sideChar}${num} (Spoke ID Notation)`,
      badge: TAB_LABELS.spokes3d,
      explanation: `${sideChar}${num} means ${sideFull} spoke #${num} in the 3D Spoke Length & Clearance Report. ${curCount > 0 ? `This wheel currently has ${curCount} spokes (${curCount / 2} per side).` : 'Enter Total Spoke Count (or load a Quick-Fill baseline) to generate spoke rows.'}`,
      tab: 'spokes3d',
      selector: '[data-bind="wheel.spokes.count"]',
      spokeId: `${sideChar}${num}`,
      score: 1150
    });
  }

  // 2. All FIELD_HELP entries (70+ fields & tooltips)
  for (const [path, help] of Object.entries(FIELD_HELP) as [FieldPath, (typeof FIELD_HELP)[FieldPath]][]) {
    const meta = FIELD_META[path];
    const score = scoreText(
      qLower,
      tokens,
      `${help.title} ${path}`,
      `${meta.aliases ?? ''} ${help.what} ${help.typical ?? ''}`
    );
    if (score > 0) {
      let valNote = '';
      try {
        if (!path.startsWith('sheet.') && !path.startsWith('export.') && path !== 'quickFill.baseline' && path !== 'brakeType' && path !== 'hub.discMount' && path !== 'hub.flangeEntryMode' && path !== 'rim.wheelSizeBSD' && path !== 'cone.directMode' && path !== 'spokes.lacingStyle' && path !== 'clearance.cassette.freehubStandard' && path !== 'clearance.valve.accessSide' && path !== 'clearance.attachmentHoles.enabled' && path !== 'clearance.attachmentHoles.pattern' && path !== 'chicagoScrews.enabled' && path !== 'chicagoScrews.barrelLengths' && path !== 'seam.stripType') {
          const tv = getTracked(wheel, path as TrackedWheelFieldPath);
          if (isNum(tv.value)) valNote = ` Current: ${fmt(tv.value, 2)} (${tv.provenance}).`;
        }
      } catch {
        // Non-tracked path
      }
      results.push({
        id: `field:${path}`,
        kind: 'field',
        title: help.title,
        badge: TAB_LABELS[meta.tab],
        explanation: `${help.what}${valNote}`,
        tab: meta.tab,
        selector: meta.selector,
        fieldPath: path,
        score
      });
    }
  }

  // 3. Live Chicago Screws (#1..#K)
  if (ev.chicagoScrews.enabled && ev.chicagoScrews.screws.length > 0) {
    for (const sc of ev.chicagoScrews.screws) {
      const title = `Chicago Screw #${sc.index}`;
      const score = scoreText(qLower, tokens, `${title} #${sc.index} screw ${sc.index}`, `nearest spoke ${sc.nearestSpoke ?? ''} ${fmt(sc.wheelAngleDeg, 1)} deg`);
      if (score > 0) {
        results.push({
          id: `screw:${sc.index}`,
          kind: 'screw',
          title,
          badge: TAB_LABELS.clearance,
          explanation: `At wheel angle ${fmt(sc.wheelAngleDeg, 1)}°, radius x = ${fmt(sc.x, 1)} mm. Min spoke clearance: ${fmt(sc.minSpokeClear, 2)} mm (${sc.nearestSpoke ?? '—'}).`,
          tab: 'clearance',
          selector: `tr[data-screw-index="${sc.index}"]`,
          score: score + 40
        });
      }
    }
  }

  // 4. Live Component Clearances (Brake Rotor, Brake Caliper, Cassette)
  for (const ch of ev.componentClearances.checks) {
    const score = scoreText(qLower, tokens, ch.component, `${ch.status} ${ch.note}`);
    if (score > 0) {
      results.push({
        id: `clr:${ch.component}`,
        kind: 'clearance',
        title: `${ch.component} Clearance`,
        badge: TAB_LABELS.clearance,
        explanation: `${ch.status === 'collision' ? 'COLLISION' : 'Clear'} (${isNum(ch.clearance) ? `${fmt(ch.clearance, 2)} mm` : '∞'}) — ${ch.note}`,
        tab: 'clearance',
        selector: `tr[data-clearance-comp="${ch.component}"]`,
        score: score + 30
      });
    }
  }

  // 5. Live Formulas (Tab 5)
  ev.formulas.forEach((f, idx) => {
    const score = scoreText(qLower, tokens, f.name, `${f.symbol} ${f.substituted}`);
    if (score > 0) {
      results.push({
        id: `formula:${idx}`,
        kind: 'formula',
        title: f.name,
        badge: TAB_LABELS.formulas,
        explanation: `${f.symbol} → ${f.substituted}`,
        tab: 'formulas',
        selector: `.formula-item[data-formula-idx="${idx}"]`,
        score: Math.min(score, 480)
      });
    }
  });

  // 6. Sheet Items & Cut-outs (Tab 4)
  for (const it of project.sheet.items) {
    const score = scoreText(qLower, tokens, it.label, `${it.type} sheet item`);
    if (score > 0) {
      results.push({
        id: `sheet-item:${it.id}`,
        kind: 'sheet',
        title: `Sheet Piece: ${it.label}`,
        badge: TAB_LABELS.sheet,
        explanation: `${it.type} at (${fmt(it.x, 0)}, ${fmt(it.y, 0)}) mm on the cutting sheet.`,
        tab: 'sheet',
        selector: `[data-action="sheet-select"][data-id="${it.id}"]`,
        sheetSelect: { id: it.id, kind: 'item' },
        score: score + 20
      });
    }
  }
  for (const cut of project.sheet.cutouts) {
    const score = scoreText(qLower, tokens, cut.label, `${cut.type} sheet cutout`);
    if (score > 0) {
      results.push({
        id: `sheet-cut:${cut.id}`,
        kind: 'sheet',
        title: `Sheet Cut-out: ${cut.label}`,
        badge: TAB_LABELS.sheet,
        explanation: `${cut.type} exclusion zone at (${fmt(cut.x, 0)}, ${fmt(cut.y, 0)}) mm.`,
        tab: 'sheet',
        selector: `[data-action="sheet-select"][data-id="${cut.id}"]`,
        sheetSelect: { id: cut.id, kind: 'cutout' },
        score: score + 20
      });
    }
  }

  // 7. Built-in guide & tool destinations
  const staticTopics: Omit<SearchResult, 'score'>[] = [
    {
      id: 'topic:guide',
      kind: 'guide',
      title: 'Measuring Guide & Reference Citations',
      badge: TAB_LABELS.guide,
      explanation: 'Step-by-step caliper measurement instructions, diagrams, and published wheel geometry references (Brandt, Rinard, Musson, ISO 5775, SRAM).',
      tab: 'guide'
    },
    {
      id: 'topic:sensitivity',
      kind: 'guide',
      title: '±1 mm Measurement Error Sensitivity Table',
      badge: TAB_LABELS.formulas,
      explanation: 'Shows how a ±1 mm measurement error in each input shifts slant L, flat radius P, wedge angle, spoke clearance, and Chicago screw radius x.',
      tab: 'formulas'
    },
    {
      id: 'topic:autonest',
      kind: 'guide',
      title: 'Auto-Nest Max Discs on Sheet',
      badge: TAB_LABELS.sheet,
      explanation: 'Automatically packs the maximum number of overlap-free disc covers onto your polypropylene sheet.',
      tab: 'sheet',
      selector: '[data-action="sheet-autonest-max"]'
    },
    {
      id: 'topic:tests',
      kind: 'guide',
      title: 'Built-In Math & Export Self-Test Suite',
      badge: TAB_LABELS.tests,
      explanation: 'Runs live cone frustum, 3D alignment, spoke clearance, nesting, SVG/DXF/PDF calibration square, and v1 JSON migration tests.',
      tab: 'tests'
    }
  ];
  for (const t of staticTopics) {
    const score = scoreText(qLower, tokens, t.title, t.explanation);
    if (score > 0) results.push({ ...t, score });
  }

  results.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title));
  return results.slice(0, limit);
}
