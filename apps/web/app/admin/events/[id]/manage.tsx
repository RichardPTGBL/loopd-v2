"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@loopd/ui/components/button";
import { ConfirmDialog } from "@loopd/ui/components/confirm-dialog";
import { Shell, Status, sessionMessage } from "../../../../components/shell";
import { api } from "../../../../lib/api";
import { formatDate, statusText } from "../../../../lib/format";
import { useLocale } from "../../../../lib/locale";

type AdminEvent = {
  event_uuid: string;
  event_name: string;
  event_status: string;
  event_end_at: string | null;
  event_closed_at: string | null;
};

export function EventManage({ id }: { id: string }) {
  const { translate, locale } = useLocale();
  const [event, setEvent] = useState<AdminEvent | null>(null);
  const [message, setMessage] = useState("");
  const [confirming, setConfirming] = useState(false);

  const load = useCallback(() => {
    void api<AdminEvent>(`/admin/events/${id}`)
      .then(setEvent)
      .catch((error: unknown) => setMessage(sessionMessage(error)));
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  function act(path: string) {
    setMessage("");
    void api(path, { method: "POST" })
      .then(() => load())
      .catch((error: unknown) => setMessage(sessionMessage(error)));
  }

  return (
    <Shell>
      <main className="px-5 py-8 ps-6 md:ps-12">
        <h1 className="text-3xl font-extrabold wrap-anywhere">{event?.event_name ?? translate("admin.directory")}</h1>
        {event ? (
          <>
            <p className="mt-2 text-sm text-muted-foreground">
              {statusText(translate, event.event_status)}
              {event.event_closed_at ? ` · ${formatDate(locale, event.event_closed_at)}` : ""}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button type="button" variant="secondary" onClick={() => act(`/admin/events/${id}/suspend`)}>
                {translate("admin.suspend")}
              </Button>
              <Button type="button" variant="secondary" onClick={() => act(`/admin/events/${id}/restore`)}>
                {translate("admin.restore")}
              </Button>
              <Button type="button" variant="destructive" onClick={() => setConfirming(true)}>
                {translate("admin.cancelEvent")}
              </Button>
            </div>
          </>
        ) : null}
        <ConfirmDialog
          open={confirming}
          onOpenChange={setConfirming}
          title={translate("admin.cancelEvent")}
          description={translate("admin.cancelEventConfirm", { name: event?.event_name ?? "" })}
          confirmLabel={translate("admin.cancelEvent")}
          cancelLabel={translate("common.cancel")}
          onConfirm={() => act(`/admin/events/${id}/cancel`)}
        />
        {message ? (
          <div className="mt-6">
            <Status message={message} />
          </div>
        ) : null}
      </main>
    </Shell>
  );
}
