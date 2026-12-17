"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { buttonVariants } from "@loopd/ui/components/button";
import { LanguageSwitcher, LocaleProvider, useLocale } from "../lib/locale";
import { PageLoading } from "./page-loading";
import { publicApi, readGuestSession, type PublicEvent } from "../lib/guest";

export function GuestWelcome({ eventId }: { eventId: string }) {
  const [event, setEvent] = useState<PublicEvent | null>(null);
  const [message, setMessage] = useState("");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    void publicApi<PublicEvent>(`/events/guest/${eventId}`)
      .then((found) => {
        setEvent(found);
        setMessage("");
        setReady(true);
      })
      .catch(() => {
        setMessage("missing");
        setReady(true);
      });
  }, [eventId]);  return (
    <LocaleProvider mode="guest" eventId={eventId} initialLocale={event?.locale ?? "en"}>
      {ready ? (
        <GuestWelcomeBody eventId={eventId} event={event} message={message} />
      ) : (
        <PageLoading className="mx-auto flex min-h-screen max-w-lg items-center px-5 py-10 text-muted-foreground" />
      )}
    </LocaleProvider>
  );
}

function GuestWelcomeBody({
  eventId,
  event,
  message,
}: {
  eventId: string;
  event: PublicEvent | null;
  message: string;
}) {
  const { translate } = useLocale();
  const signedIn = typeof window !== "undefined" ? readGuestSession(eventId) : null;
  return (
    <main
      className="mx-auto flex min-h-screen max-w-lg flex-col justify-center px-5 py-10"
      // eslint-disable-next-line no-restricted-syntax -- default for user-chosen event data, not a UI colour
      style={{ background: event?.theme_colour ?? "#3A7BD5" }}
    >
      <div className="glass-strong rounded-3xl bg-background/95 p-6">
        <LanguageSwitcher />
        <p className="mt-6 text-sm font-semibold uppercase tracking-wide text-muted-foreground">{translate("guest.welcome")}</p>
        <h1 className="mt-2 text-3xl font-extrabold">{event?.welcome_title ?? translate("home.fallbackName")}</h1>
        <p className="mt-3 text-base text-muted-foreground">{event?.welcome_description}</p>
        {message ? <p className="mt-4 text-sm text-muted-foreground">{translate("guest.notFound")}</p> : null}
        {event ? (
          <div className="mt-8 flex flex-col gap-3">
            <Link
              href={signedIn ? `/events/${eventId}/add-media` : `/events/${eventId}/signin`}
              className={buttonVariants({ size: "lg" })}
            >
              {signedIn ? translate("guest.addMedia") : event.welcome_submit}
            </Link>
            {event.album_rights !== 3 ? (
              <Link href={`/wall/${eventId}`} className={buttonVariants({ variant: "outline", size: "lg" })}>
                {translate("guest.openWall")}
              </Link>
            ) : null}
            {event.remove_branding ? null : (
              <p className="text-center text-xs text-muted-foreground">{translate("guest.madeWith")}</p>
            )}
          </div>
        ) : null}
      </div>
    </main>
  );
}
