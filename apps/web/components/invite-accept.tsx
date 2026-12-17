"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button, buttonVariants } from "@loopd/ui/components/button";
import { api } from "../lib/api";
import { errorText } from "../lib/error-text";
import { LanguageSwitcher, LocaleProvider, useLocale } from "../lib/locale";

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
  return (
    <LocaleProvider mode="visitor">
      <InviteAcceptBody inviteId={inviteId} />
    </LocaleProvider>
  );
}

function InviteAcceptBody({ inviteId }: { inviteId: string }) {
  const router = useRouter();
  const { translate } = useLocale();
  const [invite, setInvite] = useState<InviteView | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    void api<InviteView>(`/invites/${inviteId}`)
      .then((body) => {
        setInvite(body);
      })
      .catch((error: unknown) => {
        const status = (error as { status?: number }).status;
        if (status === 404) {
          setMissing(true);
          return;
        }
        setMessage(error instanceof Error ? error.message : "request_failed");
      });
  }, [inviteId]);

  if (missing) {
    return (
      <Frame>
        <h1 className="text-2xl font-bold">{translate("invite.title")}</h1> <p className="text-sm text-muted-foreground">{translate("invite.notFound")}</p>
        <Link href="/sign-in" className={buttonVariants({ className: "self-start" })}> {translate("common.signIn")} </Link>
      </Frame>
    );
  }

  if (!invite && message) {
    return (
      <Frame>
        <h1 className="text-2xl font-bold">{translate("invite.title")}</h1> <p role="status" className="text-sm text-muted-foreground">{errorText(translate, message)}</p>
      </Frame>
    );
  }

  if (!invite) {
    return <main className="mx-auto min-h-screen max-w-lg px-5 py-10 text-muted-foreground">{translate("common.loading")}</main>;
  }

  const [invitedBefore, invitedAfter] = translate("invite.invitedToEdit", { event: "\u0001" }).split("\u0001");
  const signInHref = `/sign-in?next=${encodeURIComponent(`/invites/${inviteId}`)}`;

  return (
    <Frame>
      <h1 className="text-2xl font-bold">{translate("invite.editorTitle")}</h1>
      <p className="text-muted-foreground">
        {invitedBefore}<span className="font-semibold text-foreground">{invite.event_name}</span>{invitedAfter}
      </p>
      <p className="text-sm text-muted-foreground [overflow-wrap:anywhere]">{translate("invite.email", { email: invite.email })}</p>
      {message ? <p role="status" className="text-sm font-semibold">{errorText(translate, message)}</p> : null}
      {invite.already_editor && invite.status === "accepted" && !message ? (
        <p role="status" className="text-sm font-semibold">{translate("invite.alreadyEditor")}</p>
      ) : null}

      {!invite.signed_in ? (
        <div className="flex flex-wrap items-center gap-3">
          <Link className={buttonVariants()} href={signInHref}> {translate("invite.signInToAccept")} </Link>
          <span className="text-sm text-muted-foreground">{translate("common.or")}</span>
          <Link
            className={buttonVariants({ variant: "ghost" })}
            href={`/sign-up?next=${encodeURIComponent(`/invites/${inviteId}`)}`}
          > {translate("common.createAccount")} </Link>
        </div>
      ) : null}

      {invite.signed_in && invite.is_owner ? (
        <p className="text-sm text-muted-foreground">{translate("invite.ownEvent")}</p>
      ) : null}

      {invite.signed_in && !invite.is_owner && !invite.email_match ? (
        <p className="text-sm text-muted-foreground [overflow-wrap:anywhere]">
          {translate("invite.signInAs", { email: invite.email })}
        </p>
      ) : null}

      {invite.signed_in && invite.status === "revoked" ? (
        <p className="text-sm text-muted-foreground">{translate("invite.revoked")}</p>
      ) : null}

      {invite.already_editor ? (
        <Link className={buttonVariants({ className: "self-start" })} href={`/events/${invite.event_id}/home`}> {translate("invite.openEvent")} </Link>
      ) : null}

      {invite.can_accept ? (
        <Button
          type="button"
          size="lg"
          disabled={busy}
          className="self-start"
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
          {busy ? translate("invite.accepting") : translate("invite.accept")}
        </Button>
      ) : null}
    </Frame>
  );
}

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col justify-center gap-4 px-5 py-10">
      <p className="font-display text-3xl font-extrabold tracking-tight">Loopd</p>
      <div className="glass flex flex-col gap-4 rounded-2xl p-6">
        {children}
        <LanguageSwitcher />
      </div>
    </main>
  );
}
