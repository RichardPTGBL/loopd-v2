"use client";

import { useEffect, useState } from "react";
import { Button } from "@loopd/ui/components/button";
import { ConfirmDialog } from "@loopd/ui/components/confirm-dialog";
import { api } from "../lib/api";
import { useLocale } from "../lib/locale";
import { sessionMessage, Shell, Status } from "./shell";

type FailedPayment = {
  id: string;
  account_name: string;
  email: string | null;
  suspended: boolean;
  suspension_reason: string | null;
  billing_past_due_at: string | null;
  billing_suspended_at: string | null;
};

export function FailedPaymentsPage() {
  return (
    <Shell>
      <FailedPaymentsBody />
    </Shell>
  );
}

function FailedPaymentsBody() {
  const { translate } = useLocale();
  const [items, setItems] = useState<FailedPayment[]>([]);
  const [message, setMessage] = useState("");
  const [closing, setClosing] = useState<FailedPayment | null>(null);

  function load() {
    void api<{ items: FailedPayment[] }>("/admin/failed-payments")
      .then((body) => setItems(body.items))
      .catch((error: unknown) => setMessage(sessionMessage(error)));
  }

  useEffect(() => {
    load();
  }, []);

  return (
    <main className="px-5 py-8 ps-6 md:ps-12">
      <h1 className="text-3xl font-extrabold">{translate("admin.failedPayments")}</h1>
      {items.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">{translate("admin.failedPaymentsEmpty")}</p>
      ) : (
        <ul className="mt-6 flex max-w-3xl flex-col gap-3">
          {items.map((item) => (
            <li key={item.id} className="glass rounded-2xl px-5 py-4">
              <p className="text-sm font-extrabold">{item.account_name}</p>
              <p className="mt-1 text-sm text-muted-foreground">{item.email}</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {item.suspended ? translate("agency.suspended") : translate("agency.active")}
              </p>
              <Button type="button" variant="destructive" size="sm" className="mt-3" onClick={() => setClosing(item)}>
                {translate("admin.closeAgency")}
              </Button>
            </li>
          ))}
        </ul>
      )}
      <ConfirmDialog
        open={closing !== null}
        onOpenChange={(open) => {
          if (!open) setClosing(null);
        }}
        title={translate("admin.closeAgency")}
        description={translate("admin.closeConfirm", { name: closing?.account_name ?? "" })}
        confirmLabel={translate("admin.closeAgency")}
        cancelLabel={translate("common.cancel")}
        onConfirm={() => {
          if (!closing) return;
          void api(`/admin/failed-payments/${closing.id}/close`, { method: "POST" })
            .then(() => load())
            .catch((error: unknown) => setMessage(sessionMessage(error)));
        }}
      />
      {message ? (
        <div className="mt-6">
          <Status message={message} />
        </div>
      ) : null}
    </main>
  );
}
