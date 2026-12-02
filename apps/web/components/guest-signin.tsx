"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { LanguageSwitcher, LocaleProvider, useLocale } from "../lib/locale";
import { publicApi, readGuestSession, writeGuestSession, type PublicEvent } from "../lib/guest";

export function GuestSignIn({ eventId }: { eventId: string }) {
  const router = useRouter();
  const [event, setEvent] = useState<PublicEvent | null>(null);
  const [ready, setReady] = useState(false);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    if (readGuestSession(eventId)) {
      router.replace(`/events/${eventId}/add-media`);
      return;
    }
    void publicApi<PublicEvent>(`/events/guest/${eventId}`)
      .then((found) => {
        setEvent(found);
        setReady(true);
      })
      .catch(() => {
        setMissing(true);
        setReady(true);
      });
  }, [eventId, router]);

  if (!ready) {
    return <main className="mx-auto min-h-screen max-w-lg px-5 py-10">Loading</main>;
  }

  return (
    <LocaleProvider mode="guest" eventId={eventId} initialLocale={event?.locale ?? "en"}>
      <GuestSignInBody eventId={eventId} event={event} missing={missing} />
    </LocaleProvider>
  );
}

function GuestSignInBody({
  eventId,
  event,
  missing,
}: {
  eventId: string;
  event: PublicEvent | null;
  missing: boolean;
}) {
  const router = useRouter();
  const { translate } = useLocale();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [message, setMessage] = useState(missing ? translate("guest.notFound") : "");
  const fields = [...(event?.custom_datafields ?? [])].sort((a, b) => a.position - b.position);

  return (
    <main className="mx-auto min-h-screen max-w-lg px-5 py-10">
      <LanguageSwitcher />
      <h1 className="mt-6 text-3xl font-extrabold">{event?.welcome_title ?? translate("guest.signInTitle")}</h1>
      <p className="mt-2 text-[#666666]">{translate("guest.signinHint")}</p>
      {message ? <p className="mt-4 text-sm text-[#666666]">{message}</p> : null}
      {event ? (
        <form
          className="mt-8"
          onSubmit={(submit) => {
            submit.preventDefault();
            const custom_data: Record<string, string | number> = {};
            for (const field of fields) {
              const raw = answers[field.id];
              if (raw === undefined || raw === "") {
                continue;
              }
              custom_data[field.id] = field.type === "number" ? Number(raw) : raw;
            }
            void publicApi<{ id: string; event_id: string; name: string; email: string }>("/guest/signin", {
              method: "POST",
              body: JSON.stringify({
                event_id: eventId,
                name,
                email,
                marketing_opt_in: marketing,
                consent: event.guest_require_consent ? consent : true,
                custom_data,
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
            {translate("guest.name")}
            <input required value={name} onChange={(input) => setName(input.target.value)} className="mt-1 h-11 w-full rounded-md border border-[#e5e5e5] px-3" />
          </label>
          <label className="mt-4 block text-sm font-semibold">
            {translate("guest.email")}
            <input type="email" required value={email} onChange={(input) => setEmail(input.target.value)} className="mt-1 h-11 w-full rounded-md border border-[#e5e5e5] px-3" />
          </label>
          {fields.map((field) => (
            <label key={field.id} className="mt-4 block text-sm font-semibold">
              {field.title}
              {field.prompt ? <span className="mt-1 block font-normal text-[#666666]">{field.prompt}</span> : null}
              {field.type === "list" ? (
                <select
                  required={field.required}
                  value={answers[field.id] ?? ""}
                  onChange={(input) => setAnswers({ ...answers, [field.id]: input.target.value })}
                  className="mt-1 h-11 w-full rounded-md border border-[#e5e5e5] px-3"
                >
                  <option value="">Choose</option>
                  {(field.list_options ?? []).map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  required={field.required}
                  type={field.type === "number" ? "number" : field.type === "email" ? "email" : field.type === "phone" ? "tel" : "text"}
                  min={field.min}
                  max={field.max}
                  step={field.step}
                  minLength={field.min_length}
                  maxLength={field.max_length}
                  pattern={field.pattern}
                  value={answers[field.id] ?? ""}
                  onChange={(input) => setAnswers({ ...answers, [field.id]: input.target.value })}
                  className="mt-1 h-11 w-full rounded-md border border-[#e5e5e5] px-3"
                />
              )}
              {field.type === "list" && field.allow_other ? (
                <input
                  placeholder="Other"
                  value={answers[field.id] && !(field.list_options ?? []).includes(answers[field.id]) ? answers[field.id] : ""}
                  onChange={(input) => setAnswers({ ...answers, [field.id]: input.target.value })}
                  className="mt-2 h-11 w-full rounded-md border border-[#e5e5e5] px-3"
                />
              ) : null}
            </label>
          ))}
          {event.guest_require_consent ? (
            <label className="mt-4 flex items-start gap-2 text-sm">
              <input type="checkbox" checked={consent} onChange={(input) => setConsent(input.target.checked)} className="mt-1" />
              <span>
                {event.guest_consent_message}
                {event.guest_terms_link ? (
                  <>
                    {" "}
                    <a href={event.guest_terms_link} className="font-semibold text-[#fd0890]">
                      {translate("guest.terms")}
                    </a>
                  </>
                ) : null}
              </span>
            </label>
          ) : null}
          <label className="mt-4 flex items-center gap-2 text-sm">
            <input type="checkbox" checked={marketing} onChange={(input) => setMarketing(input.target.checked)} />
            {translate("guest.marketing")}
          </label>
          <button type="submit" className="mt-6 h-12 w-full rounded-md bg-[#3D38F5] font-semibold text-white">
            {event.welcome_submit}
          </button>
        </form>
      ) : null}
    </main>
  );
}
