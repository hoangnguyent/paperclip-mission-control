/**
 * AMC addition (not in upstream Org Flow): what is waiting for the human.
 *
 * Source: Paperclip's own attention feed, `GET /api/companies/:id/attention`, read with the signed-in
 * user's session. Read-only: nothing here answers, approves or dismisses (see answer.ts for that).
 * Titles and questions are written by agents, so everything is validated here and rendered as plain
 * text; links are kept only when they are paths inside Paperclip.
 */
import type { PersonView } from "../shared/types.js";

export interface WaitingItem {
  id: string;
  /** Who asks; null for system alerts. */
  who: string | null;
  /** What is asked, in the asker's words. */
  text: string;
  /** Kind of request, as a short label. */
  kind: string;
  /** Something broke (failed run, budget stop…) rather than a question. */
  problem: boolean;
  taskCode: string | null;
  taskTitle: string | null;
  href: string | null;
  since: string | null;
  /** Where the answer goes; null when it is not a card that Org Flow can open. */
  answer: { issueId: string; cardId: string } | null;
}

const TEXT_MAX = 300;

type Dict = Record<string, unknown>;
const dict = (v: unknown): Dict => (v && typeof v === "object" && !Array.isArray(v) ? (v as Dict) : {});
const str = (v: unknown): string | null => {
  if (typeof v !== "string") return null;
  const t = v.replace(/\s+/g, " ").trim();
  return t ? (t.length > TEXT_MAX ? `${t.slice(0, TEXT_MAX - 1)}…` : t) : null;
};

const PROBLEMS = new Set(["failed_run", "agent_error_alert", "budget_alert", "blocker_attention", "recovery_action"]);

const SOURCE_LABEL: Record<string, string> = {
  approval: "Approval",
  decision: "Decision",
  join_request: "Join request",
  recovery_action: "Recovery",
  blocker_attention: "Blocked",
  review: "Review",
  failed_run: "Failed run",
  budget_alert: "Budget",
  agent_error_alert: "Agent error",
};

const INTERACTION_LABEL: Record<string, string> = {
  ask_user_questions: "Question",
  suggest_tasks: "Suggested tasks",
  request_item_verdicts: "Item review",
  connection_intent: "Connection",
};

function kindLabel(source: string, metadata: Dict): string {
  if (source === "issue_thread_interaction") return INTERACTION_LABEL[String(metadata.kind)] ?? "Confirmation";
  if (source === "review" && metadata.reviewAttentionState === "stalled") return "Blocked";
  return SOURCE_LABEL[source] ?? "Needs a look";
}

/** Only paths inside Paperclip: no scheme, no `//host`, no backslash or control character. */
export function safePath(v: unknown): string | null {
  if (typeof v !== "string" || !v.startsWith("/") || v.startsWith("//")) return null;
  // eslint-disable-next-line no-control-regex
  return /[\\\u0000-\u0020]/.test(v) ? null : v;
}

/**
 * Attention feed → rows, in the server's own order. Throws when the answer is not a feed: the caller
 * must show "cannot read", never "nothing is waiting".
 */
export function parseWaiting(raw: unknown): WaitingItem[] {
  const items = dict(raw).items;
  if (!Array.isArray(items)) throw new Error("unexpected attention feed");
  const ids = new Set(items.map((i) => dict(i).id));
  const out: WaitingItem[] = [];
  for (const entry of items) {
    const i = dict(entry);
    if (typeof i.id !== "string") continue;
    // Several cards can be one obligation: the lead card stands for all of them.
    const lead = i.obligationLeadId;
    if (typeof lead === "string" && lead !== i.id && ids.has(lead)) continue;
    const source = String(i.sourceKind ?? "");
    const subject = dict(i.subject);
    const metadata = dict(subject.metadata);
    const detail = dict(i.detail);
    const task = subject.kind === "issue" ? subject : dict(i.relatedIssue);
    out.push({
      id: i.id,
      who: str(dict(i.requester).name) ?? str(i.originAgentName) ?? str(detail.agentName),
      text:
        str(detail.firstQuestionText) ?? str(detail.promptExcerpt) ?? str(detail.summaryExcerpt)
        ?? str(detail.failureReasonExcerpt) ?? str(detail.firstTaskTitle) ?? str(subject.title) ?? str(i.whyNow) ?? "(no text)",
      kind: kindLabel(source, metadata),
      problem: PROBLEMS.has(source) || (source === "review" && metadata.reviewAttentionState === "stalled"),
      taskCode: str(task.identifier),
      taskTitle: str(task.title),
      href: safePath(subject.href) ?? safePath(task.href),
      since: str(i.createdAt),
      answer: source === "issue_thread_interaction" && typeof subject.id === "string" && typeof metadata.issueId === "string"
        ? { issueId: metadata.issueId, cardId: subject.id } : null,
    });
  }
  return out;
}

/**
 * The person's box is called "Human", like Paperclip's own "Human only" setting. The worker still says "Board".
 * An AI that directs the group one day is an agent with a box of its own; it never stands in for this one.
 */
export const humanName = (name: string | null | undefined): string => (name ?? "Board").replace(/^Board\b/, "Human");

/**
 * The user's own box. The worker only sends one while the user holds a task, but agents ask through cards,
 * so the box is always drawn and says how many cards wait. `items` null: the list could not be read yet.
 */
export function withHuman(all: PersonView[], userId: string | null, items: WaitingItem[] | null): PersonView[] {
  const people = all.map((p) => (p.kind === "user" ? { ...p, name: humanName(p.name) } : p));
  const n = items?.length ?? 0;
  const oldest = (items ?? []).map((i) => i.since).filter((s): s is string => !!s).sort()[0] ?? null;
  const asks = n ? { state: "waiting" as const, stateLabel: n === 1 ? "1 waiting for you" : `${n} waiting for you`, stateSince: oldest } : null;
  const mine = people.find((p) => p.id === `user:${userId}`) ?? people.find((p) => p.kind === "user");
  if (mine) return asks ? people.map((p) => (p === mine ? { ...p, ...asks } : p)) : people;
  return [{
    id: `user:${userId ?? "board"}`, departmentId: null, kind: "user", name: "Human", title: null, role: null, reportsTo: null, paletteId: null,
    customAvatarUrl: null, agentStatus: null, activeTaskId: null, lastActivityAt: null, stats: { received24h: 0, passed24h: 0, closed24h: 0 },
    state: "idle", stateLabel: items ? "Nothing waiting" : "Checking…", stateSince: null, ...asks,
  }, ...people];
}

/** "just now", "5 min", "2 h 5 min", "3 days". */
export function waitedFor(since: string | null, nowMs: number): string {
  const t = since ? Date.parse(since) : NaN;
  if (!Number.isFinite(t)) return "";
  const min = Math.floor((nowMs - t) / 60_000);
  if (min < 1) return "just now";
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return min % 60 ? `${h} h ${min % 60} min` : `${h} h`;
  const days = Math.floor(h / 24);
  return days === 1 ? "1 day" : `${days} days`;
}

/**
 * Org Flow's own address. The dashboard slot of Paperclip 2026.1221.0 does not tell plugins the
 * company prefix, so it is taken from the current address (`/SEL/dashboard` → `/SEL/org-flow`).
 */
export function pageHref(pathname: string | null | undefined, page: string): string {
  const first = /^\/([A-Za-z][A-Za-z0-9]*)\/[^/]/.exec(pathname ?? "")?.[1];
  return first ? `/${first}${page}` : page;
}
