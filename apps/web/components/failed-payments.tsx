"use client";

import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { useLocale } from "../lib/locale";
import { sessionMessage, Shell, Status } from "./shell";

type FailedPayment = {
  id: string;
  account_name: string;
  email: string | null;
  suspended: boolean;
  suspension_reason: string | null;
  billing_past_due_at: string | null;
  billing_suspended_at: string | null;
};

export function FailedPaymentsPage() {
  return (
    <Shell>
      <FailedPaymentsBody />
    </Shell>
  );
}

function FailedPaymentsBody() {
  const { translate } = useLocale();
  const [items, setItems] = useState<FailedPayment[]>([]);
  const [message, setMessage] = useState("");

  function load() {
    void api<{ items: FailedPayment[] }>("/admin/failed-payments")
      .then((body) => setItems(body.items))
      .catch((error: unknown) => setMessage(sessionMessage(error)));
  }

  useEffect(() => {
    load();
  }, []);

  return (
    <main className="px-6 py-8">
      <h1 className="text-[28px] font-extrabold">{translate("admin.failedPayments")}</h1>
      {items.length === 0 ? (
        <p className="mt-4 text-sm text-[#666666]">{translate("admin.failedPaymentsEmpty")}</p>
      ) : (
        <ul className="mt-6 flex flex-col gap-3">
          {items.map((item) => (
            <li key={item.id} className="rounded-md border border-[#ffdbe3] px-4 py-3">
              <p className="text-sm font-extrabold">{item.account_name}</p>
              <p className="mt-1 text-sm text-[#666666]">{item.email}</p>
              <p className="mt-1 text-sm text-[#666666]">
                {item.suspended ? translate("agency.suspended") : translate("agency.active")}
              </p>
              <button
                type="button"
                className="mt-3 rounded-md border border-[#b42318] px-4 py-2 text-sm font-semibold text-[#b42318]"
                onClick={() => {
                  void api(`/admin/failed-payments/${item.id}/close`, { method: "POST" })
                    .then(() => load())
                    .catch((error: unknown) => setMessage(sessionMessage(error)));
                }}
              >
                {translate("admin.closeAgency")}
              </button>
            </li>
          ))}
        </ul>
      )}
      {message ? (
        <div className="mt-6">
          <Status message={message} />
        </div>
      ) : null}
    </main>
  );
}
