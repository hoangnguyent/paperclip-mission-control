/** AMC addition: the strip on top of the page listing what waits for the human. A card opens in the panel on the right, the rest links to its page. */
import type { HostNavigation } from "@paperclipai/plugin-sdk/ui";
import { useI18n } from "../i18n.js";
import type { WaitingState } from "../useWaiting.js";
import { waitedFor, type WaitingItem } from "../waiting.js";

export function WaitingStrip({ state, nowMs, nav, current, onPick }: { state: WaitingState; nowMs: number; nav: HostNavigation; current: string | null; onPick?: (item: WaitingItem) => void }) {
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
          if (i.answer && onPick) return <li key={i.id}><button type="button" aria-pressed={current === i.id} onClick={() => onPick(i)}>{body}</button></li>;
          return <li key={i.id}>{i.href ? <a {...nav.linkProps(i.href)}>{body}</a> : <div>{body}</div>}</li>;
        })}
      </ul>
    </section>
  );
}
