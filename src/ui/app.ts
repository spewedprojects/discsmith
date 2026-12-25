import { buildExportScene, generateDXF, generateSVG, generateTiledPDF } from '../export';
import { searchApp, type SearchResult } from '../help';
import {
  FREEHUB_SPECS,
  HUB_OLD_PRESETS,
  RIM_DEPTH_PRESETS,
  WHEEL_BASELINES,
  autoNestItemList,
  autoNestMaxDiscs,
  buildSpokePreview3D,
  buildWheelBaseline,
  cascadeRotorDiameter,
  computeDiscMountEstimate,
  computeRimEstimateFromBSDAndDepth,
  computeSensitivity1mm,
  createBlankProject,
  estimateCogDiameterFromTeeth,
  evaluateSheetLayout,
  evaluateWheel,
  getTracked,
  runSelfTests,
  tracked,
  withTracked,
  type WheelBaselineId
} from '../math';
import { ProjectStore, parseAndMigrateProject } from '../state';
import {
  deg,
  fmt,
  isNum,
  mm,
  normDeg,
  type CenterlockLockringType,
  type DiscMountType,
  type ExportScope,
  type FlatPreviewSide,
  type FreehubStandard,
  type PaperOrientation,
  type PaperSize,
  type PdfOptions,
  type SelfTestReport,
  type SheetEvaluation,
  type SideKey,
  type SpokeLacingStyle,
  type TabId,
  type TrackedWheelFieldPath,
  type WheelConfig,
  type WheelEvaluation,
  type WheelKey,
  type WheelSizeBSD
} from '../types';
import { attach3DCanvasEvents, draw3DPreview, type Camera3DState } from './canvas3d';
import {
  esc,
  hideInfoPopover,
  infoBtnHTML,
  initPopoverListeners,
  provBadgeText,
  sheetNumFieldHTML,
  wheelNumFieldHTML
} from './components';
import { renderFlatPatternSVG, renderMeasuringGuideHTML, renderSideViewSVG } from './diagrams';
import { attachSheetCanvasEvents, drawSheetCanvas, type SheetSelection } from './sheetCanvas';

interface UiState {
  activeTab: TabId;
  selectedBaseline: WheelBaselineId;
  openHistoryMenu: 'undo' | 'redo' | null;
  searchQuery: string;
  searchResults: SearchResult[];
  searchActiveIdx: number;
  searchOpen: boolean;
  flatPreviewSide: FlatPreviewSide;
  sheetSelection: SheetSelection;
  sheetNestInfo: string | null;
  pdfOpts: PdfOptions;
  exportScope: ExportScope;
  cam3d: Camera3DState;
  testReport: SelfTestReport | null;
  notice: { kind: 'ok' | 'info' | 'warn'; text: string } | null;
}

function parseOptionalNum(raw: string): number | null {
  const s = raw.trim();
  if (s === '') return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

function parseNumberList(raw: string) {
  return raw
    .split(/[,;\s]+/)
    .map(s => Number(s.trim()))
    .filter(n => Number.isFinite(n) && n > 0)
    .sort((a, b) => a - b)
    .map(mm);
}

function downloadFile(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 500);
}

function setWheelTrackedValue(wheel: WheelConfig, path: TrackedWheelFieldPath, val: number | null, prov: 'unset' | 'measured' | 'standard-estimate', source?: string): WheelConfig {
  return withTracked<number>(wheel, path, val === null ? tracked<number>(null, 'unset') : tracked<number>(val, prov, source));
}

