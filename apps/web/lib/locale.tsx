"use client";

import { NativeSelect } from "@loopd/ui/components/native-select";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import {
  documentDirection,
  languageLabels,
  localeCodes,
  normalizeLocale,
  t,
  type Locale,
  type MessageKey,
} from "@loopd/i18n";
import { api } from "./api";

type LocaleContextValue = {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  applyLocale: (locale: Locale) => void;
  translate: (key: MessageKey, vars?: Record<string, string | number>) => string;
  languages: Array<{ code: Locale; label: string }>;
};

const LocaleContext = createContext<LocaleContextValue | null>(null);

function guestStorageKey(eventId: string) {
  return `loopd_guest_locale_${eventId}`;
}

/** Signed-out member pages: the stored choice, else the browser language. */
const visitorStorageKey = "loopd_visitor_locale";

const guestLocaleListeners = new Set<() => void>();

/** Notifies on writes from this tab (storage events only fire in other tabs) and on cross-tab writes. */
function subscribeGuestLocale(listener: () => void) {
  guestLocaleListeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    guestLocaleListeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function writeGuestLocale(key: string, locale: Locale) {
  window.localStorage.setItem(key, locale);
  guestLocaleListeners.forEach((listener) => listener());
}

const serverGuestLocale = () => null;

export function LocaleProvider({
  children,
  mode,
  eventId,
  initialLocale,
}: {
  children: React.ReactNode;
  mode: "member" | "guest" | "visitor";
  eventId?: string;
  initialLocale?: string;
}) {
  const guestKey =
    mode === "visitor" ? visitorStorageKey : mode === "guest" && eventId ? guestStorageKey(eventId) : null;
  const getGuestLocale = useCallback(() => {
    if (!guestKey) return null;
    const stored = window.localStorage.getItem(guestKey);
    return mode === "visitor" ? (stored ?? window.navigator.language.split("-")[0]) : stored;
  }, [guestKey, mode]);
  const storedGuestLocale = useSyncExternalStore(subscribeGuestLocale, getGuestLocale, serverGuestLocale);
  const [memberLocale, setMemberLocale] = useState<Locale>(() => normalizeLocale(initialLocale));
  const [names, setNames] = useState({ given_name: "Member", family_name: "User" });
  const locale = guestKey ? normalizeLocale(storedGuestLocale ?? initialLocale) : memberLocale;

  useEffect(() => {
    if (mode !== "member") {
      return;
    }
    void api<{ locale: string; given_name: string; family_name: string }>("/account")
      .then((account) => {
        setMemberLocale(normalizeLocale(account.locale));
        setNames({
          given_name: account.given_name || "Member",
          family_name: account.family_name || "User",
        });
      })
      .catch(() => setMemberLocale(normalizeLocale(initialLocale)));
  }, [mode, initialLocale]);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = documentDirection(locale);
  }, [locale]);

  const applyLocale = useCallback((next: Locale) => {
    setMemberLocale(next);
  }, []);

  const setLocale = useCallback(
    (next: Locale) => {
      if (guestKey) {
        writeGuestLocale(guestKey, next);
        return;
      }
      applyLocale(next);
      if (mode === "member") {
        void api("/users/profile", {
          method: "PUT",
          body: JSON.stringify({
            given_name: names.given_name,
            family_name: names.family_name,
            locale: next,
          }),
        }).catch(() => {
          // Locale still applies in this browser session.
        });
      }
    },
    [mode, guestKey, names, applyLocale],
  );

  const value = useMemo<LocaleContextValue>(
    () => ({
      locale,
      setLocale,
      applyLocale,
      translate: (key, vars) => t(locale, key, vars),
      languages: localeCodes.map((code) => ({ code, label: languageLabels[code] })),
    }),
    [locale, setLocale, applyLocale],
  );

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale() {
  const value = useContext(LocaleContext);
  if (!value) {
    return {
      locale: "en" as Locale,
      setLocale: (_locale: Locale) => undefined,
      applyLocale: (_locale: Locale) => undefined,
      translate: (key: MessageKey, vars?: Record<string, string | number>) => t("en", key, vars),
      languages: localeCodes.map((code) => ({ code, label: languageLabels[code] })),
    };
  }
  return value;
}

export function LanguageSwitcher({ className = "" }: { className?: string }) {
  const { locale, setLocale, languages, translate } = useLocale();
  return (
    <label className={`block text-sm font-semibold ${className}`}>
      {translate("language.label")}
      <NativeSelect
        value={locale}
        onChange={(event) => setLocale(normalizeLocale(event.target.value))}
        className="mt-1 max-w-xs"
      >
        {languages.map((language) => (
          <option key={language.code} value={language.code}>
            {language.label}
          </option>
        ))}
      </NativeSelect>
    </label>
  );
}

/** Language for text shown outside a LocaleProvider: the stored visitor choice, else the browser language. */
export function useVisitorLocale(): Locale {
  const stored = useSyncExternalStore(
    subscribeGuestLocale,
    () => window.localStorage.getItem(visitorStorageKey) ?? window.navigator.language.split("-")[0],
    serverGuestLocale,
  );
  return normalizeLocale(stored);
}
