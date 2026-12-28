/**
 * AMC addition: a few words of Paperclip's own pages said in Org Flow's language. Only the line-wrap
 * button of code blocks (Paperclip 2026.1221.0, `ui/src/components/MarkdownBody.tsx`, `CodeBlock`): its
 * tooltip and accessible name. The button keeps working as Paperclip made it; only its words change.
 *
 * The hook that runs this on every page is in Menu.tsx (`useHostCodeBlockLabels`). Paperclip is English only, so nothing is changed when the Language setting is English. When a
 * Paperclip update renames the button's class, nothing is found and its English words stay.
 */
import type { Translate } from "../shared/i18n/index.js";

export const WRAP_BUTTON = ".paperclip-markdown-codeblock-wrap";

/** What the button does when pressed: "unwrap" while the lines are wrapped. */
export function wrapLabel(pressed: string | null, t: Translate): string {
  return t(pressed === "true" ? "hostCode.unwrap" : "hostCode.wrap");
}

interface ButtonLike {
  getAttribute(name: string): string | null;
  setAttribute(name: string, value: string): void;
}

/** Puts the label on each button; leaves a button alone when it already says it (no endless observer loop). */
export function relabel(buttons: Iterable<ButtonLike>, t: Translate): number {
  let changed = 0;
  for (const b of buttons) {
    const label = wrapLabel(b.getAttribute("aria-pressed"), t);
    for (const attr of ["title", "aria-label"]) {
      if (b.getAttribute(attr) !== label) { b.setAttribute(attr, label); changed++; }
    }
  }
  return changed;
}
