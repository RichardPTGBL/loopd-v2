"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Shell, Status, sessionMessage } from "../../../../components/shell";
import { api } from "../../../../lib/api";
import { useLocale } from "../../../../lib/locale";

type AdminEvent = {
  event_uuid: string;
  event_name: string;
  event_status: string;
  event_end_at: string | null;
  event_closed_at: string | null;
};

export default function AdminEventPage() {
  return (
    <Shell>
      <EventManage />
    </Shell>
  );
}

function EventManage() {
  const { translate } = useLocale();
  const params = useParams<{ id: string }>();
  const [event, setEvent] = useState<AdminEvent | null>(null);
  const [message, setMessage] = useState("");

  function load() {
    void api<AdminEvent>(`/admin/events/${params.id}`)
      .then(setEvent)
      .catch((error: unknown) => setMessage(sessionMessage(error)));
  }

  useEffect(() => {
    load();
  }, [params.id]);

  function act(path: string) {
    setMessage("");
    void api(path, { method: "POST" })
      .then(() => load())
      .catch((error: unknown) => setMessage(sessionMessage(error)));
  }

  return (
    <main className="px-6 py-8">
      <h1 className="text-[28px] font-extrabold">{event?.event_name ?? translate("admin.directory")}</h1>
      {event ? (
        <>
          <p className="mt-2 text-sm text-[#666666]">
            {event.event_status}
            {event.event_closed_at ? ` · ${event.event_closed_at}` : ""}
          </p>
          <div className="mt-6 flex gap-3">
            <button type="button" className="rounded-md border px-4 py-2 text-sm font-semibold" onClick={() => act(`/admin/events/${params.id}/suspend`)}>
              {translate("admin.suspend")}
            </button>
            <button type="button" className="rounded-md border px-4 py-2 text-sm font-semibold" onClick={() => act(`/admin/events/${params.id}/restore`)}>
              {translate("admin.restore")}
            </button>
            <button type="button" className="rounded-md border border-[#b42318] px-4 py-2 text-sm font-semibold text-[#b42318]" onClick={() => act(`/admin/events/${params.id}/cancel`)}>
              {translate("admin.cancelEvent")}
            </button>
          </div>
        </>
      ) : null}
      {message ? (
        <div className="mt-6">
          <Status message={message} />
        </div>
      ) : null}
    </main>
  );
}
