/**
 * AMC addition: the "Flow" entry of Paperclip's left menu, right under "New task", with the number of
 * things waiting for the user.
 *
 * The standard (Coordinator) menu of Paperclip 2026.1221.0 has no slot for plugins, so this entry is
 * placed next to the "New task" button found by its class name. That is NOT a supported extension
 * point: when a Paperclip update renames the class, nothing is found and the supported top bar button
 * (`OrgFlowToolbarButton`) appears instead.
 */
import { useEffect, useLayoutEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { useHostLocation, useHostNavigation, type PluginWidgetProps } from "@paperclipai/plugin-sdk/ui";
import { useStyles } from "../styles.js";
import { useWaiting } from "../useWaiting.js";
import { pageHref } from "../waiting.js";
import { OrgIcon } from "./Avatar.js";

const PAGE_PATH = "/org-flow";
const NEW_TASK = ".coordinator-sidebar .design-sidebar-primary > .design-sidebar-new-task";
/** These entries live on every page, so they read less often than the page itself. */
const MENU_POLL_MS = 60_000;

let inMenu = false;
const listeners = new Set<() => void>();
function setInMenu(value: boolean) {
  if (inMenu === value) return;
  inMenu = value;
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

/** An element kept right after "New task", or null while that button is not on screen. */
function usePlaceUnderNewTask(): HTMLElement | null {
  const [place, setPlace] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const el = document.createElement("div");
    el.style.display = "contents";
    const update = () => {
      const button = document.querySelector(NEW_TASK);
      if (!button) el.remove();
      else if (button.nextElementSibling !== el) button.after(el);
      setPlace(button ? el : null);
    };
    update();
    const observer = new MutationObserver(update);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => { observer.disconnect(); el.remove(); };
  }, []);
  return place;
}

function FlowLink({ companyId, className }: { companyId: string | undefined; className: string }) {
  const nav = useHostNavigation();
  const loc = useHostLocation();
  const { items, failed } = useWaiting(companyId, MENU_POLL_MS);
  const active = /\/org-flow\/?$/.test(loc?.pathname ?? "");
  const count = items?.length ?? 0;
  const state = failed ? "could not read what is waiting for you" : count ? `${count} waiting for you` : "";
  const label = state ? `Flow, ${state}` : "Flow";
  return (
    <a className={`${className}${active ? " of-active" : ""}`} aria-current={active ? "page" : undefined} aria-label={label} title={state || undefined}
      {...nav.linkProps(pageHref(loc?.pathname, PAGE_PATH))}>
      <OrgIcon />
      <span>Flow</span>
      {failed ? <b className="of-top-n of-bad">!</b> : count ? <b className="of-top-n">{count > 99 ? "99+" : count}</b> : null}
    </a>
  );
}

/** Mounted once for the whole app (appShellOverlay slot); draws only inside the left menu. */
export function OrgFlowMenuEntry({ context }: PluginWidgetProps) {
  useStyles();
  const place = usePlaceUnderNewTask();
  useEffect(() => { setInMenu(!!place); }, [place]);
  useEffect(() => () => setInMenu(false), []);
  if (!place) return null;
  // The host's own class, so the row follows its size, colours and theme.
  return createPortal(<FlowLink companyId={context.companyId ?? undefined} className="design-sidebar-item of-menu" />, place);
}

/** Fallback in the top bar, shown only while the entry is not in the left menu. */
export function OrgFlowToolbarButton({ context }: PluginWidgetProps) {
  useStyles();
  const hidden = useSyncExternalStore(subscribe, () => inMenu);
  if (hidden) return null;
  return <div className="of-root"><FlowLink companyId={context.companyId ?? undefined} className="of-top" /></div>;
}
