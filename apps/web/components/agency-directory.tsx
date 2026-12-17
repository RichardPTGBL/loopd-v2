"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@loopd/ui/components/button";
import { Field } from "@loopd/ui/components/field";
import { Input } from "@loopd/ui/components/input";
import { NativeSelect } from "@loopd/ui/components/native-select";
import { api } from "../lib/api";
import { formatDate, statusText } from "../lib/format";
import { useLocale } from "../lib/locale";
import { sessionMessage, Status } from "./shell";

type DirectoryRow = {
  account_id: string;
  account_name: string;
  event_uuid: string | null;
  event_name: string | null;
  event_status: string | null;
  event_end_at: string | null;
  event_closed_at: string | null;
  storage_bytes: string;
};

type Directory = {
  seats_used: number;
  seats: number;
  storage_bytes: string;
  storage_cap_bytes: string;
  bundle_price_gbp: number | null;
  billing_interval: string | null;
  items: DirectoryRow[];
};

export function AgencyDirectory({ revision }: { revision: number }) {
  const { translate, locale } = useLocale();
const [directory, setDirectory] = useState<Directory | null>(null);
  const [message, setMessage] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [sort, setSort] = useState("account_name");

  function load(next = { query, status, sort }) {
    const params = new URLSearchParams({ sort: next.sort });
    if (next.query) {
      params.set("q", next.query);
    }
    if (next.status) {
      params.set("status", next.status);
    }
    void api<Directory>(`/agency/directory?${params.toString()}`)
      .then((body) => {
        setDirectory(body);
        setMessage("");
      })
      .catch((error: unknown) => setMessage(sessionMessage(error)));
  }

  useEffect(() => {
    load();
    // Reload when sub-accounts change. Filters stay as the agency left them.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revision]);

  const price =
    directory?.bundle_price_gbp == null
      ? null
      : directory.billing_interval === "annual"
        ? translate("directory.priceYear", { price: directory.bundle_price_gbp })
        : translate("directory.priceMonth", { price: directory.bundle_price_gbp });

  return (
    <section className="mt-8 flex max-w-3xl flex-col gap-4">
      {directory ? (
        <p className="text-sm font-semibold">
          {translate("directory.storage", { used: formatBytes(directory.storage_bytes, translate), cap: formatBytes(directory.storage_cap_bytes, translate) })}
          {price ? ` · ${translate("directory.price", { price })}` : ""}
        </p>
      ) : null}
      <form
        className="glass grid gap-4 rounded-2xl p-5 sm:grid-cols-2 lg:grid-cols-4 lg:items-end"
        onSubmit={(event) => {
          event.preventDefault();
          load();
        }}
      >
        <Field label={translate("directory.search")}>
          <Input value={query} onChange={(change) => setQuery(change.target.value)} />
        </Field>
        <Field label={translate("directory.status")}>
          <NativeSelect value={status} onChange={(change) => setStatus(change.target.value)}>
            <option value="">{translate("directory.any")}</option>
            <option value="active">{translate("status.active")}</option>
            <option value="suspended">{translate("status.suspended")}</option>
            <option value="cancelled">{translate("status.cancelled")}</option>
          </NativeSelect>
        </Field>
        <Field label={translate("directory.sort")}>
          <NativeSelect value={sort} onChange={(change) => setSort(change.target.value)}>
            <option value="account_name">{translate("directory.sortAccount")}</option>
            <option value="event_name">{translate("directory.sortEvent")}</option>
            <option value="event_end_at">{translate("directory.sortEnd")}</option>
          </NativeSelect>
        </Field>
        <Button type="submit">{translate("directory.apply")}</Button>
      </form>
      <ul className="flex flex-col gap-3">
        {directory?.items.map((item) => (
          <li key={`${item.account_id}-${item.event_uuid ?? "none"}`} className="glass rounded-2xl px-5 py-4 text-sm">
            <Link href={`/agency/accounts/${item.account_id}`} className="font-extrabold text-primary underline-offset-4 hover:underline">
              {item.account_name}
            </Link>
            {item.event_uuid ? (
              <p className="mt-1">
                <span className="font-semibold">{item.event_name}</span>
                {" · "}
                {statusText(translate, item.event_status ?? "")}
                {" · "}
                {formatBytes(item.storage_bytes, translate)}
                {item.event_end_at ? ` · ${translate("directory.ends", { date: formatDate(locale, item.event_end_at) })}` : ""}
                {item.event_closed_at ? ` · ${translate("directory.closed", { date: formatDate(locale, item.event_closed_at) })}` : ""}
              </p>
            ) : (
              <p className="mt-1 text-muted-foreground">{translate("directory.noEvents")}</p>
            )}
          </li>
        ))}
      </ul>
      {message ? <Status message={message} /> : null}
    </section>
  );
}

function formatBytes(value: string, translate: ReturnType<typeof useLocale>["translate"]): string {
  const bytes = Number(value);
  if (!Number.isFinite(bytes)) {
    return value;
  }
  if (bytes >= 1_000_000_000) {
    return translate("bundle.storage", { gb: bytes / 1_000_000_000 });
  }
  return translate("directory.bytes", { value: bytes });
}
