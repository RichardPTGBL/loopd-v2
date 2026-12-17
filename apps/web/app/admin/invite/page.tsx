"use client";

import Link from "next/link";
import { useState } from "react";
import { Button, buttonVariants } from "@loopd/ui/components/button";
import { api } from "../../../lib/api";
import { sessionMessage } from "../../../components/shell";

export default function AcceptAdminInvitePage() {
  const [message, setMessage] = useState("");
  const [done, setDone] = useState(false);

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-4 px-5 py-12">
      <p className="font-display text-3xl font-extrabold tracking-tight">Loopd</p>
      <div className="glass flex flex-col gap-4 rounded-2xl p-6">
        <h1 className="text-2xl font-bold">Admin invite</h1>
        <p className="text-sm text-muted-foreground">
          Sign in with the invited email, then accept. A new address signs up and verifies email first.
        </p>
        {message ? <p className="text-sm text-muted-foreground">{message}</p> : null}
        {done ? (
          <Link href="/admin" className={buttonVariants({ className: "self-start" })}>
            Open admin
          </Link>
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
                  if (text === "Sign-in is not available yet. These screens need a Loopd session.") {
                    window.location.href = "/sign-in?next=/admin/invite";
                    return;
                  }
                  setMessage(text);
                });
            }}
          >
            Accept invite
          </Button>
        )}
        <Link href="/sign-up?next=/admin/invite" className={buttonVariants({ variant: "ghost", className: "self-start" })}>
          Create an account
        </Link>
      </div>
    </main>
  );
}
