"use client";

import Link from "next/link";
import { useState } from "react";
import { api } from "../../lib/api";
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
  const { translate } = useLocale();
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");

  return (
    <main className="px-6 py-8">
      <h1 className="text-[28px] font-extrabold">{translate("admin.title")}</h1>
      <form
        className="mt-6 max-w-md"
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
        <label className="block text-sm font-semibold">
          {translate("admin.invite")}
          <input
            type="email"
            required
            value={email}
            onChange={(change) => setEmail(change.target.value)}
            className="mt-2 w-full rounded-md border border-[#e5e5e5] px-3 py-2 font-normal"
            placeholder={translate("admin.inviteEmail")}
          />
        </label>
        <button
          type="submit"
          className="mt-3 rounded-md bg-[#3D38F5] px-4 py-2 text-sm font-semibold text-white"
        >
          {translate("admin.invite")}
        </button>
      </form>
      <p className="mt-8">
        <Link href="/admin/payments" className="text-sm font-semibold text-[#3D38F5]">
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
