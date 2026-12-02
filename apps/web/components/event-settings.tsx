"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, type EventItem } from "../lib/api";
import { sessionMessage, Shell, Status } from "./shell";

const tabs = [
  ["general", "General"],
  ["appearance", "Appearance"],
  ["photo-wall", "Photo Wall"],
  ["moderation", "Moderation"],
  ["collaborators", "Collaborators"],
] as const;

type Tab = (typeof tabs)[number][0];

type EventSettings = EventItem & {
  event_type: string;
  locale: string;
  theme_colour: string;
  theme_shade: boolean;
  image_seconds: number;
  video_seconds: number;
  side_images: boolean;
  qr_code: boolean;
  video_sound: boolean;
  captions: boolean;
  approval_needed: boolean;
  photos_allowed: boolean;
  videos_allowed: boolean;
  text_posts_allowed: boolean;
  album_rights: number;
  guest_download: boolean;
  public_upload: boolean;
  wall_opacity: number;
  wall_blur: number;
  remove_branding: boolean;
  event_logo: string | null;
  album_background: string | null;
  wall_background: string | null;
  welcome_background: string | null;
  welcome_title: string | null;
  welcome_description: string;
  welcome_submit: string;
  guest_consent_message: string;
  guest_terms_link: string | null;
  guest_require_consent: boolean;
  custom_datafields: GuestFieldDraft[];
};

type GuestFieldDraft = {
  id: string;
  position: number;
  title: string;
  type: "text" | "number" | "email" | "phone" | "list";
  prompt?: string;
  required?: boolean;
  min_length?: number;
  max_length?: number;
  pattern?: string;
  min?: number;
  max?: number;
  step?: number;
  list_options?: string[];
  allow_other?: boolean;
};

const languages = [
  ["en", "English"],
  ["fr", "French"],
  ["es", "Spanish"],
  ["de", "German"],
  ["ru", "Russian"],
  ["vi", "Vietnamese"],
  ["it", "Italian"],
  ["hi", "Hindi"],
  ["ar", "Arabic"],
  ["pl", "Polish"],
  ["tr", "Turkish"],
] as const;

export function EventSettings({ eventId, tab }: { eventId: string; tab: string }) {
  const active: Tab = tabs.some(([id]) => id === tab) ? (tab as Tab) : "general";
  const [event, setEvent] = useState<EventSettings | null>(null);
  const [message, setMessage] = useState("Loading settings");

  useEffect(() => {
    void api<EventSettings>(`/events/${eventId}`)
      .then((found) => {
        setEvent(found);
        setMessage("");
      })
      .catch((error: unknown) => setMessage(sessionMessage(error)));
  }, [eventId]);

  return (
    <Shell eventId={eventId}>
      <main className="px-5 py-8 md:pl-[45px]">
        <h1 className="text-[28px] font-extrabold">Settings</h1>
        <nav className="mt-6 flex flex-wrap gap-2">
          {tabs.map(([id, label]) => (
            <Link
              key={id}
              href={`/events/${eventId}/settings?tab=${id}`}
              className={`rounded-md px-3 py-2 text-sm font-semibold ${active === id ? "bg-[#fff0f6] text-[#fd0890]" : "border border-[#e5e5e5]"}`}
            >
              {label}
            </Link>
          ))}
        </nav>
        {message ? <div className="mt-6"><Status message={message} /></div> : null}
        {event && active === "general" ? (
          <>
            <GeneralForm event={event} onMessage={setMessage} />
            <WelcomeForm event={event} onMessage={setMessage} />
          </>
        ) : null}
        {event && active === "appearance" ? <AppearanceForm event={event} onMessage={setMessage} /> : null}
        {event && active === "photo-wall" ? <WallForm event={event} onMessage={setMessage} /> : null}
        {event && active === "moderation" ? <ModerationForm event={event} onMessage={setMessage} /> : null}
        {event && active === "collaborators" ? <Collaborators eventId={eventId} onMessage={setMessage} /> : null}
      </main>
    </Shell>
  );
}

