/**
 * AMC addition: who passed work to whom, one line per pair of people.
 *
 * Work bouncing back and forth never adds lines: the pair keeps a single line that gets a second head and a counter.
 */
import type { FeedRecord, PersonView, TaskView } from "../shared/types.js";
import { isOpenTask } from "./model.js";
import { findTask, resolveParty } from "./presence.js";

/** A line stays while its task is open, and this long after the last pass otherwise. */
export const ARROW_KEEP_MS = 30 * 60_000;
const SIDE = 36;    // from the centre of a character to where a line may touch it
const MID_Y = -12;  // middle of the character, above its name
const NEAR = 60;

export interface Arrow {
  key: string;
  /** Direction of the latest pass. */
  fromId: string;
  toId: string;
  /** Work went both ways: draw a head at each end. */
  twoWay: boolean;
  count: number;
  /** Code of the task passed last, e.g. ANI-2. */
  code: string;
  at: string;
  /** The most recent pass on the whole chart. */
  latest: boolean;
}

/** `feed` may be in any order. */
export function arrowsFrom(feed: FeedRecord[], people: Pick<PersonView, "id" | "kind">[], tasks: TaskView[], nowMs: number): Arrow[] {
  const pairs = new Map<string, Arrow>();
  const seen = new Set<string>();
  for (const r of [...feed].sort((a, b) => Date.parse(a.at) - Date.parse(b.at))) {
    if ((r.kind !== "handoff" && r.kind !== "created") || seen.has(r.id)) continue;
    seen.add(r.id);
    const fromId = resolveParty(r.kind === "created" ? r.actor : r.from, people);
    const toId = resolveParty(r.to, people);
    if (!fromId || !toId || fromId === toId) continue;
    const task = findTask(r, tasks);
    if (!(task && isOpenTask(task)) && nowMs - Date.parse(r.at) > ARROW_KEEP_MS) continue;
    const key = [fromId, toId].sort().join(">");
    const old = pairs.get(key);
    pairs.set(key, {
      key, fromId, toId, at: r.at, latest: false,
      twoWay: !!old && (old.twoWay || old.fromId !== fromId),
      count: (old?.count ?? 0) + 1,
      code: r.identifier ?? task?.identifier ?? "",
    });
  }
  const out = [...pairs.values()].sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  if (out.length) out[out.length - 1]!.latest = true;
  return out;
}

export const arrowLabel = (a: Arrow): string => [a.code, a.count > 1 ? `×${a.count}` : ""].filter(Boolean).join(" ");

interface Point { x: number; y: number }

/**
 * Path between two people and the place of its label.
 * `others`: everybody else on the chart, so that a line in the same row goes over them and not through them.
 */
export function arrowPath(a: Point, b: Point, others: Point[]): { d: string; label: Point } {
  const dx = b.x - a.x;
  const ay = a.y + MID_Y, by = b.y + MID_Y;
  if (Math.abs(dx) < NEAR) {
    // One above the other: leave and arrive on the right, clear of names and chips.
    const ax = a.x + SIDE, bx = b.x + SIDE, out = Math.max(ax, bx) + 70;
    return { d: `M${ax} ${ay}C${out} ${ay} ${out} ${by} ${bx} ${by}`, label: { x: (ax + bx) / 8 + out * 0.75, y: (ay + by) / 2 } };
  }
  const s = Math.sign(dx);
  const ax = a.x + s * SIDE, bx = b.x - s * SIDE;
  if (Math.abs(a.y - b.y) < NEAR) {
    const between = others.some((o) => Math.abs(o.y - a.y) < NEAR && (o.x - a.x) * s > 0 && (b.x - o.x) * s > 0);
    if (!between) return { d: `M${ax} ${ay}L${bx} ${by}`, label: { x: (ax + bx) / 2, y: (ay + by) / 2 - 11 } };
    // Start above the heads, so the arc stays clear of the people in between.
    const sx = a.x + s * 18, ex = b.x - s * 18, sy = a.y - 46, ey = b.y - 46, top = Math.max(2, Math.min(sy, ey) - 34);
    return { d: `M${sx} ${sy}C${sx + s * 30} ${top} ${ex - s * 30} ${top} ${ex} ${ey}`, label: { x: (sx + ex) / 2, y: (sy + ey) / 8 + top * 0.75 } };
  }
  // Different rows: out of the side of the upper person, into the top of the lower one, so that it never
  // meets a line between two people of the same row (that would look like a second head).
  const down = b.y > a.y, up = down ? a : b, low = down ? b : a, t = down ? s : -s;
  const ux = up.x + t * SIDE, uy = up.y + MID_Y, lx = low.x - t * 12, ly = low.y - 48;
  const p1 = `${ux} ${uy}`, p2 = `${lx} ${uy + (ly - uy) * 0.15}`, p3 = `${lx} ${ly - 40}`, p4 = `${lx} ${ly}`;
  return {
    d: down ? `M${p1}C${p2} ${p3} ${p4}` : `M${p4}C${p3} ${p2} ${p1}`,
    label: { x: ux / 8 + lx * 0.875, y: uy / 8 + (uy + (ly - uy) * 0.15) * 0.375 + (ly - 40) * 0.375 + ly / 8 },
  };
}
