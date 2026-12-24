import { createBlankProject } from '../math/defaults';
import type { Project } from '../types';

export interface HistoryEntry {
  project: Project;
  label: string;
  timestamp: number;
  coalesceKey?: string;
}

export interface StoreCommitOptions {
  /** Optional key to coalesce rapid sequential edits (e.g. keystrokes or pointer drags). */
  coalesceKey?: string;
  /** Coalescing time window in ms (default 800 ms). Ignored if coalesceKey omitted. */
  coalesceWindowMs?: number;
  /** Skip recording into undo history (use sparingly, e.g. UI-only selection). */
  skipHistory?: boolean;
}

export interface HistoryMenuItem {
  label: string;
  steps: number;
}

export interface StoreSnapshot {
  project: Project;
  canUndo: boolean;
  canRedo: boolean;
  undoCount: number;
  redoCount: number;
  undoLabel: string | null;
  redoLabel: string | null;
  undoHistory: HistoryMenuItem[];
  redoHistory: HistoryMenuItem[];
}

type Listener = (snapshot: StoreSnapshot) => void;

const MAX_HISTORY = 100;

/**
 * Immutable Project Store with Undo / Redo history stack and intelligent coalescing.
 * Every state mutation flows through `commit(label, updater, opts)` so no change
 * can silently bypass history tracking.
 */
export class ProjectStore {
  private current: Project;
  private past: HistoryEntry[] = [];
  private future: HistoryEntry[] = [];
  private lastActionMeta: { label: string; timestamp: number; coalesceKey?: string } | null = null;
  private listeners = new Set<Listener>();
  private nowFn: () => number;

  constructor(initial?: Project, nowFn: () => number = () => Date.now()) {
    this.current = structuredClone(initial ?? createBlankProject());
    this.nowFn = nowFn;
  }

  get project(): Project {
    return this.current;
  }

  get snapshot(): StoreSnapshot {
    const topPast = this.past[this.past.length - 1];
    const topFuture = this.future[this.future.length - 1];
    const undoHistory: HistoryMenuItem[] = [];
    for (let i = this.past.length - 1, steps = 1; i >= 0; i--, steps++) {
      const entry = this.past[i]!;
      undoHistory.push({
        label: i === this.past.length - 1 ? (this.lastActionMeta?.label ?? entry.label) : entry.label,
        steps
      });
    }
    const redoHistory: HistoryMenuItem[] = [];
    for (let i = this.future.length - 1, steps = 1; i >= 0; i--, steps++) {
      redoHistory.push({ label: this.future[i]!.label, steps });
    }
    return {
      project: this.current,
      canUndo: this.past.length > 0,
      canRedo: this.future.length > 0,
      undoCount: this.past.length,
      redoCount: this.future.length,
      undoLabel: topPast ? (this.lastActionMeta?.label ?? topPast.label) : null,
      redoLabel: topFuture ? topFuture.label : null,
      undoHistory,
      redoHistory
    };
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  }

  private emit(): void {
    const snap = this.snapshot;
    for (const l of this.listeners) l(snap);
  }

  /**
   * Apply an immutable mutation to the project.
   * When `opts.coalesceKey` matches the previous commit within `coalesceWindowMs`,
   * the previous undo snapshot is preserved instead of pushing duplicate entries
   * (so typing "533" or dragging a disc across the sheet is one clean Undo step!).
   */
  commit(
    label: string,
    updater: (draft: Project) => void,
    opts?: StoreCommitOptions
  ): void {
    const next = structuredClone(this.current);
    updater(next);

    const now = this.nowFn();
    if (!opts?.skipHistory) {
      const windowMs = opts?.coalesceWindowMs ?? 800;
      const shouldCoalesce =
        Boolean(opts?.coalesceKey) &&
        this.lastActionMeta !== null &&
        this.lastActionMeta.coalesceKey === opts?.coalesceKey &&
        now - this.lastActionMeta.timestamp <= windowMs &&
        this.past.length > 0;

      if (!shouldCoalesce) {
        this.past.push({
          project: this.current,
          label,
          timestamp: now,
          coalesceKey: opts?.coalesceKey
        });
        if (this.past.length > MAX_HISTORY) this.past.shift();
      } else {
        // Keep original pre-burst snapshot, refresh timestamp & label
        const top = this.past[this.past.length - 1]!;
        top.label = label;
        top.timestamp = now;
      }

      this.future = [];
      this.lastActionMeta = { label, timestamp: now, coalesceKey: opts?.coalesceKey };
    }

    this.current = next;
    this.emit();
  }

  /** Explicitly break an active coalescing group (e.g. on pointerup or blur). */
  breakCoalesce(): void {
    if (this.lastActionMeta) {
      this.lastActionMeta = { ...this.lastActionMeta, coalesceKey: undefined };
    }
  }

  undo(): boolean {
    return this.undoSteps(1) > 0;
  }

  undoSteps(steps: number): number {
    const count = Math.min(Math.max(0, Math.floor(steps)), this.past.length);
    if (count === 0) return 0;
    for (let i = 0; i < count; i++) {
      const entry = this.past.pop()!;
      this.future.push({
        project: this.current,
        label: entry.label,
        timestamp: this.nowFn()
      });
      this.current = entry.project;
    }
    const prevTop = this.past[this.past.length - 1];
    this.lastActionMeta = prevTop ? { label: prevTop.label, timestamp: prevTop.timestamp } : null;
    this.emit();
    return count;
  }

  redo(): boolean {
    return this.redoSteps(1) > 0;
  }

  redoSteps(steps: number): number {
    const count = Math.min(Math.max(0, Math.floor(steps)), this.future.length);
    if (count === 0) return 0;
    for (let i = 0; i < count; i++) {
      const entry = this.future.pop()!;
      this.past.push({
        project: this.current,
        label: entry.label,
        timestamp: this.nowFn()
      });
      this.current = entry.project;
      this.lastActionMeta = { label: entry.label, timestamp: this.nowFn() };
    }
    this.emit();
    return count;
  }

  /** Replace project entirely (e.g. JSON import or Reset) while staying undoable! */
  replaceProject(nextProject: Project, label: string): void {
    this.commit(label, draft => {
      Object.assign(draft, structuredClone(nextProject));
    });
  }
}
