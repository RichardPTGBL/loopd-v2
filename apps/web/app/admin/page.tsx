"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button, buttonVariants } from "@loopd/ui/components/button";
import { Field } from "@loopd/ui/components/field";
import { Input } from "@loopd/ui/components/input";
import { api } from "../../lib/api";
import { formatPounds } from "../../lib/format";
import { useLocale } from "../../lib/locale";
import { Shell, Status, sessionMessage } from "../../components/shell";

export default function AdminPage() {
  return (
    <Shell>
      <AdminInvite />
    </Shell>
  );
}

function AdminInvite() {
  const { translate, locale } = useLocale();
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [summary, setSummary] = useState<{
    open_agencies: number;
    open_sub_accounts: number;
    suspended_agencies: number;
    mrr_gbp: number;
  } | null>(null);

  useEffect(() => {
    void api<{
      open_agencies: number;
      open_sub_accounts: number;
      suspended_agencies: number;
      mrr_gbp: number;
    }>("/admin/summary")
      .then(setSummary)
      .catch((error: unknown) => setMessage(sessionMessage(error)));
  }, []);

  return (
    <main className="px-5 py-8 ps-6 md:ps-12">
      <h1 className="text-3xl font-extrabold">{translate("admin.title")}</h1>
      {summary ? (
        <dl className="mt-6 grid max-w-xl grid-cols-2 gap-4 text-sm">
          <div className="glass rounded-2xl px-5 py-4">
            <dt className="text-muted-foreground">{translate("admin.openAgencies")}</dt>
            <dd className="mt-1 text-2xl font-extrabold">{summary.open_agencies}</dd>
          </div>
          <div className="glass rounded-2xl px-5 py-4">
            <dt className="text-muted-foreground">{translate("admin.openSubAccounts")}</dt>
            <dd className="mt-1 text-2xl font-extrabold">{summary.open_sub_accounts}</dd>
          </div>
          <div className="glass rounded-2xl px-5 py-4">
            <dt className="text-muted-foreground">{translate("admin.mrr")}</dt>
            <dd className="mt-1 text-2xl font-extrabold">{formatPounds(locale, summary.mrr_gbp)}</dd>
          </div>
          <div className="glass rounded-2xl px-5 py-4">
            <dt className="text-muted-foreground">{translate("admin.failedPayments")}</dt>
            <dd className="mt-1 text-2xl font-extrabold">{summary.suspended_agencies}</dd>
          </div>
        </dl>
      ) : null}
      <p className="mt-6">
        <Link href="/admin/accounts" className={buttonVariants({ variant: "secondary" })}>
          {translate("admin.directory")}
        </Link>
      </p>
      <form
        className="glass mt-8 flex max-w-md flex-col gap-4 rounded-2xl p-6"
        onSubmit={(event) => {
          event.preventDefault();
          setMessage("");
          void api("/admin/invites", {
            method: "POST",
            body: JSON.stringify({ email }),
          })
            .then(() => {
              setEmail("");
              setMessage(translate("admin.inviteSent"));
            })
            .catch((error: unknown) => setMessage(sessionMessage(error)));
        }}
      >
        <Field label={translate("admin.invite")}>
          <Input
            type="email"
            required
            value={email}
            onChange={(change) => setEmail(change.target.value)}
            placeholder={translate("admin.inviteEmail")}
          />
        </Field>
        <Button type="submit" className="self-start">
          {translate("admin.invite")}
        </Button>
      </form>
      <p className="mt-4">
        <Link href="/admin/payments" className={buttonVariants({ variant: "secondary" })}>
          {translate("admin.failedPayments")}
        </Link>
      </p>
      {message ? (
        <div className="mt-6">
          <Status message={message} />
        </div>
      ) : null}
    </main>
  );
}
