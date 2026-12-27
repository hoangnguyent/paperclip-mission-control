/**
 * Org Flow translations. Pure functions, no React, no DOM: the worker and the UI both use them.
 *
 * - The language comes from the plugin setting `language`. Paperclip draws its settings form with the enum
 *   values as they are, so the stored values are the language names ("English", "Vietnamese").
 * - `en` is the source dictionary. Every other dictionary has the same keys and the same `{placeholders}`
 *   (checked by tests/i18n.test.ts, since the build does not type-check).
 * - A translated text is plain text: callers render it as text, never as HTML.
 */
import { en, type Message, type MessageKey } from "./en.js";
import { vi } from "./vi.js";

export type { Message, MessageKey };

export type Locale = "en" | "vi";

export const DEFAULT_LOCALE: Locale = "en";

/** Setting value (shown as is in Paperclip's dropdown) → locale. Order = order in the dropdown. */
export const LANGUAGE_OPTIONS = [
  { value: "English", locale: "en" },
  { value: "Vietnamese", locale: "vi" },
] as const satisfies ReadonlyArray<{ value: string; locale: Locale }>;

export type LanguageSetting = (typeof LANGUAGE_OPTIONS)[number]["value"];

export const DEFAULT_LANGUAGE: LanguageSetting = "English";

/** BCP 47 tag for Intl (dates, numbers, plural rules). */
export const INTL_TAG: Record<Locale, string> = { en: "en-GB", vi: "vi-VN" };

export const DICTIONARIES: Record<Locale, Readonly<Record<MessageKey, Message>>> = { en, vi };

export function isLanguageSetting(v: unknown): v is LanguageSetting {
  return LANGUAGE_OPTIONS.some((o) => o.value === v);
}

/** Setting value → locale; anything unknown (missing, old config, typo) → English. */
export function localeFromSetting(v: unknown): Locale {
  return LANGUAGE_OPTIONS.find((o) => o.value === v)?.locale ?? DEFAULT_LOCALE;
}

/** Locale of a snapshot's settings; older workers send no `language`. */
export function localeOf(settings: { language?: unknown } | null | undefined): Locale {
  return localeFromSetting(settings?.language);
}

export type Params = Record<string, string | number>;

const pluralRules = new Map<Locale, Intl.PluralRules>();
function pluralCategory(locale: Locale, n: number): string {
  let rules = pluralRules.get(locale);
  if (!rules) {
    rules = new Intl.PluralRules(INTL_TAG[locale]);
    pluralRules.set(locale, rules);
  }
  return rules.select(n);
}

function pick(message: Message, locale: Locale, params: Params | undefined): string {
  if (typeof message === "string") return message;
  const n = Number(params?.count);
  if (!Number.isFinite(n)) return message.other;
  return (message as Record<string, string | undefined>)[pluralCategory(locale, n)] ?? message.other;
}

/** Replaces `{name}` with params.name; an unknown placeholder stays visible so a missing param shows up. */
export function fill(template: string, params?: Params): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (whole, name: string) =>
    Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : whole);
}

/** The unfilled template for `key` (plural form chosen by params.count); falls back to English, then to the key. */
export function template(locale: Locale, key: MessageKey, params?: Params): string {
  const message = DICTIONARIES[locale]?.[key] ?? en[key];
  return message === undefined ? key : pick(message, locale, params);
}

/** Text for `key` in `locale`; falls back to English, then to the key itself. */
export function translate(locale: Locale, key: MessageKey, params?: Params): string {
  return fill(template(locale, key, params), params);
}

/** Template split into text and `{name}` slots, for callers that put rich values (React nodes) in the slots. */
export function splitTemplate(tpl: string): Array<{ text: string } | { slot: string }> {
  return tpl.split(/(\{\w+\})/g).filter((part) => part !== "").map((part) => {
    const slot = /^\{(\w+)\}$/.exec(part)?.[1];
    return slot ? { slot } : { text: part };
  });
}

export type Translate = (key: MessageKey, params?: Params) => string;

export function translator(locale: Locale): Translate {
  return (key, params) => translate(locale, key, params);
}

/**
 * A text sent as a key and its values instead of a finished sentence, so the page can say it in its
 * own language. A value may itself be such a text (e.g. a team name inside "{name} · {lead}").
 */
export interface Text {
  key: MessageKey;
  params?: Record<string, string | number | Text>;
}

export function isText(v: unknown): v is Text {
  return !!v && typeof v === "object" && typeof (v as Text).key === "string";
}

/** The sentence for a Text; values that are texts are said first. Unknown keys fall back as translate() does. */
export function renderText(text: Text, t: Translate, depth = 0): string {
  const params: Params = {};
  for (const [name, value] of Object.entries(text.params ?? {})) {
    params[name] = isText(value) ? (depth < 4 ? renderText(value, t, depth + 1) : "") : value;
  }
  return t(text.key, params);
}
