"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { LanguageSwitcher, LocaleProvider, useLocale } from "../lib/locale";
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
  }, [eventId]);

  if (!ready) {
    return <main className="mx-auto flex min-h-screen max-w-lg items-center px-5 py-10">Loading</main>;
  }

  return (
    <LocaleProvider mode="guest" eventId={eventId} initialLocale={event?.locale ?? "en"}>
      <GuestWelcomeBody eventId={eventId} event={event} message={message} />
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
      style={{ background: event?.theme_colour ?? "#3A7BD5" }}
    >
      <div className="rounded-2xl bg-white p-6 text-[#000000e0]">
        <LanguageSwitcher />
        <p className="mt-6 text-sm font-semibold uppercase tracking-wide text-[#666666]">{translate("guest.welcome")}</p>
        <h1 className="mt-2 text-3xl font-extrabold">{event?.welcome_title ?? "Event"}</h1>
        <p className="mt-3 text-base text-[#666666]">{event?.welcome_description}</p>
        {message ? <p className="mt-4 text-sm text-[#666666]">{translate("guest.notFound")}</p> : null}
        {event ? (
          <div className="mt-8 flex flex-col gap-3">
            <Link
              href={signedIn ? `/events/${eventId}/add-media` : `/events/${eventId}/signin`}
              className="inline-flex h-12 items-center justify-center rounded-md bg-[#3D38F5] px-4 font-semibold text-white"
            >
              {signedIn ? translate("guest.addMedia") : event.welcome_submit}
            </Link>
            {event.album_rights !== 3 ? (
              <Link
                href={`/wall/${eventId}`}
                className="inline-flex h-12 items-center justify-center rounded-md border border-[#e5e5e5] px-4 font-semibold"
              >
                {translate("guest.openWall")}
              </Link>
            ) : null}
            {event.remove_branding ? null : (
              <p className="text-center text-xs text-[#666666]">{translate("guest.madeWith")}</p>
            )}
          </div>
        ) : null}
      </div>
    </main>
  );
}
