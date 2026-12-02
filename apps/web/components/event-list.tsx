"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, type EventItem } from "../lib/api";
import { sessionMessage, Shell, SignOutButton, Status } from "./shell";

export function EventList() {
  const router = useRouter();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [message, setMessage] = useState("Loading events");
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [date, setDate] = useState("");
  const [pendingDelete, setPendingDelete] = useState<EventItem | null>(null);

  async function load() {
    try {
      const body = await api<{ items: EventItem[] }>("/events");
      setEvents(body.items);
      setMessage(body.items.length === 0 ? "No events found" : "");
    } catch (error) {
      setMessage(sessionMessage(error));
    }
  }

  useEffect(() => {
    void load();
  }, []);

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
    <Shell>
      <main className="px-5 py-8 pl-6 md:pl-[45px]">
        <header className="mb-6 max-w-[1200px]">
          <h1 className="text-[28px] leading-[39px] font-extrabold">My Events</h1>
          <p className="mt-2 text-base text-[#666666]">Here you can find all your events or create new ones</p>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="mt-6 h-12 rounded-md border border-[#e5e5e5] px-4 text-[15px] font-semibold"
          >
            Create new event
          </button>
        </header>
        {message ? <Status message={message} /> : null}
        {message.includes("suspended") ? <SignOutButton onError={setMessage} /> : null}
        <div className="grid max-w-[1200px] grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {events.map((event) => (
            <article key={event.event_id} className="rounded-lg border border-[#e5e5e5] p-6 shadow-sm">
              <div className="mb-4 flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold">{event.event_name}</h2>
                  <span className="mt-1 inline-block rounded bg-[#f5f5f5] px-2 py-1 text-xs text-[#666666]">
                    {event.event_level === "pro" ? "Pro plan" : event.event_level === "plus" ? "Plus plan" : "Free plan"}
                  </span>
                </div>
                {event.role === "owner" ? (
                  <button type="button" className="text-sm font-semibold text-red-500" onClick={() => setPendingDelete(event)}>
                    Delete Event
                  </button>
                ) : null}
              </div>
              <p className="text-sm">Event Date {event.event_date ?? "Not set"}</p>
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
            <h2 className="text-lg font-bold">Create new event</h2>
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
                Cancel
              </button>
              <button type="submit" className="rounded-md bg-[#3D38F5] px-4 py-2 text-sm font-semibold text-white">
                Create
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
                Cancel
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
    </Shell>
  );
}
