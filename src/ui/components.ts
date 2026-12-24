import { FIELD_HELP, MINI_SVGS } from '../help';
import { getTracked } from '../math';
import {
  isNum,
  type FieldPath,
  type Provenance,
  type SheetConfig,
  type TabId,
  type TrackedWheelFieldPath,
  type WheelConfig
} from '../types';

export function esc(str: unknown): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function infoBtnHTML(helpKey: FieldPath, label?: string): string {
  const info = FIELD_HELP[helpKey];
  return `<button type="button" class="info-btn" data-help="${esc(helpKey)}" aria-label="Explain ${esc(label ?? info.title)}">i</button>`;
}

export function provBadgeText(prov: Provenance, verified?: boolean): string {
  if (prov === 'measured') return 'Measured';
  if (prov === 'derived') return 'Derived';
  if (prov === 'standard-estimate') return verified ? 'Est. OK' : 'Estimate';
  return 'Unset';
}

export function wheelNumFieldHTML(
  wheel: WheelConfig,
  path: TrackedWheelFieldPath,
  label: string,
  unit: string,
  hint?: string
): string {
  const tv = getTracked(wheel, path);
  const val = tv.value;
  const prov = tv.provenance;
  const inputCls = !isNum(val)
    ? 'missing'
    : (prov === 'standard-estimate' && !tv.verified ? 'estimate' : '');
  const titleAttr = tv.source ? ` title="${esc(tv.source)}"` : '';
  const verifyBtn = prov === 'standard-estimate' && !tv.verified && isNum(val)
    ? `<button type="button" class="verify-mini" data-action="verify-field" data-path="${esc(path)}" title="Mark this standard estimate verified">✓</button>`
    : '';
  return `
    <div class="field">
      <label>
        <span class="label-main">${esc(label)}${infoBtnHTML(path, label)}</span>
        <span class="prov-wrap" data-prov-wrap="${esc(path)}">
          <span class="prov ${prov}${tv.verified ? ' verified' : ''}"${titleAttr}>${provBadgeText(prov, tv.verified)}</span>
          ${verifyBtn}
        </span>
      </label>
      <div class="input-row ${unit ? 'has-unit' : ''}">
        <input type="text" inputmode="decimal" data-bind="wheel.${esc(path)}"
          class="${inputCls}" value="${isNum(val) ? val : ''}"
          placeholder="${unit === 'deg' ? 'Enter deg…' : 'Enter mm…'}">
        ${unit ? `<span class="unit">${esc(unit)}</span>` : ''}
      </div>
      ${hint ? `<div class="field-hint">${esc(hint)}</div>` : ''}
      ${prov === 'standard-estimate' && tv.source ? `<div class="field-hint" style="color:var(--warn)">${esc(tv.source)}</div>` : ''}
    </div>`;
}

export function sheetNumFieldHTML(
  sheet: SheetConfig,
  key: 'width' | 'height' | 'thickness' | 'cuttingGap' | 'edgeMargin',
  label: string,
  unit: string,
  hint?: string
): string {
  const val = sheet[key];
  const prov: Provenance = isNum(val) ? 'measured' : 'unset';
  const helpKey = `sheet.${key}` as FieldPath;
  return `
    <div class="field">
      <label>
        <span class="label-main">${esc(label)}${infoBtnHTML(helpKey, label)}</span>
        <span class="prov-wrap"><span class="prov ${prov}" data-prov="sheet.${key}">${provBadgeText(prov)}</span></span>
      </label>
      <div class="input-row has-unit">
        <input type="text" inputmode="decimal" data-bind="sheet.${key}"
          class="${!isNum(val) ? 'missing' : ''}" value="${isNum(val) ? val : ''}" placeholder="Enter mm…">
        <span class="unit">${esc(unit)}</span>
      </div>
      ${hint ? `<div class="field-hint">${esc(hint)}</div>` : ''}
    </div>`;
}

let activeInfoBtn: HTMLElement | null = null;
let infoHideTimer: ReturnType<typeof setTimeout> | null = null;

export function hideInfoPopover(): void {
  const pop = document.getElementById('field-info-popover');
  if (pop) {
    pop.classList.remove('open');
    pop.setAttribute('aria-hidden', 'true');
  }
  if (activeInfoBtn) {
    activeInfoBtn.classList.remove('active');
    activeInfoBtn = null;
  }
}

