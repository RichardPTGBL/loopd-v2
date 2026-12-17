"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, Download, Plus } from "lucide-react";
import { Badge } from "@loopd/ui/components/badge";
import { buttonVariants } from "@loopd/ui/components/button";
import { PlanBadge } from "@loopd/ui/components/plan-badge";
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

  const level = event?.event_level;
  return (
    <Shell eventId={eventId}>
      <main className="px-5 py-8 ps-6 md:ps-12">
        <div className="mx-auto max-w-3xl">
          <Link href="/events" className={buttonVariants({ variant: "ghost", size: "sm" })}>
            <ArrowLeft className="rtl:rotate-180" aria-hidden="true" />
            Back
          </Link>
        </div>
        <section className="glass-strong mx-auto mt-4 flex max-w-3xl flex-col items-center gap-3 rounded-3xl px-6 py-12 text-center">
          <p className="text-sm text-muted-foreground">Made with Loopd</p>
          <h1 className="font-display text-3xl font-extrabold md:text-4xl">{event?.event_name ?? "Event"}</h1>
          {event && (level === "free" || level === "plus" || level === "pro") ? (
            <PlanBadge level={level} className="uppercase tracking-wide">
              {event.event_level} plan
            </PlanBadge>
          ) : null}
          {event?.event_status === "scheduled" && event.event_start_at ? (
            <p className="text-sm text-muted-foreground">Starts {new Date(event.event_start_at).toLocaleDateString()}</p>
          ) : null}
          {event?.event_status === "active" && event.event_end_at ? (
            <p className="text-sm text-muted-foreground">Ends {new Date(event.event_end_at).toLocaleDateString()}</p>
          ) : null}
          {event?.event_status === "suspended" ? <Badge variant="attention">Suspended</Badge> : null}
          <Link href={`/events/${eventId}/upload`} className={buttonVariants({ size: "lg" }) + " mt-4"}>
            <Plus aria-hidden="true" />
            Add To Album
          </Link>
          <p className="text-sm text-muted-foreground">{count} photos & videos</p>
        </section>
        <div className="mx-auto mt-6 flex max-w-3xl flex-wrap justify-center gap-3">
          <Link href={`/events/${eventId}/photos`} className={buttonVariants({ variant: "secondary" })}>
            Photos & Videos
          </Link>
          <Link href={`/events/${eventId}/settings`} className={buttonVariants({ variant: "secondary" })}>
            Settings
          </Link>
          <Link href={`/events/${eventId}/upgrade`} className={buttonVariants({ variant: "secondary" })}>
            Plans
          </Link>
          <Link href={`/events/${eventId}/wall`} className={buttonVariants({ variant: "secondary" })}>
            Photo wall
          </Link>
          <a href={`/api/guest/${eventId}/csv`} className={buttonVariants({ variant: "secondary" })}>
            <Download aria-hidden="true" />
            Download guest CSV
          </a>
        </div>
        {message ? <div className="mx-auto mt-6 max-w-3xl"><Status message={message} /></div> : null}
      </main>
    </Shell>
  );
}
