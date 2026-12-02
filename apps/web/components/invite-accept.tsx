"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "../lib/api";

type InviteView = {
  id: string;
  status: string;
  email: string;
  event_id: string;
  event_name: string;
  signed_in: boolean;
  email_match: boolean;
  already_editor: boolean;
  is_owner: boolean;
  can_accept: boolean;
};

export function InviteAccept({ inviteId }: { inviteId: string }) {
  const router = useRouter();
  const [invite, setInvite] = useState<InviteView | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    void api<InviteView>(`/invites/${inviteId}`)
      .then((body) => {
        setInvite(body);
        if (body.already_editor && body.status === "accepted") {
          setMessage("You already edit this event.");
        }
      })
      .catch((error: unknown) => {
        const status = (error as { status?: number }).status;
        if (status === 404) {
          setMissing(true);
          setMessage("This invite was not found.");
          return;
        }
        setMessage(error instanceof Error ? error.message : "request_failed");
      });
  }, [inviteId]);

  if (missing) {
    return (
      <main className="mx-auto min-h-screen max-w-lg px-5 py-10">
        <h1 className="text-3xl font-extrabold">Invite</h1>
        <p className="mt-4 text-[#666666]">{message}</p>
        <p className="mt-6">
          <Link href="/sign-in">Sign in</Link>
        </p>
      </main>
    );
  }

  if (!invite) {
    return <main className="mx-auto min-h-screen max-w-lg px-5 py-10">Loading</main>;
  }

  const signInHref = `/sign-in?next=${encodeURIComponent(`/invites/${inviteId}`)}`;

  return (
    <main className="mx-auto min-h-screen max-w-lg px-5 py-10">
      <p className="text-3xl font-extrabold tracking-tight">Loopd</p>
      <h1 className="mt-6 text-2xl font-bold">Editor invite</h1>
      <p className="mt-2 text-[#666666]">
        You are invited to edit <span className="font-semibold text-[#000000e0]">{invite.event_name}</span>.
      </p>
      <p className="mt-2 text-sm text-[#666666]">Invite email: {invite.email}</p>
      {message ? <p className="mt-4 text-sm text-[#666666]">{message}</p> : null}

      {!invite.signed_in ? (
        <p className="mt-8">
          <Link className="rounded-md bg-[#ff4d6d] px-4 py-2.5 text-sm font-semibold text-white" href={signInHref}>
            Sign in to accept
          </Link>
          <span className="mx-3 text-sm text-[#666666]">or</span>
          <Link className="text-sm font-semibold text-[#ff4d6d]" href={`/sign-up?next=${encodeURIComponent(`/invites/${inviteId}`)}`}>
            Create account
          </Link>
        </p>
      ) : null}

      {invite.signed_in && invite.is_owner ? (
        <p className="mt-8 text-sm text-[#666666]">You own this event, so there is nothing to accept.</p>
      ) : null}

      {invite.signed_in && !invite.is_owner && !invite.email_match ? (
        <p className="mt-8 text-sm text-[#666666]">
          Sign in as {invite.email} to accept this invite.
        </p>
      ) : null}

      {invite.signed_in && invite.status === "revoked" ? (
        <p className="mt-8 text-sm text-[#666666]">This invite was revoked.</p>
      ) : null}

      {invite.already_editor ? (
        <p className="mt-8">
          <Link className="font-semibold text-[#ff4d6d]" href={`/events/${invite.event_id}/home`}>
            Open event
          </Link>
        </p>
      ) : null}

      {invite.can_accept ? (
        <button
          type="button"
          disabled={busy}
          className="mt-8 rounded-md bg-[#ff4d6d] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
          onClick={() => {
            setBusy(true);
            setMessage("");
            void api<{ event_id: string }>(`/invites/${inviteId}/accept`, { method: "POST" })
              .then((body) => {
                router.replace(`/events/${body.event_id}/home`);
              })
              .catch((error: unknown) => {
                setMessage(error instanceof Error ? error.message : "request_failed");
                setBusy(false);
              });
          }}
        >
          {busy ? "Accepting…" : "Accept invite"}
        </button>
      ) : null}
    </main>
  );
}
