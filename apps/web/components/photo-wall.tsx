"use client";

import { useEffect, useState } from "react";
import { publicApi, type GuestMedia, type PublicEvent } from "../lib/guest";

export function PhotoWall({ eventId }: { eventId: string }) {
  const [event, setEvent] = useState<PublicEvent | null>(null);
  const [items, setItems] = useState<GuestMedia[]>([]);
  const [index, setIndex] = useState(0);
  const [message, setMessage] = useState("Loading the wall");

  useEffect(() => {
    void (async () => {
      try {
        const [found, media] = await Promise.all([
          publicApi<PublicEvent>(`/events/guest/${eventId}`),
          publicApi<{ items: GuestMedia[] }>(`/file/guest-list/${eventId}`),
        ]);
        setEvent(found);
        setItems(media.items.filter((item) => item.content_type === "photo" || item.content_type === "text_post"));
        setMessage(media.items.length === 0 ? "No media yet" : "");
      } catch {
        setMessage("This wall was not found.");
      }
    })();
  }, [eventId]);

  useEffect(() => {
    if (!event || items.length === 0) {
      return;
    }
    const seconds = event.image_seconds || 6;
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % items.length);
    }, seconds * 1000);
    return () => window.clearInterval(timer);
  }, [event, items]);

  const current = items[index];

  return (
    <main className="relative flex min-h-screen items-center justify-center bg-[#111827] text-white">
      {current?.content_type === "photo" ? (
        <img
          src={`/api${current.thumbnail_path ?? current.content_path}`}
          alt={current.filename ?? "Photo"}
          className="max-h-screen max-w-full object-contain"
          onError={(image) => {
            image.currentTarget.src = `/api${current.content_path}`;
          }}
        />
      ) : null}
      {current?.content_type === "text_post" ? (
        <p className="max-w-xl px-6 text-center text-3xl font-bold">Text post</p>
      ) : null}
      {message ? <p className="absolute bottom-8 text-sm text-white/80">{message}</p> : null}
      {event && !event.remove_branding ? <p className="absolute top-6 text-sm text-white/70">Made with Loopd</p> : null}
    </main>
  );
}
