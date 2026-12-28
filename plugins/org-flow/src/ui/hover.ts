/**
 * AMC addition: what the tooltip of a person's box says. Name and title are already drawn under the
 * picture, so the tooltip says what the person just finished, works on now and has next.
 *
 * Only what the page already has is used: the tasks of the snapshot (open ones, and closed ones for
 * a while) and their journey (who held them, from the plugin's own history, maybe partial).
 */
import type { MessageKey, Translate } from "../shared/i18n/index.js";
import type { PersonView, TaskView } from "../shared/types.js";
import { isOpenTask } from "./model.js";
import { naturalCompare } from "./format.js";

const TITLE_MAX = 60;
/** Order of the work in hand: what runs, what waits for a look, then what is still to start. Blocked tasks are not "next". */
const NEXT_RANK: Record<string, number> = { in_progress: 0, in_review: 1, todo: 2, backlog: 3 };
const PRIORITY_RANK: Record<string, number> = { critical: 0, urgent: 0, high: 1, medium: 2, low: 3 };

export interface PersonWork {
  done: TaskView | null;
  current: TaskView | null;
  next: TaskView | null;
}

const byNext = (a: TaskView, b: TaskView) =>
  (NEXT_RANK[a.status] ?? 9) - (NEXT_RANK[b.status] ?? 9) ||
  (PRIORITY_RANK[a.priority ?? ""] ?? 5) - (PRIORITY_RANK[b.priority ?? ""] ?? 5) ||
  naturalCompare(a.identifier ?? a.title, b.identifier ?? b.title);

/** When the person last let go of the task: closed it, or handed it on. Null if they never held it. */
function finishedAt(task: TaskView, personId: string): number | null {
  let at: number | null = null;
  if (task.holderId === personId) {
    if (!task.closedAt || task.status !== "done") return null;
    at = Date.parse(task.closedAt);
  }
  const steps = task.journey;
  for (let i = 0; i + 1 < steps.length; i++) {
    if (steps[i]!.personId !== personId || steps[i + 1]!.personId === personId) continue;
    const t = Date.parse(steps[i + 1]!.since);
    if (Number.isFinite(t) && (at === null || t > at)) at = t;
  }
  return at !== null && Number.isFinite(at) ? at : null;
}

export function personWork(person: PersonView, tasks: TaskView[]): PersonWork {
  const held = tasks.filter((t) => t.holderId === person.id && isOpenTask(t));
  const inHand = held.filter((t) => t.status in NEXT_RANK).sort(byNext);
  const active = held.find((t) => t.id === person.activeTaskId && t.status in NEXT_RANK);
  const current = active ?? inHand.find((t) => t.status === "in_progress" || t.status === "in_review") ?? null;
  const next = inHand.find((t) => t !== current) ?? null;
  let done: TaskView | null = null;
  let doneAt = -Infinity;
  for (const t of tasks) {
    if (t === current || held.includes(t)) continue;
    const at = finishedAt(t, person.id);
    if (at !== null && at > doneAt) { done = t; doneAt = at; }
  }
  return { done, current, next };
}

function taskText(t: TaskView): string {
  const title = t.title.replace(/\s+/g, " ").trim();
  const short = title.length > TITLE_MAX ? `${title.slice(0, TITLE_MAX - 1)}…` : title;
  return [t.identifier, short].filter(Boolean).join(" · ");
}

/** The tooltip, one line each: just finished (if known), working on (always), next (if any). */
export function hoverText(person: PersonView, tasks: TaskView[], t: Translate): string {
  const { done, current, next } = personWork(person, tasks);
  const line = (key: MessageKey, task: TaskView) => t(key, { task: taskText(task) });
  return [
    done ? line("hover.done", done) : null,
    current ? line("hover.current", current) : t("hover.noCurrent"),
    next ? line("hover.next", next) : null,
  ].filter(Boolean).join("\n");
}
