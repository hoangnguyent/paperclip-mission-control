/**
 * AMC addition: answering a card from Org Flow, and the arrows between the user and whoever asks.
 *
 * Everything goes through Paperclip's own routes with the signed-in user's session, exactly as on the task page.
 * The plugin holds no right to answer: the server decides who may, so "Human only" keeps working.
 * Cards are written by agents, so their shape is checked here; what this file does not know is left to the task page.
 */
import type { Translate } from "../shared/i18n/index.js";
import type { FeedRecord } from "../shared/types.js";
import { cardStatusLabel } from "./format.js";

type Dict = Record<string, unknown>;
const dict = (v: unknown): Dict => (v && typeof v === "object" && !Array.isArray(v) ? (v as Dict) : {});
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : null);

export interface Choice { id: string; label: string; description: string | null; recommended: boolean }

export interface Question {
  id: string;
  prompt: string;
  help: string | null;
  mode: "single" | "multi" | "text";
  required: boolean;
  options: Choice[];
  /** Own words instead of (or, with several choices, next to) the options. */
  custom: { label: string; hint: string } | null;
  initial: string;
}

export interface Card {
  id: string;
  /** Paperclip's own state; only "pending" can be answered. */
  status: string;
  /** "other": this panel must not answer it, the task page shows more than we do. */
  kind: "confirm" | "questions" | "other";
  title: string | null;
  prompt: string | null;
  details: string | null;
  acceptLabel: string;
  rejectLabel: string;
  canExplain: boolean;
  mustExplain: boolean;
  reasonHint: string;
  questions: Question[];
}

/** Confirmations that carry a consequence or a document this panel does not show. */
const NEEDS_TASK_PAGE = ["toolAction", "secretProposal", "projectGitAuthorization", "qualityReview", "target"];

function choice(raw: unknown): Choice | null {
  const o = dict(raw), id = str(o.id), label = str(o.label);
  return id && label ? { id, label, description: str(o.description), recommended: o.recommended === true } : null;
}

/** Same reading as Paperclip's `ui/src/lib/question-card.ts`: the new format when present, else the old one. */
function questions(payload: Dict, t: Translate): Question[] | null {
  const modern = payload.questionSet != null;
  const raw = list(modern ? dict(payload.questionSet).questions : payload.questions);
  const out: Question[] = [];
  for (const entry of raw) {
    const q = dict(entry), id = str(q.id), prompt = str(q.prompt);
    if (!id || !prompt) return null;
    const all = list(q.options);
    const options = all.map(choice);
    if (options.includes(null)) return null;
    const base = { id, prompt, help: str(q.helpText), required: q.required === true, initial: typeof q.initialText === "string" ? q.initialText : "" };
    if (modern) {
      const mode = q.answerMode === "text" ? "text" : q.answerMode === "multi_select" ? "multi" : q.answerMode === "single_select" ? "single" : null;
      if (!mode) return null;
      const own = dict(q.customAnswer);
      out.push({ ...base, mode, options: options as Choice[], custom: mode !== "text" && own.enabled === true ? { label: str(own.label) ?? t("answer.somethingElse"), hint: str(own.placeholder) ?? "" } : null });
      continue;
    }
    const free = all.map(dict).find((o) => o.freeText === true);
    const mode = q.selectionMode === "multi" ? "multi" : q.selectionMode === "single" ? "single" : null;
    if (!mode) return null;
    if (mode === "single" && free && all.length === 1) { out.push({ ...base, mode: "text", options: [], custom: null }); continue; }
    out.push({
      ...base, mode, options: (options as Choice[]).filter((o) => o.id !== str(free?.id)),
      custom: free ? { label: str(free.label) ?? t("answer.somethingElse"), hint: str(free.description) ?? "" } : q.allowOther !== false ? { label: t("answer.somethingElse"), hint: "" } : null,
    });
  }
  return out.length ? out : null;
}

/** The card with this id out of `GET /api/issues/:id/interactions`. Null: not there. Throws when the answer is not a list. */
export function parseCard(raw: unknown, cardId: string, t: Translate): Card | null {
  if (!Array.isArray(raw)) throw new Error(t("answer.badCardList"));
  const found = raw.map(dict).find((c) => c.id === cardId);
  if (!found) return null;
  const p = dict(found.payload);
  const asked = found.kind === "ask_user_questions" ? questions(p, t) : null;
  const confirm = found.kind === "request_confirmation" && !!str(p.prompt) && NEEDS_TASK_PAGE.every((k) => p[k] == null);
  return {
    id: cardId,
    status: str(found.status) ?? "unknown",
    kind: asked ? "questions" : confirm ? "confirm" : "other",
    title: str(found.title) ?? str(dict(p.questionSet).title),
    prompt: str(p.prompt) ?? str(found.summary),
    details: str(p.detailsMarkdown),
    acceptLabel: str(p.acceptLabel) ?? t("answer.accept"),
    rejectLabel: str(p.rejectLabel) ?? t("answer.decline"),
    canExplain: p.allowDeclineReason !== false || p.rejectRequiresReason === true,
    mustExplain: p.rejectRequiresReason === true,
    reasonHint: str(p.declineReasonPlaceholder) ?? str(p.rejectReasonLabel) ?? t("answer.reasonHint"),
    questions: asked ?? [],
  };
}

