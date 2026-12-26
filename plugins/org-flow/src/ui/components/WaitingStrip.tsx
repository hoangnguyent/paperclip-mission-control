/** AMC addition: the strip on top of the page listing what waits for the human. A card opens in the panel on the right, the rest links to its page. */
import type { HostNavigation } from "@paperclipai/plugin-sdk/ui";
import type { WaitingState } from "../useWaiting.js";
import { waitedFor, type WaitingItem } from "../waiting.js";

export function WaitingStrip({ state, nowMs, nav, current, onPick }: { state: WaitingState; nowMs: number; nav: HostNavigation; current: string | null; onPick?: (item: WaitingItem) => void }) {
  const { items, failed } = state;
  const warning = failed ? <p className="of-wait-err" role="alert">Không đọc được danh sách việc chờ bạn, đang thử lại. Tạm thời hãy xem ở Inbox.</p> : null;
  if (!items) return warning ?? <p className="of-wait-none">Đang xem có việc gì chờ bạn…</p>;
  if (!items.length) return warning ?? <p className="of-wait-none">Không có việc nào chờ bạn</p>;
  return (
    <section className="of-wait" aria-label="Việc chờ bạn">
      <h2>Việc chờ bạn <b>{items.length}</b></h2>
      {warning}
      <ul>
        {items.map((i) => {
          const waited = waitedFor(i.since, nowMs);
          const task = [i.taskCode, i.taskTitle].filter(Boolean).join(" · ");
          const body = (
            <>
              <span className={`of-wait-kind${i.problem ? " of-bad" : ""}`}>{i.kind}</span>
              <span className="of-wait-main">
                <span className="of-wait-text">{i.who ? <b>{i.who}: </b> : null}{i.text}</span>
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
