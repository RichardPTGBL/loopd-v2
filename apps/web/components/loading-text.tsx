"use client";

import { t, type MessageKey } from "@loopd/i18n";
import { useVisitorLocale } from "../lib/locale";

/** Suspense fallback text in the visitor's language: the stored choice, else the browser language. */
export function LoadingText({ message }: { message: MessageKey }) {
  const locale = useVisitorLocale();
  return <p className="px-6 py-8 text-sm text-muted-foreground">{t(locale, message)}</p>;
}
