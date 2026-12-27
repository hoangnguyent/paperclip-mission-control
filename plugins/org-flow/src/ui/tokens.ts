/**
 * AMC addition: tokens used by the group, added up from Paperclip's run list.
 * Not from its Costs page: that one leaves out runs cancelled on a handoff, which is most of the work here.
 */
export interface TokenUse {
  /** Read for the first time, plus written. */
  fresh: number;
  /** Read again from the cache: counts far less towards a subscription limit. */
  cached: number;
}
export interface TokenTotal extends TokenUse {
  byAgent: (TokenUse & { id: string })[];
  /** Runs that ended without a figure. */
  unknown: number;
  /** The list was full: older runs are not in the total. */
  partial: boolean;
}

/** Numbers may arrive as text. Null: no usable figure. */
const num = (v: unknown): number | null => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v) : NaN;
  return Number.isFinite(n) && n >= 0 ? n : null;
};

export function sumTokens(body: unknown, limit: number): TokenTotal {
  const runs = Array.isArray(body) ? (body as Record<string, unknown>[]) : [];
  const agents = new Map<string, TokenUse & { id: string }>();
  let unknown = 0;
  for (const run of runs) {
    if (!run || typeof run !== "object") continue;
    const input = num(run.inputTokens), cached = num(run.cachedInputTokens), output = num(run.outputTokens);
    if (input === null && cached === null && output === null) {
      if (run.finishedAt) unknown++;
      continue;
    }
    const id = String(run.agentId ?? "");
    const a = agents.get(id) ?? { id, fresh: 0, cached: 0 };
    a.fresh += (input ?? 0) + (output ?? 0);
    a.cached += cached ?? 0;
    agents.set(id, a);
  }
  const byAgent = [...agents.values()].sort((a, b) => b.fresh + b.cached - a.fresh - a.cached);
  return {
    byAgent, unknown, partial: runs.length >= limit,
    fresh: byAgent.reduce((n, a) => n + a.fresh, 0),
    cached: byAgent.reduce((n, a) => n + a.cached, 0),
  };
}

export function shortCount(n: number, t: Translate): string {
  if (n < 1000) return String(Math.round(n));
  if (n < 999_500) return t("count.thousands", { count: Math.round(n / 1000) });
  return t("count.millions", { count: (n / 1e6).toFixed(1).replace(".", t("number.decimalSeparator")) });
}