function GeneralForm({ event, onMessage }: { event: EventSettings; onMessage: (value: string) => void }) {
  const [name, setName] = useState(event.event_name);
  const [date, setDate] = useState(event.event_date ?? "");
  const [type, setType] = useState(event.event_type);
  const [locale, setLocale] = useState(event.locale);
  return (
    <form className="mt-8 max-w-lg" onSubmit={(submit) => void save(submit, event.event_id, { event_name: name, event_date: date || null, event_type: type, locale }, onMessage)}>
      <Field label="Name">
        <input required value={name} onChange={(input) => setName(input.target.value)} className={controlClass} />
      </Field>
      <Field label="Date">
        <input type="date" value={date} onChange={(input) => setDate(input.target.value)} className={controlClass} />
      </Field>
      <Field label="Type">
        <select value={type} onChange={(input) => setType(input.target.value)} className={controlClass}>
          {["Wedding", "Party", "Conference", "Birthday", "Other"].map((item) => (
            <option key={item}>{item}</option>
          ))}
        </select>
      </Field>
      <Field label="Language">
        <select value={locale} onChange={(input) => setLocale(input.target.value)} className={controlClass}>
          {languages.map(([code, label]) => (
            <option key={code} value={code}>{label}</option>
          ))}
        </select>
      </Field>
      <Save />
    </form>
  );
}

function WelcomeForm({ event, onMessage }: { event: EventSettings; onMessage: (value: string) => void }) {
  const [title, setTitle] = useState(event.welcome_title ?? "");
  const [description, setDescription] = useState(event.welcome_description);
  const [submitLabel, setSubmitLabel] = useState(event.welcome_submit);
  const [consent, setConsent] = useState(event.guest_consent_message);
  const [terms, setTerms] = useState(event.guest_terms_link ?? "");
  const [requireConsent, setRequireConsent] = useState(event.guest_require_consent);
  return (
    <form
      className="mt-10 max-w-lg border-t border-[#e5e5e5] pt-8"
      onSubmit={(submit) => {
        submit.preventDefault();
        void api(`/events/${event.event_id}/welcome-screen`, {
          method: "PUT",
          body: JSON.stringify({
            welcome_title: title || null,
            welcome_description: description,
            welcome_submit: submitLabel,
            guest_consent_message: consent,
            guest_terms_link: terms || null,
            guest_require_consent: requireConsent,
          }),
        })
          .then(() => onMessage("Welcome screen saved"))
          .catch((error: unknown) => onMessage(sessionMessage(error)));
      }}
    >
      <h2 className="text-base font-bold">Welcome screen</h2>
      <p className="mt-1 text-sm text-[#666666]">Copy guests see before sign-in.</p>
      <Field label="Title">
        <input value={title} onChange={(input) => setTitle(input.target.value)} className={controlClass} />
      </Field>
      <Field label="Description">
        <textarea
          rows={3}
          value={description}
          onChange={(input) => setDescription(input.target.value)}
          className="w-full rounded-md border border-[#e5e5e5] px-3 py-2"
        />
      </Field>
      <Field label="Submit label">
        <input required value={submitLabel} onChange={(input) => setSubmitLabel(input.target.value)} className={controlClass} />
      </Field>
      <Check label="Require consent" checked={requireConsent} onChange={setRequireConsent} />
      <Field label="Consent message">
        <textarea
          rows={3}
          value={consent}
          onChange={(input) => setConsent(input.target.value)}
          className="w-full rounded-md border border-[#e5e5e5] px-3 py-2"
        />
      </Field>
      <Field label="Terms link">
        <input type="url" value={terms} onChange={(input) => setTerms(input.target.value)} className={controlClass} />
      </Field>
      <Save label="Save welcome" />
    </form>
  );
}

