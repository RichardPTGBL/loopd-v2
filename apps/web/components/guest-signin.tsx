"use client";

import { cloneElement, useEffect, useId, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@loopd/ui/components/button";
import { Checkbox } from "@loopd/ui/components/checkbox";
import { Input } from "@loopd/ui/components/input";
import { Label } from "@loopd/ui/components/label";
import { NativeSelect } from "@loopd/ui/components/native-select";
import { LanguageSwitcher, LocaleProvider, useLocale } from "../lib/locale";
import { errorText } from "../lib/error-text";
import { PageLoading } from "./page-loading";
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
              <Field key={field.id} label={field.title} hint={field.prompt}>
                {field.type === "list" ? (
                  <NativeSelect
                    required={field.required}
                    value={answers[field.id] ?? ""}
                    onChange={(input) => setAnswers({ ...answers, [field.id]: input.target.value })}
                  >
                    <option value="">{translate("guest.choose")}</option>
                    {(field.list_options ?? []).map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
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
                {field.type === "list" && field.allow_other ? (
                  <Input
                    aria-label={translate("guest.otherFor", { title: field.title })}
                    placeholder={translate("guest.other")}
                    value={answers[field.id] && !(field.list_options ?? []).includes(answers[field.id]) ? answers[field.id] : ""}
                    onChange={(input) => setAnswers({ ...answers, [field.id]: input.target.value })}
                  />
                ) : null}
              </Field>
            ))}
            {event.guest_require_consent ? (
              <Check label={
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
            <Check label={translate("guest.marketing")} checked={marketing} onChange={setMarketing} />
            <Button type="submit" size="lg" className="mt-2 w-full">
              {event.welcome_submit}
            </Button>
          </form>
        ) : null}
      </div>
    </main>
  );
}

/** Label, optional hint and a control; the label is wired to the first control by id. */
function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  const id = useId();
  const items = Array.isArray(children) ? children : [children];
  const [control, ...rest] = items as React.ReactElement<{ id?: string }>[];
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      {hint ? <p className="text-sm text-muted-foreground">{hint}</p> : null}
      {control ? cloneElement(control, { id }) : null}
      {rest}
    </div>
  );
}

function Check({ label, checked, onChange }: { label: React.ReactNode; checked: boolean; onChange: (value: boolean) => void }) {
  const id = useId();
  return (
    <div className="flex items-start gap-3 text-sm">
      <Checkbox id={id} checked={checked} onCheckedChange={(value) => onChange(value)} className="mt-0.5" />
      <Label htmlFor={id} className="font-normal">
        {label}
      </Label>
    </div>
  );
}
