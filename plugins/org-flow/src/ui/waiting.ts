/**
 * AMC addition (not in upstream Org Flow): what is waiting for the human.
 *
 * Source: Paperclip's own attention feed, `GET /api/companies/:id/attention`, read with the signed-in
 * user's session. Read-only: nothing here answers, approves or dismisses.
 * Titles and questions are written by agents, so everything is validated here and rendered as plain
 * text; links are kept only when they are paths inside Paperclip.
 */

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
    });
  }
  return out;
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
