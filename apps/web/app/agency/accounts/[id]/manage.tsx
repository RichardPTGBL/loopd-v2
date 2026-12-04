"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Shell, Status, sessionMessage } from "../../../../components/shell";
import { api } from "../../../../lib/api";
import { useLocale } from "../../../../lib/locale";

type AccountDetail = {
  account: {
    id: string;
    account_name: string;
    kind: string;
    suspended: boolean;
    suspension_reason: string | null;
    parent_account_id: string | null;
  };
  events: Array<{
    event_uuid: string;
    event_name: string;
    event_status: string;
    event_end_at: string | null;
    event_closed_at: string | null;
    storage_bytes: string;
  }>;
};

export function AccountView({ id }: { id: string }) {
  const { translate } = useLocale();
  const [detail, setDetail] = useState<AccountDetail | null>(null);
  const [message, setMessage] = useState("");

  function load() {
    void api<AccountDetail>(`/agency/accounts/${id}`)
      .then((body) => {
        setDetail(body);
        setMessage("");
      })
      .catch((error: unknown) => setMessage(sessionMessage(error)));
  }

  useEffect(() => {
    load();
  }, [id]);

  function act(path: string) {
    setMessage("");
    void api(path, { method: "POST" })
      .then(() => load())
      .catch((error: unknown) => setMessage(sessionMessage(error)));
  }

  const subAccount = Boolean(detail?.account.parent_account_id);

  return (
    <Shell>
      <main className="px-6 py-8">
        <Link href="/agency" className="text-sm font-semibold text-[#3D38F5]">
          Agency
        </Link>
        <h1 className="mt-4 text-[28px] font-extrabold">{detail?.account.account_name ?? "Account"}</h1>
        {detail ? (
          <>
            <p className="mt-2 text-sm text-[#666666]">
              {detail.account.kind}
              {detail.account.suspended ? ` · ${translate("agency.suspended")}` : ""}
            </p>
            {subAccount ? (
              <div className="mt-6 flex gap-3">
                <button
                  type="button"
                  className="rounded-md border px-4 py-2 text-sm font-semibold"
                  onClick={() => act(`/account/sub-accounts/${id}/suspend`)}
                >
                  {translate("agency.suspend")}
                </button>
                <button
                  type="button"
                  className="rounded-md border px-4 py-2 text-sm font-semibold"
                  onClick={() => act(`/account/sub-accounts/${id}/restore`)}
                >
                  {translate("agency.restore")}
                </button>
                <button
                  type="button"
                  className="rounded-md border border-[#b42318] px-4 py-2 text-sm font-semibold text-[#b42318]"
                  onClick={() => act(`/account/sub-accounts/${id}/close`)}
                >
                  {translate("agency.close")}
                </button>
              </div>
            ) : null}
            <ul className="mt-8 flex flex-col gap-2 text-sm">
              {detail.events.map((event) => (
                <li key={event.event_uuid}>
                  <span className="font-semibold">{event.event_name}</span>
                  {" · "}
                  {event.event_status}
                  {" · "}
                  {event.storage_bytes} bytes
                  {event.event_end_at ? ` · ends ${event.event_end_at}` : ""}
                  {event.event_closed_at ? ` · closed ${event.event_closed_at}` : ""}
                </li>
              ))}
            </ul>
          </>
        ) : null}
        {message ? (
          <div className="mt-6">
            <Status message={message} />
          </div>
        ) : null}
      </main>
    </Shell>
  );
}
