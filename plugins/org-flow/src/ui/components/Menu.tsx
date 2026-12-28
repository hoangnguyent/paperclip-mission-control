/**
 * AMC addition: the "Flow" entry of Paperclip's left menu, right under "New task", with the number of
 * things waiting for the user.
 *
 * The standard (Coordinator) menu of Paperclip 2026.1221.0 has no slot for plugins, so this entry is
 * placed next to the "New task" button found by its class name. That is NOT a supported extension
 * point: when a Paperclip update renames the class, nothing is found and the supported top bar button
 * (`OrgFlowToolbarButton`) appears instead.
 */
import { useEffect, useLayoutEffect, useMemo, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { useHostLocation, useHostNavigation, usePluginData, type PluginWidgetProps } from "@paperclipai/plugin-sdk/ui";
import { DATA_SNAPSHOT, type Snapshot } from "../../shared/types.js";
import type { Locale, Translate } from "../../shared/i18n/index.js";
import { I18nFromCompany, I18nProvider, useI18n, useI18nFor } from "../i18n.js";
import { relabel, WRAP_BUTTON } from "../hostText.js";
import { savePandas } from "../picture.js";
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
  const { t } = useI18n();
  const nav = useHostNavigation();
  const loc = useHostLocation();
  const { items, failed } = useWaiting(companyId, MENU_POLL_MS);
  const active = /\/org-flow\/?$/.test(loc?.pathname ?? "");
  const count = items?.length ?? 0;
  const state = failed ? t("menu.failed") : count ? t("human.waiting", { count }) : "";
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

/** Agents already tried this page load, for every company: a refused picture is not asked again and again. */
const pandaTried = new Set<string>();

/**
 * The company's snapshot, read again every MENU_POLL_MS: it gives the menu its language, and the agents that
 * still need their panda saved in Paperclip. Mounted on every page, so new agents become pandas within a minute.
 */
function useMenuSnapshot(companyId: string | undefined): Snapshot | null {
  const params = useMemo(() => ({ companyId }), [companyId]);
  const q = usePluginData<Snapshot>(DATA_SNAPSHOT, params);
  const { refresh } = q;
  useEffect(() => {
    if (!companyId) return;
    const id = setInterval(() => refresh(), MENU_POLL_MS);
    return () => clearInterval(id);
  }, [companyId, refresh]);
  const snap = companyId && q.data && typeof q.data === "object" && Array.isArray((q.data as Snapshot).people) ? (q.data as Snapshot) : null;
  const { t } = useI18nFor(snap?.settings);
  useEffect(() => {
    if (!companyId || !snap) return;
    void savePandas(companyId, snap.people, pandaTried, t).then((saved) => { if (saved.length) refresh(); });
  }, [companyId, snap, t, refresh]);
  return snap;
}

/** Mounted once for the whole app (appShellOverlay slot); draws only inside the left menu. */
/** Keeps the words of every code block on the page in the chosen language, also after Paperclip redraws them. */
function useHostCodeBlockLabels(locale: Locale, t: Translate): void {
  useEffect(() => {
    if (locale === "en" || typeof MutationObserver === "undefined") return;
    const run = () => relabel(document.querySelectorAll(WRAP_BUTTON), t);
    run();
    // Paperclip puts back its English words each time the button is pressed (title and aria-pressed change).
    const observer = new MutationObserver(run);
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["title", "aria-pressed"] });
    return () => observer.disconnect();
  }, [locale, t]);
}

export function OrgFlowMenuEntry({ context }: PluginWidgetProps) {
  useStyles();
  const companyId = context.companyId ?? undefined;
  // Before the early return: the pandas are saved on every page, also where the menu entry is not drawn.
  const snap = useMenuSnapshot(companyId);
  const { locale, t } = useI18nFor(snap?.settings);
  // Also before the early return: code blocks are on every page.
  useHostCodeBlockLabels(locale, t);
  const place = usePlaceUnderNewTask();
  useEffect(() => { setInMenu(!!place); }, [place]);
  useEffect(() => () => setInMenu(false), []);
  if (!place) return null;
  // The host's own class, so the row follows its size, colours and theme.
  return createPortal(<I18nProvider settings={snap?.settings}><FlowLink companyId={companyId} className="design-sidebar-item of-menu" /></I18nProvider>, place);
}

/** Fallback in the top bar, shown only while the entry is not in the left menu. */
export function OrgFlowToolbarButton({ context }: PluginWidgetProps) {
  useStyles();
  const hidden = useSyncExternalStore(subscribe, () => inMenu);
  if (hidden) return null;
  const companyId = context.companyId ?? undefined;
  return <div className="of-root"><I18nFromCompany companyId={companyId}><FlowLink companyId={companyId} className="of-top" /></I18nFromCompany></div>;
}
