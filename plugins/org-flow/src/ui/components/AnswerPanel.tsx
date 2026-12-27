/**
 * AMC addition: answer a waiting card without leaving Org Flow. Shown in the drawer on the right.
 * No shortcut accepts anything, and nothing is chosen in advance. What the user typed survives closing
 * the panel and a failed send.
 */
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { MarkdownBlock, type HostNavigation } from "@paperclipai/plugin-sdk/ui";
import { answersOf, cardsUrl, emptyDraft, parseCard, pick, pickOwn, sendAnswer, type Card, type Draft, type Question, type Verb } from "../answer.js";
import type { MessageKey } from "../../shared/i18n/index.js";
import { cardStatusLabel } from "../format.js";
import { useI18n } from "../i18n.js";
import { refreshWaiting } from "../useWaiting.js";
import { waitedFor, type WaitingItem } from "../waiting.js";

export interface AnswerPanelProps {
  item: WaitingItem;
  /** Everything else that waits, to go on without closing the panel. */
  others: WaitingItem[];
  /** The card left the list: answered elsewhere, withdrawn or expired. */
  gone: boolean;
  nowMs: number;
  nav: HostNavigation;
  drafts: Map<string, Draft>;
  onPick: (item: WaitingItem) => void;
  onClose: () => void;
}

const SENT: Record<Verb, MessageKey> = { accept: "answer.sent.accept", reject: "answer.sent.reject", respond: "answer.sent.respond" };

