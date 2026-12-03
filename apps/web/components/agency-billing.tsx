"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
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
      <p className="text-lg font-extrabold tracking-tight">Loopd</p>
      <h1 className="mt-8 text-[28px] font-extrabold">Payment required</h1>
      <p className="mt-3 text-base text-[#666666]">
        Your agency account is suspended because the renewal payment failed. Update your payment
        method to reactivate. If payment is not received, the account and all event data will be
        deleted.
      </p>
      {account?.billing_delete_marked_at ? (
        <p className="mt-3 text-sm font-semibold text-[#b42318]">
          This account is marked for deletion. Pay as soon as possible to keep your data.
        </p>
      ) : null}
      {search.get("reactivated") === "1" ? (
        <p className="mt-3 text-sm text-[#666666]">
          If Stripe confirmed payment, refresh after a moment for access to restore.
        </p>
      ) : null}
      <button
        type="button"
        disabled={busy || !account}
        onClick={() => void openPortal()}
        className="mt-8 rounded-md bg-[#3D38F5] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
      >
        {busy ? "Opening…" : "Update payment method"}
      </button>
      <div className="mt-4">
        <SignOutButton onError={setMessage} />
      </div>
      <Status message={message} />
      <p className="mt-8 text-xs text-[#999999]">{translate("agency.title")}</p>
    </main>
  );
}
