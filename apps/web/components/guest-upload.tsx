"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { LanguageSwitcher, LocaleProvider, useLocale } from "../lib/locale";
import { publicApi, readGuestSession, type PublicEvent } from "../lib/guest";

export function GuestUpload({ eventId }: { eventId: string }) {
  const router = useRouter();
  const [event, setEvent] = useState<PublicEvent | null>(null);
  const [ready, setReady] = useState(false);
  const [viewOnly, setViewOnly] = useState(false);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    void publicApi<PublicEvent>(`/events/guest/${eventId}`)
      .then((found) => {
        setEvent(found);
        if (!found.public_upload && !readGuestSession(eventId)) {
          router.replace(`/events/${eventId}/signin`);
          return;
        }
        if (found.album_rights === 2) {
          setViewOnly(true);
        }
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
      <GuestUploadBody eventId={eventId} event={event} viewOnly={viewOnly} missing={missing} />
    </LocaleProvider>
  );
}

function GuestUploadBody({
  eventId,
  event,
  viewOnly,
  missing,
}: {
  eventId: string;
  event: PublicEvent | null;
  viewOnly: boolean;
  missing: boolean;
}) {
  const { translate } = useLocale();
  const [message, setMessage] = useState(missing ? translate("guest.notFound") : viewOnly ? "This album is view only." : "");
  const [text, setText] = useState("");
  const guest = typeof window !== "undefined" ? readGuestSession(eventId) : null;

  async function uploadPhoto(file: File) {
    const body = new FormData();
    body.set("file", file);
    if (guest?.id) {
      body.set("guest_id", guest.id);
    }
    const response = await fetch(`/api/file/guest-upload/${eventId}`, { method: "POST", body });
    if (!response.ok) {
      const error = (await response.json().catch(() => ({}))) as { error?: string };
      throw new Error(error.error ?? "upload_failed");
    }
    setMessage("Uploaded");
  }

  async function uploadText() {
    const body = new FormData();
    body.set("kind", "text_post");
    body.set("text", text);
    if (guest?.id) {
      body.set("guest_id", guest.id);
    }
    const response = await fetch(`/api/file/guest-upload/${eventId}`, { method: "POST", body });
    if (!response.ok) {
      const error = (await response.json().catch(() => ({}))) as { error?: string };
      throw new Error(error.error ?? "upload_failed");
    }
    setText("");
    setMessage("Uploaded");
  }

  return (
    <main className="mx-auto min-h-screen max-w-lg px-5 py-10">
      <LanguageSwitcher />
      <Link href={`/events/${eventId}`} className="mt-4 inline-block text-sm font-semibold text-[#fd0890]">
        Back to welcome
      </Link>
      <h1 className="mt-4 text-3xl font-extrabold">{translate("guest.uploadTitle")}</h1>
      <p className="mt-2 text-[#666666]">{guest ? `Signed in as ${guest.name}` : "Public upload"}</p>
      {message ? <p className="mt-4 text-sm text-[#666666]">{message}</p> : null}
      {event && !viewOnly ? (
        <>
          {event.photos_allowed ? (
            <label className="mt-6 inline-flex h-12 cursor-pointer items-center rounded-md bg-[#3D38F5] px-4 font-semibold text-white">
              Pick a photo
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(input) => {
                  const file = input.target.files?.[0];
                  if (!file) {
                    return;
                  }
                  void uploadPhoto(file).catch((error: unknown) => {
                    setMessage(error instanceof Error ? error.message : "upload_failed");
                  });
                }}
              />
            </label>
          ) : null}
          {event.text_posts_allowed ? (
            <form
              className="mt-6"
              onSubmit={(submit) => {
                submit.preventDefault();
                void uploadText().catch((error: unknown) => {
                  setMessage(error instanceof Error ? error.message : "upload_failed");
                });
              }}
            >
              <label className="block text-sm font-semibold">
                Text post
                <textarea required value={text} onChange={(input) => setText(input.target.value)} className="mt-1 min-h-28 w-full rounded-md border border-[#e5e5e5] p-3" />
              </label>
              <button type="submit" className="mt-3 rounded-md border border-[#e5e5e5] px-4 py-2 text-sm font-semibold">
                Add text post
              </button>
            </form>
          ) : null}
          <Link href={`/wall/${eventId}`} className="mt-8 inline-block text-sm font-semibold text-[#fd0890]">
            {translate("guest.openWall")}
          </Link>
        </>
      ) : null}
    </main>
  );
}
