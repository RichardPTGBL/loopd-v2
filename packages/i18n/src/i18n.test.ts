import assert from "node:assert/strict";
import test from "node:test";
import { documentDirection, isRtl, normalizeLocale, t } from "./index";

test("t returns catalog translations and falls back to English for unknown locales", () => {
  assert.equal(t("en", "nav.events"), "My Events");
  assert.equal(t("de", "nav.events"), "Meine Events");
  assert.equal(t("ar", "nav.events"), "فعالياتي");
  assert.equal(t("fr", "nav.events"), "Mes événements");
  assert.equal(t("es", "nav.events"), "Mis eventos");
  assert.equal(t("zz", "nav.events"), "My Events");
  assert.equal(t("de", "agency.seats", { used: 2, seats: 5 }), "Belegte Plätze 2 von 5");
  assert.equal(t("fr", "agency.seats", { used: 2, seats: 5 }), "Places utilisées 2 sur 5");
});

test("RTL helpers recognise Arabic only", () => {
  assert.equal(isRtl("ar"), true);
  assert.equal(isRtl("en"), false);
  assert.equal(documentDirection("ar"), "rtl");
  assert.equal(documentDirection("de"), "ltr");
  assert.equal(normalizeLocale("nope"), "en");
  assert.equal(normalizeLocale("ar"), "ar");
});
