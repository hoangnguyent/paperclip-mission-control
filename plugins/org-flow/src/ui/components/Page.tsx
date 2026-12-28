import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useHostNavigation, usePluginAction, usePluginToast, type PluginPageProps, type PluginToastFn } from "@paperclipai/plugin-sdk/ui";
import { ACTION_PING, STANDALONE_COLOR, type FeedRecord, type Party, type PersonView, type Snapshot, type TaskView } from "../../shared/types.js";
import { arrowsFrom } from "../arrows.js";
import { chipWidthFor } from "../chips.js";
import { clockTime, relativeTime, statusLabel, taskCode } from "../format.js";
import { useNow, usePrefersReducedMotion, useSimulation } from "../hooks.js";
import { I18nScope, useI18n, useI18nFor } from "../i18n.js";
import { translator, type Translate } from "../../shared/i18n/index.js";
import { deriveDepartments, layoutOrg } from "../layout.js";
import { announce, flushAnnouncer, type Announcer } from "../poll.js";
import { activeGroups, bucketUnknownHolders, CONNECTION_LABEL, displayLabel, OTHERS_ID, heldByPerson, isOpenTask, liveCounts, localizeSnapshot, mergeFeed, recentlyClosed, sortGroups, touchedBy } from "../model.js";
import {
  applyFlashes,
  applyOverrides,
  describeRecord,
  effectsOfRecord,
  findTask,
  FLIGHT_MS,
  mergeFlashes,
  nextFlashChange,
  pruneOverrides,
  resolveParty,
  type Flash,
  type Flight,
  type TaskOverride,
} from "../presence.js";
import { useStyles } from "../styles.js";
import { useLiveOrgFlow } from "../useLive.js";
import { usePasses } from "../usePasses.js";
import { useTokens } from "../useTokens.js";
import { shortCount, type TokenTotal } from "../tokens.js";
import { useWaiting } from "../useWaiting.js";
import { humanName, withHuman, type WaitingItem } from "../waiting.js";
import type { Draft } from "../answer.js";
import { AnswerPanel } from "./AnswerPanel.js";
import { OrgChart, StatusGlyph, type Selection } from "./OrgChart.js";
import { Drawer, Section, useFillHeight, useFullscreen, useSections } from "./Layout.js";
import { ActivityFeed, KpiStrip, ParentStrip, PersonCard, QuietStrip, TaskCard, agentPath, type FeedContext } from "./Panels.js";
import { withPandas } from "../picture.js";
import { PicturePicker } from "./PicturePicker.js";
import { WaitingStrip } from "./WaitingStrip.js";

const FRESH_MS = 2600;

/**
 * Page slot. Keyed by company: switching company remounts everything (feed, flashes, overrides,
 * flights, selection, cursor), so nothing leaks from one company to the other.
 */
export function OrgFlowPage(props: PluginPageProps) {
  useStyles();
  return <OrgFlowPageInner key={props.context.companyId ?? "-"} {...props} />;
}

/** Toast if the host provides it (older hosts may not register usePluginToast). */
function useOptionalToast(): PluginToastFn | null {
  try {
    return usePluginToast();
  } catch {
    return null;
  }
}

/**
 * Small diagnostics control next to the connection indicator: calls ACTION_PING (the worker
 * answers and emits a "ping" record, which then shows up in the activity feed).
 */
function PingButton({ companyId }: { companyId: string }) {
  const { t } = useI18n();
  const ping = usePluginAction(ACTION_PING);
  const toast = useOptionalToast();
  const [state, setState] = useState<{ busy: boolean; msg: string | null; ok: boolean }>({ busy: false, msg: null, ok: true });
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const show = (ok: boolean, title: string, body?: string) => {
    const shown = toast?.({ title, body, tone: ok ? "success" : "error", dedupeKey: "org-flow-ping" }) ?? null;
    setState({ busy: false, ok, msg: shown ? null : title });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setState((s) => ({ ...s, msg: null })), 5000);
  };
  const run = async () => {
    setState({ busy: true, msg: null, ok: true });
    try {
      await ping({ companyId });
      show(true, t("ping.ok"), t("ping.okBody"));
    } catch (err) {
      const e = err as { message?: string };
      show(false, t("ping.failed", { error: e?.message ?? t("common.unknownError") }));
    }
  };
  return (
    <>
      <button type="button" className="of-mini" onClick={run} disabled={state.busy} title={t("ping.title")}>
        {state.busy ? t("ping.checking") : t("ping.button")}
      </button>
      {state.msg && <span className={`of-mini-msg${state.ok ? "" : " of-bad"}`} role="status">{state.msg}</span>}
    </>
  );
}

