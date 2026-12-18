"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@loopd/ui/components/button";
import { ConfirmDialog } from "@loopd/ui/components/confirm-dialog";
import { api } from "../lib/api";
import { LocaleProvider, useLocale } from "../lib/locale";
import { sessionMessage, SignOutButton, Status } from "./shell";

type AccountHold = {
  kind: string;
  suspended: boolean;
  suspension_reason: string | null;
};

export function AgencySuspendedPage() {
  return (
    <LocaleProvider mode="member">
      <AgencySuspendedBody />
    </LocaleProvider>
  );
}

function AgencySuspendedBody() {
  const { translate } = useLocale();
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmingClose, setConfirmingClose] = useState(false);

  useEffect(() => {
    void api<AccountHold>("/account")
      .then((body) => {
        if (!(body.kind === "agency" && body.suspended && body.suspension_reason === "voluntary")) {
          router.replace("/agency");
          return;
        }
        setReady(true);
      })
      .catch((error: unknown) => setMessage(sessionMessage(error)));
  }, [router]);

  function closeAgency() {
    setBusy(true);
    void api("/account/close", { method: "POST" })
      .then(() => {
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- full page load clears the session state
        window.location.assign("/sign-in");
      })
      .catch((error: unknown) => {
        setMessage(sessionMessage(error));
        setBusy(false);
      });
  }

  async function restore() {
    setBusy(true);
    setMessage("");
    try {
      await api("/account/restore", { method: "POST" });
      router.replace("/agency");
    } catch (error: unknown) {
      setMessage(sessionMessage(error));
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-lg px-5 py-12">
      <p className="font-display text-lg font-extrabold tracking-tight">Loopd</p>
      <div className="glass mt-6 flex flex-col gap-4 rounded-3xl p-8">
        <h1 className="text-3xl font-extrabold">{translate("agency.suspended")}</h1>
        <p className="text-base text-muted-foreground">{translate("agency.voluntarySuspended")}</p>
        <Button type="button" disabled={busy || !ready} onClick={() => void restore()} className="self-start">
          {translate("agency.restoreSelf")}
        </Button>
        <p className="mt-4 text-sm text-muted-foreground">{translate("agency.closeSelfConfirm")}</p>
        <Button
          type="button"
          variant="destructive"
          disabled={busy || !ready}
          onClick={() => setConfirmingClose(true)}
          className="self-start"
        >
          {translate("agency.closeSelf")}
        </Button>
        <div><SignOutButton onError={setMessage} /></div>
        {message ? <Status message={message} /> : null}
      </div>
      <ConfirmDialog
        open={confirmingClose}
        onOpenChange={setConfirmingClose}
        title={translate("agency.closeSelf")}
        description={translate("agency.closeSelfConfirm")}
        confirmLabel={translate("agency.closeSelf")}
        cancelLabel={translate("common.cancel")}
        onConfirm={closeAgency}
      />
    </main>
  );
}
