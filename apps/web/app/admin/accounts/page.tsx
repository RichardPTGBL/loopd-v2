"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Shell, Status, sessionMessage } from "../../../components/shell";
import { api } from "../../../lib/api";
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
  const { translate } = useLocale();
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
    <main className="px-6 py-8">
      <h1 className="text-[28px] font-extrabold">{translate("admin.directory")}</h1>
      <form
        className="mt-6 flex flex-wrap items-end gap-4 text-sm"
        onSubmit={(event) => {
          event.preventDefault();
          load();
        }}
      >
        <label>
          Search
          <input
            value={query}
            onChange={(change) => setQuery(change.target.value)}
            className="mt-1 block rounded-md border border-[#e5e5e5] px-3 py-2"
          />
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={agencies} onChange={(change) => setAgencies(change.target.checked)} />
          Agencies
        </label>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={standalone}
            onChange={(change) => setStandalone(change.target.checked)}
          />
          Standalone
        </label>
        <label>
          Status
          <select
            value={status}
            onChange={(change) => setStatus(change.target.value)}
            className="mt-1 block rounded-md border border-[#e5e5e5] px-3 py-2"
          >
            <option value="">Any</option>
            <option value="active">active</option>
            <option value="suspended">suspended</option>
            <option value="cancelled">cancelled</option>
          </select>
        </label>
        <button type="submit" className="rounded-md bg-[#3D38F5] px-4 py-2 font-semibold text-white">
          {translate("common.save")}
        </button>
      </form>
      <ul className="mt-6 flex flex-col gap-3">
        {items.map((item) => (
          <li key={`${item.account_id}-${item.event_uuid ?? "none"}`} className="rounded-md border border-[#e5e5e5] px-4 py-3 text-sm">
            <Link href={`/admin/accounts/${item.account_id}`} className="font-extrabold text-[#3D38F5]">
              {item.account_name}
            </Link>
            {item.agency_name ? <p className="text-[#666666]">{item.agency_name}</p> : null}
            {item.event_uuid ? (
              <p className="mt-1">
                <Link href={`/admin/events/${item.event_uuid}`} className="font-semibold">
                  {item.event_name}
                </Link>
                {" · "}
                {item.event_status}
                {" · "}
                {item.storage_bytes} bytes
                {item.event_closed_at ? ` · closed ${item.event_closed_at}` : ""}
              </p>
            ) : (
              <p className="mt-1 text-[#666666]">No events</p>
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
