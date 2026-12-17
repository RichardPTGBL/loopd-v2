"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@loopd/ui/components/button";
import { Label } from "@loopd/ui/components/label";
import { Textarea } from "@loopd/ui/components/textarea";
import { UploadDropzone } from "@loopd/ui/components/upload-dropzone";
import { LanguageSwitcher, LocaleProvider, useLocale } from "../lib/locale";
import { postWithProgress } from "../lib/upload";
import { publicApi, readGuestSession, type PublicEvent } from "../lib/guest";

const linkClass = "text-sm font-semibold text-primary underline-offset-4 hover:underline";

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
    return <main className="mx-auto min-h-screen max-w-lg px-5 py-10 text-muted-foreground">Loading</main>;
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
  const [progress, setProgress] = useState<number>();
  const guest = typeof window !== "undefined" ? readGuestSession(eventId) : null;

  async function uploadPhoto(file: File) {
    const body = new FormData();
    body.set("file", file);
    if (guest?.id) {
      body.set("guest_id", guest.id);
    }
    setProgress(0);
    await postWithProgress(`/api/file/guest-upload/${eventId}`, body, setProgress);
    setProgress(undefined);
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
      <div className="glass mt-4 flex flex-col gap-4 rounded-2xl p-6">
        <Link href={`/events/${eventId}`} className={linkClass}>
          Back to welcome
        </Link>
        <h1 className="text-3xl font-extrabold">{translate("guest.uploadTitle")}</h1>
        <p className="text-muted-foreground">{guest ? `Signed in as ${guest.name}` : "Public upload"}</p>
        {message ? (
          <p role="status" className="text-sm text-muted-foreground">
            {message}
          </p>
        ) : null}
        {event && !viewOnly ? (
          <>
            {event.photos_allowed ? (
              <UploadDropzone
                title="Pick a photo"
                hint="Tap to choose a photo, or drop it here."
                accept="image/*"
                progress={progress}
                onFiles={([file]) =>
                  void uploadPhoto(file).catch((error: unknown) => {
                    setProgress(undefined);
                    setMessage(error instanceof Error ? error.message : "upload_failed");
                  })
                }
              />
            ) : null}
            {event.text_posts_allowed ? (
              <form
                className="flex flex-col gap-3"
                onSubmit={(submit) => {
                  submit.preventDefault();
                  void uploadText().catch((error: unknown) => {
                    setMessage(error instanceof Error ? error.message : "upload_failed");
                  });
                }}
              >
                <Label htmlFor="text-post">Text post</Label>
                <Textarea id="text-post" required value={text} onChange={(input) => setText(input.target.value)} className="min-h-28" />
                <Button type="submit" variant="outline" className="self-start">
                  Add text post
                </Button>
              </form>
            ) : null}
            <Link href={`/wall/${eventId}`} className={linkClass}>
              {translate("guest.openWall")}
            </Link>
          </>
        ) : null}
      </div>
    </main>
  );
}
