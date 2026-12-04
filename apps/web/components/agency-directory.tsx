"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "../lib/api";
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
        ? `£${directory.bundle_price_gbp}/yr ex VAT`
        : `£${directory.bundle_price_gbp}/mo ex VAT`;

  return (
    <section className="mt-8">
      {directory ? (
        <p className="text-sm font-semibold">
          Storage {formatBytes(directory.storage_bytes)} of {formatBytes(directory.storage_cap_bytes)}
          {price ? ` · Bundle price ${price}` : ""}
        </p>
      ) : null}
      <form
        className="mt-4 flex flex-wrap items-end gap-4 text-sm"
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
        <label>
          Sort
          <select
            value={sort}
            onChange={(change) => setSort(change.target.value)}
            className="mt-1 block rounded-md border border-[#e5e5e5] px-3 py-2"
          >
            <option value="account_name">Account name</option>
            <option value="event_name">Event name</option>
            <option value="event_end_at">Event end date</option>
          </select>
        </label>
        <button type="submit" className="rounded-md bg-[#3D38F5] px-4 py-2 font-semibold text-white">
          Apply
        </button>
      </form>
      <ul className="mt-6 flex max-w-2xl flex-col gap-3">
        {directory?.items.map((item) => (
          <li
            key={`${item.account_id}-${item.event_uuid ?? "none"}`}
            className="rounded-md border border-[#e5e5e5] px-4 py-3 text-sm"
          >
            <Link href={`/agency/accounts/${item.account_id}`} className="font-extrabold text-[#3D38F5]">
              {item.account_name}
            </Link>
            {item.event_uuid ? (
              <p className="mt-1">
                <span className="font-semibold">{item.event_name}</span>
                {" · "}
                {item.event_status}
                {" · "}
                {formatBytes(item.storage_bytes)}
                {item.event_end_at ? ` · ends ${formatDate(item.event_end_at)}` : ""}
                {item.event_closed_at ? ` · closed ${formatDate(item.event_closed_at)}` : ""}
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
    </section>
  );
}

function formatBytes(value: string): string {
  const bytes = Number(value);
  if (!Number.isFinite(bytes)) {
    return value;
  }
  if (bytes >= 1_000_000_000) {
    return `${bytes / 1_000_000_000} GB`;
  }
  return `${bytes} bytes`;
}

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return date.toLocaleDateString();
}