/** AMC addition: bottom-left corner. Figures per agent are in the tooltip. */
function Tokens({ total, nameOf }: { total: TokenTotal | null; nameOf: (id: string) => string }) {
  const { t, rich } = useI18n();
  if (!total) return null;
  const more = total.partial ? "+" : "";
  const title = [
    t("tokens.allRuns"),
    ...total.byAgent.map((a) => t("tokens.perAgent", { name: nameOf(a.id), fresh: shortCount(a.fresh, t), cached: shortCount(a.cached, t) })),
    ...(total.unknown ? [t("tokens.unknown", { count: total.unknown })] : []),
    ...(total.partial ? [t("tokens.partial")] : []),
    t("tokens.cancelled"),
  ].join("\n");
  return (
    <span className="of-tokens" title={title}>
      {rich("tokens.line", { fresh: <b>{shortCount(total.fresh, t)}{more}</b>, cached: <b>{shortCount(total.cached, t)}{more}</b> })}
    </span>
  );
}

const ANNOUNCE_GAP_MS = 8000;
const ANNOUNCE_GAP_SIM_MS = 20_000;

function OrgFlowPageInner({ context }: PluginPageProps) {
  const companyId = context.companyId ?? undefined;
  const nav = useHostNavigation();
  const reduced = usePrefersReducedMotion();
  const realNow = useNow(30_000);
  const waiting = useWaiting(companyId);
  const passes = usePasses(companyId, (waiting.items ?? []).map((i) => i.id).join());
  const tokens = useTokens(companyId);
  /** The card open in the answer panel. Kept here so that it stays when it leaves the list. */
  const [asked, setAsked] = useState<WaitingItem | null>(null);
  const drafts = useRef(new Map<string, Draft>()).current;
  const [, setTick] = useState(0);
  /** Read by the record handler, which is made before the snapshot (and so the language) is known. */
  const trRef = useRef<Translate>(translator("en"));

  const [simOn, setSimOn] = useState(false);
  const simRef = useRef(simOn);
  simRef.current = simOn;
  const [liveExtra, setLiveExtra] = useState<FeedRecord[]>([]);
  const [fresh, setFresh] = useState<ReadonlySet<string>>(new Set());
  const [flashes, setFlashes] = useState<Flash[]>([]);
  const [overrides, setOverrides] = useState<TaskOverride[]>([]);
  const [flights, setFlights] = useState<Flight[]>([]);
  const [sel, setSel] = useState<Selection | null>(null);
  const [focusGroup, setFocusGroup] = useState<string | null>(null);

  // Latest displayed people/tasks, read by the record handler (which runs outside render).
  const viewRef = useRef<{ people: PersonView[]; tasks: TaskView[]; colorOf: (groupId: string) => string }>({ people: [], tasks: [], colorOf: () => STANDALONE_COLOR });
  const reducedRef = useRef(reduced);
  reducedRef.current = reduced;

  // Screen-reader summary: at most one polite message every few seconds (never the whole feed).
  const [announcement, setAnnouncement] = useState("");
  const announcer = useRef<Announcer>({ lastAt: null, queued: null });
  const announceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const say = useCallback((text: string) => {
    const gap = simRef.current ? ANNOUNCE_GAP_SIM_MS : ANNOUNCE_GAP_MS;
    const r = announce(announcer.current, text, Date.now(), gap);
    announcer.current = r.state;
    if (r.emit) setAnnouncement(r.emit);
    else if (!announceTimer.current) {
      announceTimer.current = setTimeout(() => {
        announceTimer.current = null;
        const f = flushAnnouncer(announcer.current, Date.now(), simRef.current ? ANNOUNCE_GAP_SIM_MS : ANNOUNCE_GAP_MS);
        announcer.current = f.state;
        if (f.emit) setAnnouncement(f.emit);
      }, Math.max(100, (announcer.current.lastAt ?? 0) + gap - Date.now() + 50));
    }
  }, []);
  useEffect(() => () => { if (announceTimer.current) clearTimeout(announceTimer.current); }, []);

  const freshTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const handleRecords = useCallback((source: "live" | "sim", records: FeedRecord[], animate: boolean) => {
    if (source === "live") setLiveExtra((prev) => mergeFeed([...records].reverse(), prev));
    if ((source === "sim") !== simRef.current || !animate || !records.length) return;
    const now = Date.now();
    const view = viewRef.current;
    const newFlashes: Flash[] = [];
    const newOverrides: TaskOverride[] = [];
    const newFlights: Flight[] = [];
    let tasks = view.tasks;
    for (const rec of records) {
      const fx = effectsOfRecord(rec, view.people, tasks, now, trRef.current, reducedRef.current ? 0 : FLIGHT_MS);
      newFlashes.push(...fx.flashes);
      if (fx.override) {
        newOverrides.push(fx.override);
        tasks = applyOverrides(tasks, [fx.override]);
      }
      if (fx.flight && !reducedRef.current) {
        const t = tasks.find((x) => x.id === fx.flight!.taskId);
        const flight: Flight = { key: `${rec.id}`, ...fx.flight, color: view.colorOf(t?.groupId ?? ""), code: t ? taskCode(t) : rec.identifier ?? "", start: now };
        for (let i = newFlights.length - 1; i >= 0; i--) if (newFlights[i]!.taskId === flight.taskId) newFlights.splice(i, 1);
        newFlights.push(flight);
      }
    }
    if (newFlashes.length) setFlashes((prev) => mergeFlashes(prev, newFlashes, now));
    if (newOverrides.length) setOverrides((prev) => [...prev, ...newOverrides]);
    if (newFlights.length) {
      const ids = new Set(newFlights.map((f) => f.taskId));
      setFlights((prev) => [...prev.filter((f) => !ids.has(f.taskId)), ...newFlights]);
    }
    const last = records[records.length - 1]!;
    const tr = trRef.current;
    const nameOf = (party: Party | undefined) => {
      const id = resolveParty(party, view.people);
      const p = id ? view.people.find((x) => x.id === id) : undefined;
      return p?.name ?? (party?.kind === "user" ? humanName(party.name, tr) : party?.name ?? tr("feed.someone"));
    };
    say(`${describeRecord(last, nameOf, tr)}${last.identifier ? `: ${last.identifier}` : ""}${records.length > 1 ? ` ${tr("announce.more", { count: records.length - 1 })}` : ""}`);
    setFresh((prev) => new Set([...prev, ...records.map((r) => r.id)]));
    if (freshTimer.current) clearTimeout(freshTimer.current);
    freshTimer.current = setTimeout(() => setFresh(new Set()), FRESH_MS);
  }, [say]);
  useEffect(() => () => { if (freshTimer.current) clearTimeout(freshTimer.current); }, []);

  const live = useLiveOrgFlow(companyId, useCallback((r: FeedRecord[], animate: boolean) => handleRecords("live", r, animate), [handleRecords]), { forceRefresh: !simOn });
  // Language from the plugin settings, as the worker sends them with the snapshot (English until it arrives).
  const i18n = useI18nFor(live.snapshot?.settings);
  const { t: tr } = i18n;
  trRef.current = tr;
  const liveSnap = useMemo(() => (live.snapshot ? localizeSnapshot(live.snapshot, tr) : null), [live.snapshot, tr]);
  const simSnap = useSimulation(simOn, liveSnap, useCallback((r: FeedRecord[]) => handleRecords("sim", r, true), [handleRecords]), tr);

  // Mode switch: start from a clean slate
  useEffect(() => {
    setFlashes([]);
    setOverrides([]);
    setFlights([]);
    setSel(null);
    setAsked(null);
    setFocusGroup(null);
    setFresh(new Set());
  }, [simOn]);

  const base: Snapshot | null = simOn ? simSnap : liveSnap;
  const nowMs = Date.now();
  const displayNow = simOn && simSnap ? Date.parse(simSnap.generatedAt) : Math.max(realNow, nowMs);

  // Re-render exactly when a flash starts/ends
  useEffect(() => {
    const at = nextFlashChange(flashes, Date.now());
    if (at === null) return;
    const id = setTimeout(() => {
      setFlashes((prev) => prev.filter((f) => f.until > Date.now()));
      setTick((n) => n + 1);
    }, Math.max(16, at - Date.now() + 10));
    return () => clearTimeout(id);
  }, [flashes]);

  // Drop overrides the new snapshot already contains
  useEffect(() => {
    if (base) setOverrides((prev) => {
      const next = pruneOverrides(prev, base.generatedAt, Date.now());
      return next.length === prev.length ? prev : next;
    });
  }, [base]);

  const groups = useMemo(() => sortGroups(base?.groups ?? []), [base?.groups]);
  const groupById = useMemo(() => new Map(groups.map((g) => [g.id, g])), [groups]);
  const groupOrder = useMemo(() => groups.map((g) => g.id), [groups]);
  const colorOf = useCallback((id: string) => groupById.get(id)?.color ?? STANDALONE_COLOR, [groupById]);
  const titleOf = useCallback((id: string) => groupById.get(id)?.title ?? "", [groupById]);

  // Pictures changed here show at once; the worker reads the agent list again only every minute.
  const [pictures, setPictures] = useState<ReadonlyMap<string, string | null>>(new Map());
  const onPicture = useCallback((id: string, url: string | null) => setPictures((m) => new Map(m).set(id, url)), []);
  const everyone = useMemo(() => {
    const list = simOn || !base ? base?.people ?? [] : withHuman(base.people, context.userId, waiting.items, tr);
    return withPandas(pictures.size ? list.map((p) => (pictures.has(p.id) ? { ...p, customAvatarUrl: pictures.get(p.id)! } : p)) : list);
  }, [base, simOn, context.userId, waiting.items, pictures, tr]);
  // Overrides on top of the snapshot; tasks held by people not on the chart go to "Others".
  const bucket = useMemo(
    () => bucketUnknownHolders(applyOverrides(base?.tasks ?? [], pruneOverrides(overrides, base?.generatedAt ?? null, nowMs)), everyone, tr),
    [base?.tasks, everyone, base?.generatedAt, overrides, nowMs, tr],
  );
  const tasks = bucket.tasks;
  const people = useMemo(
    () =>
      applyFlashes(bucket.others ? [...everyone, bucket.others] : everyone, flashes, nowMs).map((p) => {
        const label = displayLabel(p, displayNow, tr);
        return label === p.stateLabel ? p : { ...p, stateLabel: label };
      }),
    [everyone, bucket.others, flashes, nowMs, displayNow, tr],
  );
  viewRef.current = { people, tasks, colorOf };
  const personById = useMemo(() => new Map(people.map((p) => [p.id, p])), [people]);

  const hidden = useMemo(() => new Set(flights.map((f) => f.taskId)), [flights]);
  const held = useMemo(() => heldByPerson(tasks, groupOrder, hidden), [tasks, groupOrder, hidden]);
  const chipW = useMemo(() => chipWidthFor(tasks.filter(isOpenTask).map(taskCode)), [tasks]);
  // Departments from the worker; older workers don't send them: derive from the chain of command.
  const departments = useMemo(
    () => base?.departments ?? deriveDepartments(people.filter((p) => p.id !== OTHERS_ID), tr),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [base?.departments, tr, people.map((p) => `${p.id}>${p.reportsTo ?? ""}`).join(",")],
  );
  const layoutKey =
    people.map((p) => `${p.id}|${p.kind}|${p.reportsTo ?? ""}|${p.name}|${held.get(p.id)?.length ?? 0}`).join("\n") +
    `#${chipW}#` + departments.map((d) => `${d.leadId}:${d.name}:${d.memberIds.length}`).join(",");
  const layout = useMemo(
    () => layoutOrg(people.map((p) => ({ id: p.id, kind: p.kind, reportsTo: p.reportsTo, name: p.name, title: p.kind === "agent" ? p.title : null, chipCount: held.get(p.id)?.length ?? 0, detached: p.id === OTHERS_ID })), chipW, departments),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [layoutKey],
  );
  const counts = useMemo(() => liveCounts(people, tasks), [people, tasks]);
  const openByGroup = useMemo(() => {
    const m = new Map<string, number>();
    for (const t of tasks) if (isOpenTask(t)) m.set(t.groupId, (m.get(t.groupId) ?? 0) + 1);
    return m;
  }, [tasks]);
  const users = people.filter((p) => p.kind === "user");

  const selTask = sel?.type === "task" ? tasks.find((t) => t.id === sel.id) ?? null : null;
  const selPerson = sel?.type === "person" ? personById.get(sel.id) ?? null : null;
  const touched = useMemo(() => touchedBy(selTask), [selTask]);

  const feed = useMemo(() => mergeFeed(base?.feed ?? [], simOn ? [] : liveExtra), [base?.feed, liveExtra, simOn]);
  const arrows = arrowsFrom(simOn ? feed : [...feed, ...passes], people, tasks, displayNow);
  const feedCtx: FeedContext = useMemo(
    () => ({
      people,
      personById,
      colorOf: (r: FeedRecord) => {
        if (r.parentId && groupById.has(r.parentId)) return groupById.get(r.parentId)!.color;
        const t = findTask(r, tasks);
        return t ? colorOf(t.groupId) : STANDALONE_COLOR;
      },
    }),
    [people, personById, groupById, tasks, colorOf],
  );
  const taskIdOf = useCallback((r: FeedRecord) => findTask(r, tasks)?.id ?? null, [tasks]);

  const onFlightDone = useCallback((key: string) => setFlights((prev) => prev.filter((f) => f.key !== key)), []);
  const cards = simOn ? [] : waiting.items ?? [];
  const answer = (item: WaitingItem | null) => { setSel(null); setAsked(item); };
  const select = (s: Selection | null) => {
    // The user's box opens what waits for the user, in Paperclip's own order.
    const first = s?.type === "person" && personById.get(s.id)?.kind === "user" ? cards.find((c) => c.answer) ?? cards[0] : undefined;
    if (first) { answer(asked ? null : first); return; }
    setAsked(null);
    setSel((cur) => (s && cur && cur.type === s.type && cur.id === s.id ? null : s));
  };

  const conn = simOn ? { cls: "of-sim", text: tr("page.simulating") } : { cls: live.connection === "live" ? "" : live.connection === "connecting" ? "of-connecting" : "of-offline", text: tr(CONNECTION_LABEL[live.connection]) };

  const stageRef = useRef<HTMLElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const fullscreen = useFullscreen(rootRef);
  const stageHeight = useFillHeight(stageRef, !!base, `${fullscreen.mode ?? ""}|${waiting.items?.length ?? "-"}|${waiting.failed}|${simOn}`);
  const sections = useSections();

  /* ---------- states without data ---------- */
  if (!companyId) {
    return (
      <I18nScope value={i18n}><div className="of-root"><div className="of-page"><h1 className="of-h1">Org Flow</h1><p className="of-sub">{tr("page.noCompany")}</p></div></div></I18nScope>
    );
  }
  if (!base) {
    return (
      <I18nScope value={i18n}>
      <div className="of-root">
        {live.streamTap}
        <div className="of-page">
          <div className="of-titlerow"><h1 className="of-h1">Org Flow</h1></div>
          {live.error ? (
            <div className="of-error" role="alert">{tr("page.readFailed", { error: live.error })}</div>
          ) : (
            <p className="of-sub" aria-busy="true">{tr("page.loading")}</p>
          )}
        </div>
      </div>
      </I18nScope>
    );
  }

  const strip = activeGroups(groups);
  const showSim = base.settings?.enableSimulation || simOn;

  const sectionIds = ["parents", "kpi", "feed"];
  const allOpen = sectionIds.every((id) => sections.isOpen(id));
  const closeDetail = () => { setSel(null); setAsked(null); };

  return (
    <I18nScope value={i18n}>
    <div className={`of-root${fullscreen.mode === "overlay" ? " of-immersive" : ""}${fullscreen.mode ? " of-fs" : ""}`} ref={rootRef}>
      {live.streamTap}
      <div className="of-sr" role="status" aria-live="polite" aria-atomic="true">{announcement}</div>
      <div className="of-page of-full">
        <header className="of-head">
          <h1 className="of-h1" title={tr("page.titleHint")}>Org Flow</h1>
          <span className={`of-conn ${conn.cls}`} title={live.lastOkAt && !simOn ? tr("page.lastUpdated", { when: relativeTime(new Date(live.lastOkAt).toISOString(), nowMs, tr) }) : undefined}>
            <i aria-hidden="true" />{conn.text}
          </span>
          <span className="of-clock" aria-label={tr("page.time", { time: clockTime(displayNow) })}>{clockTime(displayNow)}</span>
          {!simOn && <PingButton companyId={companyId} />}
          <div className="of-controls">
            <button type="button" className="of-btn" aria-pressed={!!fullscreen.mode} onClick={fullscreen.toggle} title={fullscreen.mode ? tr("page.exitFullscreenHint") : tr("page.fullscreenHint")}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                {fullscreen.mode
                  ? <path d="M9 3v6H3M15 3v6h6M9 21v-6H3M15 21v-6h6" />
                  : <path d="M3 9V3h6M21 9V3h-6M3 15v6h6M21 15v6h-6" />}
              </svg>
              {fullscreen.mode ? tr("page.exitFullscreen") : tr("page.fullscreen")}
            </button>
            {showSim && (
              <button type="button" className="of-btn" aria-pressed={simOn} onClick={() => setSimOn((v) => !v)}>
                <span className="of-switch" aria-hidden="true" />{tr("page.simulation")}
              </button>
            )}
          </div>
        </header>

        {simOn && (
          <div className="of-banner" role="note">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M9 3h6M10 3v6L4.5 18.5A1.7 1.7 0 0 0 6 21h12a1.7 1.7 0 0 0 1.5-2.5L14 9V3" /><path d="M7 15h10" /></svg>
            <div>{tr("page.simBanner")} <span>{tr("page.simBannerDetail")}</span></div>
          </div>
        )}

        <WaitingStrip state={waiting} nowMs={Math.max(realNow, nowMs)} current={asked?.id ?? null} onPick={simOn ? undefined : (i) => answer(asked?.id === i.id ? null : i)} />

        <section
          className={`of-stage${asked ? " of-asking" : ""}`}
          aria-label={tr("page.stage")}
          ref={stageRef}
          style={stageHeight ? { height: stageHeight } : undefined}
          onKeyDown={(ev) => { if (ev.key === "Escape" && (sel || asked)) { ev.preventDefault(); closeDetail(); } }}
        >
          {people.length ? (
            <OrgChart
              people={people}
              held={held}
              allTasks={tasks}
              groupColor={colorOf}
              groupTitle={titleOf}
              layout={layout}
              chipW={chipW}
              selected={sel}
              focusGroup={focusGroup}
              touched={touched}
              touchColor={selTask ? colorOf(selTask.groupId) : null}
              arrows={arrows}
              asks={cards.length}
              flights={flights}
              onFlightDone={onFlightDone}
              onSelect={select}
              ariaLabel={tr("page.chart")}
            />
          ) : (
            <p className="of-feed-empty" style={{ padding: 20 }}>{tr("page.noAgents")}</p>
          )}
          <div className="of-legend">
            <Tokens total={tokens} nameOf={(id) => liveSnap?.people.find((p) => p.id === id)?.name ?? tr("page.unknownAgent")} />
            {(["todo", "in_progress", "in_review", "blocked"] as const).map((s) => (
              <span key={s}>
                <svg viewBox="-6 -6 12 12" aria-hidden="true"><StatusGlyph status={s} /></svg>
                {statusLabel(s, tr)}
              </span>
            ))}
            <span>{tr("page.legendFill")}</span>
            <span className="of-hint">{tr("page.legendHint")}</span>
          </div>
          <Drawer open={!!asked} wide label={tr("page.answerDrawer")} onClose={closeDetail}>
            {asked && (
              <AnswerPanel
                key={asked.id}
                item={asked}
                others={cards.filter((c) => c.id !== asked.id)}
                gone={!!waiting.items && !cards.some((c) => c.id === asked.id)}
                nowMs={Math.max(realNow, nowMs)}
                nav={nav}
                drafts={drafts}
                onPick={answer}
                onClose={closeDetail}
              />
            )}
          </Drawer>
          <Drawer open={!asked && !!(selTask || selPerson)} label={selTask ? tr("page.taskDetails", { code: taskCode(selTask) }) : tr("page.personDetails", { name: selPerson?.name ?? "" })} onClose={closeDetail}>
            {selTask && (
              <TaskCard
                task={selTask}
                group={groupById.get(selTask.groupId)}
                groupColor={colorOf(selTask.groupId)}
                people={personById}
                nowMs={displayNow}
                nav={nav}
                onClose={closeDetail}
                onSelect={select}
              />
            )}
            {selPerson && (
              <PersonCard
                person={selPerson}
                held={held.get(selPerson.id) ?? []}
                groups={groupById}
                groupOrder={groupOrder}
                groupColor={colorOf}
                nav={nav}
                onClose={closeDetail}
                onSelect={select}
              >
                {!simOn && agentPath(selPerson) && <PicturePicker key={selPerson.id} companyId={companyId} person={selPerson} onChanged={onPicture} />}
              </PersonCard>
            )}
          </Drawer>
        </section>

        <div className="of-sections">
          <div className="of-sec-tools">
            <button type="button" className="of-mini" onClick={() => sections.setAll(sectionIds, !allOpen)}>
              {allOpen ? tr("page.collapseAll") : tr("page.expandAll")}
            </button>
          </div>
          {strip.length ? (
            <Section id="parents" title={tr("parents.label")} meta={strip.length} open={sections.isOpen("parents")} onToggle={() => sections.toggle("parents")}>
              <ParentStrip groups={strip} people={personById} focusGroup={focusGroup} openByGroup={openByGroup} onFocus={setFocusGroup} />
            </Section>
          ) : (
            <Section id="parents" title={tr("page.recentlyClosed")} open={sections.isOpen("parents")} onToggle={() => sections.toggle("parents")}>
              <QuietStrip people={people} closed={recentlyClosed(tasks)} groupColor={colorOf} nowMs={displayNow} onSelect={select} />
            </Section>
          )}
          <Section id="kpi" title={tr("kpi.label")} open={sections.isOpen("kpi")} onToggle={() => sections.toggle("kpi")}>
            <KpiStrip people={people} counts={counts} onWaiting={users.length ? () => { setAsked(null); setSel({ type: "person", id: users[0]!.id }); } : undefined} />
          </Section>
          <Section id="feed" title={tr("page.activity")} meta={tr("page.events", { count: feed.length })} open={sections.isOpen("feed")} onToggle={() => sections.toggle("feed")}>
            <div className="of-feedbox">
              <ActivityFeed records={feed} ctx={feedCtx} freshIds={fresh} selectedTaskId={selTask?.id ?? null} nowMs={displayNow} taskIdOf={taskIdOf} onSelect={select} />
            </div>
          </Section>
        </div>
      </div>
    </div>
    </I18nScope>
  );
}
