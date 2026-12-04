"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, type EventItem, type MediaItem } from "../lib/api";
import { sessionMessage, Shell, Status } from "./shell";

export function EventHome({ eventId }: { eventId: string }) {
  const [event, setEvent] = useState<EventItem | null>(null);
  const [count, setCount] = useState(0);
  const [message, setMessage] = useState("Loading event");

  useEffect(() => {
    void (async () => {
        try {
          const [found, media] = await Promise.all([
            api<EventItem>(`/events/${eventId}`),
            api<{ items: MediaItem[] }>(`/file?event_id=${eventId}`),
          ]);
          setEvent(found);
          setCount(media.items.length);
          setMessage("");
        } catch (error) {
          setMessage(sessionMessage(error));
        }
      })();
  }, [eventId]);

  return (
    <Shell eventId={eventId}>
      <div className="relative flex h-[60vh] items-end justify-center bg-[#1b2430] px-4 pb-8 text-white">
        <Link href="/events" className="absolute top-4 left-4 text-sm font-semibold">
          Back
        </Link>
        <div className="text-center">
          <p className="mb-3 text-sm">Made with Loopd</p>
          <h1 className="text-3xl font-bold">{event?.event_name ?? "Event"}</h1>
          {event ? <p className="mt-2 text-sm uppercase tracking-wide">{event.event_level} plan</p> : null}
          {event?.event_status === "scheduled" && event.event_start_at ? (
            <p className="mt-2 text-sm">Starts {new Date(event.event_start_at).toLocaleDateString()}</p>
          ) : null}
          {event?.event_status === "active" && event.event_end_at ? (
            <p className="mt-2 text-sm">Ends {new Date(event.event_end_at).toLocaleDateString()}</p>
          ) : null}
          {event?.event_status === "suspended" ? <p className="mt-2 text-sm">Suspended</p> : null}
          <Link
            href={`/events/${eventId}/upload`}
            className="mt-6 inline-flex rounded-lg bg-[#3D38F5] px-6 py-3 font-semibold"
          >
            Add To Album
          </Link>
          <p className="mt-4 text-sm">{count} photos & videos</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-3 px-6 py-6">
        <Link href={`/events/${eventId}/photos`} className="rounded-md border border-[#e5e5e5] px-4 py-2 text-sm font-semibold">
          Photos & Videos
        </Link>
        <Link href={`/events/${eventId}/settings`} className="rounded-md border border-[#e5e5e5] px-4 py-2 text-sm font-semibold">
          Settings
        </Link>
        <Link href={`/events/${eventId}/upgrade`} className="rounded-md border border-[#e5e5e5] px-4 py-2 text-sm font-semibold">
          Plans
        </Link>
        <Link href={`/events/${eventId}/wall`} className="rounded-md border border-[#e5e5e5] px-4 py-2 text-sm font-semibold">
          Photo wall
        </Link>
        <a
          href={`/api/guest/${eventId}/csv`}
          className="rounded-md border border-[#e5e5e5] px-4 py-2 text-sm font-semibold"
        >
          Download guest CSV
        </a>
      </div>
      {message ? <div className="px-6"><Status message={message} /></div> : null}
    </Shell>
  );
}
