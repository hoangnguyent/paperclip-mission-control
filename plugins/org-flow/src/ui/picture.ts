/**
 * Agent pictures. Paperclip stores a picture per agent but has no button for it; this calls its own route with
 * the signed-in user's session, so the picture shows on every Paperclip page, not only here.
 */
import blue from "./pandas/blue.webp";
import green from "./pandas/green.webp";
import orange from "./pandas/orange.webp";
import pink from "./pandas/pink.webp";
import purple from "./pandas/purple.webp";
import silver from "./pandas/silver.webp";
import yellow from "./pandas/yellow.webp";

/** The hoodie as in the original picture: kept for the agent whose role in Paperclip is "General". */
const SILVER = { name: "Silver", url: silver };

export const PANDAS: ReadonlyArray<{ name: string; url: string }> = [
  { name: "Blue", url: blue },
  { name: "Green", url: green },
  { name: "Orange", url: orange },
  { name: "Purple", url: purple },
  { name: "Pink", url: pink },
  { name: "Yellow", url: yellow },
  SILVER,
];

/** Agents without a stored picture get a panda, each its own colour while they last. Order by id, so a colour never moves with the chart. */
export function withPandas<P extends { id: string; kind: string; role: string | null; customAvatarUrl: string | null }>(people: P[]): P[] {
  const order = people.filter((p) => p.kind === "agent").map((p) => p.id).sort();
  const colours = PANDAS.filter((c) => c !== SILVER);
  const pick = (p: P) => (p.role === "general" ? SILVER : colours[order.indexOf(p.id) % colours.length]!);
  return people.map((p) => (p.kind === "agent" && !p.customAvatarUrl ? { ...p, customAvatarUrl: pick(p).url } : p));
}

/** True for a picture stored in Paperclip, false for a panda only shown here. */
export const isStored = (url: string | null): boolean => !!url && !url.startsWith("data:");

/** Sets the picture (a data URL), or goes back to Paperclip's own with null. Returns the stored picture's address, null when reset. */
export async function setPicture(companyId: string, agentId: string, dataUrl: string | null, doFetch: typeof fetch = fetch): Promise<string | null> {
  const res = await doFetch(`/api/companies/${encodeURIComponent(companyId)}/agents/${encodeURIComponent(agentId)}/avatar`, {
    method: "PUT",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ imageBase64: dataUrl === null ? null : dataUrl.slice(dataUrl.indexOf(",") + 1) }),
  });
  const reply = (await res.json().catch(() => null)) as { error?: unknown; appearance?: { customAvatarAssetId?: unknown } } | null;
  if (!res.ok) throw new Error((typeof reply?.error === "string" ? reply.error : `Paperclip refused the picture (HTTP ${res.status}).`).slice(0, 300));
  const id = reply?.appearance?.customAvatarAssetId;
  if (dataUrl !== null && typeof id !== "string") throw new Error("Paperclip did not store the picture.");
  return typeof id === "string" ? `/api/assets/${encodeURIComponent(id)}/content` : null;
}