/** What the user has filled in so far; kept while the panel is closed and after a failed send. */
export interface Draft {
  picked: Record<string, string[]>;
  text: Record<string, string>;
  /** Questions answered in own words. */
  own: Record<string, boolean>;
  rejecting: boolean;
  reason: string;
}

export const emptyDraft = (card: Card | null): Draft => ({
  picked: {}, own: {}, rejecting: false, reason: "",
  text: Object.fromEntries((card?.questions ?? []).filter((q) => q.mode === "text" && q.initial).map((q) => [q.id, q.initial])),
});

export function pick(d: Draft, q: Question, optionId: string): Draft {
  const now = d.picked[q.id] ?? [];
  const next = q.mode === "multi" ? (now.includes(optionId) ? now.filter((x) => x !== optionId) : [...now, optionId]) : [optionId];
  return { ...d, picked: { ...d.picked, [q.id]: next }, own: q.mode === "multi" ? d.own : { ...d.own, [q.id]: false } };
}

export function pickOwn(d: Draft, q: Question, on: boolean): Draft {
  return { ...d, own: { ...d.own, [q.id]: on }, picked: on && q.mode === "single" ? { ...d.picked, [q.id]: [] } : d.picked };
}

export interface Answer { questionId: string; optionIds: string[]; otherText?: string }

/** `open`: questions without an answer. `blocked`: why it cannot be sent yet. `stuckAt`: the first question to go back to. */
export function answersOf(card: Card, d: Draft, t: Translate): { answers: Answer[]; open: number; blocked: string | null; stuckAt: string | null } {
  let open = 0, required = 0;
  let stuckAt: string | null = null, ownFirst = false;
  const answers = card.questions.map((q): Answer => {
    const own = q.mode === "text" || d.own[q.id] === true;
    const otherText = own ? (d.text[q.id] ?? "").trim() : "";
    const optionIds = q.mode === "text" ? [] : (d.picked[q.id] ?? []).filter((id) => q.options.some((o) => o.id === id));
    const empty = !otherText && !optionIds.length, half = q.mode !== "text" && own && !otherText;
    if (empty) { open++; if (q.required) required++; }
    if (half || (empty && q.required)) { stuckAt ??= q.id; if (stuckAt === q.id) ownFirst = half; }
    return { questionId: q.id, optionIds, ...(otherText ? { otherText } : {}) };
  });
  const blocked =
    ownFirst ? t("answer.ownEmpty")
    : required ? t("answer.requiredOpen", { count: required })
    : open === answers.length ? t("answer.nothingAnswered") : null;
  return { answers, open, blocked, stuckAt: blocked ? stuckAt ?? card.questions[0]?.id ?? null : null };
}

export type Verb = "accept" | "reject" | "respond";
export const cardsUrl = (issueId: string): string => `/api/issues/${encodeURIComponent(issueId)}/interactions`;
const DONE: Record<Verb, string> = { accept: "accepted", reject: "rejected", respond: "answered" };

/** Sends one answer. Resolves only when Paperclip says it was recorded; otherwise throws with a reason to show. */
export async function sendAnswer(issueId: string, cardId: string, verb: Verb, body: unknown, t: Translate, doFetch: typeof fetch = fetch): Promise<void> {
  const res = await doFetch(`${cardsUrl(issueId)}/${encodeURIComponent(cardId)}/${verb}`, {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(body),
  });
  const reply = dict(await res.json().catch(() => null));
  if (!res.ok) throw new Error((str(reply.error) ?? str(reply.message) ?? t("answer.refused", { status: res.status })).slice(0, 300));
  // A card can expire at the very moment it is answered: the request succeeds, the answer is not used.
  if (reply.status !== DONE[verb]) throw new Error(t("answer.notRecorded", { status: cardStatusLabel(String(reply.status ?? "unknown").slice(0, 40), t) }));
}

const ANSWERED = new Set(["accepted", "rejected", "answered", "item_verdicts_submitted"].map((a) => `issue.thread_interaction_${a}`));

/**
 * Paperclip's activity list → passes between an agent and the user, so that questions and answers draw arrows
 * like any other hand-over. Cards meant for another agent, and answers given by one, are left out.
 */
export function cardPasses(raw: unknown): FeedRecord[] {
  const rows = list(raw).map(dict).filter((r) => str(r.id) && str(r.createdAt));
  const user = { kind: "user" as const, id: "board" };
  const askers = new Map<string, string>();
  const out: FeedRecord[] = [];
  for (const r of rows) {
    const d = dict(r.details), card = str(d.interactionId), agent = str(r.actorId);
    if (r.action !== "issue.thread_interaction_created" || r.actorType !== "agent" || !card || !agent || str(d.addresseeAgentId)) continue;
    askers.set(card, agent);
    out.push({ id: `card:${card}:asked`, at: String(r.createdAt), kind: "handoff", issueId: str(r.entityId), identifier: null, from: { kind: "agent", id: agent }, to: user });
  }
  for (const r of rows) {
    const card = str(dict(r.details).interactionId), asker = card ? askers.get(card) : undefined;
    if (!asker || r.actorType !== "user" || !ANSWERED.has(String(r.action))) continue;
    out.push({ id: `card:${card}:answered`, at: String(r.createdAt), kind: "handoff", issueId: str(r.entityId), identifier: null, from: user, to: { kind: "agent", id: asker } });
  }
  return out;
}