export function mountApp(root: HTMLElement): void {
  const store = new ProjectStore();
  const ui: UiState = {
    activeTab: 'cone',
    selectedBaseline: '700c-aero-disc-50',
    openHistoryMenu: null,
    searchQuery: '',
    searchResults: [],
    searchActiveIdx: 0,
    searchOpen: false,
    flatPreviewSide: 'left',
    sheetSelection: { id: null, kind: null },
    sheetNestInfo: null,
    pdfOpts: { paper: 'A4', orientation: 'portrait', marginMm: mm(10), overlapMm: mm(10), skipBlank: true },
    exportScope: 'rear-left',
    cam3d: {
      yaw: 0.62,
      pitch: 0.34,
      zoom: 1.0,
      highlightedSpokeId: null,
      layers: { leftCone: true, rightCone: true, spokes: true, rim: true, hub: true, brakes: true, cassette: true, screws: true, valve: true }
    },
    testReport: null,
    notice: null
  };

  let evals: Record<WheelKey, WheelEvaluation> = {
    front: evaluateWheel(store.project.wheels.front, store.project.sheet.thickness, true, store.project.estimatesAcknowledged),
    rear: evaluateWheel(store.project.wheels.rear, store.project.sheet.thickness, true, store.project.estimatesAcknowledged)
  };
  let sheetEval: SheetEvaluation = evaluateSheetLayout(store.project.sheet);

  const activeWheel = () => store.project.wheels[store.project.activeWheel];
  const activeEval = () => evals[store.project.activeWheel];

  const recompute = () => {
    const proj = store.project;
    evals = {
      front: evaluateWheel(proj.wheels.front, proj.sheet.thickness, ui.activeTab !== 'formulas', proj.estimatesAcknowledged),
      rear: evaluateWheel(proj.wheels.rear, proj.sheet.thickness, ui.activeTab !== 'formulas', proj.estimatesAcknowledged)
    };
    sheetEval = evaluateSheetLayout(proj.sheet);
  };

  const positionHistoryMenu = (kind: 'undo' | 'redo') => {
    const menu = document.getElementById(`menu-${kind}`);
    const anchor = document.getElementById(`btn-${kind}-menu`);
    if (!menu || !anchor) return;
    const rect = anchor.getBoundingClientRect();
    const vw = window.innerWidth;
    menu.style.top = `${Math.round(rect.bottom + 4)}px`;
    const estWidth = Math.min(340, vw - 16);
    const left = Math.max(8, Math.min(rect.left, vw - estWidth - 8));
    menu.style.left = `${Math.round(left)}px`;
  };

  const closeHistoryMenus = () => {
    ui.openHistoryMenu = null;
    document.getElementById('menu-undo')?.classList.remove('open');
    document.getElementById('menu-redo')?.classList.remove('open');
  };

  const updateUndoRedoControls = () => {
    const snap = store.snapshot;
    const undoBtn = document.getElementById('btn-undo') as HTMLButtonElement | null;
    const undoMenuBtn = document.getElementById('btn-undo-menu') as HTMLButtonElement | null;
    const redoBtn = document.getElementById('btn-redo') as HTMLButtonElement | null;
    const redoMenuBtn = document.getElementById('btn-redo-menu') as HTMLButtonElement | null;
    if (undoBtn) {
      undoBtn.disabled = !snap.canUndo;
      undoBtn.title = snap.canUndo ? `Undo: ${snap.undoLabel} (Ctrl/Cmd+Z)` : 'Nothing to undo';
      undoBtn.setAttribute('aria-label', undoBtn.title);
    }
    if (undoMenuBtn) {
      undoMenuBtn.disabled = !snap.canUndo;
      undoMenuBtn.title = snap.canUndo ? `Undo history (${snap.undoCount})` : 'No undo history';
      undoMenuBtn.setAttribute('aria-expanded', String(ui.openHistoryMenu === 'undo'));
    }
    if (redoBtn) {
      redoBtn.disabled = !snap.canRedo;
      redoBtn.title = snap.canRedo ? `Redo: ${snap.redoLabel} (Ctrl/Cmd+Shift+Z)` : 'Nothing to redo';
      redoBtn.setAttribute('aria-label', redoBtn.title);
    }
    if (redoMenuBtn) {
      redoMenuBtn.disabled = !snap.canRedo;
      redoMenuBtn.title = snap.canRedo ? `Redo history (${snap.redoCount})` : 'No redo history';
      redoMenuBtn.setAttribute('aria-expanded', String(ui.openHistoryMenu === 'redo'));
    }

    const renderMenu = (kind: 'undo' | 'redo', items: { label: string; steps: number }[]) => {
      const menu = document.getElementById(`menu-${kind}`);
      if (!menu) return;
      const isOpen = ui.openHistoryMenu === kind && items.length > 0;
      menu.classList.toggle('open', isOpen);
      if (items.length === 0) {
        menu.innerHTML = '';
        return;
      }
      const header = kind === 'undo'
        ? `Undo History (${items.length})`
        : `Redo History (${items.length})`;
      menu.innerHTML = `<div class="history-menu-header">${header}</div>` +
        items.map(it =>
          `<button type="button" class="history-item" data-action="${kind}-steps" data-steps="${it.steps}" title="${esc(it.label)}">
            <span class="history-step">${it.steps}</span>
            <span class="history-item-label">${esc(it.label)}</span>
          </button>`
        ).join('');
      if (isOpen) positionHistoryMenu(kind);
    };
    renderMenu('undo', snap.undoHistory);
    renderMenu('redo', snap.redoHistory);
  };

  const updateTopbarStatus = () => {
    const ev = activeEval();
    const el = document.getElementById('topbar-gate-badge');
    if (el) {
      const wLbl = store.project.activeWheel === 'front' ? 'Front' : 'Rear';
      if (ev.exportGate.canExport) {
        el.className = 'badge ok';
        el.textContent = `${wLbl}: Export Ready`;
      } else if (ev.exportGate.collisionCount > 0) {
        el.className = 'badge err';
        el.textContent = `${ev.exportGate.collisionCount} Collision(s) · ${ev.exportGate.missingCount} Missing`;
      } else if (ev.exportGate.missingCount > 0) {
        el.className = 'badge warn';
        el.textContent = `${ev.exportGate.missingCount} Input(s) Missing`;
      } else if (ev.exportGate.requiresEstimateAck) {
        el.className = 'badge warn';
        el.textContent = `${ev.exportGate.unverifiedEstimateCount} Est. Unverified`;
      }
    }
    updateUndoRedoControls();
  };

  const renderConeLiveResultsHTML = (w: WheelConfig, ev: WheelEvaluation): string => {
    const sideCard = (sk: SideKey, title: string, cls: string) => {
      const c = ev.cones[sk];
      const si = ev.derived.sides[sk];
      if (!c.valid) {
        return `<div class="card"><div class="card-header"><h3><span class="badge ${cls}">${title}</span></h3><span class="badge warn">Incomplete</span></div><div class="muted">Enter R, r, and hub/rim height parameters to compute frustum pattern.</div></div>`;
      }
      return `
        <div class="card">
          <div class="card-header">
            <h3><span class="badge ${cls}">${title}</span></h3>
            <span class="badge derived">${si.directMode ? 'Direct R/h' : 'Derived'}</span>
          </div>
          <div class="kpi-row">
            <div class="kpi"><div class="k-label">R / r / h</div><div class="k-val">${fmt(c.R, 1)} / ${fmt(c.r, 1)} / ${fmt(c.h, 2)}</div><div class="k-sub">mm (slope ${fmt(c.slopeDeg, 2)}°)</div></div>
            <div class="kpi"><div class="k-label">Slant L</div><div class="k-val">${fmt(c.L, 2)} mm</div><div class="k-sub">√((R-r)²+h²)</div></div>
            <div class="kpi"><div class="k-label">Flat Outer P</div><div class="k-val">${fmt(c.P, 2)} mm</div><div class="k-sub">Inner p = ${fmt(c.p, 2)} mm</div></div>
            <div class="kpi"><div class="k-label">Wedge Removed</div><div class="k-val">${fmt(c.wedgeDeg, 2)}°</div><div class="k-sub">Keep ${fmt(c.keepDeg, 2)}°</div></div>
            <div class="kpi"><div class="k-label">Outer Gap Width</div><div class="k-val">${fmt(c.outerChordGap, 2)} mm</div><div class="k-sub">Arc ${fmt(c.outerArcGap, 2)} mm</div></div>
            <div class="kpi"><div class="k-label">Sheet Area</div><div class="k-val">${fmt(c.flatArea / 1e4, 2)} dm²</div><div class="k-sub">${fmt(c.flatArea, 0)} mm²</div></div>
          </div>
        </div>`;
    };

    const sm = ev.spokeModel.valid && ev.spokeModel.summary ? ev.spokeModel.summary : null;
    const rinardBanner = sm ? `
      <div class="callout info" style="font-size:12.5px">
        <b>Exact Derived Rinard Spoke Lengths:</b>
        Left <span class="mono"><b>${fmt(sm.left.rinardLengthAdjusted, 2)} mm</b></span> ·
        Right <span class="mono"><b>${fmt(sm.right.rinardLengthAdjusted, 2)} mm</b></span>
        ${sm.left.spokeHoleDeduction > 0 ? `<span class="muted">(includes −${fmt(sm.left.spokeHoleDeduction, 2)} mm hub spoke-hole deduction)</span>` : ''}
      </div>` : '';

    return `
      ${ev.collisions.length ? `<div class="callout err"><b>Collisions / Geometry Errors (${ev.collisions.length})</b><ul>${ev.collisions.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
      ${ev.warnings.length ? `<div class="callout warn"><b>Warnings</b><ul>${ev.warnings.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
      ${rinardBanner}
      <div class="grid-2">${sideCard('left', 'Left Cover (NDS)', 'left')}${sideCard('right', 'Right Cover (DS)', 'right')}</div>
      <div class="card">
        <div class="card-header"><h3>Live Side View Cross-Section</h3><span class="muted">Updates live with all hub, rim, spoke &amp; clearance inputs</span></div>
        <div class="svg-box">${renderSideViewSVG(w, ev)}</div>
      </div>
      <div class="card">
        <div class="card-header">
          <h3>Flat Pattern (Butt Joint, No Overlap)</h3>
          <div class="seg-group">
            <button type="button" class="${ui.flatPreviewSide === 'left' ? 'active' : ''}" data-action="set-flat-side" data-val="left">Left (NDS)</button>
            <button type="button" class="${ui.flatPreviewSide === 'right' ? 'active' : ''}" data-action="set-flat-side" data-val="right">Right (DS)</button>
            <button type="button" class="${ui.flatPreviewSide === 'both' ? 'active' : ''}" data-action="set-flat-side" data-val="both">Both</button>
          </div>
        </div>
        ${ui.flatPreviewSide === 'both'
          ? `<div class="grid-2"><div class="svg-box">${renderFlatPatternSVG(w, ev, 'left')}</div><div class="svg-box">${renderFlatPatternSVG(w, ev, 'right')}</div></div>`
          : `<div class="svg-box">${renderFlatPatternSVG(w, ev, ui.flatPreviewSide)}</div>`}
      </div>`;
  };

  const renderConeTabHTML = (): string => {
    const w = activeWheel();
    const ev = activeEval();
    const wName = w.key === 'front' ? 'Front Wheel' : 'Rear Wheel';

    const rimPresets = RIM_DEPTH_PRESETS.map(p =>
      `<button type="button" class="chip" data-action="apply-rim-preset" data-id="${p.id}">${esc(p.label)}</button>`
    ).join('');
    const hubPresets = HUB_OLD_PRESETS.filter(p => p.wheel === w.key).map(p =>
      `<button type="button" class="chip" data-action="apply-hub-preset" data-id="${p.id}">${esc(p.label)}</button>`
    ).join('');

    const selectedSpec = WHEEL_BASELINES.find(b => b.id === ui.selectedBaseline) ?? WHEEL_BASELINES[0]!;

    return `
      <div class="grid-workbench">
        <div>
          <div class="card" style="border-color:#93c5fd; background:linear-gradient(180deg,#f8fbff 0%,#ffffff 100%)">
            <div class="card-header">
              <h2><span class="label-main">Quick-Fill Best-Guess Baseline${infoBtnHTML('quickFill.baseline', 'Quick-Fill Best-Guess Baseline')}</span></h2>
              <span class="badge warn">Opt-in · Undoable</span>
            </div>
            <div class="field" style="margin-bottom:8px">
              <label><span>Pick a Wheel Size &amp; Discipline</span></label>
              <div class="input-row">
                <select id="baseline-select" data-baseline-select>
                  ${WHEEL_BASELINES.map(b => `<option value="${b.id}" ${b.id === ui.selectedBaseline ? 'selected' : ''}>${esc(b.label)}</option>`).join('')}
                </select>
              </div>
            </div>
            <div class="muted" id="baseline-summary" style="font-size:11.5px; margin-bottom:10px">${esc(selectedSpec.summary)} Every field loads tagged <code>Estimate</code> so you can tweak only what differs on your bike.</div>
            <div class="split-bar">
              <button type="button" class="primary" data-action="load-baseline-wheel">Load Best-Guess (${wName})</button>
              <button type="button" data-action="load-baseline-both">Load Front &amp; Rear</button>
            </div>
          </div>

          <div class="card">
            <div class="card-header">
              <h2>${wName} — Brake &amp; Smart Estimates</h2>
              <span class="badge neutral">Zero hidden defaults</span>
            </div>
            <div class="field" style="margin-bottom:10px">
              <label><span class="label-main">Brake System (required)${infoBtnHTML('brakeType', 'Brake System')}</span><span class="prov ${w.brakeType ? 'measured' : 'unset'}">${w.brakeType ? 'Selected' : 'Unset'}</span></label>
              <div class="split-bar">
                <button type="button" class="chip ${w.brakeType === 'disc' ? 'active' : ''}" data-action="set-brake" data-val="disc">Disc Brake (Rotor + Caliper)</button>
                <button type="button" class="chip ${w.brakeType === 'rim' ? 'active' : ''}" data-action="set-brake" data-val="rim">Rim Brake (Brake Track)</button>
              </div>
            </div>
            ${w.brakeType === 'disc' ? `
              <div class="field" style="margin-bottom:10px">
                <label><span class="label-main">Disc Mount Standard${infoBtnHTML('hub.discMount', 'Disc Mount')}</span></label>
                <div class="split-bar">
                  <button type="button" class="chip ${w.hub.discMount === '6-bolt' ? 'active' : ''}" data-action="set-disc-mount" data-val="6-bolt">ISO 6-Bolt (44 mm BCD)</button>
                  <button type="button" class="chip ${w.hub.discMount === 'centerlock' ? 'active' : ''}" data-action="set-disc-mount" data-val="centerlock">Centerlock (35 mm)</button>
                  ${w.hub.discMount === 'centerlock' ? `
                    <select data-select="hub.centerlockLockring" style="width:auto; min-height:28px; padding:2px 6px; border:1px solid var(--border); border-radius:6px; font-size:12px">
                      <option value="external" ${w.hub.centerlockLockring === 'external' ? 'selected' : ''}>External lockring</option>
                      <option value="internal" ${w.hub.centerlockLockring === 'internal' ? 'selected' : ''}>Internal lockring</option>
                    </select>` : ''}
                  ${w.hub.discMount ? `<button type="button" class="chip" data-action="apply-disc-estimate">Estimate Rotor Plane &amp; r_L</button>` : ''}
                </div>
              </div>` : ''}
            <div class="divider"></div>
            <div class="muted" style="margin-bottom:5px; font-size:11.5px"><b>Opt-In ISO 5775 Rim Size &amp; Depth Estimates</b> (flagged <code>Estimate</code> — manual values always override):</div>
            <div class="preset-bar">
              <button type="button" class="chip ${w.rim.wheelSizeBSD === 622 ? 'active' : ''}" data-action="set-bsd" data-val="622">700c / 29" (622)</button>
              <button type="button" class="chip ${w.rim.wheelSizeBSD === 584 ? 'active' : ''}" data-action="set-bsd" data-val="584">650b / 27.5" (584)</button>
              <button type="button" class="chip ${w.rim.wheelSizeBSD === 559 ? 'active' : ''}" data-action="set-bsd" data-val="559">26" (559)</button>
              ${w.rim.wheelSizeBSD ? `<button type="button" class="chip" data-action="apply-bsd-depth-estimate">Estimate Inner Ø &amp; ERD</button>` : ''}
            </div>
            <div class="preset-bar">${rimPresets}</div>
            <div class="muted" style="margin-bottom:5px; font-size:11.5px"><b>Opt-In Hub OLD Standards</b> (${wName}):</div>
            <div class="preset-bar">${hubPresets}</div>
          </div>

          <div class="card">
            <div class="card-header">
              <h3>Rim Measurements</h3>
              <span class="mono muted" id="kpi-derived-R">R = ${isNum(ev.derived.derivedR) ? `${fmt(ev.derived.derivedR, 2)} mm` : '—'}</span>
            </div>
            <div class="field-grid">
              ${wheelNumFieldHTML(w, 'rim.rimDepth', 'Rim Depth', 'mm', 'Outer lip to inner nose')}
              ${wheelNumFieldHTML(w, 'rim.innerRimDiameter', 'Inner Rim Diameter', 'mm', 'Across inner spoke-bed nose')}
              ${wheelNumFieldHTML(w, 'rim.rimWidthAtContact', 'Rim Width at Contact', 'mm', 'Required — never estimated')}
              ${wheelNumFieldHTML(w, 'rim.rimOverlap', 'Cover Overlap onto Rim', 'mm', 'R = InnerDia/2 + Overlap')}
              ${wheelNumFieldHTML(w, 'rim.rimLateralOffset', 'Rim Lateral Body Offset', 'mm', '0 = centered; + Right (DS)')}
              ${wheelNumFieldHTML(w, 'rim.spokeBedOffset', 'Spoke-Bed Offset', 'mm', 'Required — 0 = symmetric')}
              ${wheelNumFieldHTML(w, 'rim.erd', 'Effective Rim Dia (ERD)', 'mm', 'For 3D spoke truss')}
              ${w.brakeType === 'rim' ? wheelNumFieldHTML(w, 'rim.rimBrakeTrackHeight', 'Rim Brake Track Height', 'mm', 'Stay clear of pads') : ''}
            </div>
          </div>

          <div class="card">
            <div class="card-header">
              <h3><span class="label-main">Hub &amp; Cone Height (h)${infoBtnHTML('hub.flangeEntryMode', 'Direct CTF vs From LTF')}</span></h3>
              <div class="seg-group">
                <button type="button" class="${w.hub.flangeEntryMode === 'ctf' ? 'active' : ''}" data-action="set-flange-mode" data-val="ctf">Direct CTF</button>
                <button type="button" class="${w.hub.flangeEntryMode === 'ltf' ? 'active' : ''}" data-action="set-flange-mode" data-val="ltf">From LTF</button>
              </div>
            </div>
            <div class="field-grid">
              ${wheelNumFieldHTML(w, 'hub.old', 'Hub OLD (Over-Locknut)', 'mm', '100/130/135/142/148')}
              ${wheelNumFieldHTML(w, 'hub.flangeThickness', 'Flange Thickness', 'mm', '0 for centerline model')}
              ${w.hub.flangeEntryMode === 'ctf'
                ? wheelNumFieldHTML(w, 'hub.ctfLeft', 'Left CTF (NDS)', 'mm', 'Centre to left flange')
                : wheelNumFieldHTML(w, 'hub.ltfLeft', 'Left LTF (NDS)', 'mm', 'Left locknut to flange')}
              ${w.hub.flangeEntryMode === 'ctf'
                ? wheelNumFieldHTML(w, 'hub.ctfRight', 'Right CTF (DS)', 'mm', 'Centre to right flange')
                : wheelNumFieldHTML(w, 'hub.ltfRight', 'Right LTF (DS)', 'mm', 'Right locknut to flange')}
              ${wheelNumFieldHTML(w, 'hub.standoffLeft', 'Left Standoff', 'mm', '0 = flange centre')}
              ${wheelNumFieldHTML(w, 'hub.standoffRight', 'Right Standoff', 'mm', '0 = flange centre')}
              ${wheelNumFieldHTML(w, 'hub.pcdLeft', 'Left Flange PCD', 'mm', 'Spoke-hole circle Ø')}
              ${wheelNumFieldHTML(w, 'hub.pcdRight', 'Right Flange PCD', 'mm', 'Spoke-hole circle Ø')}
            </div>
          </div>

          <div class="card">
            <div class="card-header"><h3>Left &amp; Right Cover Cone Inputs</h3></div>
            <div class="grid-2">
              <div style="border:1px solid #bfdbfe; border-radius:8px; padding:10px; background:#f8fbff">
                <div class="split-bar" style="justify-content:space-between; margin-bottom:8px">
                  <span class="badge left">Left (NDS)</span>
                  <span class="label-main"><label class="toggle-pill"><input type="checkbox" data-toggle="cone.left.directMode" ${w.cone.left.directMode ? 'checked' : ''}> Direct R/h</label>${infoBtnHTML('cone.directMode', 'Direct R/h')}</span>
                </div>
                <div class="field-grid cols-1">
                  ${wheelNumFieldHTML(w, 'cone.left.r', 'Centre Hole Radius r_L', 'mm', 'Clears hub/rotor')}
                  ${w.cone.left.directMode ? wheelNumFieldHTML(w, 'cone.left.directR', 'Direct Outer Radius R_L', 'mm') : ''}
                  ${w.cone.left.directMode ? wheelNumFieldHTML(w, 'cone.left.directH', 'Direct Cone Height h_L', 'mm') : ''}
                </div>
              </div>
              <div style="border:1px solid #fecaca; border-radius:8px; padding:10px; background:#fffafa">
                <div class="split-bar" style="justify-content:space-between; margin-bottom:8px">
                  <span class="badge right">Right (DS)</span>
                  <span class="label-main"><label class="toggle-pill"><input type="checkbox" data-toggle="cone.right.directMode" ${w.cone.right.directMode ? 'checked' : ''}> Direct R/h</label>${infoBtnHTML('cone.directMode', 'Direct R/h')}</span>
                </div>
                <div class="field-grid cols-1">
                  ${wheelNumFieldHTML(w, 'cone.right.r', 'Centre Hole Radius r_R', 'mm', 'Clears freehub/cog')}
                  ${w.cone.right.directMode ? wheelNumFieldHTML(w, 'cone.right.directR', 'Direct Outer Radius R_R', 'mm') : ''}
                  ${w.cone.right.directMode ? wheelNumFieldHTML(w, 'cone.right.directH', 'Direct Cone Height h_R', 'mm') : ''}
                </div>
              </div>
            </div>
          </div>
        </div>
        <div id="cone-live-results">${renderConeLiveResultsHTML(w, ev)}</div>
      </div>`;
  };

  const renderSpokesLiveTableHTML = (w: WheelConfig, ev: WheelEvaluation): string => {
    if (!ev.spokeModel.valid || !ev.spokeModel.summary) {
      const spPreview = buildSpokePreview3D(w, ev.derived);
      if (spPreview.active) {
        return `<div class="callout warn" style="font-size:12.5px">
          <b>Live Preview Active (${spPreview.count} spokes in 3D)</b> — α_L = ${fmt(spPreview.alphaLeft, 1)}°, α_R = ${fmt(spPreview.alphaRight, 1)}°.
          <div style="margin-top:4px">Still needed for <b>exact</b> clearance table &amp; export: <b>${esc(spPreview.previewOnlyFields.join(', '))}</b></div>
        </div>`;
      }
      return `<div class="muted">Enter Total Spoke Count to preview spokes live in 3D. Complete Hub OLD/CTF, PCD, ERD, Crosses, and Spoke Diameter for exact clearance math.</div>`;
    }
    const sm = ev.spokeModel.summary;
    const sc = ev.spokeClearances?.summary ?? { left: null, right: null };
    const safety = w.clearance.minSafetyMargin.value ?? 0;

    const kpis = `
      <div class="kpi-row">
        <div class="kpi"><div class="k-label">Angle α L / R</div><div class="k-val">${fmt(sm.left.alphaDeg, 1)}° / ${fmt(sm.right.alphaDeg, 1)}°</div><div class="k-sub">720×crosses/N</div></div>
        <div class="kpi"><div class="k-label">Rinard Spoke Len L</div><div class="k-val">${fmt(sm.left.rinardLengthAdjusted, 2)} mm</div><div class="k-sub">${sm.left.spokeHoleDeduction > 0 ? `−${fmt(sm.left.spokeHoleDeduction, 2)} hole` : `raw ${fmt(sm.left.rinardLength, 2)}`}</div></div>
        <div class="kpi"><div class="k-label">Rinard Spoke Len R</div><div class="k-val">${fmt(sm.right.rinardLengthAdjusted, 2)} mm</div><div class="k-sub">${sm.right.spokeHoleDeduction > 0 ? `−${fmt(sm.right.spokeHoleDeduction, 2)} hole` : `raw ${fmt(sm.right.rinardLength, 2)}`}</div></div>
        <div class="kpi"><div class="k-label">Min Clr L / R</div><div class="k-val">${sc.left ? fmt(sc.left.minClearance, 2) : '—'} / ${sc.right ? fmt(sc.right.minClearance, 2) : '—'}</div><div class="k-sub">mm (≥ ${fmt(safety, 1)})</div></div>
      </div>`;

    if (!ev.spokeClearances) return kpis + `<div class="muted">Enter Left/Right cover radii to compute 3D spoke-to-cone clearance.</div>`;

    const rows = ev.spokeClearances.perSpoke.map(r => {
      const bad = r.minClearance < safety;
      const hit = ui.cam3d.highlightedSpokeId && r.spokeId.toUpperCase() === ui.cam3d.highlightedSpokeId.toUpperCase();
      return `<tr data-spoke-id="${esc(r.spokeId)}" class="${bad ? 'row-err' : ''}${hit ? ' search-highlight' : ''}">
        <td class="mono"><b>${r.spokeId}</b></td>
        <td>${r.side === 'left' ? 'Left' : 'Right'} · ${esc(r.direction ?? '')}</td>
        <td>${esc(r.headType ?? '')}</td>
        <td class="mono">${isNum(r.atRadius) ? `${fmt(r.atRadius, 1)} mm` : '—'}</td>
        <td class="mono"><b>${isNum(r.minClearance) ? `${fmt(r.minClearance, 2)} mm` : 'No overlap'}</b></td>
        <td>${bad ? '<span class="badge err">COLLISION</span>' : '<span class="badge ok">Clear</span>'}</td>
      </tr>`;
    }).join('');
    return `${kpis}<div class="table-wrap" style="max-height:360px; overflow-y:auto"><table class="data-table"><thead><tr><th>Spoke</th><th>Side / Dir</th><th>Head</th><th>Closest at ρ</th><th>3D Clr</th><th>Status</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  };

  const renderSpokes3DTabHTML = (): string => {
    const w = activeWheel();
    const ev = activeEval();
    const L = ui.cam3d.layers;
    return `
      <div class="grid-workbench">
        <div>
          <div class="card">
            <div class="card-header"><h2>3D Spoke Truss Inputs (${w.key === 'front' ? 'Front' : 'Rear'})</h2></div>
            <div class="field-grid">
              ${wheelNumFieldHTML(w, 'spokes.count', 'Total Spoke Count N', 'spokes', 'e.g. 24, 28, 32, 36')}
              ${wheelNumFieldHTML(w, 'spokes.spokeDiameter', 'Spoke Diameter', 'mm', 'e.g. 2.0 (14G)')}
              ${wheelNumFieldHTML(w, 'spokes.crossesLeft', 'Left Crosses / Side', 'x', '0, 1, 2, 3, 4')}
              ${wheelNumFieldHTML(w, 'spokes.crossesRight', 'Right Crosses / Side', 'x', '0, 1, 2, 3, 4')}
              ${wheelNumFieldHTML(w, 'hub.pcdLeft', 'Left Flange PCD', 'mm')}
              ${wheelNumFieldHTML(w, 'hub.pcdRight', 'Right Flange PCD', 'mm')}
              ${wheelNumFieldHTML(w, 'rim.erd', 'Effective Rim Dia (ERD)', 'mm')}
              ${wheelNumFieldHTML(w, 'hub.flangeThickness', 'Flange Thickness', 'mm')}
              ${wheelNumFieldHTML(w, 'hub.spokeHoleDiameter', 'Spoke-Hole Dia (opt.)', 'mm', 'Subtracts d/2 from Rinard')}
            </div>
            <div class="field" style="margin-top:10px">
              <label><span class="label-main">Spoke Head Lacing Style${infoBtnHTML('spokes.lacingStyle', 'Spoke Head Lacing Style')}</span></label>
              <div class="split-bar">
                <button type="button" class="chip ${w.spokes.lacingStyle === 'alternating' ? 'active' : ''}" data-action="set-lacing" data-val="alternating">Alternating</button>
                <button type="button" class="chip ${w.spokes.lacingStyle === 'heads-in' ? 'active' : ''}" data-action="set-lacing" data-val="heads-in">All Heads-In</button>
                <button type="button" class="chip ${w.spokes.lacingStyle === 'heads-out' ? 'active' : ''}" data-action="set-lacing" data-val="heads-out">All Heads-Out</button>
              </div>
            </div>
          </div>
          <div class="card">
            <div class="card-header"><h3>Spoke Length &amp; Clearance Report</h3></div>
            <div id="spokes-live-table">${renderSpokesLiveTableHTML(w, ev)}</div>
          </div>
        </div>
        <div class="card sticky-pane">
          <div class="card-header">
            <h2>Live Interactive 3D Preview</h2>
            <div class="split-bar">
              <button type="button" class="chip" data-action="cam-preset" data-val="iso">Iso</button>
              <button type="button" class="chip" data-action="cam-preset" data-val="side">Side</button>
              <button type="button" class="chip" data-action="cam-preset" data-val="left">Left</button>
              <button type="button" class="chip" data-action="cam-preset" data-val="right">Right</button>
              <button type="button" class="chip" data-action="cam-zoom" data-val="in">+</button>
              <button type="button" class="chip" data-action="cam-zoom" data-val="out">−</button>
            </div>
          </div>
          <div class="viewport-toolbar"><div class="split-bar">
            <label class="toggle-pill"><input type="checkbox" data-layer3d="leftCone" ${L.leftCone ? 'checked' : ''}> Left Cone</label>
            <label class="toggle-pill"><input type="checkbox" data-layer3d="rightCone" ${L.rightCone ? 'checked' : ''}> Right Cone</label>
            <label class="toggle-pill"><input type="checkbox" data-layer3d="spokes" ${L.spokes ? 'checked' : ''}> Spokes</label>
            <label class="toggle-pill"><input type="checkbox" data-layer3d="rim" ${L.rim ? 'checked' : ''}> Rim</label>
            <label class="toggle-pill"><input type="checkbox" data-layer3d="hub" ${L.hub ? 'checked' : ''}> Hub</label>
            <label class="toggle-pill"><input type="checkbox" data-layer3d="brakes" ${L.brakes ? 'checked' : ''}> Rotor</label>
            <label class="toggle-pill"><input type="checkbox" data-layer3d="cassette" ${L.cassette ? 'checked' : ''}> Cassette</label>
            <label class="toggle-pill"><input type="checkbox" data-layer3d="screws" ${L.screws ? 'checked' : ''}> Screws</label>
            <label class="toggle-pill"><input type="checkbox" data-layer3d="valve" ${L.valve ? 'checked' : ''}> Valve</label>
          </div></div>
          <div class="canvas-wrap" style="height:500px"><canvas id="canvas-3d"></canvas></div>
        </div>
      </div>`;
  };

  const renderClearanceLiveSummaryHTML = (w: WheelConfig, ev: WheelEvaluation): string => {
    const compRows = ev.componentClearances.checks.map(ch => `
      <tr data-clearance-comp="${esc(ch.component)}" class="${ch.status === 'collision' ? 'row-err' : 'row-ok'}">
        <td><b>${esc(ch.component)}</b></td>
        <td class="mono">${isNum(ch.clearance) ? `${fmt(ch.clearance, 2)} mm` : '∞'}</td>
        <td>${ch.status === 'collision' ? '<span class="badge err">COLLISION</span>' : '<span class="badge ok">Clear</span>'}</td>
        <td class="muted">${esc(ch.note)}</td>
      </tr>`).join('');
    const safety = w.clearance.minSafetyMargin.value ?? 0;
    const spokeRows = (['left', 'right'] as SideKey[]).map(sk => {
      const s = ev.spokeClearances?.summary[sk];
      if (!s || !s.worstSpoke || !isNum(s.minClearance)) return '';
      const bad = s.minClearance < safety;
      return `<tr class="${bad ? 'row-err' : 'row-ok'}">
        <td><b>3D Spokes (${sk === 'left' ? 'Left NDS' : 'Right DS'})</b></td>
        <td class="mono">${fmt(s.minClearance, 2)} mm</td>
        <td>${bad ? '<span class="badge err">COLLISION</span>' : '<span class="badge ok">Clear</span>'}</td>
        <td class="muted">Worst: ${s.worstSpoke.spokeId} at ρ = ${fmt(s.worstSpoke.atRadius, 1)} mm</td>
      </tr>`;
    }).join('');

    let csHTML = '';
    const cs = ev.chicagoScrews;
    if (cs.enabled) {
      const barrelRows = cs.barrelSolutions.map(b => {
        const isSel = Boolean(cs.activeSolution && Math.abs(cs.activeSolution.barrelLength - b.barrelLength) < 1e-6);
        const tag = b.feasible ? 'Fits' : (b.status.includes('too short') ? 'Too short' : 'Too long');
        return `<tr class="${b.feasible ? (isSel ? 'row-ok' : '') : 'row-warn'}">
          <td class="mono"><b>${fmt(b.barrelLength, 1)} mm</b></td>
          <td class="mono">${isNum(b.x) ? `${fmt(b.x, 2)} mm` : '—'}</td>
          <td class="mono">${isNum(b.innerGap) ? `${fmt(b.innerGap, 2)} mm` : '—'}</td>
          <td>${b.feasible ? '<span class="badge ok">Fits</span>' : `<span class="badge warn">${tag}</span><div class="muted" style="font-size:11px; margin-top:2px; white-space:normal">${esc(b.status)}</div>`}</td>
          <td>${b.feasible ? `<button type="button" class="chip ${isSel ? 'active' : ''}" data-action="select-barrel" data-val="${b.barrelLength}">${isSel ? 'Active' : 'Use'}</button>` : '—'}</td>
        </tr>`;
      }).join('');
      const holeRows = cs.screws.map(s => `
        <tr data-screw-index="${s.index}" class="${s.issues.length ? 'row-err' : ''}">
          <td class="mono">#${s.index}</td>
          <td class="mono">${fmt(s.wheelAngleDeg, 2)}°</td>
          <td class="mono">${fmt(s.minSpokeClear, 2)} mm (${s.nearestSpoke ?? '—'})</td>
          <td class="mono">L: ${fmt(s.leftFlat.flatAngleDeg, 1)}° @ ${fmt(s.leftFlat.flatRadius, 1)}</td>
          <td class="mono">R: ${fmt(s.rightFlat.flatAngleDeg, 1)}° @ ${fmt(s.rightFlat.flatRadius, 1)}</td>
        </tr>`).join('');
      csHTML = `
        <div class="card">
          <div class="card-header"><h3>Chicago Screw Barrel Solutions</h3>${isNum(cs.feasibleGripMin) ? `<span class="badge neutral">Valid: ${fmt(cs.feasibleGripMin, 1)}–${fmt(cs.feasibleGripMax, 1)} mm</span>` : ''}</div>
          ${barrelRows ? `<div class="table-wrap"><table class="data-table"><thead><tr><th>Barrel</th><th>Solved x</th><th>Gap</th><th>Fit</th><th>Select</th></tr></thead><tbody>${barrelRows}</tbody></table></div>` : '<div class="muted">Enter barrel lengths to solve fit radii.</div>'}
          ${holeRows && cs.activeSolution ? `
            <div class="divider"></div>
            <div class="split-bar" style="justify-content:space-between; margin-bottom:6px">
              <b>Mapped Screw Holes (x = ${fmt(cs.activeSolution.x, 2)} mm)</b>
              <span class="badge ${cs.isPerfectlyBalanced ? 'ok' : 'warn'}">${cs.isPerfectlyBalanced ? 'Balanced (0.0%)' : `Imbalance ${((cs.imbalanceMagnitude ?? 0) * 100).toFixed(1)}%`}</span>
            </div>
            <div class="table-wrap"><table class="data-table"><thead><tr><th>#</th><th>Wheel θ</th><th>Min Spoke Clr</th><th>Left Flat</th><th>Right Flat</th></tr></thead><tbody>${holeRows}</tbody></table></div>` : ''}
        </div>`;
    }

    return `
      <div class="card">
        <div class="card-header"><h3>Live Clearance Verdict</h3></div>
        ${ev.collisions.length ? `<div class="callout err"><b>Blocking Collisions (${ev.collisions.length})</b><ul>${ev.collisions.map(c => `<li>${esc(c)}</li>`).join('')}</ul></div>` : ''}
        ${ev.warnings.length ? `<div class="callout warn"><b>Advisories</b><ul>${ev.warnings.map(c => `<li>${esc(c)}</li>`).join('')}</ul></div>` : ''}
        <div class="table-wrap"><table class="data-table"><thead><tr><th>Subsystem</th><th>Min Clr</th><th>Status</th><th>Detail</th></tr></thead><tbody>${spokeRows}${compRows || '<tr><td colspan="4" class="muted">Enter brake/cassette/spoke measurements to verify clearances.</td></tr>'}</tbody></table></div>
      </div>${csHTML}`;
  };

  const renderClearanceTabHTML = (): string => {
    const w = activeWheel();
    const ev = activeEval();
    return `
      <div class="grid-2">
        <div>
          <div class="card">
            <div class="card-header"><h2>Clearances — ${w.key === 'front' ? 'Front' : 'Rear'} Wheel</h2></div>
            <div class="field-grid">${wheelNumFieldHTML(w, 'clearance.minSafetyMargin', 'Minimum Safety Margin', 'mm', '0 = touch; 1–2 rec.')}</div>
            ${w.brakeType === 'disc' ? `
              <div class="divider"></div>
              <div class="split-bar" style="justify-content:space-between; margin-bottom:6px">
                <b>Disc Brake Rotor &amp; Caliper (Left / NDS)</b>
                <div class="split-bar">
                  ${[140, 160, 180, 203].map(d => `<button type="button" class="chip" data-action="prefill-rotor" data-dia="${d}">Ø${d}</button>`).join('')}
                </div>
              </div>
              <div class="field-grid">
                ${wheelNumFieldHTML(w, 'clearance.rotor.diameter', 'Rotor Diameter', 'mm')}
                ${wheelNumFieldHTML(w, 'clearance.rotor.innerFaceFromLeftLocknut', 'Rotor Inner Face (L)', 'mm', 'Std ~15.4, Boost ~20.4')}
                ${wheelNumFieldHTML(w, 'clearance.caliper.innerRadius', 'Caliper Inner Radius', 'mm')}
                ${wheelNumFieldHTML(w, 'clearance.caliper.outerRadius', 'Caliper Outer Radius', 'mm')}
                ${wheelNumFieldHTML(w, 'clearance.caliper.inboardFaceFromLeftLocknut', 'Caliper Inboard (L)', 'mm', 'Required — non-derivable')}
              </div>` : ''}
            ${w.key === 'rear' ? `
              <div class="divider"></div>
              <div class="split-bar" style="justify-content:space-between; margin-bottom:6px">
                <b>Cassette &amp; Derailleur (Rear Right / DS)</b>
                <button type="button" class="chip" data-action="estimate-cog">Estimate Ø from Teeth</button>
              </div>
              <div class="field" style="margin-bottom:8px">
                <label><span class="label-main">Freehub Standard (Opt-in Estimate)${infoBtnHTML('clearance.cassette.freehubStandard', 'Freehub Standard')}</span></label>
                <div class="split-bar">
                  <select data-select="clearance.cassette.freehubStandard" style="flex:1; min-height:32px; padding:4px 8px; border:1px solid var(--border); border-radius:6px">
                    <option value="">Select freehub to estimate plane…</option>
                    ${Object.values(FREEHUB_SPECS).map(s => `<option value="${s.id}" ${w.clearance.cassette.freehubStandard === s.id ? 'selected' : ''}>${esc(s.label)}</option>`).join('')}
                  </select>
                  <button type="button" class="chip" data-action="apply-freehub-estimate" ${w.clearance.cassette.freehubStandard ? '' : 'disabled'}>Estimate Plane</button>
                </div>
              </div>
              <div class="field-grid">
                ${wheelNumFieldHTML(w, 'clearance.cassette.largestCogTeeth', 'Largest Cog Teeth', 'T', 'Optional helper')}
                ${wheelNumFieldHTML(w, 'clearance.cassette.largestCogDiameter', 'Largest Cog Dia', 'mm')}
                ${wheelNumFieldHTML(w, 'clearance.cassette.inboardFaceFromRightLocknut', 'Cassette Inboard (R)', 'mm')}
                ${wheelNumFieldHTML(w, 'clearance.cassette.derailleurClearanceMargin', 'Derailleur Margin', 'mm', '0 if single-speed')}
              </div>` : ''}
          </div>

          <div class="card">
            <div class="card-header"><h3>Valve &amp; Spoke-Aligned Attachment Holes</h3></div>
            <div class="field-grid">
              ${wheelNumFieldHTML(w, 'clearance.valve.angleDeg', 'Valve Angle', 'deg', '0° = 12 o’clock')}
              ${wheelNumFieldHTML(w, 'clearance.valve.holeCenterRadius', 'Valve Center Radius', 'mm')}
              ${wheelNumFieldHTML(w, 'clearance.valve.holeDiameter', 'Valve Hole Diameter', 'mm')}
              <div class="field">
                <label><span class="label-main">Valve Cutout Side${infoBtnHTML('clearance.valve.accessSide', 'Valve Cutout Side')}</span></label>
                <div class="input-row"><select data-select="clearance.valve.accessSide">
                  <option value="left" ${w.clearance.valve.accessSide === 'left' ? 'selected' : ''}>Left Cutout + Right Mark</option>
                  <option value="right" ${w.clearance.valve.accessSide === 'right' ? 'selected' : ''}>Right Cutout + Left Mark</option>
                  <option value="both" ${w.clearance.valve.accessSide === 'both' ? 'selected' : ''}>Both Sides Cutout</option>
                </select></div>
              </div>
            </div>
            <div class="divider"></div>
            <div class="split-bar" style="justify-content:space-between; margin-bottom:8px">
              <b class="label-main">Spoke-Aligned Attachment Holes${infoBtnHTML('clearance.attachmentHoles.enabled', 'Attachment Holes')}</b>
              <label class="toggle-pill"><input type="checkbox" data-toggle="clearance.attachmentHoles.enabled" ${w.clearance.attachmentHoles.enabled ? 'checked' : ''}> Enable</label>
            </div>
            ${w.clearance.attachmentHoles.enabled ? `<div class="field-grid">
              ${wheelNumFieldHTML(w, 'clearance.attachmentHoles.radius', 'Attachment Radius', 'mm')}
              ${wheelNumFieldHTML(w, 'clearance.attachmentHoles.holeDiameter', 'Hole Diameter', 'mm')}
              ${wheelNumFieldHTML(w, 'clearance.attachmentHoles.everyNthSpoke', 'Every Nth Spoke', 'stride')}
              <div class="field"><label><span class="label-main">Pattern${infoBtnHTML('clearance.attachmentHoles.pattern', 'Pattern')}</span></label>
                <div class="input-row"><select data-select="clearance.attachmentHoles.pattern">
                  <option value="flanking-pair" ${w.clearance.attachmentHoles.pattern === 'flanking-pair' ? 'selected' : ''}>Flanking Pair</option>
                  <option value="on-spoke" ${w.clearance.attachmentHoles.pattern === 'on-spoke' ? 'selected' : ''}>Single On Spoke</option>
                </select></div></div>
              ${w.clearance.attachmentHoles.pattern === 'flanking-pair' ? wheelNumFieldHTML(w, 'clearance.attachmentHoles.flankOffset', 'Flanking Offset', 'mm') : ''}
            </div>` : '<div class="muted">Disabled — enable to add zip-tie holes aligned to crossed spokes.</div>'}
          </div>

          <div class="card">
            <div class="card-header">
              <h3><span class="label-main">Butt Seam &amp; Backing Strip${infoBtnHTML('seam.stripType', 'Backing Strip')}</span></h3>
              <div class="seg-group">
                <button type="button" class="${w.seam.stripType === 'conformal' ? 'active' : ''}" data-action="set-strip-type" data-val="conformal">Conformal</button>
                <button type="button" class="${w.seam.stripType === 'straight' ? 'active' : ''}" data-action="set-strip-type" data-val="straight">Straight</button>
              </div>
            </div>
            <div class="field-grid">
              ${wheelNumFieldHTML(w, 'seam.angleDeg', 'Seam Angle', 'deg', 'Opposite valve (180°)')}
              ${wheelNumFieldHTML(w, 'seam.stripWidth', 'Strip Width', 'mm')}
              ${wheelNumFieldHTML(w, 'seam.holeEdgeOffset', 'Hole Edge Offset', 'mm')}
              ${wheelNumFieldHTML(w, 'seam.holeCountPerSide', 'Hole Pairs', 'pairs')}
              ${wheelNumFieldHTML(w, 'seam.holeDiameter', 'Seam Hole Dia', 'mm')}
              ${wheelNumFieldHTML(w, 'seam.innerInset', 'Inner Inset (from p)', 'mm')}
              ${wheelNumFieldHTML(w, 'seam.outerInset', 'Outer Inset (from P)', 'mm')}
            </div>
          </div>
        </div>

        <div>
          <div class="card">
            <div class="card-header">
              <h2><span class="label-main">Chicago Screws${infoBtnHTML('chicagoScrews.enabled', 'Chicago Screws')}</span></h2>
              <label class="toggle-pill"><input type="checkbox" data-toggle="chicagoScrews.enabled" ${w.chicagoScrews.enabled ? 'checked' : ''}> Enable</label>
            </div>
            <div class="callout warn" style="font-size:12px"><b>Warning:</b> Do not use chemical threadlocker (Loctite) on plastic covers (stress cracking).</div>
            ${w.chicagoScrews.enabled ? `
              <div class="field" style="margin-bottom:10px">
                <label><span class="label-main">Available Barrel Lengths (mm)${infoBtnHTML('chicagoScrews.barrelLengths', 'Barrel Lengths')}</span>
                  <span class="prov ${w.chicagoScrews.barrelLengths.length ? 'measured' : 'unset'}" data-prov="wheel.chicagoScrews.barrelLengths">${w.chicagoScrews.barrelLengths.length ? `${w.chicagoScrews.barrelLengths.length} sizes` : 'Unset'}</span></label>
                <div class="input-row has-unit"><input type="text" data-bind="wheel.chicagoScrews.barrelLengthsText" value="${esc(w.chicagoScrews.barrelLengthsText || w.chicagoScrews.barrelLengths.join(', '))}" placeholder="e.g. 20, 28, 34, 40"><span class="unit">mm</span></div>
              </div>
              <div class="field-grid">
                ${wheelNumFieldHTML(w, 'chicagoScrews.headDiameter', 'Head Diameter', 'mm')}
                ${wheelNumFieldHTML(w, 'chicagoScrews.barrelDiameter', 'Barrel Diameter', 'mm')}
                ${wheelNumFieldHTML(w, 'chicagoScrews.count', 'Number of Screws', 'pcs')}
                ${wheelNumFieldHTML(w, 'chicagoScrews.rimEdgeMargin', 'Rim Edge Margin', 'mm')}
                ${wheelNumFieldHTML(w, 'chicagoScrews.holeClearanceExtra', 'Drill Clearance', 'mm')}
              </div>` : '<div class="muted">Enable to solve fit radii for available barrel lengths and map balanced holes to both flat patterns.</div>'}
          </div>
          <div id="clearance-live-summary">${renderClearanceLiveSummaryHTML(w, ev)}</div>
        </div>
      </div>`;
  };

  const renderSheetStatsHTML = () => {
    const sh = store.project.sheet;
    return `
      ${!isNum(sh.cuttingGap) || !isNum(sh.edgeMargin) ? '<div class="callout warn">Enter explicit <b>Cutting Gap</b> and <b>Edge Margin</b> (mm) before auto-nesting or exporting the sheet.</div>' : ''}
      ${!sheetEval.valid ? `<div class="callout err"><b>Sheet Overlaps / Margin Violations (${sheetEval.overlaps.length})</b><ul>${sheetEval.overlaps.slice(0, 6).map(o => `<li>${esc(o.message)}</li>`).join('')}</ul></div>` : ''}
      <div class="kpi-row">
        <div class="kpi"><div class="k-label">Pieces</div><div class="k-val">${sheetEval.pieceCount}</div><div class="k-sub">${sheetEval.discCount} discs · ${sheetEval.stripCount} strips</div></div>
        <div class="kpi"><div class="k-label">Overlaps</div><div class="k-val" style="color:${sheetEval.overlaps.length ? 'var(--err)' : 'var(--ok)'}">${sheetEval.overlaps.length}</div><div class="k-sub">${sheetEval.valid ? 'Clear' : 'Blocks Export'}</div></div>
        <div class="kpi"><div class="k-label">Net Area</div><div class="k-val">${fmt(sheetEval.partsNetArea / 1e6, 3)} m²</div><div class="k-sub">Usable ${fmt(sheetEval.usableSheetArea / 1e6, 3)} m²</div></div>
        <div class="kpi"><div class="k-label">Waste %</div><div class="k-val">${fmt(sheetEval.wastePercent, 1)}%</div><div class="k-sub">${esc(ui.sheetNestInfo ?? 'Of usable sheet')}</div></div>
      </div>
      <div class="mono muted" style="font-size:11px; margin-bottom:8px">${esc(sheetEval.wasteFormula)}</div>`;
  };

  const renderSelectedSheetInspectorHTML = () => {
    const sh = store.project.sheet;
    const obj = ui.sheetSelection.kind === 'item'
      ? sh.items.find(i => i.id === ui.sheetSelection.id)
      : sh.cutouts.find(c => c.id === ui.sheetSelection.id);
    if (!obj) return '<div class="muted">Click or touch any item or cut-out to drag, rotate, resize, or delete.</div>';
    const numIn = (prop: string, lbl: string, val: number) => `
      <div class="field"><label><span>${lbl}</span></label><div class="input-row has-unit">
        <input type="text" inputmode="decimal" data-sheet-prop="${prop}" value="${fmt(val, 1)}"><span class="unit">${prop === 'rotationDeg' ? 'deg' : 'mm'}</span>
      </div></div>`;
    return `
      <div class="split-bar" style="justify-content:space-between; margin-bottom:8px"><b>${esc(obj.label)} (${obj.type})</b><button type="button" class="danger" data-action="sheet-delete-selected">Delete</button></div>
      <div class="field-grid cols-3">
        ${numIn('x', 'Center X', obj.x)}${numIn('y', 'Center Y', obj.y)}
        ${obj.type === 'disc' || obj.type === 'strip' ? numIn('rotationDeg', 'Rotation', obj.rotationDeg) : ''}
        ${obj.type === 'circle' || obj.type === 'cutout-circle' ? numIn('radius', 'Radius', obj.radius) : ''}
        ${obj.type === 'circle' ? numIn('innerRadius', 'Inner Hole', obj.innerRadius) : ''}
        ${obj.type === 'cutout-rect' ? numIn('width', 'Width', obj.width) + numIn('height', 'Height', obj.height) : ''}
      </div>
      ${obj.type === 'disc' || obj.type === 'strip' ? `<div class="split-bar" style="margin-top:8px"><button type="button" class="chip" data-action="sheet-rotate" data-delta="-15">↺ -15°</button><button type="button" class="chip" data-action="sheet-rotate" data-delta="15">↻ +15°</button><button type="button" class="chip" data-action="sheet-rotate" data-delta="90">↻ +90°</button></div>` : ''}`;
  };

  const renderSheetItemListHTML = () => {
    const sh = store.project.sheet;
    const bad = new Set(sheetEval.conflictingIds);
    const itemsHTML = sh.items.map(it => {
      const sel = ui.sheetSelection.kind === 'item' && ui.sheetSelection.id === it.id;
      const d = it.type === 'disc' ? `P=${fmt(it.P, 1)} W=${fmt(it.wedgeDeg, 1)}°` : (it.type === 'circle' ? `R=${fmt(it.radius, 1)}` : `${fmt(it.length, 0)}×${fmt(it.width, 0)}`);
      return `<div class="sheet-item-row ${sel ? 'selected' : ''} ${bad.has(it.id) ? 'overlap' : ''}" data-action="sheet-select" data-kind="item" data-id="${esc(it.id)}"><div><b>${esc(it.label)}</b> <span class="mono muted">${d}</span></div><button type="button" class="chip" data-action="sheet-remove-one" data-kind="item" data-id="${esc(it.id)}">✕</button></div>`;
    }).join('');
    const cutsHTML = sh.cutouts.map(c => {
      const sel = ui.sheetSelection.kind === 'cutout' && ui.sheetSelection.id === c.id;
      const d = c.type === 'cutout-circle' ? `R=${fmt(c.radius, 1)}` : `${fmt(c.width, 0)}×${fmt(c.height, 0)}`;
      return `<div class="sheet-item-row ${sel ? 'selected' : ''}" data-action="sheet-select" data-kind="cutout" data-id="${esc(c.id)}"><div><span class="badge err">Cut-out</span> <b>${esc(c.label)}</b> <span class="mono muted">${d}</span></div><button type="button" class="chip" data-action="sheet-remove-one" data-kind="cutout" data-id="${esc(c.id)}">✕</button></div>`;
    }).join('');
    return itemsHTML + cutsHTML || '<div class="muted">Sheet is empty. Add wheel covers, circles, or cut-outs below.</div>';
  };

  const renderSheetTabHTML = () => {
    const sh = store.project.sheet;
    const coverBtns = (['rear', 'front'] as WheelKey[]).flatMap(wk =>
      (['left', 'right'] as SideKey[]).map(sk => {
        const c = evals[wk].cones[sk];
        return `<button type="button" class="chip" data-action="sheet-add-cover" data-wheel="${wk}" data-side="${sk}" ${c.valid ? '' : 'disabled'}>+ ${wk === 'rear' ? 'Rear' : 'Front'} ${sk === 'left' ? 'Left' : 'Right'}${c.valid ? ` (P=${fmt(c.P, 0)})` : ''}</button>`;
      })
    ).join('');
    return `
      <div class="grid-workbench">
        <div>
          <div class="card">
            <div class="card-header"><h2>Sheet Stock &amp; Nesting Rules</h2></div>
            <div class="field-grid">
              ${sheetNumFieldHTML(sh, 'width', 'Sheet Width', 'mm', 'Default 1219 mm')}
              ${sheetNumFieldHTML(sh, 'height', 'Sheet Height', 'mm', 'Default 2438 mm')}
              ${sheetNumFieldHTML(sh, 'thickness', 'Sheet Thickness', 'mm', 'Default 1 mm')}
              <div class="field"><label><span class="label-main">Material${infoBtnHTML('sheet.material', 'Material')}</span></label><div class="input-row"><input type="text" data-bind="sheet.material" value="${esc(sh.material)}"></div></div>
              ${sheetNumFieldHTML(sh, 'cuttingGap', 'Cutting Gap', 'mm')}
              ${sheetNumFieldHTML(sh, 'edgeMargin', 'Edge Margin', 'mm')}
            </div>
            <div class="preset-bar" style="margin-top:8px">
              <button type="button" class="chip" data-action="sheet-gap-preset" data-gap="0" data-margin="0">0 / 0 mm</button>
              <button type="button" class="chip" data-action="sheet-gap-preset" data-gap="5" data-margin="10">5 / 10 mm</button>
              <button type="button" class="chip" data-action="sheet-gap-preset" data-gap="10" data-margin="15">10 / 15 mm</button>
            </div>
          </div>
          <div class="card">
            <div class="card-header"><h3>Add Parts &amp; Auto-Nest</h3></div>
            <div class="preset-bar">${coverBtns}</div>
            <div class="split-bar" style="margin-bottom:10px">
              <button type="button" data-action="sheet-add-circle">+ Custom Circle</button>
              <button type="button" data-action="sheet-add-cutout-circle">+ Circular Cut-out</button>
              <button type="button" data-action="sheet-add-cutout-rect">+ Rect Cut-out</button>
            </div>
            <div class="divider"></div>
            <div class="split-bar">
              <button type="button" class="primary" data-action="sheet-autonest-max">Auto-Nest Max Discs</button>
              <button type="button" data-action="sheet-autonest-current">Auto-Nest Current</button>
              <button type="button" class="danger" data-action="sheet-clear">Clear</button>
            </div>
          </div>
          <div class="card">
            <div class="card-header"><h3>Selected Item / Cut-out</h3></div>
            <div id="sheet-selected-inspector">${renderSelectedSheetInspectorHTML()}</div>
            <div class="divider"></div>
            <div style="max-height:240px; overflow-y:auto" id="sheet-item-list">${renderSheetItemListHTML()}</div>
          </div>
        </div>
        <div class="card">
          <div class="card-header"><h2>Interactive Sheet Layout</h2><span class="muted">100 mm grid · Undo/Redo coalesces drags</span></div>
          <div id="sheet-live-stats">${renderSheetStatsHTML()}</div>
          <div class="canvas-wrap light" style="height:560px"><canvas id="canvas-sheet"></canvas></div>
        </div>
      </div>`;
  };

  const renderFormulasTabHTML = (): string => {
    const w = activeWheel();
    const ev = activeEval();
    if (!ev.sensitivity && ev.cones.left.valid && ev.cones.right.valid) {
      ev.sensitivity = computeSensitivity1mm(w, store.project.sheet.thickness, ev);
    }
    const fmtD = (d: { plus: number | null; minus: number | null; max: number | null }, digits = 2, unit = 'mm') =>
      isNum(d.max) ? `${isNum(d.plus) ? `${d.plus >= 0 ? '+' : ''}${fmt(d.plus, digits)}` : '—'} / ${isNum(d.minus) ? `${d.minus >= 0 ? '+' : ''}${fmt(d.minus, digits)}` : '—'} ${unit}` : '—';
    const sensRows = (ev.sensitivity ?? []).map(r => `
      <tr>
        <td><b>${esc(r.label)}</b><div class="mono muted">Nominal: ${fmt(r.nominal, 2)} mm</div></td>
        <td class="mono">${fmtD(r.dL_L)}</td><td class="mono">${fmtD(r.dP_L)}</td>
        <td class="mono">${fmtD(r.dWedge_L, 2, '°')}</td><td class="mono">${fmtD(r.dGap_L)}</td>
        <td class="mono">${fmtD(r.dWedge_R, 2, '°')}</td><td class="mono">${fmtD(r.dSpokeClr_L)}</td>
        <td class="mono" style="${(r.dScrewX.max ?? 0) > 4 ? 'color:var(--warn); font-weight:700' : ''}">${fmtD(r.dScrewX)}</td>
      </tr>`).join('');
    const formulaCards = ev.formulas.map((f, idx) => `<div class="formula-item" data-formula-idx="${idx}"><div class="f-name">${esc(f.name)}</div><div class="f-sym">${esc(f.symbol)}</div><div class="f-sub">${esc(f.substituted)}</div></div>`).join('');
    return `
      <div class="card">
        <div class="card-header"><h2>Effect of ±1 mm Measurement Error (${w.key === 'front' ? 'Front' : 'Rear'})</h2></div>
        ${sensRows ? `<div class="table-wrap"><table class="data-table"><thead><tr><th>Input (±1 mm)</th><th>Δ L (L)</th><th>Δ P (L)</th><th>Δ Wedge (L)</th><th>Δ Gap (L)</th><th>Δ Wedge (R)</th><th>Δ Spoke Clr</th><th>Δ Screw x</th></tr></thead><tbody>${sensRows}</tbody></table></div>` : '<div class="muted">Complete both Left &amp; Right cone inputs to compute ±1 mm sensitivity.</div>'}
      </div>
      <div class="card"><div class="card-header"><h2>Substituted Formula Audit (${ev.formulas.length})</h2></div>${formulaCards || '<div class="muted">Enter wheel measurements to inspect live formulas.</div>'}</div>`;
  };

  const getExportScopeGate = (scope: ExportScope) => {
    if (scope === 'sheet') {
      const sh = store.project.sheet;
      const missing: string[] = [];
      const collisions: string[] = [];
      const unverified: string[] = [];
      if (!isNum(sh.width) || sh.width <= 0) missing.push('Sheet width (mm)');
      if (!isNum(sh.height) || sh.height <= 0) missing.push('Sheet height (mm)');
      if (!isNum(sh.thickness) || sh.thickness <= 0) missing.push('Sheet thickness (mm)');
      if (!isNum(sh.cuttingGap)) missing.push('Sheet cutting gap (mm)');
      if (!isNum(sh.edgeMargin)) missing.push('Sheet edge margin (mm)');
      if (sh.items.length === 0) missing.push('At least 1 piece placed on the sheet');
      const linked = new Set(sh.items.flatMap(i => (i.type === 'disc' && i.sourceWheel ? [i.sourceWheel] : [])));
      for (const wk of linked) {
        const wev = evals[wk];
        missing.push(...wev.missingInputs.map(m => `[${wk}] ${m.label}`));
        collisions.push(...wev.collisions.map(c => `[${wk}] ${c}`));
        if (wev.exportGate.requiresEstimateAck) {
          unverified.push(...wev.unverifiedEstimates.map(u => `[${wk}] ${u.label} (${u.value}) — ${u.source}`));
        }
      }
      collisions.push(...sheetEval.overlaps.map(o => `[Sheet] ${o.message}`));
      return { canExport: missing.length === 0 && collisions.length === 0 && unverified.length === 0, missing, collisions, unverified };
    }
    const [wk, sk] = scope.split('-') as [WheelKey, SideKey];
    const ev = evals[wk];
    return {
      canExport: ev.exportGate.canExport && ev.cones[sk].valid,
      missing: ev.missingInputs.map(m => m.label),
      collisions: ev.collisions,
      unverified: ev.exportGate.requiresEstimateAck ? ev.unverifiedEstimates.map(u => `${u.label} (${u.value}) — ${u.source}`) : []
    };
  };

  const buildSceneForScope = () => {
    if (ui.exportScope === 'sheet') {
      return buildExportScene({ mode: 'sheet', sheet: store.project.sheet, wheelEvals: evals });
    }
    const [wk, sk] = ui.exportScope.split('-') as [WheelKey, SideKey];
    const ev = evals[wk];
    const cone = ev.cones[sk];
    if (!cone.valid) throw new Error('Cone invalid');
    const screwHoles = ev.chicagoScrews.screws.map(s => ({ ...(sk === 'left' ? s.leftFlat : s.rightFlat), diameter: s.drillDiameter }));
    return buildExportScene({
      mode: 'single-cover',
      cone,
      seamData: ev.seams[sk],
      holesList: [...screwHoles, ...ev.valveAndAttachment.attachmentHoles[sk]],
      valveHole: ev.valveAndAttachment.valveHoles[sk],
      label: `${wk === 'front' ? 'Front' : 'Rear'} ${sk === 'left' ? 'Left (NDS)' : 'Right (DS)'}`
    });
  };

  const renderExportTabHTML = (): string => {
    const gate = getExportScopeGate(ui.exportScope);
    const po = ui.pdfOpts;
    const totalUnverified = evals.front.unverifiedEstimates.length + evals.rear.unverifiedEstimates.length;
    return `
      <div class="grid-2">
        <div class="card">
          <div class="card-header">
            <h2>Export 1:1 CAD &amp; Tiled PDF</h2>
            <span class="badge ${gate.canExport ? 'ok' : 'err'}">${gate.canExport ? 'GATE PASSED' : 'EXPORT BLOCKED'}</span>
          </div>
          <div class="field" style="margin-bottom:12px">
            <label><span class="label-main">Export Target${infoBtnHTML('export.scope', 'Export Target')}</span></label>
            <div class="split-bar">
              ${(['rear-left', 'rear-right', 'front-left', 'front-right', 'sheet'] as ExportScope[]).map(sc =>
                `<button type="button" class="chip ${ui.exportScope === sc ? 'active' : ''}" data-action="set-export-scope" data-val="${sc}">${sc === 'sheet' ? 'Full Nested Sheet' : sc.replace('-', ' ').toUpperCase()}</button>`
              ).join('')}
            </div>
          </div>
          ${totalUnverified > 0 ? `
            <div class="callout warn">
              <b>Standard Estimates Active (${totalUnverified} field(s)):</b>
              <label class="toggle-pill" style="margin-top:6px; display:inline-flex">
                <input type="checkbox" data-proj-toggle="estimatesAcknowledged" ${store.project.estimatesAcknowledged ? 'checked' : ''}>
                I verified these standard estimates (acknowledge for export)
              </label>
            </div>` : ''}
          ${!gate.canExport ? `<div class="callout err"><b>Export Blocked:</b>
            ${gate.collisions.length ? `<div style="margin-top:4px"><b>Collisions (${gate.collisions.length}):</b><ul>${gate.collisions.map(c => `<li>${esc(c)}</li>`).join('')}</ul></div>` : ''}
            ${gate.unverified.length ? `<div style="margin-top:4px"><b>Unverified Estimates (${gate.unverified.length}):</b><ul>${gate.unverified.slice(0, 8).map(u => `<li>${esc(u)}</li>`).join('')}</ul></div>` : ''}
            ${gate.missing.length ? `<div style="margin-top:4px"><b>Missing Inputs (${gate.missing.length}):</b><ul>${gate.missing.slice(0, 10).map(m => `<li>${esc(m)}</li>`).join('')}${gate.missing.length > 10 ? `<li>…and ${gate.missing.length - 10} more</li>` : ''}</ul></div>` : ''}
          </div>` : `<div class="callout ok"><b>All checks passed.</b> Outputs include exact 1:1 mm units and a <b>100.0 × 100.0 mm calibration square</b>.</div>`}
          <div class="divider"></div>
          <div class="field-grid cols-3" style="margin-bottom:12px">
            <div class="field"><label><span class="label-main">PDF Paper${infoBtnHTML('export.pdfOpts', 'PDF Options')}</span></label><div class="input-row"><select data-pdf-opt="paper">
              <option value="A4" ${po.paper === 'A4' ? 'selected' : ''}>A4 (210×297)</option>
              <option value="Letter" ${po.paper === 'Letter' ? 'selected' : ''}>Letter (215.9×279.4)</option>
              <option value="A3" ${po.paper === 'A3' ? 'selected' : ''}>A3 (297×420)</option>
            </select></div></div>
            <div class="field"><label><span>Orientation</span></label><div class="input-row"><select data-pdf-opt="orientation">
              <option value="portrait" ${po.orientation === 'portrait' ? 'selected' : ''}>Portrait</option>
              <option value="landscape" ${po.orientation === 'landscape' ? 'selected' : ''}>Landscape</option>
            </select></div></div>
            <div class="field"><label><span>Margin / Overlap</span></label><div class="split-bar">
              <input type="text" inputmode="decimal" style="width:58px; padding:6px; border:1px solid var(--border); border-radius:6px" data-pdf-opt="marginMm" value="${po.marginMm}">
              <span class="muted">/</span>
              <input type="text" inputmode="decimal" style="width:58px; padding:6px; border:1px solid var(--border); border-radius:6px" data-pdf-opt="overlapMm" value="${po.overlapMm}">
            </div></div>
          </div>
          <label class="toggle-pill" style="margin-bottom:14px"><input type="checkbox" data-pdf-toggle="skipBlank" ${po.skipBlank ? 'checked' : ''}> Skip blank PDF tiles</label>
          <div class="split-bar">
            <button type="button" class="primary" data-action="export-svg" ${gate.canExport ? '' : 'disabled'}>Export 1:1 SVG</button>
            <button type="button" class="primary" data-action="export-dxf" ${gate.canExport ? '' : 'disabled'}>Export 1:1 DXF</button>
            <button type="button" class="primary" data-action="export-pdf" ${gate.canExport ? '' : 'disabled'}>Export 1:1 Tiled PDF</button>
          </div>
        </div>
        <div class="card">
          <div class="card-header"><h2>Save / Load Project JSON (v2 + v1 Migration)</h2></div>
          <div class="field" style="margin-bottom:10px"><label><span>Project Name</span></label><div class="input-row"><input type="text" data-bind="project.name" value="${esc(store.project.name)}"></div></div>
          <p class="muted">Saves full <code>discsmith-project-v2</code> JSON including provenance tags. Loading legacy <code>discsmith-project-v1</code> files automatically migrates them safely!</p>
          <div class="split-bar">
            <button type="button" data-action="save-json">Save Project JSON</button>
            <button type="button" data-action="load-json-trigger">Load Project JSON</button>
            <input type="file" id="json-file-input" accept=".json,application/json" class="sr-only">
            <button type="button" class="danger" data-action="reset-project">Reset Blank</button>
          </div>
        </div>
      </div>`;
  };

  const renderTestsTabHTML = (): string => {
    if (!ui.testReport) ui.testReport = runSelfTests();
    const r = ui.testReport;
    return `
      <div class="card">
        <div class="card-header">
          <h2>Built-In TypeScript Math &amp; Export Self-Test Suite</h2>
          <div class="split-bar">
            <span class="badge ${r.allPassed ? 'ok' : 'err'}">${r.passed} / ${r.total} Passed</span>
            <button type="button" class="primary" data-action="run-tests">Re-Run Tests</button>
          </div>
        </div>
        <div class="table-wrap"><table class="data-table"><thead><tr><th>#</th><th>Test</th><th>Status</th><th>Detail</th></tr></thead>
          <tbody>${r.results.map((t, i) => `<tr class="${t.pass ? 'row-ok' : 'row-err'}"><td class="mono">${i + 1}</td><td><b>${esc(t.name)}</b></td><td><span class="badge ${t.pass ? 'ok' : 'err'}">${t.pass ? 'PASS' : 'FAIL'}</span></td><td class="mono">${esc(t.detail)}</td></tr>`).join('')}</tbody>
        </table></div>
      </div>`;
  };

  const refreshLiveInPlace = () => {
    recompute();
    updateTopbarStatus();
    const w = activeWheel();
    const ev = activeEval();
    if (ui.activeTab === 'cone') {
      const kpiR = document.getElementById('kpi-derived-R');
      if (kpiR) kpiR.textContent = `R = ${isNum(ev.derived.derivedR) ? `${fmt(ev.derived.derivedR, 2)} mm` : '—'}`;
      const live = document.getElementById('cone-live-results');
      if (live) live.innerHTML = renderConeLiveResultsHTML(w, ev);
    } else if (ui.activeTab === 'spokes3d') {
      const tbl = document.getElementById('spokes-live-table');
      if (tbl) tbl.innerHTML = renderSpokesLiveTableHTML(w, ev);
      draw3DPreview(document.getElementById('canvas-3d') as HTMLCanvasElement | null, w, ev, ui.cam3d);
    } else if (ui.activeTab === 'clearance') {
      const sum = document.getElementById('clearance-live-summary');
      if (sum) sum.innerHTML = renderClearanceLiveSummaryHTML(w, ev);
    } else if (ui.activeTab === 'sheet') {
      const st = document.getElementById('sheet-live-stats');
      if (st) st.innerHTML = renderSheetStatsHTML();
      const insp = document.getElementById('sheet-selected-inspector');
      if (insp) insp.innerHTML = renderSelectedSheetInspectorHTML();
      const list = document.getElementById('sheet-item-list');
      if (list) list.innerHTML = renderSheetItemListHTML();
      drawSheetCanvas(document.getElementById('canvas-sheet') as HTMLCanvasElement | null, store.project.sheet, sheetEval, ui.sheetSelection);
    }
  };

  const renderApp = () => {
    recompute();
    const tabs: { id: TabId; label: string }[] = [
      { id: 'cone', label: '1. Hub, Rim & Cone' },
      { id: 'spokes3d', label: '2. Spokes & 3D' },
      { id: 'clearance', label: '3. Clearance & Screws' },
      { id: 'sheet', label: '4. Sheet & Nest' },
      { id: 'formulas', label: '5. Formulas & ±1 mm' },
      { id: 'export', label: '6. Export & JSON' },
      { id: 'guide', label: '7. Measuring Guide' },
      { id: 'tests', label: '8. Math Tests' }
    ];
    let panel = '';
    if (ui.activeTab === 'cone') panel = renderConeTabHTML();
    else if (ui.activeTab === 'spokes3d') panel = renderSpokes3DTabHTML();
    else if (ui.activeTab === 'clearance') panel = renderClearanceTabHTML();
    else if (ui.activeTab === 'sheet') panel = renderSheetTabHTML();
    else if (ui.activeTab === 'formulas') panel = renderFormulasTabHTML();
    else if (ui.activeTab === 'export') panel = renderExportTabHTML();
    else if (ui.activeTab === 'guide') panel = renderMeasuringGuideHTML();
    else panel = renderTestsTabHTML();

    const noticeHTML = ui.notice ? `<div class="callout ${ui.notice.kind}" style="margin-bottom:10px">${esc(ui.notice.text)}</div>` : '';

    root.innerHTML = `
      <header class="topbar">
        <div class="topbar-inner">
          <div class="brand">
            <div class="brand-mark">DS</div>
            <div>
              <h1>Wheel Disc Planner <span class="muted" style="font-weight:500">· DiscSmith TS</span></h1>
              <div class="sub">All units mm · Zero hidden defaults · Offline single-file</div>
            </div>
          </div>
          <div class="topbar-controls">
            <div class="search-box" role="search">
              <span class="search-icon" aria-hidden="true">⌕</span>
              <input type="search" id="global-search" value="${esc(ui.searchQuery)}" placeholder="Search R9, PCD, rotor, r_L… (/)" autocomplete="off" aria-label="Search fields, spokes, and terms">
              ${ui.searchQuery ? '<button type="button" class="search-clear" data-action="search-clear" aria-label="Clear search">✕</button>' : ''}
              <div id="global-search-results" class="search-results" role="listbox"></div>
            </div>
            <div class="seg-group" aria-label="Wheel selector">
              <button type="button" class="${store.project.activeWheel === 'front' ? 'active' : ''}" data-action="set-wheel" data-val="front">Front</button>
              <button type="button" class="${store.project.activeWheel === 'rear' ? 'active' : ''}" data-action="set-wheel" data-val="rear">Rear</button>
            </div>
            <div class="history-split" role="group" aria-label="Undo">
              <button type="button" id="btn-undo" class="history-icon-btn" data-action="undo" title="Nothing to undo" aria-label="Undo">↶</button>
              <button type="button" id="btn-undo-menu" class="history-caret-btn" data-action="toggle-history-menu" data-val="undo" title="Undo history" aria-label="Undo history" aria-haspopup="menu" aria-expanded="false">▾</button>
              <div id="menu-undo" class="history-menu" role="menu"></div>
            </div>
            <div class="history-split" role="group" aria-label="Redo">
              <button type="button" id="btn-redo" class="history-icon-btn" data-action="redo" title="Nothing to redo" aria-label="Redo">↷</button>
              <button type="button" id="btn-redo-menu" class="history-caret-btn" data-action="toggle-history-menu" data-val="redo" title="Redo history" aria-label="Redo history" aria-haspopup="menu" aria-expanded="false">▾</button>
              <div id="menu-redo" class="history-menu" role="menu"></div>
            </div>
            <span id="topbar-gate-badge" class="badge neutral">Checking…</span>
            <button type="button" class="chip" data-action="save-json">Save JSON</button>
          </div>
        </div>
        <nav class="tabs" role="tablist">
          ${tabs.map(t => `<button type="button" role="tab" class="tab-btn ${ui.activeTab === t.id ? 'active' : ''}" data-action="set-tab" data-val="${t.id}">${t.label}</button>`).join('')}
        </nav>
      </header>
      <main class="workspace">${noticeHTML}${panel}</main>`;

    updateTopbarStatus();
    if (ui.activeTab === 'spokes3d') {
      const c3 = document.getElementById('canvas-3d') as HTMLCanvasElement | null;
      attach3DCanvasEvents(c3, ui.cam3d, () => draw3DPreview(c3, activeWheel(), activeEval(), ui.cam3d));
      draw3DPreview(c3, activeWheel(), activeEval(), ui.cam3d);
    }
    if (ui.activeTab === 'sheet') {
      const cs = document.getElementById('canvas-sheet') as HTMLCanvasElement | null;
      attachSheetCanvasEvents(cs, {
        getSheet: () => store.project.sheet,
        getSelection: () => ui.sheetSelection,
        onSelect: sel => { ui.sheetSelection = sel; refreshLiveInPlace(); },
        onMoveItem: (kind, id, x, y) => {
          store.commit(`Move ${kind}`, draft => {
            const list = kind === 'item' ? draft.sheet.items : draft.sheet.cutouts;
            const obj = list.find(o => o.id === id);
            if (obj) { obj.x = mm(x); obj.y = mm(y); }
          }, { coalesceKey: `sheet-drag:${id}`, coalesceWindowMs: 2000 });
          refreshLiveInPlace();
        },
        onResizeItem: (kind, id, patch) => {
          store.commit(`Resize ${kind}`, draft => {
            const list = kind === 'item' ? draft.sheet.items : draft.sheet.cutouts;
            const obj = list.find(o => o.id === id);
            if (!obj) return;
            if ((obj.type === 'circle' || obj.type === 'cutout-circle') && isNum(patch.radius)) obj.radius = mm(patch.radius);
            if (obj.type === 'cutout-rect') {
              if (isNum(patch.width)) obj.width = mm(patch.width);
              if (isNum(patch.height)) obj.height = mm(patch.height);
            }
          }, { coalesceKey: `sheet-resize:${id}`, coalesceWindowMs: 2000 });
          refreshLiveInPlace();
        },
        onDragEnd: () => { store.breakCoalesce(); }
      });
      drawSheetCanvas(cs, store.project.sheet, sheetEval, ui.sheetSelection);
    }
  };

  const closeSearchDropdown = () => {
    ui.searchOpen = false;
    document.getElementById('global-search-results')?.classList.remove('open');
  };

  const renderSearchDropdown = () => {
    const input = document.getElementById('global-search') as HTMLInputElement | null;
    const box = document.getElementById('global-search-results');
    if (!input || !box) return;
    if (!ui.searchOpen || !ui.searchQuery.trim()) {
      box.classList.remove('open');
      box.innerHTML = '';
      return;
    }
    const results = searchApp(ui.searchQuery, store.project, activeEval(), 12);
    ui.searchResults = results;
    if (ui.searchActiveIdx >= results.length) ui.searchActiveIdx = 0;

    if (results.length === 0) {
      box.innerHTML = `<div class="search-empty">No matching field, spoke, or formula for "<b>${esc(ui.searchQuery)}</b>". Try <code>R9</code>, <code>PCD</code>, <code>r_L</code>, <code>rotor</code>, <code>valve</code>, or <code>Rinard</code>.</div>`;
    } else {
      box.innerHTML = results.map((r, idx) => `
        <button type="button" class="search-result-item ${idx === ui.searchActiveIdx ? 'active' : ''}" role="option" data-action="search-select" data-idx="${idx}">
          <div class="search-result-top">
            <span class="search-result-title">${esc(r.title)}</span>
            <span class="search-result-badge">${esc(r.badge)}</span>
          </div>
          <div class="search-result-desc">${esc(r.explanation)}</div>
        </button>`).join('');
    }
    const rect = input.getBoundingClientRect();
    const vw = window.innerWidth;
    const estW = Math.min(440, vw - 16);
    box.style.top = `${Math.round(rect.bottom + 5)}px`;
    box.style.left = `${Math.round(Math.max(8, Math.min(rect.left, vw - estW - 8)))}px`;
    box.classList.add('open');
  };

  const selectSearchResult = (res: SearchResult) => {
    closeSearchDropdown();
    ui.activeTab = res.tab;
    ui.cam3d.highlightedSpokeId = res.spokeId ?? null;
    if (res.sheetSelect) ui.sheetSelection = res.sheetSelect;
    ui.notice = {
      kind: 'info',
      text: `${res.title} (${res.badge}): ${res.explanation}`
    };
    renderApp();

    if (res.selector) {
      const target = document.querySelector(res.selector) as HTMLElement | null;
      if (target) {
        const highlightEl = (target.closest('.field') as HTMLElement | null) ?? target;
        highlightEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        highlightEl.classList.remove('search-highlight');
        void highlightEl.offsetWidth;
        highlightEl.classList.add('search-highlight');
        if (target instanceof HTMLInputElement || target instanceof HTMLSelectElement) {
          target.focus({ preventScroll: true });
        }
        setTimeout(() => highlightEl.classList.remove('search-highlight'), 3800);
      }
    }
  };

  initPopoverListeners(tab => { ui.activeTab = tab; renderApp(); });

  // Keyboard shortcuts: Ctrl/Cmd+K or '/' for Search, Escape to close overlays, Undo/Redo
  document.addEventListener('keydown', e => {
    const active = document.activeElement as HTMLElement | null;
    const isTyping = Boolean(active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.tagName === 'SELECT'));
    const mod = e.ctrlKey || e.metaKey;

    if ((mod && e.key.toLowerCase() === 'k') || (!mod && !isTyping && e.key === '/')) {
      const sInput = document.getElementById('global-search') as HTMLInputElement | null;
      if (sInput) {
        e.preventDefault();
        closeHistoryMenus();
        sInput.focus();
        sInput.select();
        ui.searchOpen = true;
        renderSearchDropdown();
      }
      return;
    }

    if (active && active.id === 'global-search') {
      if (e.key === 'Escape') {
        closeSearchDropdown();
        active.blur();
        return;
      }
      if (e.key === 'ArrowDown' && ui.searchResults.length > 0) {
        e.preventDefault();
        ui.searchActiveIdx = (ui.searchActiveIdx + 1) % ui.searchResults.length;
        renderSearchDropdown();
        return;
      }
      if (e.key === 'ArrowUp' && ui.searchResults.length > 0) {
        e.preventDefault();
        ui.searchActiveIdx = (ui.searchActiveIdx - 1 + ui.searchResults.length) % ui.searchResults.length;
        renderSearchDropdown();
        return;
      }
      if (e.key === 'Enter' && ui.searchResults.length > 0) {
        e.preventDefault();
        const hit = ui.searchResults[ui.searchActiveIdx] ?? ui.searchResults[0];
        if (hit) selectSearchResult(hit);
        return;
      }
    }

    if (e.key === 'Escape') {
      if (ui.openHistoryMenu) closeHistoryMenus();
      if (ui.searchOpen) closeSearchDropdown();
      return;
    }
    if (!mod) return;
    const key = e.key.toLowerCase();
    if (key === 'z' && !e.shiftKey) {
      e.preventDefault();
      closeHistoryMenus();
      if (store.undo()) renderApp();
    } else if ((key === 'z' && e.shiftKey) || key === 'y') {
      e.preventDefault();
      closeHistoryMenus();
      if (store.redo()) renderApp();
    }
  });

  document.addEventListener('focusin', e => {
    const el = e.target as HTMLElement;
    if (el.id === 'global-search') {
      ui.searchOpen = true;
      renderSearchDropdown();
    }
  });

  // Live input handling routed through immutable ProjectStore with coalescing
  document.addEventListener('input', e => {
    const el = e.target as HTMLInputElement;
    if (el.id === 'global-search') {
      ui.searchQuery = el.value;
      ui.searchActiveIdx = 0;
      ui.searchOpen = true;
      const clearBtn = el.parentElement?.querySelector('.search-clear');
      if (ui.searchQuery && !clearBtn) {
        el.insertAdjacentHTML('afterend', '<button type="button" class="search-clear" data-action="search-clear" aria-label="Clear search">✕</button>');
      } else if (!ui.searchQuery && clearBtn) {
        clearBtn.remove();
      }
      renderSearchDropdown();
      return;
    }
    if (el.matches('[data-bind]')) {
      const fullPath = el.getAttribute('data-bind')!;
      if (fullPath === 'project.name') {
        store.commit('Rename Project', d => { d.name = el.value; }, { coalesceKey: 'project.name' });
        updateUndoRedoControls();
        return;
      }
      if (fullPath === 'sheet.material') {
        store.commit('Edit Sheet Material', d => { d.sheet.material = el.value; }, { coalesceKey: 'sheet.material' });
        updateUndoRedoControls();
        return;
      }
      if (fullPath === 'wheel.chicagoScrews.barrelLengthsText') {
        const list = parseNumberList(el.value);
        store.commit('Edit Barrel Lengths', d => {
          const w = d.wheels[d.activeWheel];
          w.chicagoScrews.barrelLengthsText = el.value;
          w.chicagoScrews.barrelLengths = list;
        }, { coalesceKey: 'wheel.barrelLengths' });
        const pEl = document.querySelector('[data-prov="wheel.chicagoScrews.barrelLengths"]');
        if (pEl) {
          pEl.className = `prov ${list.length ? 'measured' : 'unset'}`;
          pEl.textContent = list.length ? `${list.length} sizes` : 'Unset';
        }
        refreshLiveInPlace();
        return;
      }

      const num = parseOptionalNum(el.value);
      const valid = el.value.trim() === '' || isNum(num);
      el.classList.toggle('invalid', !valid);
      el.classList.toggle('missing', el.value.trim() === '');
      el.classList.remove('estimate');

      if (fullPath.startsWith('sheet.')) {
        const k = fullPath.slice(6) as 'width' | 'height' | 'thickness' | 'cuttingGap' | 'edgeMargin';
        store.commit(`Edit Sheet ${k}`, d => {
          if (k === 'cuttingGap' || k === 'edgeMargin') d.sheet[k] = num === null ? null : mm(num);
          else if (num !== null) d.sheet[k] = mm(num);
        }, { coalesceKey: `field:${fullPath}` });
        const provEl = document.querySelector(`[data-prov="${CSS.escape(fullPath)}"]`);
        if (provEl) {
          provEl.className = `prov ${isNum(num) ? 'measured' : 'unset'}`;
          provEl.textContent = provBadgeText(isNum(num) ? 'measured' : 'unset');
        }
      } else if (fullPath.startsWith('wheel.')) {
        const path = fullPath.slice(6) as TrackedWheelFieldPath;
        let cascaded: string[] = [];
        store.commit(`Edit ${path}`, d => {
          const wk = d.activeWheel;
          d.wheels[wk] = setWheelTrackedValue(d.wheels[wk], path, num, isNum(num) ? 'measured' : 'unset');
          if (path === 'clearance.rotor.diameter' && isNum(num)) {
            cascaded = cascadeRotorDiameter(d.wheels[wk], num);
            if (cascaded.length > 0) d.estimatesAcknowledged = false;
          }
        }, { coalesceKey: `field:${fullPath}` });
        const wrap = document.querySelector(`[data-prov-wrap="${CSS.escape(path)}"]`);
        if (wrap) {
          wrap.innerHTML = `<span class="prov ${isNum(num) ? 'measured' : 'unset'}">${provBadgeText(isNum(num) ? 'measured' : 'unset')}</span>`;
        }
        // Sync any cascaded estimate inputs visible on screen without stealing focus
        if (cascaded.length > 0) {
          const curW = activeWheel();
          for (const cp of cascaded) {
            const cVal = getTracked(curW, cp as TrackedWheelFieldPath);
            const cInput = document.querySelector(`input[data-bind="wheel.${CSS.escape(cp)}"]`) as HTMLInputElement | null;
            if (cInput && isNum(cVal.value)) {
              cInput.value = String(cVal.value);
              cInput.classList.remove('missing', 'invalid');
              cInput.classList.add('estimate');
            }
            const cWrap = document.querySelector(`[data-prov-wrap="${CSS.escape(cp)}"]`);
            if (cWrap) {
              cWrap.innerHTML = `<span class="prov standard-estimate">${provBadgeText('standard-estimate')}</span>`;
            }
          }
        }
      }
      refreshLiveInPlace();
      return;
    }

    if (el.matches('[data-sheet-prop]')) {
      const prop = el.getAttribute('data-sheet-prop')!;
      const num = parseOptionalNum(el.value);
      if (!isNum(num) || !ui.sheetSelection.id || !ui.sheetSelection.kind) return;
      const sel = ui.sheetSelection;
      store.commit(`Edit Sheet ${prop}`, d => {
        const list = sel.kind === 'item' ? d.sheet.items : d.sheet.cutouts;
        const obj = list.find(o => o.id === sel.id) as unknown as Record<string, unknown> | undefined;
        if (obj) obj[prop] = prop === 'radius' || prop === 'width' || prop === 'height' ? Math.max(5, num) : num;
      }, { coalesceKey: `sheet-prop:${sel.id}:${prop}` });
      refreshLiveInPlace();
      return;
    }

    if (el.matches('[data-pdf-opt]')) {
      const k = el.getAttribute('data-pdf-opt') as 'marginMm' | 'overlapMm';
      const v = parseOptionalNum(el.value);
      if (isNum(v) && v >= 0) ui.pdfOpts[k] = mm(v);
    }
  });

  document.addEventListener('blur', e => {
    const el = e.target as HTMLElement;
    if (el.matches('[data-bind], [data-sheet-prop]')) store.breakCoalesce();
  }, true);

  document.addEventListener('change', e => {
    const el = e.target as HTMLInputElement | HTMLSelectElement;
    if (el.matches('[data-baseline-select]')) {
      ui.selectedBaseline = el.value as WheelBaselineId;
      const spec = WHEEL_BASELINES.find(b => b.id === ui.selectedBaseline);
      const sumEl = document.getElementById('baseline-summary');
      if (sumEl && spec) {
        sumEl.innerHTML = `${esc(spec.summary)} Every field loads tagged <code>Estimate</code> so you can tweak only what differs on your bike.`;
      }
      return;
    }
    if (el.matches('[data-proj-toggle="estimatesAcknowledged"]')) {
      store.commit('Toggle Estimate Acknowledgment', d => { d.estimatesAcknowledged = (el as HTMLInputElement).checked; });
      renderApp();
      return;
    }
    if (el.matches('[data-toggle]')) {
      const path = el.getAttribute('data-toggle')!;
      const checked = (el as HTMLInputElement).checked;
      store.commit(`Toggle ${path}`, d => {
        const parts = path.split('.');
        let cur: Record<string, unknown> = d.wheels[d.activeWheel] as unknown as Record<string, unknown>;
        for (let i = 0; i < parts.length - 1; i++) cur = cur[parts[i]!] as Record<string, unknown>;
        cur[parts[parts.length - 1]!] = checked;
      });
      renderApp();
      return;
    }
    if (el.matches('[data-select]')) {
      const path = el.getAttribute('data-select')!;
      const value = el.value;
      store.commit(`Select ${path}`, d => {
        const parts = path.split('.');
        let cur: Record<string, unknown> = d.wheels[d.activeWheel] as unknown as Record<string, unknown>;
        for (let i = 0; i < parts.length - 1; i++) cur = cur[parts[i]!] as Record<string, unknown>;
        cur[parts[parts.length - 1]!] = value === '' ? null : value;
      });
      renderApp();
      return;
    }
    if (el.matches('[data-layer3d]')) {
      const key = el.getAttribute('data-layer3d') as keyof Camera3DState['layers'];
      ui.cam3d.layers[key] = (el as HTMLInputElement).checked;
      draw3DPreview(document.getElementById('canvas-3d') as HTMLCanvasElement | null, activeWheel(), activeEval(), ui.cam3d);
      return;
    }
    if (el.matches('[data-pdf-opt]')) {
      const k = el.getAttribute('data-pdf-opt')!;
      if (k === 'paper') ui.pdfOpts.paper = el.value as PaperSize;
      if (k === 'orientation') ui.pdfOpts.orientation = el.value as PaperOrientation;
      return;
    }
    if (el.matches('[data-pdf-toggle="skipBlank"]')) {
      ui.pdfOpts.skipBlank = (el as HTMLInputElement).checked;
      return;
    }
    if (el.id === 'json-file-input') {
      const file = (el as HTMLInputElement).files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const res = parseAndMigrateProject(String(reader.result));
        if (!res.ok) { alert(res.error); return; }
        store.replaceProject(res.project, `Load ${file.name}`);
        ui.sheetSelection = { id: null, kind: null };
        ui.sheetNestInfo = null;
        ui.notice = res.migratedFromV1
          ? { kind: 'info', text: `Loaded "${res.project.name}" and automatically migrated from discsmith-project-v1 to v2.` }
          : { kind: 'ok', text: `Loaded "${res.project.name}".` };
        renderApp();
      };
      reader.readAsText(file);
    }
  });

  document.addEventListener('click', e => {
    const target = e.target as HTMLElement;
    if (ui.openHistoryMenu && !target.closest('.history-split')) {
      closeHistoryMenus();
    }
    if (ui.searchOpen && !target.closest('.search-box')) {
      closeSearchDropdown();
    }
    const btn = target.closest('[data-action]') as HTMLButtonElement | null;
    if (!btn || btn.disabled) return;
    const action = btn.getAttribute('data-action')!;
    const val = btn.getAttribute('data-val') ?? '';

    switch (action) {
      case 'search-clear': {
        ui.searchQuery = '';
        ui.searchResults = [];
        ui.cam3d.highlightedSpokeId = null;
        closeSearchDropdown();
        const sInput = document.getElementById('global-search') as HTMLInputElement | null;
        if (sInput) { sInput.value = ''; sInput.focus(); }
        btn.remove();
        if (ui.activeTab === 'spokes3d') draw3DPreview(document.getElementById('canvas-3d') as HTMLCanvasElement | null, activeWheel(), activeEval(), ui.cam3d);
        break;
      }
      case 'search-select': {
        const idx = Number(btn.getAttribute('data-idx'));
        const res = ui.searchResults[idx];
        if (res) selectSearchResult(res);
        break;
      }
      case 'undo': closeHistoryMenus(); if (store.undo()) renderApp(); break;
      case 'redo': closeHistoryMenus(); if (store.redo()) renderApp(); break;
      case 'undo-steps': {
        const steps = Number(btn.getAttribute('data-steps'));
        closeHistoryMenus();
        if (store.undoSteps(steps) > 0) renderApp();
        break;
      }
      case 'redo-steps': {
        const steps = Number(btn.getAttribute('data-steps'));
        closeHistoryMenus();
        if (store.redoSteps(steps) > 0) renderApp();
        break;
      }
      case 'toggle-history-menu': {
        const kind = val as 'undo' | 'redo';
        ui.openHistoryMenu = ui.openHistoryMenu === kind ? null : kind;
        updateUndoRedoControls();
        break;
      }
      case 'set-tab': ui.activeTab = val as TabId; ui.notice = null; renderApp(); break;
      case 'load-baseline-wheel': {
        const spec = WHEEL_BASELINES.find(b => b.id === ui.selectedBaseline) ?? WHEEL_BASELINES[0]!;
        const wk = store.project.activeWheel;
        const wLbl = wk === 'front' ? 'Front' : 'Rear';
        store.commit(`Load ${spec.shortLabel} (${wLbl})`, d => {
          d.wheels[wk] = buildWheelBaseline(spec.id, wk);
          d.estimatesAcknowledged = false;
          if (d.sheet.cuttingGap === null) d.sheet.cuttingGap = mm(5);
          if (d.sheet.edgeMargin === null) d.sheet.edgeMargin = mm(10);
        });
        ui.notice = {
          kind: 'info',
          text: `Loaded "${spec.shortLabel}" best-guess baseline into ${wLbl} wheel. All fields are tagged Estimate — adjust any value you measure (or press Undo to revert).`
        };
        renderApp();
        break;
      }
      case 'load-baseline-both': {
        const spec = WHEEL_BASELINES.find(b => b.id === ui.selectedBaseline) ?? WHEEL_BASELINES[0]!;
        store.commit(`Load ${spec.shortLabel} (Front & Rear)`, d => {
          d.wheels.front = buildWheelBaseline(spec.id, 'front');
          d.wheels.rear = buildWheelBaseline(spec.id, 'rear');
          d.estimatesAcknowledged = false;
          if (d.sheet.cuttingGap === null) d.sheet.cuttingGap = mm(5);
          if (d.sheet.edgeMargin === null) d.sheet.edgeMargin = mm(10);
        });
        ui.notice = {
          kind: 'info',
          text: `Loaded "${spec.shortLabel}" best-guess baseline into BOTH Front and Rear wheels. All fields are tagged Estimate — adjust any value you measure (or press Undo to revert).`
        };
        renderApp();
        break;
      }
      case 'set-wheel': store.commit(`Switch to ${val} wheel`, d => { d.activeWheel = val as WheelKey; }, { skipHistory: true }); renderApp(); break;
      case 'set-brake': store.commit('Set Brake Type', d => { d.wheels[d.activeWheel].brakeType = val as 'disc' | 'rim'; }); renderApp(); break;
      case 'set-disc-mount': store.commit('Set Disc Mount', d => { d.wheels[d.activeWheel].hub.discMount = val as DiscMountType; }); renderApp(); break;
      case 'apply-disc-estimate': {
        store.commit('Estimate Rotor Plane & Min r_L', d => {
          const w = d.wheels[d.activeWheel];
          if (!w.hub.discMount) return;
          const est = computeDiscMountEstimate(w.hub.discMount, w.hub.centerlockLockring as CenterlockLockringType, w.hub.old.value);
          w.clearance.rotor.innerFaceFromLeftLocknut = tracked(est.rotorInnerFaceFromLeftLocknut, 'standard-estimate', est.mountSource);
          if (w.cone.left.r.value === null) {
            w.cone.left.r = tracked(est.minCenterHoleRadiusLeft, 'standard-estimate', est.radiusSource);
          }
          d.estimatesAcknowledged = false;
        });
        renderApp();
        break;
      }
      case 'set-bsd': store.commit('Set Wheel Size BSD', d => { d.wheels[d.activeWheel].rim.wheelSizeBSD = Number(val) as WheelSizeBSD; }); renderApp(); break;
      case 'apply-bsd-depth-estimate': {
        const w = activeWheel();
        if (!w.rim.wheelSizeBSD || !isNum(w.rim.rimDepth.value)) {
          alert('Select Wheel Size (622/584/559) and enter Rim Depth (mm) first.');
          break;
        }
        const est = computeRimEstimateFromBSDAndDepth(w.rim.wheelSizeBSD, w.rim.rimDepth.value);
        if (!est) { alert('Rim depth is out of valid range for that wheel size.'); break; }
        store.commit('Estimate Inner Rim Ø & ERD', d => {
          const target = d.wheels[d.activeWheel];
          target.rim.innerRimDiameter = tracked(est.innerRimDiameter, 'standard-estimate', est.innerSource);
          target.rim.erd = tracked(est.erd, 'standard-estimate', est.erdSource);
          d.estimatesAcknowledged = false;
        });
        renderApp();
        break;
      }
      case 'apply-rim-preset': {
        const p = RIM_DEPTH_PRESETS.find(x => x.id === btn.getAttribute('data-id'));
        if (!p) break;
        store.commit(`Apply Rim Preset (${p.label})`, d => {
          const w = d.wheels[d.activeWheel];
          const src = `ISO 5775 ${p.label} preset — verify with calipers`;
          w.rim.wheelSizeBSD = p.bsd;
          w.rim.rimDepth = tracked(p.rimDepth, 'standard-estimate', src);
          w.rim.innerRimDiameter = tracked(p.innerRimDiameter, 'standard-estimate', src);
          w.rim.erd = tracked(p.erd, 'standard-estimate', src);
          d.estimatesAcknowledged = false;
        });
        renderApp();
        break;
      }
      case 'apply-hub-preset': {
        const p = HUB_OLD_PRESETS.find(x => x.id === btn.getAttribute('data-id'));
        if (!p) break;
        store.commit(`Apply Hub OLD (${p.old} mm)`, d => {
          d.wheels[d.activeWheel].hub.old = tracked(p.old, 'standard-estimate', `${p.label} — verify with calipers`);
          d.estimatesAcknowledged = false;
        });
        renderApp();
        break;
      }
      case 'verify-field': {
        const path = btn.getAttribute('data-path') as TrackedWheelFieldPath;
        store.commit(`Verify ${path}`, d => {
          const wk = d.activeWheel;
          const cur = getTracked(d.wheels[wk], path);
          d.wheels[wk] = withTracked(d.wheels[wk], path, { ...cur, verified: true });
        });
        renderApp();
        break;
      }
      case 'set-flange-mode': store.commit('Switch Flange Mode', d => { d.wheels[d.activeWheel].hub.flangeEntryMode = val as 'ctf' | 'ltf'; }); renderApp(); break;
      case 'set-flat-side': ui.flatPreviewSide = val as FlatPreviewSide; refreshLiveInPlace(); break;
      case 'set-lacing': store.commit('Set Lacing Style', d => { d.wheels[d.activeWheel].spokes.lacingStyle = val as SpokeLacingStyle; }); renderApp(); break;
      case 'set-strip-type': store.commit('Set Backing Strip Type', d => { d.wheels[d.activeWheel].seam.stripType = val as 'conformal' | 'straight'; }); renderApp(); break;
      case 'prefill-rotor': {
        const dia = Number(btn.getAttribute('data-dia'));
        let cascaded: string[] = [];
        store.commit(`Set Rotor Ø${dia}`, d => {
          const w = d.wheels[d.activeWheel];
          w.clearance.rotor.diameter = tracked(mm(dia), 'standard-estimate', `Standard Ø${dia} mm rotor — verify actual diameter`);
          cascaded = cascadeRotorDiameter(w, dia);
          d.estimatesAcknowledged = false;
        });
        ui.notice = cascaded.length > 0
          ? { kind: 'info', text: `Set Rotor to Ø${dia} mm and updated related estimate field(s): ${cascaded.join(', ')}. Measured fields were left untouched.` }
          : null;
        renderApp();
        break;
      }
      case 'apply-freehub-estimate': {
        const fh = activeWheel().clearance.cassette.freehubStandard as FreehubStandard | null;
        if (!fh) break;
        const spec = FREEHUB_SPECS[fh];
        store.commit(`Estimate Freehub Plane (${spec.label})`, d => {
          d.wheels[d.activeWheel].clearance.cassette.inboardFaceFromRightLocknut = tracked(spec.estimatedInboardFromRightLocknut, 'standard-estimate', spec.source);
          d.estimatesAcknowledged = false;
        });
        renderApp();
        break;
      }
      case 'estimate-cog': {
        const est = estimateCogDiameterFromTeeth(activeWheel().clearance.cassette.largestCogTeeth.value);
        if (!est) { alert('Enter largest cog teeth (>= 9) first.'); break; }
        store.commit('Estimate Cog Diameter', d => {
          const t = d.wheels[d.activeWheel].clearance.cassette.largestCogTeeth.value;
          d.wheels[d.activeWheel].clearance.cassette.largestCogDiameter = tracked(est, 'standard-estimate', `Estimated from ${t}T × 12.7 mm pitch — verify tip-to-tip`);
          d.estimatesAcknowledged = false;
        });
        renderApp();
        break;
      }
      case 'select-barrel': store.commit(`Select ${val} mm Barrel`, d => { d.wheels[d.activeWheel].chicagoScrews.selectedBarrelLength = mm(Number(val)); }); renderApp(); break;
      case 'cam-preset':
        if (val === 'iso') { ui.cam3d.yaw = 0.62; ui.cam3d.pitch = 0.34; }
        else if (val === 'side') { ui.cam3d.yaw = Math.PI / 2; ui.cam3d.pitch = 0; }
        else if (val === 'left') { ui.cam3d.yaw = Math.PI; ui.cam3d.pitch = 0; }
        else if (val === 'right') { ui.cam3d.yaw = 0; ui.cam3d.pitch = 0; }
        draw3DPreview(document.getElementById('canvas-3d') as HTMLCanvasElement | null, activeWheel(), activeEval(), ui.cam3d);
        break;
      case 'cam-zoom':
        ui.cam3d.zoom = Math.max(0.45, Math.min(3.5, ui.cam3d.zoom * (val === 'in' ? 1.18 : 0.85)));
        draw3DPreview(document.getElementById('canvas-3d') as HTMLCanvasElement | null, activeWheel(), activeEval(), ui.cam3d);
        break;
      case 'sheet-gap-preset':
        store.commit('Set Gap/Margin', d => {
          d.sheet.cuttingGap = mm(Number(btn.getAttribute('data-gap')));
          d.sheet.edgeMargin = mm(Number(btn.getAttribute('data-margin')));
        });
        renderApp();
        break;
      case 'sheet-add-cover': {
        const wk = btn.getAttribute('data-wheel') as WheelKey;
        const sk = btn.getAttribute('data-side') as SideKey;
        const ev = evals[wk];
        const cone = ev.cones[sk];
        if (!cone.valid) break;
        const id = `disc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
        const lbl = `${wk === 'rear' ? 'Rear' : 'Front'} ${sk === 'left' ? 'Left' : 'Right'}`;
        store.commit(`Add ${lbl}`, d => {
          d.sheet.items.push({
            id, type: 'disc', label: lbl,
            x: mm(Math.min(d.sheet.width / 2, cone.P + (d.sheet.edgeMargin ?? 10) + 10)),
            y: mm(Math.min(d.sheet.height / 2, cone.P + (d.sheet.edgeMargin ?? 10) + 10)),
            rotationDeg: deg(0), P: cone.P, p: cone.p, wedgeDeg: cone.wedgeDeg, R: cone.R, r: cone.r, h: cone.h,
            sourceWheel: wk, sourceSide: sk
          });
          const st = ev.seams[sk].strip;
          if (ev.seams[sk].valid && st) {
            d.sheet.items.push({
              id: `strip-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
              type: 'strip', label: `${lbl} Strip`,
              x: mm(Math.min(d.sheet.width - 100, st.length / 2 + 20)),
              y: mm(Math.min(d.sheet.height - 40, st.width + 20)),
              rotationDeg: deg(0), stripType: st.type, width: st.width, length: st.length,
              pStrip: st.pStrip, PStrip: st.PStrip, halfArcAngleDeg: st.halfArcAngleDeg, holes: st.holes
            });
          }
        });
        ui.sheetSelection = { id, kind: 'item' };
        ui.sheetNestInfo = null;
        refreshLiveInPlace();
        break;
      }
      case 'sheet-add-circle': {
        const id = `circ-${Date.now().toString(36)}`;
        store.commit('Add Custom Circle', d => {
          d.sheet.items.push({ id, type: 'circle', label: `Circle ${d.sheet.items.length + 1}`, x: mm(Math.round(d.sheet.width * 0.35)), y: mm(Math.round(d.sheet.height * 0.25)), radius: mm(280), innerRadius: mm(40) });
        });
        ui.sheetSelection = { id, kind: 'item' }; ui.sheetNestInfo = null; refreshLiveInPlace(); break;
      }
      case 'sheet-add-cutout-circle': {
        const id = `cutc-${Date.now().toString(36)}`;
        store.commit('Add Circular Cut-out', d => {
          d.sheet.cutouts.push({ id, type: 'cutout-circle', label: `Hole ${d.sheet.cutouts.length + 1}`, x: mm(Math.round(d.sheet.width * 0.5)), y: mm(Math.round(d.sheet.height * 0.5)), radius: mm(90) });
        });
        ui.sheetSelection = { id, kind: 'cutout' }; refreshLiveInPlace(); break;
      }
      case 'sheet-add-cutout-rect': {
        const id = `cutr-${Date.now().toString(36)}`;
        store.commit('Add Rect Cut-out', d => {
          d.sheet.cutouts.push({ id, type: 'cutout-rect', label: `Cut-out ${d.sheet.cutouts.length + 1}`, x: mm(Math.round(d.sheet.width * 0.5)), y: mm(Math.round(d.sheet.height * 0.15)), width: mm(220), height: mm(140) });
        });
        ui.sheetSelection = { id, kind: 'cutout' }; refreshLiveInPlace(); break;
      }
      case 'sheet-select': ui.sheetSelection = { id: btn.getAttribute('data-id'), kind: btn.getAttribute('data-kind') as 'item' | 'cutout' }; refreshLiveInPlace(); break;
      case 'sheet-remove-one': {
        e.stopPropagation();
        const kind = btn.getAttribute('data-kind') as 'item' | 'cutout';
        const id = btn.getAttribute('data-id')!;
        store.commit(`Delete ${kind}`, d => {
          if (kind === 'item') d.sheet.items = d.sheet.items.filter(i => i.id !== id);
          else d.sheet.cutouts = d.sheet.cutouts.filter(c => c.id !== id);
        });
        if (ui.sheetSelection.id === id) ui.sheetSelection = { id: null, kind: null };
        refreshLiveInPlace();
        break;
      }
      case 'sheet-delete-selected': {
        const sel = ui.sheetSelection;
        if (!sel.id || !sel.kind) break;
        store.commit(`Delete ${sel.kind}`, d => {
          if (sel.kind === 'item') d.sheet.items = d.sheet.items.filter(i => i.id !== sel.id);
          else d.sheet.cutouts = d.sheet.cutouts.filter(c => c.id !== sel.id);
        });
        ui.sheetSelection = { id: null, kind: null };
        refreshLiveInPlace();
        break;
      }
      case 'sheet-rotate': {
        const delta = Number(btn.getAttribute('data-delta'));
        const id = ui.sheetSelection.id;
        store.commit(`Rotate ${delta}°`, d => {
          const obj = d.sheet.items.find(i => i.id === id);
          if (obj && (obj.type === 'disc' || obj.type === 'strip')) obj.rotationDeg = normDeg(obj.rotationDeg + delta);
        });
        refreshLiveInPlace();
        break;
      }
      case 'sheet-autonest-max': {
        const sh = store.project.sheet;
        if (!isNum(sh.cuttingGap) || !isNum(sh.edgeMargin)) { alert('Enter Cutting Gap and Edge Margin (mm) first.'); break; }
        let tmpl = ui.sheetSelection.kind === 'item'
          ? sh.items.find(i => i.id === ui.sheetSelection.id && (i.type === 'disc' || i.type === 'circle'))
          : undefined;
        if (!tmpl) {
          const c = activeEval().cones.left;
          if (c.valid) {
            const wk = store.project.activeWheel;
            tmpl = { id: 'tmpl', type: 'disc', label: `${wk === 'rear' ? 'Rear' : 'Front'} Left`, x: mm(0), y: mm(0), rotationDeg: deg(0), P: c.P, p: c.p, wedgeDeg: c.wedgeDeg, R: c.R, r: c.r, h: c.h, sourceWheel: wk, sourceSide: 'left' };
          } else {
            tmpl = sh.items.find(i => i.type === 'disc' || i.type === 'circle');
          }
        }
        if (!tmpl || tmpl.type === 'strip') { alert('Configure a valid cover or add a custom circle first.'); break; }
        const res = autoNestMaxDiscs(sh, tmpl);
        store.commit('Auto-Nest Max Discs', d => { d.sheet.items = res.items; });
        ui.sheetNestInfo = `${res.count} pcs (${res.strategy})`;
        ui.sheetSelection = { id: null, kind: null };
        refreshLiveInPlace();
        break;
      }
      case 'sheet-autonest-current': {
        const sh = store.project.sheet;
        if (!isNum(sh.cuttingGap) || !isNum(sh.edgeMargin)) { alert('Enter Cutting Gap and Edge Margin (mm) first.'); break; }
        if (sh.items.length === 0) { alert('Add at least one piece first.'); break; }
        const res = autoNestItemList(sh, sh.items);
        store.commit('Auto-Nest Current Pieces', d => { d.sheet.items = res.items; });
        ui.sheetNestInfo = res.unplaced.length ? `${res.items.length} placed, ${res.unplaced.length} skipped` : `${res.items.length} placed cleanly`;
        ui.sheetSelection = { id: null, kind: null };
        refreshLiveInPlace();
        break;
      }
      case 'sheet-clear':
        store.commit('Clear Sheet Items', d => { d.sheet.items = []; });
        ui.sheetSelection = { id: null, kind: null }; ui.sheetNestInfo = null;
        refreshLiveInPlace();
        break;
      case 'set-export-scope': ui.exportScope = val as ExportScope; renderApp(); break;
      case 'export-svg':
        if (!getExportScopeGate(ui.exportScope).canExport) return;
        downloadFile(`discsmith-${ui.exportScope}.svg`, generateSVG(buildSceneForScope()), 'image/svg+xml');
        break;
      case 'export-dxf':
        if (!getExportScopeGate(ui.exportScope).canExport) return;
        downloadFile(`discsmith-${ui.exportScope}.dxf`, generateDXF(buildSceneForScope()), 'application/dxf');
        break;
      case 'export-pdf':
        if (!getExportScopeGate(ui.exportScope).canExport) return;
        downloadFile(`discsmith-${ui.exportScope}-1to1-${ui.pdfOpts.paper}.pdf`, generateTiledPDF(buildSceneForScope(), ui.pdfOpts).pdfText, 'application/pdf');
        break;
      case 'save-json':
        downloadFile(`${(store.project.name || 'discsmith-project').replace(/[^a-z0-9-_]+/gi, '_')}.json`, JSON.stringify(store.project, null, 2), 'application/json');
        break;
      case 'load-json-trigger':
        (document.getElementById('json-file-input') as HTMLInputElement | null)?.click();
        break;
      case 'reset-project':
        if (confirm('Reset all inputs back to a blank project? (You can Undo this!)')) {
          store.replaceProject(createBlankProject(), 'Reset Blank Project');
          ui.sheetSelection = { id: null, kind: null }; ui.sheetNestInfo = null; ui.notice = null;
          renderApp();
        }
        break;
      case 'run-tests':
        ui.testReport = runSelfTests();
        renderApp();
        break;
    }
  });

  window.addEventListener('resize', () => {
    hideInfoPopover();
    closeHistoryMenus();
    closeSearchDropdown();
    if (ui.activeTab === 'spokes3d') draw3DPreview(document.getElementById('canvas-3d') as HTMLCanvasElement | null, activeWheel(), activeEval(), ui.cam3d);
    if (ui.activeTab === 'sheet') drawSheetCanvas(document.getElementById('canvas-sheet') as HTMLCanvasElement | null, store.project.sheet, sheetEval, ui.sheetSelection);
  });

  renderApp();
}
