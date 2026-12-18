"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, Download, Plus } from "lucide-react";
import { Badge } from "@loopd/ui/components/badge";
import { buttonVariants } from "@loopd/ui/components/button";
import { PlanBadge } from "@loopd/ui/components/plan-badge";
import { Skeleton } from "@loopd/ui/components/skeleton";
import { api, type EventItem, type MediaItem } from "../lib/api";
import { formatDate } from "../lib/format";
import { useLocale } from "../lib/locale";
import { sessionMessage, Shell, Status } from "./shell";

export function EventHome({ eventId }: { eventId: string }) {
  return (
    <Shell eventId={eventId}>
      <EventHomeBody eventId={eventId} />
    </Shell>
  );
}

const planKeys = { free: "events.freePlan", plus: "events.plusPlan", pro: "events.proPlan" } as const;

function EventHomeBody({ eventId }: { eventId: string }) {
  const { translate, locale } = useLocale();
  const [event, setEvent] = useState<EventItem | null>(null);
  const [count, setCount] = useState<number | null>(null);
  const [message, setMessage] = useState("");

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
  const loading = !event && !message;
  return (
    <main className="px-5 py-8 ps-6 md:ps-12">
        <div className="mx-auto max-w-3xl">
          <Link href="/events" className={buttonVariants({ variant: "ghost", size: "sm" })}>
            <ArrowLeft className="rtl:rotate-180" aria-hidden="true" />            {translate("common.back")}
</Link>
        </div>
        <section className="glass-strong mx-auto mt-4 flex max-w-3xl flex-col items-center gap-3 rounded-3xl px-6 py-12 text-center">
          <p className="text-sm text-muted-foreground">{translate("guest.madeWith")}</p>
          {loading ? (
            <Skeleton className="h-10 w-64 max-w-full" aria-hidden="true" />
          ) : (
            <h1 className="font-display text-3xl font-extrabold wrap-anywhere md:text-4xl">{event?.event_name ?? translate("home.fallbackName")}</h1>
          )}
          {event && (level === "free" || level === "plus" || level === "pro") ? (
            <PlanBadge level={level} className="uppercase tracking-wide">
              {translate(planKeys[level])}
            </PlanBadge>
          ) : null}
          {event?.event_status === "scheduled" && event.event_start_at ? (
            <p className="text-sm text-muted-foreground">{translate("common.starts", { date: formatDate(locale, event.event_start_at) })}</p>
          ) : null}
          {event?.event_status === "active" && event.event_end_at ? (
            <p className="text-sm text-muted-foreground">{translate("common.ends", { date: formatDate(locale, event.event_end_at) })}</p>
          ) : null}
          {event?.event_status === "suspended" ? <Badge variant="attention">{translate("agency.suspended")}</Badge> : null}
          <Link href={`/events/${eventId}/upload`} className={buttonVariants({ size: "lg" }) + " mt-4"}>
            <Plus aria-hidden="true" />
            {translate("home.addToAlbum")}
          </Link>
          {count === null ? (
            loading ? <Skeleton className="h-5 w-32" aria-hidden="true" /> : null
          ) : (
            <p className="text-sm text-muted-foreground">{translate("home.mediaCount", { count })}</p>
          )}
        </section>
        <div className="mx-auto mt-6 flex max-w-3xl flex-wrap justify-center gap-3">
          <Link href={`/events/${eventId}/photos`} className={buttonVariants({ variant: "secondary" })}>
            {translate("nav.photos")}
          </Link>
          <Link href={`/events/${eventId}/settings`} className={buttonVariants({ variant: "secondary" })}>
            {translate("nav.settings")}
          </Link>
          <Link href={`/events/${eventId}/upgrade`} className={buttonVariants({ variant: "secondary" })}>
            {translate("nav.plans")}
          </Link>
          <Link href={`/events/${eventId}/wall`} className={buttonVariants({ variant: "secondary" })}>
            {translate("nav.wall")}
          </Link>
          <a href={`/api/guest/${eventId}/csv`} className={buttonVariants({ variant: "secondary" })}>
            <Download aria-hidden="true" />
            {translate("home.downloadCsv")}
          </a>
        </div>
        {!event && !message ? (
          <p role="status" className="sr-only">{translate("home.loading")}</p>
        ) : null}
        {message ? <div className="mx-auto mt-6 max-w-3xl"><Status message={message} /></div> : null}      </main>
  );
}
