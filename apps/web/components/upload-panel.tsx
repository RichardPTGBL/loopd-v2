"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@loopd/ui/components/button";
import { Label } from "@loopd/ui/components/label";
import { Textarea } from "@loopd/ui/components/textarea";
import { UploadDropzone } from "@loopd/ui/components/upload-dropzone";
import { api } from "../lib/api";
import { postWithProgress } from "../lib/upload";
import { sessionMessage, Shell, Status } from "./shell";

export function UploadPanel({ eventId }: { eventId: string }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [text, setText] = useState("");
  const [progress, setProgress] = useState<number>();

  async function uploadFile(file: File) {
    const body = new FormData();
    body.set("event_id", eventId);
    body.set("file", file);
    setProgress(0);
    await postWithProgress("/api/file/upload", body, setProgress);
    router.push(`/events/${eventId}/photos`);
  }

  async function uploadText() {
    try {
      await api("/file/upload", {
        method: "POST",
        body: JSON.stringify({ event_id: eventId, kind: "text_post", text }),
      });
      router.push(`/events/${eventId}/photos`);
    } catch (error) {
      setMessage(sessionMessage(error));
    }
  }

  return (
    <Shell eventId={eventId}>
      <main className="px-5 py-8 ps-6 md:ps-12">
        <h1 className="text-3xl font-extrabold">Add to album</h1>
        <p className="mt-2 text-base text-muted-foreground">Pick photos or videos, or add a text post.</p>
        <UploadDropzone
          className="mt-6 max-w-lg"
          title="Pick media"
          hint="Click to choose a photo or video, or drop it here."
          accept="image/*,video/*"
          progress={progress}
          onFiles={([file]) =>
            void uploadFile(file).catch((error: unknown) => {
              setProgress(undefined);
              setMessage(sessionMessage(error));
            })
          }
        />
        <form
          className="glass mt-8 flex max-w-lg flex-col gap-3 rounded-2xl p-6"
          onSubmit={(event) => {
            event.preventDefault();
            void uploadText();
          }}
        >
          <Label htmlFor="text-post">Text post</Label>
          <Textarea
            id="text-post"
            required
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="What's on your mind?"
            className="min-h-28"
          />
          <Button type="submit" variant="outline" className="self-start">
            Add Text Post
          </Button>
        </form>
        {message ? <div className="mt-6"><Status message={message} /></div> : null}
      </main>
    </Shell>
  );
}
