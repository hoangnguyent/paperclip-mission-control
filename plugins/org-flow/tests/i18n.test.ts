import assert from "node:assert/strict";
import { test } from "node:test";
import { en, type Message } from "../src/shared/i18n/en.js";
import {
  DICTIONARIES, fill, LANGUAGE_OPTIONS, localeFromSetting, localeOf, translate, type Locale,
} from "../src/shared/i18n/index.js";

const forms = (m: Message): string[] => (typeof m === "string" ? [m] : Object.values(m).filter((v): v is string => typeof v === "string"));
const placeholders = (m: Message): string[] => [...new Set(forms(m).flatMap((s) => [...s.matchAll(/\{(\w+)\}/g)].map((x) => x[1]!)))].sort();

test("i18n: every dictionary has exactly the English keys, with the same placeholders", () => {
  const keys = Object.keys(en).sort();
  for (const [locale, dict] of Object.entries(DICTIONARIES)) {
    assert.deepEqual(Object.keys(dict).sort(), keys, `${locale}: keys differ from en`);
    for (const key of keys) {
      const m = dict[key as keyof typeof en];
      assert.ok(forms(m).every((s) => s.trim() !== ""), `${locale}.${key} is empty`);
      if (typeof m !== "string") assert.equal(typeof m.other, "string", `${locale}.${key} has no "other" form`);
      assert.deepEqual(placeholders(m), placeholders(en[key as keyof typeof en]), `${locale}.${key}: placeholders differ from en`);
    }
  }
});

test("i18n: every language in the setting has a dictionary", () => {
  for (const o of LANGUAGE_OPTIONS) assert.ok(DICTIONARIES[o.locale as Locale], o.value);
  assert.deepEqual(LANGUAGE_OPTIONS.map((o) => o.value), ["English", "Vietnamese"]);
});

test("i18n: the setting value picks the language; anything else is English", () => {
  assert.equal(localeFromSetting("English"), "en");
  assert.equal(localeFromSetting("Vietnamese"), "vi");
  for (const v of [undefined, null, "", "vi", "en", "vietnamese", " Vietnamese", 1, {}]) assert.equal(localeFromSetting(v), "en", String(v));
  assert.equal(localeOf(undefined), "en");
  assert.equal(localeOf({}), "en");
  assert.equal(localeOf({ language: "Vietnamese" }), "vi");
});

test("i18n: fills placeholders and picks plural forms", () => {
  assert.equal(translate("en", "duration.hoursMinutes", { hours: 2, minutes: 5 }), "2 h 5 min");
  assert.equal(translate("vi", "duration.hoursMinutes", { hours: 2, minutes: 5 }), "2 giờ 5 phút");
  assert.equal(translate("en", "waited.days", { count: 1 }), "1 day");
  assert.equal(translate("en", "waited.days", { count: 3 }), "3 days");
  assert.equal(translate("vi", "waited.days", { count: 1 }), "1 ngày");
  assert.equal(translate("vi", "status.in_review"), "Chờ duyệt");
});

test("i18n: a missing param stays visible, params are not read as templates", () => {
  assert.equal(fill("{count} min"), "{count} min");
  assert.equal(fill("{count} min", {}), "{count} min");
  assert.equal(fill("{a}", { a: "{b}", b: "x" }), "{b}");
  assert.equal(fill("{toString}", {}), "{toString}");
});

test("i18n: unknown key or locale falls back to English, then to the key", () => {
  assert.equal(translate("xx" as Locale, "status.done"), "Done");
  assert.equal(translate("en", "nope" as keyof typeof en), "nope");
});
