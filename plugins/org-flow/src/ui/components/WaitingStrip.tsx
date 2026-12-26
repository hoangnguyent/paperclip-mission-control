/** AMC addition: the strip on top of the page listing what waits for the human. A card opens in the panel on the right, the rest links to its page. */
import type { HostNavigation } from "@paperclipai/plugin-sdk/ui";
import type { WaitingState } from "../useWaiting.js";
import { waitedFor, type WaitingItem } from "../waiting.js";

export function WaitingStrip({ state, nowMs, nav, current, onPick }: { state: WaitingState; nowMs: number; nav: HostNavigation; current: string | null; onPick?: (item: WaitingItem) => void }) {
  const { items, failed } = state;
  const warning = failed ? <p className="of-wait-err" role="alert">Could not read what is waiting for you, retrying. Check the Inbox for now.</p> : null;
  if (!items) return warning ?? <p className="of-wait-none">Checking what is waiting for you…</p>;
  if (!items.length) return warning ?? <p className="of-wait-none">No messages waiting for approval</p>;
  return (
    <section className="of-wait" aria-label="Waiting for you">
      <h2>Waiting for you <b>{items.length}</b></h2>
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
