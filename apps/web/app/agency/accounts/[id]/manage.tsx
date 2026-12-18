"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { Button, buttonVariants } from "@loopd/ui/components/button";
import { ConfirmDialog } from "@loopd/ui/components/confirm-dialog";
import { Shell, Status, sessionMessage } from "../../../../components/shell";
import { api } from "../../../../lib/api";
import { formatBytes, formatDate, statusText } from "../../../../lib/format";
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
  const { translate, locale } = useLocale();
  const [detail, setDetail] = useState<AccountDetail | null>(null);
  const [message, setMessage] = useState("");
  const [confirmingClose, setConfirmingClose] = useState(false);

  const load = useCallback(() => {
    void api<AccountDetail>(`/agency/accounts/${id}`)
      .then((body) => {
        setDetail(body);
        setMessage("");
      })
      .catch((error: unknown) => setMessage(sessionMessage(error)));
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  function act(path: string) {
    setMessage("");
    void api(path, { method: "POST" })
      .then(() => load())
      .catch((error: unknown) => setMessage(sessionMessage(error)));
  }

  const subAccount = Boolean(detail?.account.parent_account_id);

  return (
    <Shell>
      <main className="px-5 py-8 ps-6 md:ps-12">
        <Link href="/agency" className={buttonVariants({ variant: "ghost", size: "sm" })}>
          <ArrowLeft className="rtl:rotate-180" aria-hidden="true" />
          {translate("nav.agency")}
        </Link>
        <h1 className="mt-4 text-3xl font-extrabold wrap-anywhere">{detail?.account.account_name ?? translate("nav.accountHeading")}</h1>
        {detail ? (
          <>
            <p className="mt-2 text-sm text-muted-foreground">
              {statusText(translate, detail.account.kind)}
              {detail.account.suspended ? ` · ${translate("agency.suspended")}` : ""}
            </p>
            {subAccount ? (
              <div className="mt-6 flex flex-wrap gap-3">
                {detail.account.suspended ? (
                  <Button type="button" variant="secondary" onClick={() => act(`/account/sub-accounts/${id}/restore`)}>
                    {translate("agency.restore")}
                  </Button>
                ) : (
                  <Button type="button" variant="secondary" onClick={() => act(`/account/sub-accounts/${id}/suspend`)}>
                    {translate("agency.suspend")}
                  </Button>
                )}
                <Button type="button" variant="destructive" onClick={() => setConfirmingClose(true)}>
                  {translate("agency.close")}
                </Button>
              </div>
            ) : null}
            <ul className="mt-8 flex max-w-3xl flex-col gap-3 text-sm">
              {detail.events.map((event) => (
                <li key={event.event_uuid} className="glass rounded-2xl px-5 py-4 wrap-anywhere">
                  <span className="font-semibold">{event.event_name}</span>
                  {" · "}
                  {statusText(translate, event.event_status)}
                  {" · "}
                  {formatBytes(locale, event.storage_bytes)}
                  {event.event_end_at ? ` · ${translate("common.endsInline", { date: formatDate(locale, event.event_end_at) })}` : ""}
                  {event.event_closed_at ? ` · ${translate("common.closedInline", { date: formatDate(locale, event.event_closed_at) })}` : ""}
                </li>
              ))}
            </ul>
          </>
        ) : null}
        {message ? (
          <div className="mt-6 max-w-3xl">
            <Status message={message} />
          </div>
        ) : null}
        <ConfirmDialog
          open={confirmingClose}
          onOpenChange={setConfirmingClose}
          title={translate("agency.close")}
          description={translate("admin.closeConfirm", { name: detail?.account.account_name ?? "" })}
          confirmLabel={translate("agency.close")}
          cancelLabel={translate("common.cancel")}
          onConfirm={() => act(`/account/sub-accounts/${id}/close`)}
        />
      </main>
    </Shell>
  );
}