function AppearanceForm({ event, onMessage }: { event: EventSettings; onMessage: (value: string) => void }) {
  const [colour, setColour] = useState(event.theme_colour);
  const [shade, setShade] = useState(event.theme_shade);
  const [paths, setPaths] = useState({
    event_logo: event.event_logo,
    album_background: event.album_background,
    wall_background: event.wall_background,
    welcome_background: event.welcome_background,
  });
  const plus = event.event_level === "plus" || event.event_level === "pro";
  const pro = event.event_level === "pro";
  return (
    <form className="mt-8 max-w-lg" onSubmit={(submit) => void save(submit, event.event_id, { theme_colour: colour, theme_shade: shade }, onMessage)}>
      <Field label="Colour">
        <input type="color" value={colour} onChange={(input) => setColour(input.target.value)} className="h-11 w-16" />
      </Field>
      <Check label="Darker shade" checked={shade} onChange={setShade} />
      <Locked plan="Pro" open={pro} href={`/events/${event.event_id}/upgrade`}>
        Remove Loopd branding
      </Locked>
      <AssetUpload
        label="Logo"
        plan="Pro"
        open={pro}
        href={`/events/${event.event_id}/upgrade`}
        kind="logo"
        eventId={event.event_id}
        path={paths.event_logo}
        onUploaded={(path) => {
          setPaths((current) => ({ ...current, event_logo: path }));
          onMessage("Logo uploaded");
        }}
        onError={onMessage}
      />
      <AssetUpload
        label="Album background"
        plan="Plus"
        open={plus}
        href={`/events/${event.event_id}/upgrade`}
        kind="album_background"
        eventId={event.event_id}
        path={paths.album_background}
        onUploaded={(path) => {
          setPaths((current) => ({ ...current, album_background: path }));
          onMessage("Album background uploaded");
        }}
        onError={onMessage}
      />
      <AssetUpload
        label="Wall background"
        plan="Plus"
        open={plus}
        href={`/events/${event.event_id}/upgrade`}
        kind="wall_background"
        eventId={event.event_id}
        path={paths.wall_background}
        onUploaded={(path) => {
          setPaths((current) => ({ ...current, wall_background: path }));
          onMessage("Wall background uploaded");
        }}
        onError={onMessage}
      />
      <AssetUpload
        label="Welcome background"
        plan="Plus"
        open={plus}
        href={`/events/${event.event_id}/upgrade`}
        kind="welcome_background"
        eventId={event.event_id}
        path={paths.welcome_background}
        onUploaded={(path) => {
          setPaths((current) => ({ ...current, welcome_background: path }));
          onMessage("Welcome background uploaded");
        }}
        onError={onMessage}
      />
      <Save />
    </form>
  );
}

function AssetUpload({
  label,
  plan,
  open,
  href,
  kind,
  eventId,
  path,
  onUploaded,
  onError,
}: {
  label: string;
  plan: string;
  open: boolean;
  href: string;
  kind: "logo" | "album_background" | "wall_background" | "welcome_background";
  eventId: string;
  path: string | null;
  onUploaded: (path: string) => void;
  onError: (message: string) => void;
}) {
  return (
    <div className="mt-4">
      <Field label={label}>
        {path ? (
          <img src={`/api${path}`} alt={label} className="mb-2 h-24 w-auto rounded-md border border-[#e5e5e5] object-cover" />
        ) : (
          <p className="mb-2 text-sm font-normal text-[#666666]">No image yet</p>
        )}
        <input
          type="file"
          accept="image/*"
          disabled={!open}
          onChange={(input) => {
            const file = input.target.files?.[0];
            if (!file) {
              return;
            }
            const body = new FormData();
            body.set("kind", kind);
            body.set("file", file);
            void api<{ content_path: string }>(`/events/${eventId}/assets`, { method: "POST", body })
              .then((saved) => onUploaded(saved.content_path))
              .catch((error: unknown) => {
                const required = typeof error === "object" && error && "plan" in error ? String(error.plan) : "";
                onError(required ? `Requires the ${required} plan.` : sessionMessage(error));
              });
          }}
          className="block w-full text-sm font-normal"
        />
      </Field>
      {open ? null : (
        <Link href={href} className="mt-1 inline-block text-sm font-semibold text-[#fd0890]">
          Requires {plan}
        </Link>
      )}
    </div>
  );
}

