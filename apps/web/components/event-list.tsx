"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, type EventItem } from "../lib/api";
import { useLocale } from "../lib/locale";
import { sessionMessage, Shell, SignOutButton, Status } from "./shell";

export function EventList() {
  return (
    <Shell>
      <EventListBody />
    </Shell>
  );
}

function durationLabel(event: EventItem): string {
  if (event.event_status === "scheduled" && event.event_start_at) {
    return `Starts ${new Date(event.event_start_at).toLocaleDateString()}`;
  }
  if (event.event_status === "suspended") {
    return "Suspended";
  }
  if (event.event_status === "cancelled") {
    return "Cancelled";
  }
  if (event.event_end_at) {
    return `Ends ${new Date(event.event_end_at).toLocaleDateString()}`;
  }
  return "";
}

function EventListBody() {
  const router = useRouter();
  const { translate } = useLocale();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [message, setMessage] = useState("");
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [date, setDate] = useState("");
  const [pendingDelete, setPendingDelete] = useState<EventItem | null>(null);

  async function load() {
    try {
      const body = await api<{ items: EventItem[] }>("/events");
      setEvents(body.items);
      setMessage(body.items.length === 0 ? translate("events.empty") : "");
    } catch (error) {
      const code = sessionMessage(error);
      if (code === "no_authorization" || code === "token_invalid") {
        router.replace("/sign-in");
        return;
      }
      setMessage(code === "account_suspended" ? translate("account.suspended") : code);
    }
  }

  useEffect(() => {
    void load();
  }, [translate]);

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

  return (
    <>
      <main className="px-5 py-8 ps-6 md:ps-[45px]">
        <header className="mb-6 max-w-[1200px]">
          <h1 className="text-[28px] leading-[39px] font-extrabold">{translate("events.title")}</h1>
          <p className="mt-2 text-base text-[#666666]">{translate("events.subtitle")}</p>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="mt-6 h-12 rounded-md border border-[#e5e5e5] px-4 text-[15px] font-semibold"
          >
            {translate("events.create")}
          </button>
        </header>
        {message ? <Status message={message} /> : null}
        {message === translate("account.suspended") ? <SignOutButton onError={setMessage} /> : null}
        <div className="grid max-w-[1200px] grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {events.map((event) => (
            <article key={event.event_id} className="rounded-lg border border-[#e5e5e5] p-6 shadow-sm">
              <div className="mb-4 flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold">{event.event_name}</h2>
                  <span className="mt-1 inline-block rounded bg-[#f5f5f5] px-2 py-1 text-xs text-[#666666]">
                    {event.event_level === "pro"
                      ? translate("events.proPlan")
                      : event.event_level === "plus"
                        ? translate("events.plusPlan")
                        : translate("events.freePlan")}
                  </span>
                </div>
                {event.role === "owner" ? (
                  <button type="button" className="text-sm font-semibold text-red-500" onClick={() => setPendingDelete(event)}>
                    Delete Event
                  </button>
                ) : null}
              </div>
              <p className="text-sm">Event Date {event.event_date ?? "Not set"}</p>
              <p className="mt-1 text-sm text-[#666666]">{durationLabel(event)}</p>
              <p className="mt-2 text-sm">Created on {new Date(event.created_at).toLocaleDateString()}</p>
              <button
                type="button"
                className="mt-6 text-sm font-semibold text-[#fd0890]"
                onClick={() => router.push(`/events/${event.event_id}/home`)}
              >
                View Event →
              </button>
            </article>
          ))}
        </div>
      </main>
      {open ? (
        <form
          className="fixed inset-0 z-10 flex items-center justify-center bg-black/40 p-4"
          onSubmit={(event) => {
            event.preventDefault();
            void createEvent();
          }}
        >
          <div className="w-full max-w-md rounded-lg bg-white p-6">
            <h2 className="text-lg font-bold">{translate("events.create")}</h2>
            <label className="mt-4 block text-sm font-semibold">
              Name
              <input
                required
                value={name}
                onChange={(event) => setName(event.target.value)}
                className="mt-1 h-11 w-full rounded-md border border-[#e5e5e5] px-3"
              />
            </label>
            <label className="mt-4 block text-sm font-semibold">
              Date
              <input
                type="date"
                value={date}
                onChange={(event) => setDate(event.target.value)}
                className="mt-1 h-11 w-full rounded-md border border-[#e5e5e5] px-3"
              />
            </label>
            <div className="mt-6 flex justify-end gap-3">
              <button type="button" onClick={() => setOpen(false)} className="text-sm font-semibold">
                {translate("common.cancel")}
              </button>
              <button type="submit" className="rounded-md bg-[#3D38F5] px-4 py-2 text-sm font-semibold text-white">
                {translate("events.create")}
              </button>
            </div>
          </div>
        </form>
      ) : null}
      {pendingDelete ? (
        <div className="fixed inset-0 z-10 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-lg bg-white p-6">
            <h2 className="text-lg font-bold">Delete Event</h2>
            <p className="mt-2 text-sm text-[#666666]">Delete {pendingDelete.event_name}? This cannot be undone.</p>
            <div className="mt-6 flex justify-end gap-3">
              <button type="button" onClick={() => setPendingDelete(null)} className="text-sm font-semibold">
                {translate("common.cancel")}
              </button>
              <button
                type="button"
                className="rounded-md bg-red-500 px-4 py-2 text-sm font-semibold text-white"
                onClick={() => void remove(pendingDelete)}
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