export function AnswerPanel({ item, others, gone, nowMs, nav, drafts, onPick, onClose }: AnswerPanelProps) {
  const { t } = useI18n();
  const target = item.answer;
  const [card, setCard] = useState<Card | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [draft, setDraftState] = useState<Draft | null>(() => drafts.get(item.id) ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<Verb | null>(null);
  const sending = useRef(false);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  const setDraft = (d: Draft) => { drafts.set(item.id, d); setDraftState(d); };

  const load = useCallback(async () => {
    if (!target) return;
    try {
      const res = await fetch(cardsUrl(target.issueId), { credentials: "same-origin", cache: "no-store", headers: { Accept: "application/json" } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const c = parseCard(await res.json(), target.cardId, t);
      if (!c) throw new Error(t("answer.cardGone"));
      if (!alive.current) return;
      setCard(c);
      setLoadError(null);
      setDraftState((d) => d ?? emptyDraft(c));
    } catch (err) {
      if (alive.current) setLoadError(err instanceof Error ? err.message : t("common.unknownError"));
    }
  }, [target?.issueId, target?.cardId, t]);
  useEffect(() => { void load(); }, [load, gone]);

  const send = async (verb: Verb, body: unknown) => {
    // A ref, not the state: a second click can come before the button is drawn as disabled.
    if (!target || sending.current) return;
    sending.current = true;
    setBusy(true);
    setError(null);
    try {
      await sendAnswer(target.issueId, target.cardId, verb, body, t);
      drafts.delete(item.id);
      if (alive.current) setSent(verb);
    } catch (err) {
      if (alive.current) setError(err instanceof Error ? err.message : t("answer.sendFailed"));
      // The answer may have arrived although the reply was lost: show the card as it is now.
      await load();
    } finally {
      sending.current = false;
      if (alive.current) setBusy(false);
      refreshWaiting();
    }
  };

  const task = [item.taskCode, item.taskTitle].filter(Boolean).join(" · ");
  const open = card?.status === "pending" && !sent;
  const link = item.href ? <a className="of-link" {...nav.linkProps(item.href)}>{t("answer.openTask")}</a> : null;
  /** The form shows the link beside its own buttons. */
  const form = open && !!draft && card.kind !== "other";
  return (
    <div className="of-card of-ask">
      <div className="of-card-top">
        <div style={{ minWidth: 0 }}>
          <div className="of-meta"><b>{t(item.kind)}</b>{item.who ? ` ${t("answer.from", { who: item.who })}` : ""} · {waitedFor(item.since, nowMs, t)}</div>
          <h3>{card?.title ?? (item.text || t("waiting.noText"))}</h3>
          {task ? <div className="of-meta">{task}</div> : null}
        </div>
        <button className="of-x" type="button" onClick={onClose} aria-label={t("answer.close")} data-autofocus>×</button>
      </div>

      {sent ? <p className="of-ask-ok" role="status">{t(SENT[sent])}</p> : null}
      {!target && item.text !== card?.title ? <p className="of-ask-note">{t("answer.ownPage")}</p> : null}
      {target && !card && !loadError ? <p className="of-meta" aria-busy="true">{t("answer.reading")}</p> : null}
      {loadError ? <p className="of-ask-err" role="alert">{t("answer.readFailed", { error: loadError })} <button type="button" className="of-mini" onClick={() => void load()}>{t("common.retry")}</button></p> : null}
      {card && !open && !sent ? <p className="of-ask-note" role="status">{t("answer.notWaiting", { status: cardStatusLabel(card.status, t) })}</p> : null}

      {card && !sent ? (
        <>
          {card.prompt && card.prompt !== card.title ? <p className="of-ask-q">{card.prompt}</p> : null}
          {card.details ? <div className="of-ask-md"><MarkdownBlock content={card.details} /></div> : null}
          {open && draft && card.kind === "confirm" ? <Confirm card={card} draft={draft} setDraft={setDraft} busy={busy} error={error} send={send} link={link} /> : null}
          {open && draft && card.kind === "questions" ? <Questions card={card} draft={draft} setDraft={setDraft} busy={busy} error={error} send={send} link={link} /> : null}
          {open && card.kind === "other" ? <p className="of-ask-note">{t("answer.otherKind")}</p> : null}
          {!open && error ? <p className="of-ask-err" role="alert">{error}</p> : null}
        </>
      ) : null}

      {form ? null : link}

      {others.length ? (
        <div className="of-ask-more">
          <h4>{t("answer.alsoWaiting")}</h4>
          {others.map((o) => (
            <button key={o.id} type="button" onClick={() => onPick(o)}><b>{t(o.kind)}</b> {o.who ? `${o.who}: ` : ""}{o.text || t("waiting.noText")}</button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

interface FormProps { card: Card; draft: Draft; setDraft: (d: Draft) => void; busy: boolean; error: string | null; send: (verb: Verb, body: unknown) => Promise<void>; link: ReactNode }

function Confirm({ card, draft, setDraft, busy, error, send, link }: FormProps) {
  const { t } = useI18n();
  const id = useId();
  const reason = draft.reason.trim();
  const problem = error ? <p className="of-ask-err" role="alert">{error}</p> : null;
  if (!draft.rejecting || !card.canExplain) {
    return (
      <div className="of-ask-foot">
        {problem}
        <div className="of-ask-btns">
          <button type="button" className="of-go" disabled={busy} onClick={() => void send("accept", {})}>{busy ? t("answer.sending") : card.acceptLabel}</button>
          <button type="button" className="of-btn" disabled={busy} onClick={() => (card.canExplain ? setDraft({ ...draft, rejecting: true }) : void send("reject", {}))}>{card.rejectLabel}{card.canExplain ? "…" : ""}</button>
          {link}
        </div>
      </div>
    );
  }
  return (
    <div className="of-ask-foot">
      <label htmlFor={id}>{card.mustExplain ? t("answer.reason") : t("answer.reasonOptional")}</label>
      <textarea id={id} rows={4} maxLength={4000} autoFocus value={draft.reason} placeholder={card.reasonHint} onChange={(ev) => setDraft({ ...draft, reason: ev.target.value })} />
      {problem}
      <div className="of-ask-btns">
        <button type="button" className="of-go of-no" disabled={busy || (card.mustExplain && !reason)} onClick={() => void send("reject", reason ? { reason } : {})}>{busy ? t("answer.sending") : t("answer.sendReject", { label: card.rejectLabel })}</button>
        <button type="button" className="of-btn" disabled={busy} onClick={() => setDraft({ ...draft, rejecting: false })}>{t("answer.back")}</button>
        {link}
      </div>
    </div>
  );
}

function Questions({ card, draft, setDraft, busy, error, send, link }: FormProps) {
  const { t } = useI18n();
  const { answers, open, blocked, stuckAt } = answersOf(card, draft, t);
  const form = useRef<HTMLFormElement>(null);
  /** Pressed too early: the button stays usable and leads to the question that is missing. */
  const [pressed, setPressed] = useState(false);
  const goBack = () => {
    setPressed(true);
    const at = form.current?.querySelectorAll("fieldset")[card.questions.findIndex((q) => q.id === stuckAt)];
    at?.scrollIntoView({ block: "center" });
    (at?.querySelector("textarea") ?? at?.querySelector("input"))?.focus({ preventScroll: true });
  };
  return (
    <form ref={form} className="of-ask-form" onSubmit={(ev) => { ev.preventDefault(); if (blocked) goBack(); else void send("respond", { answers }); }}>
      {card.questions.map((q, i) => (
        <QuestionField key={q.id} q={q} n={card.questions.length > 1 ? i + 1 : null} draft={draft} setDraft={setDraft} disabled={busy} stuck={pressed && q.id === stuckAt} />
      ))}
      <div className="of-ask-foot">
        {error ? <p className="of-ask-err" role="alert">{error}</p> : null}
        <p className={blocked && pressed ? "of-ask-err" : "of-meta"} aria-live="polite">{blocked ?? (open ? t("answer.leftOpen", { open, total: answers.length }) : t("answer.allAnswered"))}</p>
        <div className="of-ask-btns"><button type="submit" className="of-go" disabled={busy}>{busy ? t("answer.sending") : t("answer.sendAnswers")}</button>{link}</div>
      </div>
    </form>
  );
}

function QuestionField({ q, n, draft, setDraft, disabled, stuck }: { q: Question; n: number | null; draft: Draft; setDraft: (d: Draft) => void; disabled: boolean; stuck: boolean }) {
  const { t } = useI18n();
  const name = useId();
  const type = q.mode === "multi" ? "checkbox" : "radio";
  const picked = draft.picked[q.id] ?? [];
  const own = draft.own[q.id] === true;
  const text = (label: string, hint: string) => (
    <textarea rows={q.mode === "text" ? 3 : 2} aria-label={label} placeholder={hint} disabled={disabled} value={draft.text[q.id] ?? ""}
      onChange={(ev) => setDraft({ ...draft, text: { ...draft.text, [q.id]: ev.target.value } })}
      // Enter in a text box is a new line; it must never send the form.
    />
  );
  return (
    <fieldset disabled={disabled} className={stuck ? "of-stuck" : undefined}>
      <legend>{n ? `${n}. ` : ""}{q.prompt}{q.required ? <span className="of-req"> {t("answer.required")}</span> : null}</legend>
      {q.help ? <p className="of-meta">{q.help}</p> : null}
      {q.mode === "multi" ? <p className="of-meta">{t("answer.chooseAny")}</p> : null}
      {q.options.map((o) => (
        <label key={o.id} className="of-opt">
          <input type={type} name={name} checked={picked.includes(o.id)} onChange={() => setDraft(pick(draft, q, o.id))} />
          <span>{o.label}{o.recommended ? <em> · {t("answer.recommended")}</em> : null}{o.description ? <small>{o.description}</small> : null}</span>
        </label>
      ))}
      {q.custom ? (
        <>
          <label className="of-opt">
            <input type={type} name={name} checked={own} onChange={(ev) => setDraft(pickOwn(draft, q, ev.target.checked))} />
            <span>{q.custom.label}</span>
          </label>
          {own ? text(q.custom.label, q.custom.hint || t("answer.yourAnswer")) : null}
        </>
      ) : null}
      {q.mode === "text" ? text(q.prompt, t("answer.yourAnswer")) : null}
    </fieldset>
  );
}
