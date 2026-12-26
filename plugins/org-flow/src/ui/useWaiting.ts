/** AMC addition: polls Paperclip's attention feed (see waiting.ts). */
import { useEffect, useState } from "react";
import { parseWaiting, type WaitingItem } from "./waiting.js";

export const WAITING_POLL_MS = 15_000;
const READ_LIMIT_MS = 15_000;

/** A list read by one view is shown by all of them, so the menu and the page never disagree for long. */
const readers = new Set<(companyId: string, items: WaitingItem[]) => void>();

const triggers = new Set<() => void>();
/** Read the list again now, e.g. right after an answer. */
export const refreshWaiting = (): void => triggers.forEach((t) => t());

/** `items` null: not read yet. `failed`: the last read failed; `items` then holds the last good list. */
export interface WaitingState {
  items: WaitingItem[] | null;
  failed: boolean;
}

export function useWaiting(companyId: string | undefined, pollMs = WAITING_POLL_MS): WaitingState {
  const [state, setState] = useState<WaitingState>({ items: null, failed: false });
  useEffect(() => {
    setState({ items: null, failed: false });
    if (!companyId) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let request: AbortController | null = null;
    const read = async () => {
      if (timer) clearTimeout(timer);
      request?.abort();
      const mine = (request = new AbortController());
      const limit = setTimeout(() => mine.abort(), READ_LIMIT_MS);
      try {
        // view=all: every card waiting for a person, also those Paperclip could not assign to one.
        const res = await fetch(`/api/companies/${encodeURIComponent(companyId)}/attention?all=true&view=all`, {
          credentials: "same-origin",
          cache: "no-store",
          headers: { Accept: "application/json" },
          signal: mine.signal,
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const items = parseWaiting(await res.json());
        if (!stopped && request === mine) readers.forEach((r) => r(companyId, items));
      } catch {
        if (!stopped && request === mine) setState((s) => ({ ...s, failed: true }));
      } finally {
        clearTimeout(limit);
        if (!stopped && request === mine) timer = setTimeout(tick, pollMs);
      }
    };
    const tick = () => {
      if (document.hidden) timer = setTimeout(tick, pollMs);
      else void read();
    };
    // Coming back from the answer screen: show the new list at once.
    const onVisible = () => { if (!document.hidden) void read(); };
    const receive = (id: string, items: WaitingItem[]) => { if (id === companyId) setState({ items, failed: false }); };
    const again = () => void read();
    readers.add(receive);
    triggers.add(again);
    void read();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      readers.delete(receive);
      triggers.delete(again);
      if (timer) clearTimeout(timer);
      request?.abort();
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [companyId, pollMs]);
  return state;
}
