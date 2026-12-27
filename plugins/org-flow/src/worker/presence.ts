/**
 * Pure presence logic: visual state + short label for each person. The label is a key and its values
 * (shared/i18n): the page says it in the viewer's language.
 * Rules are evaluated in the order of the table in docs/states-and-percentages.md; the first that applies wins.
 */

import type { Text } from "../shared/i18n/index.js";
import type { VisualState } from "../shared/types.js";

export const RECEIVED_WINDOW_MS = 60_000;
export const CLOSED_WINDOW_MS = 90_000;
export const BOUNCE_WINDOW_MS = 2 * 60_000;
export const RUN_FAILED_WINDOW_MS = 10 * 60_000;

export interface PresenceTask {
  id: string;
  /** Identifier (ACME-62) or a short title. */
  ref: string;
  status: string;
  progress: number;
}

export interface PresenceSignal { at: string; taskId: string | null; ref: string | null }

export interface PresenceInput {
  kind: "agent" | "user";
  /** Raw Paperclip agent status; null for users. */
  agentStatus: string | null;
  pausedAt?: string | null;
  /** Open tasks currently held (backlog, todo, in_progress, in_review, blocked, unknown open statuses). */
  heldOpen: PresenceTask[];
  /** Run in progress, if any. */
  activeRun: PresenceSignal | null;
  /** Outcome of the most recent finished run. */
  lastRun: (PresenceSignal & { failed: boolean }) | null;
  received: PresenceSignal | null;
  closed: PresenceSignal | null;
  bounced: PresenceSignal | null;
  lastActivityAt: string | null;
}

export interface PresenceResult {
  state: VisualState;
  label: Text;
  since: string | null;
  activeTaskId: string | null;
}

function within(sig: { at: string } | null | undefined, windowMs: number, now: number): boolean {
  if (!sig) return false;
  const t = Date.parse(sig.at);
  return Number.isFinite(t) && now - t <= windowMs && now - t >= -60_000;
}

/** The task a label names; "a task" when there is no reference. */
const ref = (r: string | null | undefined): string | Text => r || { key: "presence.aTask" };

const pct = (t: PresenceTask) => `${t.ref} · ${Math.round(t.progress)}%`;

function pickTask(tasks: PresenceTask[], status: string): PresenceTask | undefined {
  return tasks.find((t) => t.status === status);
}

export function computePresence(input: PresenceInput, now: number, sleepAfterMinutes: number): PresenceResult {
  const held = input.heldOpen;

  if (input.kind === "user") {
    if (held.length === 0) return { state: "idle", label: { key: "presence.noTasks" }, since: input.lastActivityAt, activeTaskId: null };
    const first = held[0];
    const label: Text = held.length === 1 ? { key: "presence.toHandle", params: { ref: first.ref } } : { key: "presence.tasksToHandle", params: { count: held.length } };
    return { state: "waiting", label, since: null, activeTaskId: first.id };
  }

  const status = input.agentStatus;
  if (status === "terminated") return { state: "paused", label: { key: "presence.terminated" }, since: null, activeTaskId: null };
  if (status === "paused") return { state: "paused", label: { key: "presence.paused" }, since: input.pausedAt ?? null, activeTaskId: null };

  // confused
  if (status === "error") {
    return { state: "confused", label: { key: "presence.error" }, since: null, activeTaskId: input.lastRun?.taskId ?? null };
  }
  if (input.lastRun?.failed && within(input.lastRun, RUN_FAILED_WINDOW_MS, now)) {
    return { state: "confused", label: input.lastRun.ref ? { key: "presence.runFailedOn", params: { ref: input.lastRun.ref } } : { key: "presence.runFailed" }, since: input.lastRun.at, activeTaskId: input.lastRun.taskId };
  }
  if (within(input.bounced, BOUNCE_WINDOW_MS, now)) {
    const b = input.bounced!;
    return { state: "confused", label: { key: "presence.sentBack", params: { ref: ref(b.ref) } }, since: b.at, activeTaskId: b.taskId };
  }

  if (within(input.closed, CLOSED_WINDOW_MS, now)) {
    const c = input.closed!;
    return { state: "success", label: { key: "presence.closed", params: { ref: ref(c.ref) } }, since: c.at, activeTaskId: c.taskId };
  }
  if (within(input.received, RECEIVED_WINDOW_MS, now)) {
    const r = input.received!;
    return { state: "listening", label: { key: "presence.received", params: { ref: ref(r.ref) } }, since: r.at, activeTaskId: r.taskId };
  }

  // working
  if (input.activeRun || status === "running") {
    const runTask = input.activeRun?.taskId ? held.find((t) => t.id === input.activeRun!.taskId) : undefined;
    const task = runTask ?? pickTask(held, "in_progress");
    const on = task ? pct(task) : input.activeRun?.ref;
    const label: Text = on ? { key: "presence.workingOn", params: { ref: on } } : { key: "presence.working" };
    return { state: "working", label, since: input.activeRun?.at ?? null, activeTaskId: task?.id ?? input.activeRun?.taskId ?? null };
  }

  const review = pickTask(held, "in_review");
  if (review) return { state: "thinking", label: { key: "presence.reviewing", params: { ref: review.ref } }, since: null, activeTaskId: review.id };

  if (held.length > 0) {
    const inProgress = pickTask(held, "in_progress");
    const blocked = pickTask(held, "blocked");
    let label: Text;
    let task: PresenceTask;
    if (held.length === 1) {
      task = held[0];
      label = task.status === "in_progress" ? { key: "presence.inProgress", params: { ref: pct(task) } }
        : task.status === "blocked" ? { key: "presence.blocked", params: { ref: task.ref } }
        : { key: "presence.toDo", params: { ref: task.ref } };
    } else {
      task = inProgress ?? blocked ?? held[0];
      label = { key: "presence.tasksToDo", params: { count: held.length } };
    }
    return { state: "idle", label, since: null, activeTaskId: task.id };
  }

  const last = input.lastActivityAt ? Date.parse(input.lastActivityAt) : NaN;
  const sleepMs = Math.max(0, sleepAfterMinutes) * 60_000;
  if (!Number.isFinite(last) || now - last >= sleepMs) {
    return { state: "sleepy", label: { key: "presence.asleep" }, since: input.lastActivityAt, activeTaskId: null };
  }
  return { state: "idle", label: { key: "presence.idle" }, since: input.lastActivityAt, activeTaskId: null };
}
