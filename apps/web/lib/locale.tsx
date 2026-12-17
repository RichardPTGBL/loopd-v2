"use client";

import { NativeSelect } from "@loopd/ui/components/native-select";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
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

export function LocaleProvider({
  children,
  mode,
  eventId,
  initialLocale,
}: {
  children: React.ReactNode;
  mode: "member" | "guest";
  eventId?: string;
  initialLocale?: string;
}) {
  const [locale, setLocaleState] = useState<Locale>(() => normalizeLocale(initialLocale));
  const [names, setNames] = useState({ given_name: "Member", family_name: "User" });

  useEffect(() => {
    if (mode === "guest" && eventId) {
      const stored = window.localStorage.getItem(guestStorageKey(eventId));
      setLocaleState(normalizeLocale(stored ?? initialLocale));
      return;
    }
    if (mode === "member") {
      void api<{ locale: string; given_name: string; family_name: string }>("/account")
        .then((account) => {
          setLocaleState(normalizeLocale(account.locale));
          setNames({
            given_name: account.given_name || "Member",
            family_name: account.family_name || "User",
          });
        })
        .catch(() => setLocaleState(normalizeLocale(initialLocale)));
    }
  }, [mode, eventId, initialLocale]);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = documentDirection(locale);
  }, [locale]);

  const applyLocale = useCallback((next: Locale) => {
    setLocaleState(next);
  }, []);

  const setLocale = useCallback(
    (next: Locale) => {
      applyLocale(next);
      if (mode === "guest" && eventId) {
        window.localStorage.setItem(guestStorageKey(eventId), next);
        return;
      }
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
    [mode, eventId, names, applyLocale],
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
