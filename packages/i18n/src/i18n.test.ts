import assert from "node:assert/strict";
import test from "node:test";
import { documentDirection, hasMessage, isRtl, localeCodes, normalizeLocale, t, type MessageKey } from "./index";
import { catalogs } from "./messages";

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

test("hasMessage recognises keys", () => {
  assert.equal(hasMessage("error.not_found"), true);
  assert.equal(hasMessage("error.nope"), false);
});

test("every locale keeps the same placeholders as English", () => {
  const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(",");
  for (const code of localeCodes) {
    for (const key of Object.keys(catalogs.en) as MessageKey[]) {
      assert.equal(placeholders(catalogs[code][key]), placeholders(catalogs.en[key]), `${code} ${key}`);
    }
  }
});
