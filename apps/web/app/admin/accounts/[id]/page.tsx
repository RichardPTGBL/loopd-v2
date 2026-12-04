"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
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
    closed_at: string | null;
  };
  events: Array<{ event_uuid: string; event_name: string; event_status: string }>;
};

export default function AdminAccountPage() {
  return (
    <Shell>
      <AccountManage />
    </Shell>
  );
}

function AccountManage() {
  const { translate } = useLocale();
  const params = useParams<{ id: string }>();
  const [detail, setDetail] = useState<AccountDetail | null>(null);
  const [message, setMessage] = useState("");

  function load() {
    void api<AccountDetail>(`/admin/accounts/${params.id}`)
      .then(setDetail)
      .catch((error: unknown) => setMessage(sessionMessage(error)));
  }

  useEffect(() => {
    load();
  }, [params.id]);

  function act(path: string) {
    setMessage("");
    void api(path, { method: "POST" })
      .then(() => load())
      .catch((error: unknown) => setMessage(sessionMessage(error)));
  }

  return (
    <main className="px-6 py-8">
      <h1 className="text-[28px] font-extrabold">{detail?.account.account_name ?? translate("admin.directory")}</h1>
      {detail ? (
        <>
          <p className="mt-2 text-sm text-[#666666]">
            {detail.account.kind}
            {detail.account.suspended ? ` · ${translate("agency.suspended")}` : ""}
            {detail.account.suspension_reason ? ` · ${detail.account.suspension_reason}` : ""}
          </p>
          <div className="mt-6 flex gap-3">
            <button type="button" className="rounded-md border px-4 py-2 text-sm font-semibold" onClick={() => act(`/admin/accounts/${params.id}/suspend`)}>
              {translate("admin.suspend")}
            </button>
            <button type="button" className="rounded-md border px-4 py-2 text-sm font-semibold" onClick={() => act(`/admin/accounts/${params.id}/restore`)}>
              {translate("admin.restore")}
            </button>
            <button type="button" className="rounded-md border border-[#b42318] px-4 py-2 text-sm font-semibold text-[#b42318]" onClick={() => act(`/admin/accounts/${params.id}/close`)}>
              {translate("admin.close")}
            </button>
          </div>
          <ul className="mt-8 flex flex-col gap-2 text-sm">
            {detail.events.map((event) => (
              <li key={event.event_uuid}>
                <Link href={`/admin/events/${event.event_uuid}`} className="font-semibold text-[#3D38F5]">
                  {event.event_name}
                </Link>
                {" · "}
                {event.event_status}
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
  );
}
