"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@loopd/ui/components/button";
import { Field } from "@loopd/ui/components/field";
import { Input } from "@loopd/ui/components/input";
import { NativeSelect } from "@loopd/ui/components/native-select";
import { Shell, Status, sessionMessage } from "../../../components/shell";
import { api } from "../../../lib/api";
import { formatBytes, formatDate, statusText } from "../../../lib/format";
import { useLocale } from "../../../lib/locale";

type DirectoryRow = {
  account_id: string;
  account_name: string;
  agency_name: string | null;
  event_uuid: string | null;
  event_name: string | null;
  event_status: string | null;
  event_end_at: string | null;
  event_closed_at: string | null;
  storage_bytes: string;
};

export default function AdminDirectoryPage() {
  return (
    <Shell>
      <Directory />
    </Shell>
  );
}

function Directory() {
  const { translate, locale } = useLocale();
  const [items, setItems] = useState<DirectoryRow[]>([]);
  const [message, setMessage] = useState("");
  const [query, setQuery] = useState("");
  const [agencies, setAgencies] = useState(true);
  const [standalone, setStandalone] = useState(true);
  const [status, setStatus] = useState("");

  function load(next = { query, agencies, standalone, status }) {
    const params = new URLSearchParams({
      agencies: next.agencies ? "1" : "0",
      standalone: next.standalone ? "1" : "0",
      sort: "account_name",
    });
    if (next.query) {
      params.set("q", next.query);
    }
    if (next.status) {
      params.set("status", next.status);
    }
    void api<{ items: DirectoryRow[] }>(`/admin/accounts?${params.toString()}`)
      .then((body) => setItems(body.items))
      .catch((error: unknown) => setMessage(sessionMessage(error)));
  }

  useEffect(() => {
    load();
    // The first view uses the initial filters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <main className="px-5 py-8 ps-6 md:ps-12">
      <h1 className="text-3xl font-extrabold">{translate("admin.directory")}</h1>
      <form
        className="glass mt-6 flex max-w-4xl flex-wrap items-end gap-4 rounded-2xl p-5 text-sm"
        onSubmit={(event) => {
          event.preventDefault();
          load();
        }}
      >
        <Field label="Search">
          <Input value={query} onChange={(change) => setQuery(change.target.value)} />
        </Field>
        <label className="flex h-12 cursor-pointer items-center gap-3 font-semibold">
          <input type="checkbox" className="size-5 accent-primary" checked={agencies} onChange={(change) => setAgencies(change.target.checked)} />
          Agencies
        </label>
        <label className="flex h-12 cursor-pointer items-center gap-3 font-semibold">
          <input type="checkbox" className="size-5 accent-primary" checked={standalone} onChange={(change) => setStandalone(change.target.checked)} />
          Standalone
        </label>
        <Field label="Status">
          <NativeSelect value={status} onChange={(change) => setStatus(change.target.value)}>
            <option value="">Any</option>
            <option value="active">active</option>
            <option value="suspended">suspended</option>
            <option value="cancelled">cancelled</option>
          </NativeSelect>
        </Field>
        <Button type="submit">{translate("common.save")}</Button>
      </form>
      <ul className="mt-6 flex max-w-4xl flex-col gap-3">
        {items.map((item) => (
          <li key={`${item.account_id}-${item.event_uuid ?? "none"}`} className="glass rounded-2xl px-5 py-4 text-sm wrap-anywhere">
            <Link href={`/admin/accounts/${item.account_id}`} className="font-extrabold text-primary underline-offset-4 hover:underline">
              {item.account_name}
            </Link>
            {item.agency_name ? <p className="text-muted-foreground">{item.agency_name}</p> : null}
            {item.event_uuid ? (
              <p className="mt-1">
                <Link href={`/admin/events/${item.event_uuid}`} className="font-semibold underline-offset-4 hover:underline">
                  {item.event_name}
                </Link>
                {" · "}
                {statusText(translate, item.event_status ?? "")}
                {" · "}
                {formatBytes(locale, item.storage_bytes)}
                {item.event_closed_at ? ` · ${translate("common.closedInline", { date: formatDate(locale, item.event_closed_at) })}` : ""}
              </p>
            ) : (
              <p className="mt-1 text-muted-foreground">{translate("directory.noEvents")}</p>
            )}
          </li>
        ))}
      </ul>
      {message ? (
        <div className="mt-6">
          <Status message={message} />
        </div>
      ) : null}
    </main>
  );
}
