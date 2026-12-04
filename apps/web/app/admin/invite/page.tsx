"use client";

import Link from "next/link";
import { useState } from "react";
import { api } from "../../../lib/api";
import { sessionMessage } from "../../../components/shell";

export default function AcceptAdminInvitePage() {
  const [message, setMessage] = useState("");
  const [done, setDone] = useState(false);

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-5 py-12">
      <p className="text-3xl font-extrabold tracking-tight">Loopd</p>
      <h1 className="mt-6 text-2xl font-bold">Admin invite</h1>
      <p className="mt-2 text-sm text-[#666666]">
        Sign in with the invited email, then accept. A new address signs up and verifies email first.
      </p>
      {message ? <p className="mt-4 text-sm text-[#666666]">{message}</p> : null}
      {done ? (
        <Link href="/admin" className="mt-8 text-sm font-semibold text-[#3D38F5]">
          Open admin
        </Link>
      ) : (
        <button
          type="button"
          className="mt-8 w-fit rounded-md bg-[#3D38F5] px-4 py-2.5 text-sm font-semibold text-white"
          onClick={() => {
            setMessage("");
            void api<{ role: string }>("/admin/invites/accept", { method: "POST" })
              .then(() => setDone(true))
              .catch((error: unknown) => {
                const text = sessionMessage(error);
                if (text === "Sign-in is not available yet. These screens need a Loopd session.") {
                  window.location.href = "/sign-in?next=/admin/invite";
                  return;
                }
                setMessage(text);
              });
          }}
        >
          Accept invite
        </button>
      )}
      <Link href="/sign-up?next=/admin/invite" className="mt-4 text-sm font-semibold text-[#242424]">
        Create an account
      </Link>
    </main>
  );
}
