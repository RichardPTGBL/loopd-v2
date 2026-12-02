"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "../lib/api";
import { sessionMessage, Shell, Status } from "./shell";

export function UploadPanel({ eventId }: { eventId: string }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [text, setText] = useState("");

  async function uploadFile(file: File) {
    const body = new FormData();
    body.set("event_id", eventId);
    body.set("file", file);
    const response = await fetch("/api/file/upload", { method: "POST", body });
    if (!response.ok) {
      const error = (await response.json().catch(() => ({}))) as { error?: string };
      throw Object.assign(new Error(error.error ?? "upload_failed"), { status: response.status });
    }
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
      <main className="px-5 py-8 md:pl-[45px]">
        <h1 className="text-[28px] font-extrabold">Add to album</h1>
        <p className="mt-2 text-[#666666]">Pick photos or videos, or add a text post.</p>
        <label className="mt-6 inline-flex h-12 cursor-pointer items-center rounded-md bg-[#3D38F5] px-4 font-semibold text-white">
          Pick media
          <input
            type="file"
            accept="image/*,video/*"
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (!file) {
                return;
              }
              void uploadFile(file).catch((error: unknown) => setMessage(sessionMessage(error)));
            }}
          />
        </label>
        <form
          className="mt-8 max-w-lg"
          onSubmit={(event) => {
            event.preventDefault();
            void uploadText();
          }}
        >
          <label className="block text-sm font-semibold">
            Text post
            <textarea
              required
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder="What's on your mind?"
              className="mt-1 min-h-28 w-full rounded-md border border-[#e5e5e5] p-3"
            />
          </label>
          <button type="submit" className="mt-3 rounded-md border border-[#e5e5e5] px-4 py-2 text-sm font-semibold">
            Add Text Post
          </button>
        </form>
        {message ? <div className="mt-6"><Status message={message} /></div> : null}
      </main>
    </Shell>
  );
}