function WallForm({ event, onMessage }: { event: EventSettings; onMessage: (value: string) => void }) {
  const [imageSeconds, setImageSeconds] = useState(event.image_seconds);
  const [videoSeconds, setVideoSeconds] = useState(event.video_seconds);
  const [sound, setSound] = useState(event.video_sound);
  const [captions, setCaptions] = useState(event.captions);
  const [sideImages, setSideImages] = useState(event.side_images);
  const [qr, setQr] = useState(event.qr_code);
  const [opacity, setOpacity] = useState(event.wall_opacity);
  const [blur, setBlur] = useState(event.wall_blur);
  return (
    <form
      className="mt-8 max-w-lg"
      onSubmit={(submit) => void save(submit, event.event_id, {
        image_seconds: imageSeconds,
        video_seconds: videoSeconds,
        video_sound: sound,
        captions,
        side_images: sideImages,
        qr_code: qr,
        wall_opacity: opacity,
        wall_blur: blur,
      }, onMessage)}
    >
      <Field label="Image time, 3 to 15 seconds">
        <input type="number" min={3} max={15} value={imageSeconds} onChange={(input) => setImageSeconds(Number(input.target.value))} className={controlClass} />
      </Field>
      <Field label="Video time, 3 to 15 seconds">
        <input type="number" min={3} max={15} value={videoSeconds} onChange={(input) => setVideoSeconds(Number(input.target.value))} className={controlClass} />
      </Field>
      <Field label="Opacity">
        <input type="number" min={0} max={100} value={opacity} onChange={(input) => setOpacity(Number(input.target.value))} className={controlClass} />
      </Field>
      <Field label="Blur">
        <input type="number" min={0} max={100} value={blur} onChange={(input) => setBlur(Number(input.target.value))} className={controlClass} />
      </Field>
      <Check label="Video sound" checked={sound} onChange={setSound} />
      <Check label="Captions" checked={captions} onChange={setCaptions} />
      <Check label="Side images" checked={sideImages} onChange={setSideImages} />
      <Check label="QR code" checked={qr} onChange={setQr} />
      <Save />
    </form>
  );
}

function ModerationForm({ event, onMessage }: { event: EventSettings; onMessage: (value: string) => void }) {
  const plus = event.event_level === "plus" || event.event_level === "pro";
  const pro = event.event_level === "pro";
  const [photos, setPhotos] = useState(event.photos_allowed);
  const [videos, setVideos] = useState(event.videos_allowed);
  const [textPosts, setTextPosts] = useState(event.text_posts_allowed);
  const [rights, setRights] = useState(String(event.album_rights));
  const [download, setDownload] = useState(event.guest_download);
  const [approval, setApproval] = useState(event.approval_needed);
  const [publicUpload, setPublicUpload] = useState(event.public_upload);
  const [fields, setFields] = useState<GuestFieldDraft[]>(event.custom_datafields ?? []);
  return (
    <form
      className="mt-8 max-w-lg"
      onSubmit={(submit) => void save(submit, event.event_id, {
        ...(plus
          ? {
              photos_allowed: photos,
              videos_allowed: videos,
              text_posts_allowed: textPosts,
              custom_datafields: fields.map((field, index) => ({
                ...field,
                position: index,
                title: field.title.trim(),
                list_options:
                  field.type === "list"
                    ? (field.list_options ?? []).map((option) => option.trim()).filter(Boolean)
                    : undefined,
              })),
            }
          : {}),
        ...(pro ? { album_rights: Number(rights), guest_download: download, approval_needed: approval } : {}),
        public_upload: publicUpload,
      }, onMessage)}
    >
      <Locked plan="Plus" open={plus} href={`/events/${event.event_id}/upgrade`}>
        <Check label="Photos" checked={photos} onChange={setPhotos} disabled={!plus} />
        <Check label="Videos" checked={videos} onChange={setVideos} disabled={!plus} />
        <Check label="Text posts" checked={textPosts} onChange={setTextPosts} disabled={!plus} />
      </Locked>
      <Locked plan="Pro" open={pro} href={`/events/${event.event_id}/upgrade`}>
        <Check label="Approve guest uploads" checked={approval} onChange={setApproval} disabled={!pro} />
        <Field label="Album permissions">
          <select value={rights} disabled={!pro} onChange={(input) => setRights(input.target.value)} className={controlClass}>
            <option value="1">View and upload</option>
            <option value="2">View only</option>
            <option value="3">Upload only</option>
          </select>
        </Field>
        <Check label="Guest download" checked={download} onChange={setDownload} disabled={!pro} />
      </Locked>
      <Check label="Public upload link" checked={publicUpload} onChange={setPublicUpload} />
      <GuestFieldsEditor fields={fields} onChange={setFields} plus={plus} eventId={event.event_id} />
      <Save />
    </form>
  );
}

