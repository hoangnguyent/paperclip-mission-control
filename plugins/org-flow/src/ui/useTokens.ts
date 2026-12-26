/** AMC addition: reads the run list for the token total (see tokens.ts). */
import { useEffect, useState } from "react";
import { sumTokens, type TokenTotal } from "./tokens.js";

const POLL_MS = 60_000;
/** The most Paperclip returns in one read. */
const LIMIT = 1000;

/** Null: not read yet. A failed read keeps the last total. */
export function useTokens(companyId: string | undefined): TokenTotal | null {
  const [total, setTotal] = useState<TokenTotal | null>(null);
  useEffect(() => {
    if (!companyId) return;
    const stop = new AbortController();
    const read = async () => {
      if (document.hidden) return;
      try {
        const res = await fetch(`/api/companies/${encodeURIComponent(companyId)}/heartbeat-runs?summary=true&limit=${LIMIT}`, {
          credentials: "same-origin", cache: "no-store", headers: { Accept: "application/json" }, signal: stop.signal,
        });
        if (res.ok) setTotal(sumTokens(await res.json(), LIMIT));
      } catch { /* an extra: the strip above already reports a lost connection */ }
    };
    void read();
    const timer = setInterval(read, POLL_MS);
    document.addEventListener("visibilitychange", read);
    return () => { stop.abort(); clearInterval(timer); document.removeEventListener("visibilitychange", read); };
  }, [companyId]);
  return total;
}
