"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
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
      <p className="text-lg font-extrabold tracking-tight">Loopd</p>
      <h1 className="mt-8 text-[28px] font-extrabold">{translate("agency.suspended")}</h1>
      <p className="mt-3 text-base text-[#666666]">{translate("agency.voluntarySuspended")}</p>
      <button
        type="button"
        disabled={busy || !ready}
        onClick={() => void restore()}
        className="mt-8 rounded-md bg-[#3D38F5] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
      >
        {translate("agency.restoreSelf")}
      </button>
      <p className="mt-8 text-sm text-[#666666]">{translate("agency.closeSelfConfirm")}</p>
      <button
        type="button"
        disabled={busy || !ready}
        onClick={() => {
          setBusy(true);
          void api("/account/close", { method: "POST" })
            .then(() => {
              window.location.assign("/sign-in");
            })
            .catch((error: unknown) => {
              setMessage(sessionMessage(error));
              setBusy(false);
            });
        }}
        className="mt-4 rounded-md border border-[#b42318] px-4 py-2 text-sm font-semibold text-[#b42318] disabled:opacity-60"
      >
        {translate("agency.closeSelf")}
      </button>
      <div className="mt-4">
        <SignOutButton onError={setMessage} />
      </div>
      {message ? (
        <div className="mt-6">
          <Status message={message} />
        </div>
      ) : null}
    </main>
  );
}
