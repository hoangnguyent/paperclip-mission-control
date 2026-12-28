/**
 * AMC addition: the strip on top of the page listing what waits for the human. Every row opens in the
 * panel on the right, whatever its kind: a click here never leaves Org Flow. Rows that cannot be answered
 * here (blocked, failed run…) show there with a link to their own page, which the user follows only if
 * they choose to. Without `onPick` (simulation) the rows are plain text.
 */
import { useI18n } from "../i18n.js";
import type { WaitingState } from "../useWaiting.js";
import { waitedFor, type WaitingItem } from "../waiting.js";

export function WaitingStrip({ state, nowMs, current, onPick }: { state: WaitingState; nowMs: number; current: string | null; onPick?: (item: WaitingItem) => void }) {
  const { t } = useI18n();
  const { items, failed } = state;
  const warning = failed ? <p className="of-wait-err" role="alert">{t("waitingStrip.failed")}</p> : null;
  if (!items) return warning ?? <p className="of-wait-none">{t("waitingStrip.checking")}</p>;
  if (!items.length) return warning ?? <p className="of-wait-none">{t("waitingStrip.none")}</p>;
  return (
    <section className="of-wait" aria-label={t("waitingStrip.title")}>
      <h2>{t("waitingStrip.title")} <b>{items.length}</b></h2>
      {warning}
      <ul>
        {items.map((i) => {
          const waited = waitedFor(i.since, nowMs, t);
          const task = [i.taskCode, i.taskTitle].filter(Boolean).join(" · ");
          const body = (
            <>
              <span className={`of-wait-kind${i.problem ? " of-bad" : ""}`}>{t(i.kind)}</span>
              <span className="of-wait-main">
                <span className="of-wait-text">{i.who ? <b>{i.who}: </b> : null}{i.text || t("waiting.noText")}</span>
                {task ? <span className="of-wait-task">{task}</span> : null}
              </span>
              <span className="of-wait-age">{waited}</span>
            </>
          );
          if (onPick) return <li key={i.id}><button type="button" aria-pressed={current === i.id} onClick={() => onPick(i)}>{body}</button></li>;
          return <li key={i.id}><div>{body}</div></li>;
        })}
      </ul>
    </section>
  );
}
