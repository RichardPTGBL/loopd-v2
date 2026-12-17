"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@loopd/ui/components/button";
import { api } from "../lib/api";
import { LocaleProvider, useLocale } from "../lib/locale";
import { sessionMessage, SignOutButton, Status } from "./shell";

type AccountBilling = {
  kind: string;
  suspended: boolean;
  suspension_reason: string | null;
  billing_suspended_at: string | null;
  billing_delete_marked_at: string | null;
  bundle_period_end: string | null;
  account_name: string;
};

export function AgencyBillingPage() {
  return (
    <LocaleProvider mode="member">
      <AgencyBillingBody />
    </LocaleProvider>
  );
}

function AgencyBillingBody() {
  const { translate } = useLocale();
  const router = useRouter();
  const search = useSearchParams();
  const [account, setAccount] = useState<AccountBilling | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void api<AccountBilling>("/account")
      .then((body) => {
        setAccount(body);
        if (
          !(body.kind === "agency" && body.suspended && body.suspension_reason === "billing")
        ) {
          router.replace("/agency");
        }
      })
      .catch((error: unknown) => setMessage(sessionMessage(error)));
  }, [router, search]);

  async function openPortal() {
    setBusy(true);
    setMessage("");
    try {
      const body = await api<{ portal_url: string }>("/agency/billing/reactivate", {
        method: "POST",
        body: JSON.stringify({}),
      });
      window.location.assign(body.portal_url);
    } catch (error: unknown) {
      setMessage(sessionMessage(error));
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-lg px-5 py-12">
      <p className="font-display text-lg font-extrabold tracking-tight">Loopd</p>
      <div className="glass mt-6 flex flex-col gap-4 rounded-3xl p-8">
        <h1 className="text-3xl font-extrabold">{translate("billing.title")}</h1>
        <p className="text-base text-muted-foreground">
          {translate("billing.suspended")}
        </p>
        {account?.billing_delete_marked_at ? (
          <p className="text-sm font-semibold text-destructive">
            {translate("billing.deleteMarked")}
          </p>
        ) : null}
        {search.get("reactivated") === "1" ? (
          <p className="text-sm text-muted-foreground">
            {translate("billing.reactivated")}
          </p>
        ) : null}
        <Button type="button" disabled={busy || !account} onClick={() => void openPortal()} className="self-start">
          {busy ? translate("billing.opening") : translate("billing.update")}
        </Button>
        <div><SignOutButton onError={setMessage} /></div>
        <Status message={message} />
      </div>
      <p className="mt-6 text-center text-xs text-muted-foreground">{translate("agency.title")}</p>
    </main>
  );
}
