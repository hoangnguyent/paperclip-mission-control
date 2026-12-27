/**
 * React side of the translations: a provider set from the snapshot's settings and a hook for components.
 * Without a provider (or before the first snapshot) the language is English.
 */
import { createContext, Fragment, useContext, useMemo, type ReactNode } from "react";
import { usePluginData } from "@paperclipai/plugin-sdk/ui";
import { DEFAULT_LOCALE, INTL_TAG, localeOf, splitTemplate, template, translator, type Locale, type MessageKey, type Params, type Translate } from "../shared/i18n/index.js";
import { DATA_SNAPSHOT, type OrgFlowSettings, type Snapshot } from "../shared/types.js";

export interface I18n {
  locale: Locale;
  /** Tag for Intl and toLocale*String, e.g. "vi-VN". */
  intlTag: string;
  t: Translate;
  /**
   * Like `t`, but placeholders become React nodes (e.g. bold numbers), so word order stays the translation's own.
   * `nodes` first, then `params`. The template is split before anything is put in, so text in a value is never
   * read as a placeholder. Nodes are rendered by React, never as HTML.
   */
  rich: (key: MessageKey, nodes: Record<string, ReactNode>, params?: Params) => ReactNode;
}

const has = (o: object | undefined, k: string) => !!o && Object.prototype.hasOwnProperty.call(o, k);

/** Splits an unfilled template on `{name}` and puts nodes[name] (else params[name]) in place of each. */
export function richText(tpl: string, nodes: Record<string, ReactNode>, params?: Params): ReactNode[] {
  return splitTemplate(tpl).map((part, i) => {
    const value = "text" in part ? part.text
      : has(nodes, part.slot) ? nodes[part.slot]
      : has(params, part.slot) ? String(params![part.slot]) : `{${part.slot}}`;
    return <Fragment key={i}>{value}</Fragment>;
  });
}

function make(locale: Locale): I18n {
  return {
    locale,
    intlTag: INTL_TAG[locale],
    t: translator(locale),
    rich: (key, nodes, params) => richText(template(locale, key, params), nodes, params),
  };
}

const I18nContext = createContext<I18n>(make(DEFAULT_LOCALE));

type LanguageSource = Pick<OrgFlowSettings, "language"> | null | undefined;

/** The translations for these settings, for a component that holds the snapshot itself. */
export function useI18nFor(settings: LanguageSource): I18n {
  const locale = localeOf(settings);
  return useMemo(() => make(locale), [locale]);
}

export function I18nProvider({ settings, children }: { settings: LanguageSource; children: ReactNode }) {
  const value = useI18nFor(settings);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

/** Provides translations the component already made with useI18nFor (the page uses them itself too). */
export function I18nScope({ value, children }: { value: I18n; children: ReactNode }) {
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18n {
  return useContext(I18nContext);
}

/**
 * For slots that have no snapshot of their own (the menu entry): reads the snapshot once for its settings.
 * English until it arrives; a later language change shows after the page is reloaded.
 */
export function I18nFromCompany({ companyId, children }: { companyId: string | undefined; children: ReactNode }) {
  const params = useMemo(() => ({ companyId }), [companyId]);
  const q = usePluginData<Snapshot>(DATA_SNAPSHOT, params);
  const settings = q.data && typeof q.data === "object" ? (q.data as Partial<Snapshot>).settings : undefined;
  return <I18nProvider settings={settings}>{children}</I18nProvider>;
}
