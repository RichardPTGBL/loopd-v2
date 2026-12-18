"use client";

import Link from "next/link";
import { useState } from "react";
import { Button, buttonVariants } from "@loopd/ui/components/button";
import { api } from "../../../lib/api";
import { errorText } from "../../../lib/error-text";
import { LanguageSwitcher, LocaleProvider, useLocale } from "../../../lib/locale";
import { sessionMessage } from "../../../components/shell";

export default function AcceptAdminInvitePage() {
  return (
    <LocaleProvider mode="visitor">
      <AcceptAdminInvite />
    </LocaleProvider>
  );
}

function AcceptAdminInvite() {
  const { translate } = useLocale();
  const [message, setMessage] = useState("");
  const [done, setDone] = useState(false);

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-4 px-5 py-12">
      <p className="font-display text-3xl font-extrabold tracking-tight">Loopd</p>
      <div className="glass flex flex-col gap-4 rounded-2xl p-6">
        <h1 className="text-2xl font-bold">{translate("admin.inviteTitle")}</h1>
        <p className="text-sm text-muted-foreground">
          {translate("admin.inviteHint")}
        </p>
        {message ? <p className="text-sm text-muted-foreground">{errorText(translate, message)}</p> : null}
        {done ? (
          <Link href="/admin" className={buttonVariants({ className: "self-start" })}> {translate("admin.open")} </Link>
        ) : (
          <Button
            type="button"
            className="self-start"
            onClick={() => {
              setMessage("");
              void api<{ role: string }>("/admin/invites/accept", { method: "POST" })
                .then(() => setDone(true))
                .catch((error: unknown) => {
                  const text = sessionMessage(error);
                  if (text === "signed_out") {
                    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- full page load clears the session state
                    window.location.href = "/sign-in?next=/admin/invite";
                    return;
                  }
                  setMessage(text);
                });
            }}
          > {translate("invite.accept")} </Button>
        )}
        <Link href="/sign-up?next=/admin/invite" className={buttonVariants({ variant: "ghost", className: "self-start" })}> {translate("auth.createAnAccount")} </Link>
        <LanguageSwitcher />
      </div>
    </main>
  );
}