export function showInfoPopover(btn: HTMLElement): void {
  const key = btn.getAttribute('data-help') as FieldPath | null;
  const pop = document.getElementById('field-info-popover');
  if (!key || !pop || !(key in FIELD_HELP)) return;
  const info = FIELD_HELP[key];

  if (infoHideTimer) { clearTimeout(infoHideTimer); infoHideTimer = null; }
  if (activeInfoBtn && activeInfoBtn !== btn) activeInfoBtn.classList.remove('active');
  activeInfoBtn = btn;
  btn.classList.add('active');

  pop.innerHTML = `
    <button type="button" class="pop-close" data-info-close aria-label="Close guide">×</button>
    <div class="pop-title">${esc(info.title)}</div>
    <div>${esc(info.what)}</div>
    ${info.measure ? `<div class="pop-sec"><span class="pop-tag">How to measure</span>${esc(info.measure)}</div>` : ''}
    ${info.typical ? `<div class="pop-sec"><span class="pop-tag">Typical range (always verify yours!)</span>${esc(info.typical)}</div>` : ''}
    ${info.diagram ? `<div class="pop-svg">${MINI_SVGS[info.diagram]}</div>` : ''}
    <button type="button" class="pop-link" data-info-guide>Open full Measuring Guide →</button>`;
  pop.classList.add('open');
  pop.setAttribute('aria-hidden', 'false');

  // Edge-clamped positioning that NEVER covers the trigger button
  pop.style.maxHeight = '';
  const r = btn.getBoundingClientRect();
  const pr = pop.getBoundingClientRect();
  let left = r.left - 8;
  if (left + pr.width > window.innerWidth - 10) left = window.innerWidth - pr.width - 10;
  if (left < 10) left = 10;

  const spaceBelow = window.innerHeight - r.bottom - 18;
  const spaceAbove = r.top - 18;
  let top: number;
  if (pr.height <= spaceBelow) {
    top = r.bottom + 8;
  } else if (pr.height <= spaceAbove) {
    top = r.top - pr.height - 8;
  } else if (spaceBelow >= spaceAbove) {
    pop.style.maxHeight = `${Math.max(120, Math.floor(spaceBelow))}px`;
    top = r.bottom + 8;
  } else {
    const mh = Math.max(120, Math.floor(spaceAbove));
    pop.style.maxHeight = `${mh}px`;
    top = Math.max(10, r.top - mh - 8);
  }
  pop.style.left = `${Math.round(left)}px`;
  pop.style.top = `${Math.round(top)}px`;
}

export function initPopoverListeners(onJumpToTab: (tab: TabId) => void): void {
  document.addEventListener('mouseover', e => {
    const target = e.target as HTMLElement;
    const btn = target.closest('.info-btn') as HTMLElement | null;
    if (btn) { showInfoPopover(btn); return; }
    if (target.closest('#field-info-popover') && infoHideTimer) {
      clearTimeout(infoHideTimer);
      infoHideTimer = null;
    }
  });
  document.addEventListener('mouseout', e => {
    const target = e.target as HTMLElement;
    if (target.closest('.info-btn') || target.closest('#field-info-popover')) {
      if (infoHideTimer) clearTimeout(infoHideTimer);
      infoHideTimer = setTimeout(() => {
        const pop = document.getElementById('field-info-popover');
        if (pop && !pop.matches(':hover') && !(activeInfoBtn && activeInfoBtn.matches(':hover'))) {
          hideInfoPopover();
        }
      }, 160);
    }
  });
  document.addEventListener('focusin', e => {
    const btn = (e.target as HTMLElement).closest('.info-btn') as HTMLElement | null;
    if (btn) showInfoPopover(btn);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') hideInfoPopover();
  });
  document.addEventListener('click', e => {
    const target = e.target as HTMLElement;
    if (target.closest('[data-info-close]')) { hideInfoPopover(); return; }
    if (target.closest('[data-info-guide]')) {
      hideInfoPopover();
      onJumpToTab('guide');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const btn = target.closest('.info-btn') as HTMLElement | null;
    if (btn) {
      e.preventDefault();
      e.stopPropagation();
      const pop = document.getElementById('field-info-popover');
      if (activeInfoBtn === btn && pop?.classList.contains('open')) hideInfoPopover();
      else showInfoPopover(btn);
      return;
    }
    if (!target.closest('#field-info-popover')) hideInfoPopover();
  });
}
