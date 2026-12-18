"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@loopd/ui/components/button";
import { ConfirmDialog } from "@loopd/ui/components/confirm-dialog";
import { Shell, Status, sessionMessage } from "../../../../components/shell";
import { api } from "../../../../lib/api";
import { statusText } from "../../../../lib/format";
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

export function AccountManage({ id }: { id: string }) {
  const { translate } = useLocale();
  const [detail, setDetail] = useState<AccountDetail | null>(null);
  const [message, setMessage] = useState("");
  const [confirming, setConfirming] = useState(false);

  const load = useCallback(() => {
    void api<AccountDetail>(`/admin/accounts/${id}`)
      .then(setDetail)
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

  return (
    <Shell>
      <main className="px-5 py-8 ps-6 md:ps-12">
        <h1 className="text-3xl font-extrabold wrap-anywhere">{detail?.account.account_name ?? translate("admin.directory")}</h1>
        {detail ? (
          <>
            <p className="mt-2 text-sm text-muted-foreground">
              {detail.account.kind}
              {detail.account.suspended ? ` · ${translate("agency.suspended")}` : ""}
              {detail.account.suspension_reason ? ` · ${detail.account.suspension_reason}` : ""}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button type="button" variant="secondary" onClick={() => act(`/admin/accounts/${id}/suspend`)}>
                {translate("admin.suspend")}
              </Button>
              <Button type="button" variant="secondary" onClick={() => act(`/admin/accounts/${id}/restore`)}>
                {translate("admin.restore")}
              </Button>
              <Button type="button" variant="destructive" onClick={() => setConfirming(true)}>
                {translate("admin.close")}
              </Button>
            </div>
            <ul className="mt-8 flex max-w-3xl flex-col gap-3 text-sm">
              {detail.events.map((event) => (
                <li key={event.event_uuid} className="glass rounded-2xl px-5 py-4 wrap-anywhere">
                  <Link href={`/admin/events/${event.event_uuid}`} className="font-semibold text-primary underline-offset-4 hover:underline">
                    {event.event_name}
                  </Link>
                  {" · "}
                  {statusText(translate, event.event_status)}
                </li>
              ))}
            </ul>
          </>
        ) : null}
        <ConfirmDialog
          open={confirming}
          onOpenChange={setConfirming}
          title={translate("admin.close")}
          description={translate("admin.closeConfirm", { name: detail?.account.account_name ?? "" })}
          confirmLabel={translate("admin.close")}
          cancelLabel={translate("common.cancel")}
          onConfirm={() => act(`/admin/accounts/${id}/close`)}
        />
        {message ? (
          <div className="mt-6">
            <Status message={message} />
          </div>
        ) : null}
      </main>
    </Shell>
  );
}
