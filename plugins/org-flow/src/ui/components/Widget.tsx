import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { useHostLocation, useHostNavigation, usePluginData, type PluginSidebarProps, type PluginWidgetProps } from "@paperclipai/plugin-sdk/ui";
import { DATA_SNAPSHOT, type Snapshot } from "../../shared/types.js";
import { clampPercent, relativeTime } from "../format.js";
import { useNow } from "../hooks.js";
import { I18nProvider, useI18nFor } from "../i18n.js";
import { activeGroups, isGroupDone, liveCounts, localizeSnapshot } from "../model.js";
import { withPandas } from "../picture.js";
import { useStyles } from "../styles.js";
import { isSnapshot, newerSnapshot } from "../useLive.js";
import { useWaiting } from "../useWaiting.js";
import { pageHref } from "../waiting.js";
import { Avatar, OrgIcon } from "./Avatar.js";

const PAGE_PATH = "/org-flow";
const WIDGET_REFRESH_MS = 60_000;

/** Compact dashboard card: parent progress, who works, who sleeps, what waits for the board. */
export function OrgFlowDashboardWidget({ context }: PluginWidgetProps) {
  useStyles();
  const companyId = context.companyId ?? undefined;
  const nav = useHostNavigation();
  const loc = useHostLocation();
  const waiting = useWaiting(companyId);
  const params = useMemo(() => ({ companyId }), [companyId]);
  const q = usePluginData<Snapshot>(DATA_SNAPSHOT, params);
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const now = useNow(30_000);
  const { t } = useI18nFor(snap?.settings);
  useEffect(() => {
    if (isSnapshot(q.data)) setSnap((cur) => newerSnapshot(cur, q.data as Snapshot));
  }, [q.data]);
  useEffect(() => {
    const id = setInterval(() => q.refresh(), WIDGET_REFRESH_MS);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [companyId]);

  if (!snap) {
    return (
      <div className="of-root">
        <div className="of-widget">
          <div className="of-wtop"><span>Org Flow</span></div>
          <p className="of-empty">{q.error ? t("widget.noData") : t("common.loading")}</p>
        </div>
      </div>
    );
  }

  const view = localizeSnapshot(snap, t);
  const groups = activeGroups(view.groups).slice(0, 4);
  const counts = liveCounts(view.people, view.tasks);
  const agents = withPandas(view.people).filter((p) => p.kind === "agent");
  return (
    <I18nProvider settings={snap.settings}>
    <div className="of-root">
      <div className="of-widget" aria-label={t("widget.label")}>
        <div className="of-wtop">
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6, color: "var(--of-fg)", fontWeight: 600 }}>
            <span style={{ width: 15, height: 15, display: "inline-flex" }}><OrgIcon /></span>Org Flow
          </span>
          <span title={t("widget.lastUpdate")}>{relativeTime(snap.generatedAt, now, t)}</span>
        </div>
        {groups.length ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {groups.map((g) => {
              const pct = isGroupDone(g) ? 100 : clampPercent(g.progress);
              return (
                <div className="of-wrow" key={g.id} style={{ ["--of-gc" as string]: g.color } as CSSProperties}>
                  <span className="of-t"><span className="of-sw" /><span title={g.title}>{g.title}</span></span>
                  <span className="of-bar"><i style={{ width: `${pct}%` }} /></span>
                  <b>{pct}%</b>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="of-wquiet">
            <span style={{ display: "flex" }}>
              {agents.slice(0, 3).map((p, i) => (
                <span key={p.id} style={{ marginLeft: i ? -8 : 0 }}><Avatar person={p} pose="sleepy" size={32} /></span>
              ))}
            </span>
            <span>
              {t("widget.quiet")}
              {snap.counts?.closed24h ? ` ${t("widget.closed24h", { count: snap.counts.closed24h })}` : ""}
            </span>
          </div>
        )}
        <div className="of-wfoot">
          <span><b>{counts.working}</b> {t("widget.working")}</span>
          <span><b>{counts.sleepy}</b> {t("widget.asleep")}</span>
          {waiting.failed ? (
            <span className="of-w">{t("menu.failedSentence")}</span>
          ) : waiting.items?.length ? (
            <span className="of-w">{t("human.waiting", { count: waiting.items.length })}</span>
          ) : waiting.items ? (
            <span>{t("waitingStrip.none")}</span>
          ) : null}
          <a {...nav.linkProps(pageHref(loc?.pathname, PAGE_PATH))}>{t("widget.open")}</a>
        </div>
      </div>
    </div>
    </I18nProvider>
  );
}

/** Sidebar entry, styled like the host's own navigation items. */
export function OrgFlowSidebarLink(_props: PluginSidebarProps) {
  useStyles();
  const nav = useHostNavigation();
  const loc = useHostLocation();
  const active = /\/org-flow\/?$/.test(loc?.pathname ?? "");
  return (
    <div className="of-root">
      <a className={`of-side${active ? " of-active" : ""}`} aria-current={active ? "page" : undefined} {...nav.linkProps(PAGE_PATH)}>
        <OrgIcon />
        <span>Org Flow</span>
      </a>
    </div>
  );
}