function GuestFieldsEditor({
  fields,
  onChange,
  plus,
  eventId,
}: {
  fields: GuestFieldDraft[];
  onChange: (fields: GuestFieldDraft[]) => void;
  plus: boolean;
  eventId: string;
}) {
  return (
    <Locked plan="Plus" open={plus} href={`/events/${eventId}/upgrade`}>
      <h2 className="mt-8 text-base font-bold">Guest form</h2>
      <p className="mt-1 text-sm text-[#666666]">Custom fields shown on guest sign-in.</p>
      <ul className="mt-4 flex flex-col gap-4">
        {fields.map((field, index) => (
          <li key={field.id} className="rounded-md border border-[#e5e5e5] p-3">
            <Field label="Title">
              <input
                required
                disabled={!plus}
                value={field.title}
                onChange={(input) =>
                  onChange(fields.map((item, itemIndex) => (itemIndex === index ? { ...item, title: input.target.value } : item)))
                }
                className={controlClass}
              />
            </Field>
            <Field label="Type">
              <select
                disabled={!plus}
                value={field.type}
                onChange={(input) =>
                  onChange(
                    fields.map((item, itemIndex) =>
                      itemIndex === index
                        ? {
                            ...item,
                            type: input.target.value as GuestFieldDraft["type"],
                            list_options: input.target.value === "list" ? item.list_options ?? ["Option 1"] : undefined,
                          }
                        : item,
                    ),
                  )
                }
                className={controlClass}
              >
                <option value="text">Text</option>
                <option value="number">Number</option>
                <option value="email">Email</option>
                <option value="phone">Phone</option>
                <option value="list">List</option>
              </select>
            </Field>
            <Field label="Prompt">
              <input
                disabled={!plus}
                value={field.prompt ?? ""}
                onChange={(input) =>
                  onChange(
                    fields.map((item, itemIndex) =>
                      itemIndex === index ? { ...item, prompt: input.target.value || undefined } : item,
                    ),
                  )
                }
                className={controlClass}
              />
            </Field>
            {field.type === "list" ? (
              <Field label="List options, one per line">
                <textarea
                  disabled={!plus}
                  rows={3}
                  value={(field.list_options ?? []).join("\n")}
                  onChange={(input) =>
                    onChange(
                      fields.map((item, itemIndex) =>
                        itemIndex === index
                          ? { ...item, list_options: input.target.value.split("\n") }
                          : item,
                      ),
                    )
                  }
                  className="w-full rounded-md border border-[#e5e5e5] px-3 py-2"
                />
              </Field>
            ) : null}
            <Check
              label="Required"
              checked={Boolean(field.required)}
              disabled={!plus}
              onChange={(value) =>
                onChange(fields.map((item, itemIndex) => (itemIndex === index ? { ...item, required: value } : item)))
              }
            />
            {field.type === "list" ? (
              <Check
                label="Allow other"
                checked={Boolean(field.allow_other)}
                disabled={!plus}
                onChange={(value) =>
                  onChange(
                    fields.map((item, itemIndex) => (itemIndex === index ? { ...item, allow_other: value } : item)),
                  )
                }
              />
            ) : null}
            <button
              type="button"
              disabled={!plus}
              className="mt-3 text-sm font-semibold text-red-500 disabled:opacity-40"
              onClick={() => onChange(fields.filter((_, itemIndex) => itemIndex !== index))}
            >
              Remove field
            </button>
          </li>
        ))}
      </ul>
      <button
        type="button"
        disabled={!plus || fields.length >= 30}
        className="mt-4 text-sm font-semibold text-[#3D38F5] disabled:opacity-40"
        onClick={() =>
          onChange([
            ...fields,
            {
              id: crypto.randomUUID(),
              position: fields.length,
              title: "New field",
              type: "text",
              required: false,
            },
          ])
        }
      >
        Add field
      </button>
    </Locked>
  );
}

