"use client";

import { useLocale } from "../lib/locale";

/** Plain loading line for screens that wait on their first fetch. */
export function PageLoading({ className }: { className: string }) {
  const { translate } = useLocale();
  return <main className={className}>{translate("common.loading")}</main>;
}
