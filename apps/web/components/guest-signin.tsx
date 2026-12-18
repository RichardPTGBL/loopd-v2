"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@loopd/ui/components/button";
import { CheckField, Field } from "@loopd/ui/components/field";
import { Input } from "@loopd/ui/components/input";
import { NativeSelect } from "@loopd/ui/components/native-select";
import { LanguageSwitcher, LocaleProvider, useLocale } from "../lib/locale";
import { errorText } from "../lib/error-text";
import { PageLoading } from "./page-loading";
import { publicApi, readGuestSession, writeGuestSession, type PublicEvent } from "../lib/guest";

const OTHER = "__other__";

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
  }, [eventId, router]);  return (
    <LocaleProvider mode="guest" eventId={eventId} initialLocale={event?.locale ?? "en"}>
      {ready ? (
        <GuestSignInBody eventId={eventId} event={event} missing={missing} />
      ) : (
        <PageLoading className="mx-auto min-h-screen max-w-lg px-5 py-10 text-muted-foreground" />
      )}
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
  const [otherChosen, setOtherChosen] = useState<Record<string, boolean>>({});
  const [message, setMessage] = useState(missing ? translate("guest.notFound") : "");
  const fields = [...(event?.custom_datafields ?? [])].sort((a, b) => a.position - b.position);

  return (
    <main className="mx-auto min-h-screen max-w-lg px-5 py-10">
      <LanguageSwitcher />
      <div className="glass mt-4 rounded-2xl p-6">
        <h1 className="text-3xl font-extrabold">{event?.welcome_title ?? translate("guest.signInTitle")}</h1>
        <p className="mt-2 text-muted-foreground">{translate("guest.signinHint")}</p>
        {message ? <p role="status" className="mt-4 text-sm text-muted-foreground">{errorText(translate, message)}</p> : null}
        {event ? (
          <form
            className="mt-6 flex flex-col gap-4"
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
                  setMessage(error instanceof Error ? error.message : "request_failed");
                });
            }}
          >
            <Field label={translate("guest.name")}>
              <Input required value={name} onChange={(input) => setName(input.target.value)} />
            </Field>
            <Field label={translate("guest.email")}>
              <Input type="email" required value={email} onChange={(input) => setEmail(input.target.value)} />
            </Field>
            {fields.map((field) => (
              <div key={field.id} className="flex flex-col gap-2">
              <Field label={field.title} hint={field.prompt}>
                {field.type === "list" ? (
                  <NativeSelect
                    required={field.required}
                    value={otherChosen[field.id] ? OTHER : answers[field.id] ?? ""}
                    onChange={(input) => {
                      const choseOther = input.target.value === OTHER;
                      setOtherChosen({ ...otherChosen, [field.id]: choseOther });
                      setAnswers({ ...answers, [field.id]: choseOther ? "" : input.target.value });
                    }}
                  >
                    <option value="">{translate("guest.choose")}</option>
                    {(field.list_options ?? []).map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                    {field.allow_other ? <option value={OTHER}>{translate("guest.other")}</option> : null}
                  </NativeSelect>
                ) : (
                  <Input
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
                  />
                )}
              </Field>
                {field.type === "list" && otherChosen[field.id] ? (
                  <Input
                    required={field.required}
                    aria-label={translate("guest.otherFor", { title: field.title })}
                    placeholder={translate("guest.other")}
                    value={answers[field.id] ?? ""}
                    onChange={(input) => setAnswers({ ...answers, [field.id]: input.target.value })}
                  />
                ) : null}
              </div>
            ))}
            {event.guest_require_consent ? (
              <CheckField className="items-start text-sm" labelClassName="font-normal" checkboxClassName="mt-0.5" label={
                <>
                  {event.guest_consent_message}
                  {event.guest_terms_link ? (
                    <>
                      {" "}
                      <a href={event.guest_terms_link} className="font-semibold text-primary underline underline-offset-4">
                        {translate("guest.terms")}
                      </a>
                    </>
                  ) : null}
                </>
              } checked={consent} onChange={setConsent} />
            ) : null}
            <CheckField className="items-start text-sm" labelClassName="font-normal" checkboxClassName="mt-0.5" label={translate("guest.marketing")} checked={marketing} onChange={setMarketing} />
            <Button type="submit" size="lg" className="mt-2 w-full">
              {event.welcome_submit}
            </Button>
          </form>
        ) : null}
      </div>
    </main>
  );
}
