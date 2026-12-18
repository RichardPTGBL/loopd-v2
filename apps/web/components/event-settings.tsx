"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useState } from "react";
import { Button } from "@loopd/ui/components/button";
import { ConfirmDialog } from "@loopd/ui/components/confirm-dialog";
import { CheckField, Field } from "@loopd/ui/components/field";
import { FileInput } from "@loopd/ui/components/file-input";
import { Input } from "@loopd/ui/components/input";
import { Label } from "@loopd/ui/components/label";
import { LockedControl } from "@loopd/ui/components/locked-control";
import { NativeSelect } from "@loopd/ui/components/native-select";
import { Skeleton } from "@loopd/ui/components/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@loopd/ui/components/tabs";
import { Textarea } from "@loopd/ui/components/textarea";
import { api, type EventItem } from "../lib/api";
import { notify } from "../lib/notify";
import { useLocale } from "../lib/locale";
import { statusText } from "../lib/format";
import { sessionMessage, Shell, Status } from "./shell";

const tabs = [
  ["general", "settings.general"],
  ["appearance", "settings.appearance"],
  ["photo-wall", "settings.photoWall"],
  ["moderation", "settings.moderation"],
  ["collaborators", "settings.collaborators"],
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

const languages = ["en", "fr", "es", "de", "ru", "vi", "it", "hi", "ar", "pl", "tr"] as const;
/** Language name written in the UI language (English: "French"). */
/** Language name in the UI language, as the browser knows it (English: "French"). */
function languageName(code: string, locale: string): string {
  return new Intl.DisplayNames([locale], { type: "language" }).of(code) ?? code;
}

export function EventSettings({ eventId, tab }: { eventId: string; tab: string }) {
  return (
    <Shell eventId={eventId}>
      <EventSettingsBody eventId={eventId} tab={tab} />
    </Shell>
  );
}

function EventSettingsBody({ eventId, tab }: { eventId: string; tab: string }) {
  const router = useRouter();
  const { translate } = useLocale();
  const active: Tab = tabs.some(([id]) => id === tab) ? (tab as Tab) : "general";
  const [event, setEvent] = useState<EventSettings | null>(null);
  const [message, setMessage] = useState("");

  /** Results appear as toasts. The signed-out notice stays inline because it carries a recovery button. */
  const say = useCallback(
    (value: string) => {
      if (value === "signed_out") {
        setMessage(value);
      } else {
        notify(translate, value);
      }
    },
    [translate],
  );

  useEffect(() => {
    void api<EventSettings>(`/events/${eventId}`)
      .then((found) => {
        setEvent(found);
        setMessage("");
      })
      .catch((error: unknown) => setMessage(sessionMessage(error)));
  }, [eventId]);

  return (
      <main className="px-5 py-8 ps-6 md:ps-12">
        <h1 className="text-3xl font-extrabold">{translate("nav.settings")}</h1>
        <Tabs
          className="mt-6"
          value={active}
          onValueChange={(value) => router.push(`/events/${eventId}/settings?tab=${value}`)}
        >
          <TabsList className="flex-wrap">
            {tabs.map(([id, labelKey]) => (
              <TabsTrigger key={id} value={id}>
                {translate(labelKey)}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        {message ? <div className="mt-6"><Status message={message} /></div> : null}
        {!event && !message ? <Skeleton className="mt-8 h-64 max-w-lg rounded-2xl" aria-hidden="true" /> : null}
        {event && active !== "collaborators" ? (
          <div className="mt-8 flex flex-col gap-8">
            {active === "general" ? (
              <>
                <GeneralForm event={event} onMessage={say} />
                <WelcomeForm event={event} onMessage={say} />
              </>
            ) : null}
            {active === "appearance" ? <AppearanceForm event={event} onMessage={say} /> : null}
            {active === "photo-wall" ? <WallForm event={event} onMessage={say} /> : null}
            {active === "moderation" ? <ModerationForm event={event} onMessage={say} /> : null}
          </div>
        ) : null}
        {event && active === "collaborators" ? <Collaborators eventId={eventId} onMessage={say} /> : null}
      </main>
  );
}

function GeneralForm({ event, onMessage }: { event: EventSettings; onMessage: (value: string) => void }) {
  const { translate, locale: uiLocale } = useLocale();
  const [name, setName] = useState(event.event_name);
  const [date, setDate] = useState(event.event_date ?? "");
  const [type, setType] = useState(event.event_type);
  const [locale, setLocale] = useState(event.locale);
  return (
    <form className={formClass} onSubmit={(submit) => void save(submit, event.event_id, { event_name: name, event_date: date || null, event_type: type, locale }, onMessage, translate)}>
      <Field label={translate("common.name")}>
        <Input required value={name} onChange={(input) => setName(input.target.value)} />
      </Field>
      <Field label={translate("common.date")}>
        <Input type="date" value={date} onChange={(input) => setDate(input.target.value)} />
      </Field>
      <Field label={translate("settings.type")}>
        <NativeSelect value={type} onChange={(input) => setType(input.target.value)}>
          {(["Wedding", "Party", "Conference", "Birthday", "Other"] as const).map((item) => (
            <option key={item} value={item}>{translate(`eventType.${item}`)}</option>
          ))}
        </NativeSelect>
      </Field>
      <Field label={translate("language.label")}>
        <NativeSelect value={locale} onChange={(input) => setLocale(input.target.value)}>
          {languages.map((code) => (
            <option key={code} value={code}>{languageName(code, uiLocale)}</option>
          ))}
        </NativeSelect>
      </Field>
      <Save />
    </form>
  );
}

function WelcomeForm({ event, onMessage }: { event: EventSettings; onMessage: (value: string) => void }) {
  const { translate } = useLocale();
  const [title, setTitle] = useState(event.welcome_title ?? "");
  const [description, setDescription] = useState(event.welcome_description);
  const [submitLabel, setSubmitLabel] = useState(event.welcome_submit);
  const [consent, setConsent] = useState(event.guest_consent_message);
  const [terms, setTerms] = useState(event.guest_terms_link ?? "");
  const [requireConsent, setRequireConsent] = useState(event.guest_require_consent);
  return (
    <form
      className={formClass}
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
          .then(() => onMessage(translate("settings.welcomeSaved")))
          .catch((error: unknown) => onMessage(sessionMessage(error)));
      }}
    >
      <div>
        <h2 className="text-xl font-bold">{translate("settings.welcomeTitle")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{translate("settings.welcomeHint")}</p>
      </div>
      <Field label={translate("settings.title")}>
        <Input value={title} onChange={(input) => setTitle(input.target.value)} />
      </Field>
      <Field label={translate("settings.description")}>
        <Textarea
          rows={3}
          value={description}
          onChange={(input) => setDescription(input.target.value)}
        />
      </Field>
      <Field label={translate("settings.submitLabel")}>
        <Input required value={submitLabel} onChange={(input) => setSubmitLabel(input.target.value)} />
      </Field>
      <CheckField label={translate("settings.requireConsent")} checked={requireConsent} onChange={setRequireConsent} />
      <Field label={translate("settings.consentMessage")}>
        <Textarea
          rows={3}
          value={consent}
          onChange={(input) => setConsent(input.target.value)}
        />
      </Field>
      <Field label={translate("settings.termsLink")}>
        <Input type="url" value={terms} onChange={(input) => setTerms(input.target.value)} />
      </Field>
      <Save label={translate("settings.saveWelcome")} />
    </form>
  );
}

function AppearanceForm({ event, onMessage }: { event: EventSettings; onMessage: (value: string) => void }) {
  const { translate } = useLocale();
  const [colour, setColour] = useState(event.theme_colour);
  const [shade, setShade] = useState(event.theme_shade);
  const [removeBranding, setRemoveBranding] = useState(event.remove_branding);
  const [paths, setPaths] = useState({
    event_logo: event.event_logo,
    album_background: event.album_background,
    wall_background: event.wall_background,
    welcome_background: event.welcome_background,
  });
  const plus = event.event_level === "plus" || event.event_level === "pro";
  const pro = event.event_level === "pro";
  return (
    <form className={formClass} onSubmit={(submit) => void save(submit, event.event_id, { theme_colour: colour, theme_shade: shade, remove_branding: removeBranding }, onMessage, translate)}>
      <Field label={translate("settings.colour")}>
        <input type="color" value={colour} onChange={(input) => setColour(input.target.value)} className="h-12 w-20 cursor-pointer rounded-lg border border-field-edge bg-input p-1" />
      </Field>
      <CheckField label={translate("settings.darkerShade")} checked={shade} onChange={setShade} />
      <Locked plan="pro" open={pro} href={`/events/${event.event_id}/upgrade`}>
        <CheckField label={translate("settings.removeBranding")} checked={removeBranding} onChange={setRemoveBranding} disabled={!pro} />
      </Locked>
      <AssetUpload
        label={translate("settings.logo")}
        plan="pro"
        open={pro}
        href={`/events/${event.event_id}/upgrade`}
        kind="logo"
        eventId={event.event_id}
        path={paths.event_logo}
        onUploaded={(path) => {
          setPaths((current) => ({ ...current, event_logo: path }));
          onMessage(translate("settings.logoUploaded"));
        }}
        onError={onMessage}
      />
      <AssetUpload
        label={translate("settings.albumBackground")}
        plan="plus"
        open={plus}
        href={`/events/${event.event_id}/upgrade`}
        kind="album_background"
        eventId={event.event_id}
        path={paths.album_background}
        onUploaded={(path) => {
          setPaths((current) => ({ ...current, album_background: path }));
          onMessage(translate("settings.albumBackgroundUploaded"));
        }}
        onError={onMessage}
      />
      <AssetUpload
        label={translate("settings.wallBackground")}
        plan="plus"
        open={plus}
        href={`/events/${event.event_id}/upgrade`}
        kind="wall_background"
        eventId={event.event_id}
        path={paths.wall_background}
        onUploaded={(path) => {
          setPaths((current) => ({ ...current, wall_background: path }));
          onMessage(translate("settings.wallBackgroundUploaded"));
        }}
        onError={onMessage}
      />
      <AssetUpload
        label={translate("settings.welcomeBackground")}
        plan="plus"
        open={plus}
        href={`/events/${event.event_id}/upgrade`}
        kind="welcome_background"
        eventId={event.event_id}
        path={paths.welcome_background}
        onUploaded={(path) => {
          setPaths((current) => ({ ...current, welcome_background: path }));
          onMessage(translate("settings.welcomeBackgroundUploaded"));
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
  plan: "plus" | "pro";
  open: boolean;
  href: string;
  kind: "logo" | "album_background" | "wall_background" | "welcome_background";
  eventId: string;
  path: string | null;
  onUploaded: (path: string) => void;
  onError: (message: string) => void;
}) {
  const id = useId();
  const { translate } = useLocale();
  return (
    <Locked plan={plan} open={open} href={href}>
      <div className="flex flex-col gap-2">
        <Label htmlFor={id}>{label}</Label>
        {path ? (
          // eslint-disable-next-line @next/next/no-img-element -- user media from the API has unknown size, so next/image cannot optimise it
          <img src={`/api${path}`} alt={label} className="h-24 w-auto self-start rounded-lg border border-border object-cover" />
        ) : (
          <p className="text-sm text-muted-foreground">{translate("settings.noImage")}</p>
        )}
        <FileInput
          id={id}
          accept="image/*"
          disabled={!open}
          chooseLabel={translate("file.choose")}
          emptyLabel={translate("file.none")}
          onFile={(file) => {
            const body = new FormData();
            body.set("kind", kind);
            body.set("file", file);
            void api<{ content_path: string }>(`/events/${eventId}/assets`, { method: "POST", body })
              .then((saved) => onUploaded(saved.content_path))
              .catch((error: unknown) => {
                const required = typeof error === "object" && error && "plan" in error ? String(error.plan) : "";
                onError(required ? translate("settings.requiresPlan", { plan: required }) : sessionMessage(error));
              });
          }}
        />
      </div>
    </Locked>
  );
}

function WallForm({ event, onMessage }: { event: EventSettings; onMessage: (value: string) => void }) {
  const { translate } = useLocale();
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
      className={formClass}
      onSubmit={(submit) => void save(submit, event.event_id, {
        image_seconds: imageSeconds,
        video_seconds: videoSeconds,
        video_sound: sound,
        captions,
        side_images: sideImages,
        qr_code: qr,
        wall_opacity: opacity,
        wall_blur: blur,
      }, onMessage, translate)}
    >
      <Field label={translate("settings.imageTime")}>
        <Input type="number" min={3} max={15} value={imageSeconds} onChange={(input) => setImageSeconds(Number(input.target.value))} />
      </Field>
      <Field label={translate("settings.videoTime")}>
        <Input type="number" min={3} max={15} value={videoSeconds} onChange={(input) => setVideoSeconds(Number(input.target.value))} />
      </Field>
      <Field label={translate("settings.opacity")}>
        <Input type="number" min={0} max={100} value={opacity} onChange={(input) => setOpacity(Number(input.target.value))} />
      </Field>
      <Field label={translate("settings.blur")}>
        <Input type="number" min={0} max={100} value={blur} onChange={(input) => setBlur(Number(input.target.value))} />
      </Field>
      <CheckField label={translate("settings.videoSound")} checked={sound} onChange={setSound} />
      <CheckField label={translate("settings.captions")} checked={captions} onChange={setCaptions} />
      <CheckField label={translate("settings.sideImages")} checked={sideImages} onChange={setSideImages} />
      <CheckField label={translate("settings.qrCode")} checked={qr} onChange={setQr} />
      <Save />
    </form>
  );
}

function ModerationForm({ event, onMessage }: { event: EventSettings; onMessage: (value: string) => void }) {
  const { translate } = useLocale();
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
      className={formClass}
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
      }, onMessage, translate)}
    >
      <Locked plan="plus" open={plus} href={`/events/${event.event_id}/upgrade`}>
        <CheckField label={translate("settings.photos")} checked={photos} onChange={setPhotos} disabled={!plus} />
        <CheckField label={translate("settings.videos")} checked={videos} onChange={setVideos} disabled={!plus} />
        <CheckField label={translate("settings.textPosts")} checked={textPosts} onChange={setTextPosts} disabled={!plus} />
      </Locked>
      <Locked plan="pro" open={pro} href={`/events/${event.event_id}/upgrade`}>
        <CheckField label={translate("settings.approveUploads")} checked={approval} onChange={setApproval} disabled={!pro} />
        <Field label={translate("settings.albumPermissions")}>
          <NativeSelect value={rights} disabled={!pro} onChange={(input) => setRights(input.target.value)}>
            <option value="1">{translate("settings.viewUpload")}</option>
            <option value="2">{translate("settings.viewOnly")}</option>
            <option value="3">{translate("settings.uploadOnly")}</option>
          </NativeSelect>
        </Field>
        <CheckField label={translate("settings.guestDownload")} checked={download} onChange={setDownload} disabled={!pro} />
      </Locked>
      <CheckField label={translate("settings.publicUpload")} checked={publicUpload} onChange={setPublicUpload} />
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
  const { translate } = useLocale();
  return (
    <Locked plan="plus" open={plus} href={`/events/${eventId}/upgrade`}>
      <div>
        <h2 className="text-xl font-bold">{translate("settings.guestForm")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{translate("settings.guestFormHint")}</p>
      </div>
      <ul className="flex flex-col gap-4">
        {fields.map((field, index) => (
          <li key={field.id} className="glass flex flex-col gap-4 rounded-xl p-4">
            <Field label={translate("settings.title")}>
              <Input
                required
                disabled={!plus}
                value={field.title}
                onChange={(input) =>
                  onChange(fields.map((item, itemIndex) => (itemIndex === index ? { ...item, title: input.target.value } : item)))
                }
              />
            </Field>
            <Field label={translate("settings.type")}>
              <NativeSelect
                disabled={!plus}
                value={field.type}
                onChange={(input) =>
                  onChange(
                    fields.map((item, itemIndex) =>
                      itemIndex === index
                        ? {
                            ...item,
                            type: input.target.value as GuestFieldDraft["type"],
                            list_options: input.target.value === "list" ? item.list_options ?? [translate("settings.option1")] : undefined,
                          }
                        : item,
                    ),
                  )
                }
              >
                <option value="text">{translate("settings.typeText")}</option>
                <option value="number">{translate("settings.typeNumber")}</option>
                <option value="email">{translate("common.email")}</option>
                <option value="phone">{translate("settings.typePhone")}</option>
                <option value="list">{translate("settings.typeList")}</option>
              </NativeSelect>
            </Field>
            <Field label={translate("settings.prompt")}>
              <Input
                disabled={!plus}
                value={field.prompt ?? ""}
                onChange={(input) =>
                  onChange(
                    fields.map((item, itemIndex) =>
                      itemIndex === index ? { ...item, prompt: input.target.value || undefined } : item,
                    ),
                  )
                }
              />
            </Field>
            {field.type === "list" ? (
              <Field label={translate("settings.listOptions")}>
                <Textarea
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
                />
              </Field>
            ) : null}
            <CheckField
              label={translate("settings.required")}
              checked={Boolean(field.required)}
              disabled={!plus}
              onChange={(value) =>
                onChange(fields.map((item, itemIndex) => (itemIndex === index ? { ...item, required: value } : item)))
              }
            />
            {field.type === "list" ? (
              <CheckField
                label={translate("settings.allowOther")}
                checked={Boolean(field.allow_other)}
                disabled={!plus}
                onChange={(value) =>
                  onChange(
                    fields.map((item, itemIndex) => (itemIndex === index ? { ...item, allow_other: value } : item)),
                  )
                }
              />
            ) : null}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={!plus}
              className="self-start text-destructive"
              onClick={() => onChange(fields.filter((_, itemIndex) => itemIndex !== index))}
            >
              {translate("settings.removeField")}
            </Button>
          </li>
        ))}
      </ul>
      <Button
        type="button"
        variant="secondary"
        size="sm"
        disabled={!plus || fields.length >= 30}
        className="self-start"
        onClick={() =>
          onChange([
            ...fields,
            {
              id: crypto.randomUUID(),
              position: fields.length,
              title: translate("settings.newField"),
              type: "text",
              required: false,
            },
          ])
        }
      >
        {translate("settings.addField")}
      </Button>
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

type Editor = { account_id: string; account_name: string; role: string };
type AuditRow = { id: string; action: string; subject: string; after_status: string | null };

async function fetchCollaborators(eventId: string) {
  const [people, sent, trail] = await Promise.all([
    api<{ items: Editor[] }>(`/events/${eventId}/editors`),
    api<{ items: InviteRow[] }>(`/events/${eventId}/invites`),
    api<{ items: AuditRow[] }>(`/events/${eventId}/audit`),
  ]);
  return { editors: people.items, invites: sent.items, audit: trail.items };
}

function Collaborators({ eventId, onMessage }: { eventId: string; onMessage: (value: string) => void }) {
  const { translate } = useLocale();
  const [editors, setEditors] = useState<Editor[]>([]);
  const [invites, setInvites] = useState<InviteRow[]>([]);
  const [audit, setAudit] = useState<AuditRow[]>([]);
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [pending, setPending] = useState<string | null>(null);

  async function load() {
    const loaded = await fetchCollaborators(eventId);
    setEditors(loaded.editors);
    setInvites(loaded.invites);
    setAudit(loaded.audit);
  }

  useEffect(() => {
    let cancelled = false;
    void fetchCollaborators(eventId)
      .then((loaded) => {
        if (cancelled) return;
        setEditors(loaded.editors);
        setInvites(loaded.invites);
        setAudit(loaded.audit);
      })
      .catch((error: unknown) => {
        if (!cancelled) onMessage(sessionMessage(error));
      });
    return () => {
      cancelled = true;
    };
  }, [eventId, onMessage]);

  const pendingEditor = editors.find((person) => person.account_id === pending);
  return (
    <div className="mt-8 flex max-w-lg flex-col gap-8">
      <ul className="flex flex-col gap-3">
        {editors.map((person) => (
          <li key={person.account_id} className="glass flex items-center justify-between gap-3 rounded-xl px-4 py-2">
            <span>{person.account_name} · {statusText(translate, person.role)}</span>
            {person.role === "editor" ? (
              <Button type="button" variant="ghost" size="sm" className="text-destructive" onClick={() => setPending(person.account_id)}>
                {translate("settings.remove")}
              </Button>
            ) : null}
          </li>
        ))}
      </ul>
      <form
        className={formClass}
        onSubmit={(submit) => {
          submit.preventDefault();
          void api<{ delivery: string; email_delivery: string; sms_delivery: string }>(`/events/${eventId}/invites`, {
            method: "POST",
            body: JSON.stringify({ email, phone }),
          })
            .then((result) => {
              setEmail("");
              setPhone("");
              onMessage(inviteDeliveryMessage(result.email_delivery, result.sms_delivery, translate));
              return load();
            })
            .catch((error: unknown) => onMessage(sessionMessage(error)));
        }}
      >
        <Field label={translate("common.email")}>
          <Input type="email" required value={email} onChange={(input) => setEmail(input.target.value)} />
        </Field>
        <Field label={translate("settings.phone")}>
          <Input required value={phone} onChange={(input) => setPhone(input.target.value)} />
        </Field>
        <Save label={translate("settings.inviteEditor")} />
      </form>
      {invites.length > 0 ? (
        <ul className="flex flex-col gap-3 text-sm text-muted-foreground">
          {invites.map((invite) => (
            <li key={invite.id} className="glass flex flex-col gap-2 rounded-xl px-4 py-3">
              <div>
                {invite.email} · {invite.phone} · {statusText(translate, invite.status)}
              </div>
              <div>
                {translate("settings.delivery", { email: invite.email_delivery, sms: invite.sms_delivery })}
              </div>
              {invite.status === "pending" ? (
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      void api<{ email_delivery: string; sms_delivery: string }>(
                        `/events/${eventId}/invites/${invite.id}/send`,
                        { method: "POST" },
                      )
                        .then((result) => {
                          onMessage(inviteDeliveryMessage(result.email_delivery, result.sms_delivery, translate));
                          return load();
                        })
                        .catch((error: unknown) => onMessage(sessionMessage(error)));
                    }}
                  >
                    {translate("settings.sendAgain")}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-destructive"
                    onClick={() => {
                      void api(`/events/${eventId}/invites/${invite.id}`, { method: "DELETE" })
                        .then(() => {
                          onMessage(translate("settings.inviteRevoked"));
                          return load();
                        })
                        .catch((error: unknown) => onMessage(sessionMessage(error)));
                    }}
                  >
                    {translate("settings.revoke")}
                  </Button>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      {audit.length > 0 ? (
        <ul className="text-sm">
          {audit.map((row) => (
            <li key={row.id}>{row.action} · {row.subject} · {row.after_status}</li>
          ))}
        </ul>
      ) : null}
      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(next) => !next && setPending(null)}
        title={translate("settings.removeEditor")}
        description={translate("settings.removeEditorConfirm", { name: pendingEditor?.account_name ?? translate("settings.thisEditor") })}
        confirmLabel={translate("settings.remove")}
        cancelLabel={translate("common.cancel")}
        onConfirm={() => {
          void api(`/events/${eventId}/editors/${pending}`, { method: "DELETE" })
            .then(() => {
              setPending(null);
              onMessage(translate("settings.editorRemoved"));
              return load();
            })
            .catch((error: unknown) => onMessage(sessionMessage(error)));
        }}
      />
    </div>
  );
}

function inviteDeliveryMessage(email: string, sms: string, translate: Translate): string {
  if (email === "sent" && sms === "sent") {
    return translate("settings.inviteSentBoth");
  }
  if (email === "not_configured" && sms === "not_configured") {
    return translate("settings.inviteNotConfigured");
  }
  return translate("settings.inviteSaved", { email, sms });
}

async function save(
  submit: React.FormEvent<HTMLFormElement>,
  eventId: string,
  body: Record<string, unknown>,
  onMessage: (value: string) => void,
  translate: Translate,
) {
  submit.preventDefault();
  try {
    await api(`/events/${eventId}`, { method: "PUT", body: JSON.stringify(body) });
    onMessage(translate("common.saved"));
  } catch (error) {
    const plan = typeof error === "object" && error && "plan" in error ? String(error.plan) : "";
    onMessage(plan ? translate("settings.requiresPlan", { plan }) : sessionMessage(error));
  }
}

type Translate = ReturnType<typeof useLocale>["translate"];

const formClass = "glass flex max-w-lg flex-col gap-4 rounded-2xl p-6";

function Locked({ plan, open, href, children }: { plan: "plus" | "pro"; open: boolean; href: string; children: React.ReactNode }) {
  const { translate } = useLocale();
  return (
    <LockedControl locked={!open} lockedLabel={translate("settings.requires", { plan: translate(`plan.${plan}`) })} render={<Link href={href} />}>
      <div className="flex flex-col gap-4">{children}</div>
    </LockedControl>
  );
}

function Save({ label }: { label?: string }) {
  const { translate } = useLocale();
  return (
    <Button type="submit" className="self-start">
      {label ?? translate("common.save")}
    </Button>
  );
}