type InviteRow = {
  id: string;
  email: string;
  phone: string;
  status: string;
  email_delivery: string;
  sms_delivery: string;
};

function Collaborators({ eventId, onMessage }: { eventId: string; onMessage: (value: string) => void }) {
  const [editors, setEditors] = useState<Array<{ account_id: string; account_name: string; role: string }>>([]);
  const [invites, setInvites] = useState<InviteRow[]>([]);
  const [audit, setAudit] = useState<Array<{ id: string; action: string; subject: string; after_status: string | null }>>([]);
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [pending, setPending] = useState<string | null>(null);

  async function load() {
    const [people, sent, trail] = await Promise.all([
      api<{ items: Array<{ account_id: string; account_name: string; role: string }> }>(`/events/${eventId}/editors`),
      api<{ items: InviteRow[] }>(`/events/${eventId}/invites`),
      api<{ items: Array<{ id: string; action: string; subject: string; after_status: string | null }> }>(`/events/${eventId}/audit`),
    ]);
    setEditors(people.items);
    setInvites(sent.items);
    setAudit(trail.items);
  }

  useEffect(() => {
    void load().catch((error: unknown) => onMessage(sessionMessage(error)));
  }, [eventId]);

  return (
    <div className="mt-8 max-w-lg">
      <ul className="flex flex-col gap-2">
        {editors.map((person) => (
          <li key={person.account_id} className="flex items-center justify-between rounded-md border border-[#e5e5e5] px-3 py-2">
            <span>{person.account_name} · {person.role}</span>
            {person.role === "editor" ? (
              <button type="button" className="text-sm font-semibold text-red-500" onClick={() => setPending(person.account_id)}>
                Remove
              </button>
            ) : null}
          </li>
        ))}
      </ul>
      <form
        className="mt-6"
        onSubmit={(submit) => {
          submit.preventDefault();
          void api<{ delivery: string; email_delivery: string; sms_delivery: string }>(`/events/${eventId}/invites`, {
            method: "POST",
            body: JSON.stringify({ email, phone }),
          })
            .then((result) => {
              setEmail("");
              setPhone("");
              onMessage(inviteDeliveryMessage(result.email_delivery, result.sms_delivery));
              return load();
            })
            .catch((error: unknown) => onMessage(sessionMessage(error)));
        }}
      >
        <Field label="Email">
          <input type="email" required value={email} onChange={(input) => setEmail(input.target.value)} className={controlClass} />
        </Field>
        <Field label="Phone">
          <input required value={phone} onChange={(input) => setPhone(input.target.value)} className={controlClass} />
        </Field>
        <Save label="Invite editor" />
      </form>
      {invites.length > 0 ? (
        <ul className="mt-6 flex flex-col gap-3 text-sm text-[#666666]">
          {invites.map((invite) => (
            <li key={invite.id} className="rounded-md border border-[#e5e5e5] px-3 py-2">
              <div>
                {invite.email} · {invite.phone} · {invite.status}
              </div>
              <div className="mt-1">
                Email {invite.email_delivery} · SMS {invite.sms_delivery}
              </div>
              {invite.status === "pending" ? (
                <div className="mt-2 flex gap-3">
                  <button
                    type="button"
                    className="font-semibold text-[#3D38F5]"
                    onClick={() => {
                      void api<{ email_delivery: string; sms_delivery: string }>(
                        `/events/${eventId}/invites/${invite.id}/send`,
                        { method: "POST" },
                      )
                        .then((result) => {
                          onMessage(inviteDeliveryMessage(result.email_delivery, result.sms_delivery));
                          return load();
                        })
                        .catch((error: unknown) => onMessage(sessionMessage(error)));
                    }}
                  >
                    Send again
                  </button>
                  <button
                    type="button"
                    className="font-semibold text-red-500"
                    onClick={() => {
                      void api(`/events/${eventId}/invites/${invite.id}`, { method: "DELETE" })
                        .then(() => {
                          onMessage("Invite revoked");
                          return load();
                        })
                        .catch((error: unknown) => onMessage(sessionMessage(error)));
                    }}
                  >
                    Revoke
                  </button>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      {audit.length > 0 ? (
        <ul className="mt-6 text-sm">
          {audit.map((row) => (
            <li key={row.id}>{row.action} · {row.subject} · {row.after_status}</li>
          ))}
        </ul>
      ) : null}
      {pending ? (
        <div className="fixed inset-0 z-10 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-lg bg-white p-6">
            <h2 className="text-lg font-bold">Remove editor</h2>
            <div className="mt-6 flex justify-end gap-3">
              <button type="button" onClick={() => setPending(null)} className="text-sm font-semibold">Cancel</button>
              <button
                type="button"
                className="rounded-md bg-red-500 px-4 py-2 text-sm font-semibold text-white"
                onClick={() => {
                  void api(`/events/${eventId}/editors/${pending}`, { method: "DELETE" })
                    .then(() => {
                      setPending(null);
                      onMessage("Editor removed");
                      return load();
                    })
                    .catch((error: unknown) => onMessage(sessionMessage(error)));
                }}
              >
                Remove
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function inviteDeliveryMessage(email: string, sms: string): string {
  if (email === "sent" && sms === "sent") {
    return "Invite sent by email and SMS.";
  }
  if (email === "not_configured" && sms === "not_configured") {
    return "Invite saved. Email and SMS are not configured.";
  }
  return `Invite saved. Email ${email}. SMS ${sms}.`;
}

async function save(submit: React.FormEvent<HTMLFormElement>, eventId: string, body: Record<string, unknown>, onMessage: (value: string) => void) {
  submit.preventDefault();
  try {
    await api(`/events/${eventId}`, { method: "PUT", body: JSON.stringify(body) });
    onMessage("Saved");
  } catch (error) {
    const plan = typeof error === "object" && error && "plan" in error ? String(error.plan) : "";
    onMessage(plan ? `Requires the ${plan} plan.` : sessionMessage(error));
  }
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="mt-4 block text-sm font-semibold">
      {label}
      <div className="mt-1">{children}</div>
    </label>
  );
}

function Check({
  label,
  checked,
  onChange,
  disabled,
}: {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <label className="mt-3 flex items-center gap-2 text-sm font-semibold">
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(input) => onChange(input.target.checked)} />
      {label}
    </label>
  );
}

function Locked({ plan, open, href, children }: { plan: string; open: boolean; href: string; children: React.ReactNode }) {
  return (
    <div className="mt-4">
      {children}
      {open ? null : (
        <Link href={href} className="mt-1 inline-block text-sm font-semibold text-[#fd0890]">
          Requires {plan}
        </Link>
      )}
    </div>
  );
}

function Save({ label = "Save" }: { label?: string }) {
  return <button type="submit" className="mt-6 rounded-md bg-[#3D38F5] px-4 py-2 text-sm font-semibold text-white">{label}</button>;
}

const controlClass = "h-11 w-full rounded-md border border-[#e5e5e5] px-3";
