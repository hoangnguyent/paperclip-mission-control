import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_SETTINGS, INSTANCE_CONFIG_SCHEMA, resolveSettings, validateSettings } from "../src/worker/settings.js";

test("settings: Language is a required dropdown of language names, English by default", () => {
  const lang = INSTANCE_CONFIG_SCHEMA.properties.language;
  assert.equal(lang.title, "Language");
  assert.deepEqual(lang.enum, ["English", "Vietnamese"]);
  assert.equal(lang.default, "English");
  assert.ok((INSTANCE_CONFIG_SCHEMA.required as readonly string[]).includes("language"));
  assert.equal(DEFAULT_SETTINGS.language, "English");
});

test("settings: language is kept when valid, English otherwise (old configs have none)", () => {
  assert.equal(resolveSettings({ language: "Vietnamese" }).language, "Vietnamese");
  assert.equal(resolveSettings({ language: "English" }).language, "English");
  for (const v of [undefined, null, "vi", "French", 3]) assert.equal(resolveSettings({ language: v }).language, "English", String(v));
  assert.equal(resolveSettings(null).language, "English");
});

test("settings: an unknown language is an error, a missing one is fine", () => {
  assert.equal(validateSettings({ language: "Vietnamese" }).ok, true);
  assert.equal(validateSettings({}).ok, true);
  const bad = validateSettings({ language: "vi" });
  assert.equal(bad.ok, false);
  assert.match(bad.errors.join(" "), /English, Vietnamese/);
  assert.deepEqual(validateSettings({ language: "English" }).warnings, []);
});
