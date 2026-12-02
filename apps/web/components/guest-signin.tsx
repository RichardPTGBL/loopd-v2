"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { publicApi, readGuestSession, writeGuestSession, type PublicEvent } from "../lib/guest";

export function GuestSignIn({ eventId }: { eventId: string }) {
  const router = useRouter();
  const [event, setEvent] = useState<PublicEvent | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const [message, setMessage] = useState("Loading the event");

  useEffect(() => {
    if (readGuestSession(eventId)) {
      router.replace(`/events/${eventId}/add-media`);
      return;
    }
    void publicApi<PublicEvent>(`/events/guest/${eventId}`)
      .then((found) => {
        setEvent(found);
        setMessage("");
      })
      .catch(() => setMessage("This event was not found."));
  }, [eventId, router]);

  return (
    <main className="mx-auto min-h-screen max-w-lg px-5 py-10">
      <h1 className="text-3xl font-extrabold">{event?.welcome_title ?? "Sign in"}</h1>
      <p className="mt-2 text-[#666666]">Share your name so the organiser knows who uploaded.</p>
      {message ? <p className="mt-4 text-sm text-[#666666]">{message}</p> : null}
      {event ? (
        <form
          className="mt-8"
          onSubmit={(submit) => {
            submit.preventDefault();
            void publicApi<{ id: string; event_id: string; name: string; email: string }>("/guest/signin", {
              method: "POST",
              body: JSON.stringify({
                event_id: eventId,
                name,
                email,
                marketing_opt_in: marketing,
                consent: event.guest_require_consent ? consent : true,
              }),
            })
              .then((session) => {
                writeGuestSession(session);
                router.push(`/events/${eventId}/add-media`);
              })
              .catch((error: unknown) => {
                setMessage(error instanceof Error ? error.message : "Could not sign in");
              });
          }}
        >
          <label className="mt-4 block text-sm font-semibold">
            Name
            <input required value={name} onChange={(input) => setName(input.target.value)} className="mt-1 h-11 w-full rounded-md border border-[#e5e5e5] px-3" />
          </label>
          <label className="mt-4 block text-sm font-semibold">
            Email
            <input type="email" required value={email} onChange={(input) => setEmail(input.target.value)} className="mt-1 h-11 w-full rounded-md border border-[#e5e5e5] px-3" />
          </label>
          {event.guest_require_consent ? (
            <label className="mt-4 flex items-start gap-2 text-sm">
              <input type="checkbox" checked={consent} onChange={(input) => setConsent(input.target.checked)} className="mt-1" />
              <span>
                {event.guest_consent_message}
                {event.guest_terms_link ? (
                  <>
                    {" "}
                    <a href={event.guest_terms_link} className="font-semibold text-[#fd0890]">
                      Terms
                    </a>
                  </>
                ) : null}
              </span>
            </label>
          ) : null}
          <label className="mt-4 flex items-center gap-2 text-sm">
            <input type="checkbox" checked={marketing} onChange={(input) => setMarketing(input.target.checked)} />
            Keep me updated about this event
          </label>
          <button type="submit" className="mt-6 h-12 w-full rounded-md bg-[#3D38F5] font-semibold text-white">
            {event.welcome_submit}
          </button>
        </form>
      ) : null}
    </main>
  );
}
