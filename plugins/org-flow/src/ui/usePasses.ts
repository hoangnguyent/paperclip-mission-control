/** AMC addition: questions and answers between agents and the user, read from Paperclip's activity list. */
import { useEffect, useState } from "react";
import type { FeedRecord } from "../shared/types.js";
import { cardPasses } from "./answer.js";

const POLL_MS = 30_000;

/** `changed`: anything that differs when a card comes or goes, to read again at once. A failed read keeps the last arrows. */
export function usePasses(companyId: string | undefined, changed: string): FeedRecord[] {
  const [passes, setPasses] = useState<FeedRecord[]>([]);
  useEffect(() => {
    if (!companyId) return;
    const stop = new AbortController();
    const read = async () => {
      if (document.hidden) return;
      try {
        const res = await fetch(`/api/companies/${encodeURIComponent(companyId)}/activity?entityType=issue&limit=300`, {
          credentials: "same-origin", cache: "no-store", headers: { Accept: "application/json" }, signal: stop.signal,
        });
        if (res.ok) setPasses(cardPasses(await res.json()));
      } catch { /* arrows are an extra: the strip above already reports a lost connection */ }
    };
    void read();
    const timer = setInterval(read, POLL_MS);
    return () => { stop.abort(); clearInterval(timer); };
  }, [companyId, changed]);
  return passes;
}
