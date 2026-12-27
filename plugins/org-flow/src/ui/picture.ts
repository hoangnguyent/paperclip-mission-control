/**
 * Agent pictures. Paperclip stores a picture per agent but has no button for it; this calls its own route with
 * the signed-in user's session, so the picture shows on every Paperclip page, not only here.
 *
 * Every agent is a panda (the user's choice for the whole app, 2026-12-27): an agent without a stored picture
 * gets its panda saved in Paperclip as soon as someone allowed to change agents opens any Paperclip page.
 * The plugin worker cannot do it: the SDK gives plugins no way to change an agent's picture.
 */
import type { MessageKey, Translate } from "../shared/i18n/index.js";
import blue from "./pandas/blue.webp";
import green from "./pandas/green.webp";
import orange from "./pandas/orange.webp";
import pink from "./pandas/pink.webp";
import purple from "./pandas/purple.webp";
import silver from "./pandas/silver.webp";
import yellow from "./pandas/yellow.webp";

/** The hoodie as in the original picture: kept for the agent whose role in Paperclip is "General". */
const SILVER = { name: "silver", label: "panda.silver", url: silver } as const;

/** `name` is a stable id; `label` is the dictionary key of the colour shown to people. */
export const PANDAS: ReadonlyArray<{ name: string; label: MessageKey; url: string }> = [
  { name: "blue", label: "panda.blue", url: blue },
  { name: "green", label: "panda.green", url: green },
  { name: "orange", label: "panda.orange", url: orange },
  { name: "purple", label: "panda.purple", url: purple },
  { name: "pink", label: "panda.pink", url: pink },
  { name: "yellow", label: "panda.yellow", url: yellow },
  SILVER,
];

/** Agents without a stored picture get a panda, each its own colour while they last. Order by id, so a colour never moves with the chart. */
export function withPandas<P extends { id: string; kind: string; role: string | null; customAvatarUrl: string | null }>(people: P[]): P[] {
  const order = people.filter((p) => p.kind === "agent").map((p) => p.id).sort();
  const colours = PANDAS.filter((c) => c !== SILVER);
  const pick = (p: P) => (p.role === "general" ? SILVER : colours[order.indexOf(p.id) % colours.length]!);
  return people.map((p) => (p.kind === "agent" && !p.customAvatarUrl ? { ...p, customAvatarUrl: pick(p).url } : p));
}

/** Agents that still need their panda saved in Paperclip, with the panda shown for them (same colour as withPandas). */
export function pandasToSave<P extends { id: string; kind: string; role: string | null; customAvatarUrl: string | null }>(people: P[]): Array<{ id: string; url: string }> {
  const shown = withPandas(people);
  return people.flatMap((p, i) => (p.kind === "agent" && !p.customAvatarUrl ? [{ id: p.id, url: shown[i]!.customAvatarUrl! }] : []));
}

/**
 * Saves the panda of every agent of `companyId` that has no stored picture, one after the other. An agent is tried
 * once per `tried` set (one per page load): a refusal, e.g. a viewer not allowed to change agents, is not retried
 * and does not stop the others. Returns the ids saved.
 */
export async function savePandas<P extends { id: string; kind: string; role: string | null; customAvatarUrl: string | null }>(
  companyId: string, people: P[], tried: Set<string>, t: Translate, doFetch: typeof fetch = fetch,
): Promise<string[]> {
  const saved: string[] = [];
  for (const { id, url } of pandasToSave(people)) {
    const key = `${companyId}:${id}`;
    if (tried.has(key)) continue;
    tried.add(key);
    try {
      if (await setPicture(companyId, id, url, t, doFetch)) saved.push(id);
    } catch {
      // Not allowed or not stored: the agent keeps Paperclip's own picture until the next page load.
    }
  }
  return saved;
}

/** True for a picture stored in Paperclip, false for a panda only shown here. */
export const isStored = (url: string | null): boolean => !!url && !url.startsWith("data:");

/** Sets the picture (a data URL), or goes back to Paperclip's own with null. Returns the stored picture's address, null when reset. */
export async function setPicture(companyId: string, agentId: string, dataUrl: string | null, t: Translate, doFetch: typeof fetch = fetch): Promise<string | null> {
  const res = await doFetch(`/api/companies/${encodeURIComponent(companyId)}/agents/${encodeURIComponent(agentId)}/avatar`, {
    method: "PUT",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ imageBase64: dataUrl === null ? null : dataUrl.slice(dataUrl.indexOf(",") + 1) }),
  });
  const reply = (await res.json().catch(() => null)) as { error?: unknown; appearance?: { customAvatarAssetId?: unknown } } | null;
  if (!res.ok) throw new Error((typeof reply?.error === "string" ? reply.error : t("picture.refused", { status: res.status })).slice(0, 300));
  const id = reply?.appearance?.customAvatarAssetId;
  if (dataUrl !== null && typeof id !== "string") throw new Error(t("picture.notStored"));
  return typeof id === "string" ? `/api/assets/${encodeURIComponent(id)}/content` : null;
}
