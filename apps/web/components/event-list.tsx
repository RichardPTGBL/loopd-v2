"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarPlus } from "lucide-react";
import { Button } from "@loopd/ui/components/button";
import { ConfirmDialog } from "@loopd/ui/components/confirm-dialog";
import { Dialog, DialogContent, DialogFooter, DialogTitle } from "@loopd/ui/components/dialog";
import { EmptyState } from "@loopd/ui/components/empty-state";
import { EventCard, EventCardSkeleton } from "@loopd/ui/components/event-card";
import { Input } from "@loopd/ui/components/input";
import { Label } from "@loopd/ui/components/label";
import type { PlanLevel } from "@loopd/ui/components/plan-badge";
import { api, type EventItem } from "../lib/api";
import { errorText } from "../lib/error-text";
import { formatDate } from "../lib/format";
import { useLocale } from "../lib/locale";
import { sessionMessage, Shell, SignOutButton, Status } from "./shell";

export function EventList() {
  return (
    <Shell>
      <EventListBody />
    </Shell>
  );
}

type Translate = ReturnType<typeof useLocale>["translate"];

function durationLabel(event: EventItem, translate: Translate, locale: string): string {
  if (event.event_status === "scheduled" && event.event_start_at) {
    return translate("common.starts", { date: formatDate(locale, event.event_start_at) });
  }
  if (event.event_status === "suspended") {
    return translate("agency.suspended");
  }
  if (event.event_status === "cancelled") {
    return translate("common.cancelled");
  }
  if (event.event_end_at) {
    return translate("common.ends", { date: formatDate(locale, event.event_end_at) });
  }
  return "";
}

function EventListBody() {
  const router = useRouter();
  const { translate, locale } = useLocale();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [message, setMessage] = useState("");
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [date, setDate] = useState("");
  const [pendingDelete, setPendingDelete] = useState<EventItem | null>(null);

  async function load() {
    try {
      const body = await api<{ items: EventItem[] }>("/events");
      setEvents(body.items);
      setLoaded(true);
      setMessage(body.items.length === 0 ? translate("events.empty") : "");
    } catch (error) {
      const code = sessionMessage(error);
      if (code === "no_authorization" || code === "token_invalid") {
        router.replace("/sign-in");
        return;
      }
      setLoaded(true);
      setMessage(code === "account_suspended" ? translate("account.suspended") : code);
    }
  }

  useEffect(() => {
    let cancelled = false;
    async function loadInitial() {
      try {
        const body = await api<{ items: EventItem[] }>("/events");
        if (cancelled) return;
        setEvents(body.items);
        setLoaded(true);
        setMessage(body.items.length === 0 ? translate("events.empty") : "");
      } catch (error) {
        if (cancelled) return;
        const code = sessionMessage(error);
        if (code === "no_authorization" || code === "token_invalid") {
          router.replace("/sign-in");
          return;
        }
        setLoaded(true);
        setMessage(code === "account_suspended" ? translate("account.suspended") : code);
      }
    }
    void loadInitial();
    return () => {
      cancelled = true;
    };
  }, [translate, router]);

  async function createEvent() {
    try {
      await api("/events", {
        method: "POST",
        body: JSON.stringify({ event_name: name, event_date: date || null }),
      });
      setName("");
      setDate("");
      setOpen(false);
      await load();
    } catch (error) {
      setOpen(false);
      setMessage(sessionMessage(error));
    }
  }

  async function remove(event: EventItem) {
    try {
      await api(`/events/${event.event_id}`, { method: "DELETE" });
      setPendingDelete(null);
      await load();
    } catch (error) {
      setPendingDelete(null);
      setMessage(sessionMessage(error));
    }
  }

  const empty = loaded && events.length === 0 && message === translate("events.empty");
  const planLabel = (level: string) =>
    level === "pro" ? translate("events.proPlan") : level === "plus" ? translate("events.plusPlan") : translate("events.freePlan");

  return (
    <>
      <main className="px-5 py-8 ps-6 md:ps-12">
        <header className="mb-8 max-w-[1200px]">
          <h1 className="text-3xl font-extrabold">{translate("events.title")}</h1>
          <p className="mt-2 text-base text-muted-foreground">{translate("events.subtitle")}</p>
          <Button className="mt-6" onClick={() => setOpen(true)}>
            {translate("events.create")}
          </Button>
        </header>
        {message && !empty ? <Status message={message} /> : null}
        {message === translate("account.suspended") ? <SignOutButton onError={setMessage} /> : null}
        {empty ? (
          <EmptyState
            className="max-w-[1200px]"
            icon={<CalendarPlus />}
            title={errorText(translate, message)}
            action={<Button onClick={() => setOpen(true)}>{translate("events.create")}</Button>}
          />
        ) : null}
        <div className="grid max-w-[1200px] grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {loaded
            ? events.map((event) => (
                <EventCard
                  key={event.event_id}
                  name={event.event_name}
                  level={(["free", "plus", "pro"].includes(event.event_level) ? event.event_level : "free") as PlanLevel}
                  planLabel={planLabel(event.event_level)}
                  dateLabel={translate("events.dateLabel", { date: event.event_date ?? translate("common.notSet") })}
                  durationLabel={durationLabel(event, translate, locale)}
                  createdLabel={translate("events.created", { date: formatDate(locale, event.created_at) })}
                  openLabel={translate("events.view")}
                  onOpen={() => router.push(`/events/${event.event_id}/home`)}
                  deleteLabel={translate("events.delete")}
                  onDelete={event.role === "owner" ? () => setPendingDelete(event) : undefined}
                />
              ))
            : [0, 1, 2].map((key) => <EventCardSkeleton key={key} />)}
        </div>
      </main>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent closeLabel={translate("common.close")}>
          <form
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              void createEvent();
            }}
          >
            <DialogTitle>{translate("events.create")}</DialogTitle>
            <div className="flex flex-col gap-2">
              <Label htmlFor="event-name">{translate("common.name")}</Label>
              <Input id="event-name" required value={name} onChange={(event) => setName(event.target.value)} />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="event-date">{translate("common.date")}</Label>
              <Input id="event-date" type="date" value={date} onChange={(event) => setDate(event.target.value)} />
            </div>
            <DialogFooter>
              <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
                {translate("common.cancel")}
              </Button>
              <Button type="submit">{translate("events.create")}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(next) => !next && setPendingDelete(null)}
        title={translate("events.delete")}
        description={translate("events.deleteConfirm", { name: pendingDelete?.event_name ?? "" })}
        confirmLabel={translate("common.delete")}
        cancelLabel={translate("common.cancel")}
        onConfirm={() => pendingDelete && void remove(pendingDelete)}
      />
    </>
  );
}
