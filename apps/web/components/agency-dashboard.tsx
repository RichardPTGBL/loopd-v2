"use client";

import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { useLocale } from "../lib/locale";
import { sessionMessage, Shell, Status } from "./shell";

type SubAccount = {
  id: string;
  account_name: string;
  suspended: boolean;
  created_at: string;
};

type SubAccountList = {
  bundle_size: number;
  seats: number;
  used: number;
  items: SubAccount[];
};

export function AgencyDashboard() {
  return (
    <Shell>
      <AgencyBody />
    </Shell>
  );
}

function AgencyBody() {
  const { translate } = useLocale();
  const [list, setList] = useState<SubAccountList | null>(null);
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");

  async function load() {
    const body = await api<SubAccountList>("/account/sub-accounts");
    setList(body);
    setMessage("");
  }

  useEffect(() => {
    void load().catch((error: unknown) => setMessage(sessionMessage(error)));
  }, []);

  return (
    <main className="px-5 py-8 md:ps-[45px]">
      <h1 className="text-[28px] font-extrabold">{translate("agency.title")}</h1>
      <p className="mt-2 text-base text-[#666666]">{translate("agency.subtitle")}</p>
      {list ? (
        <p className="mt-4 text-sm font-semibold">
          {translate("agency.seats", { used: list.used, seats: list.seats })}
        </p>
      ) : null}
      {message ? <div className="mt-6"><Status message={message} /></div> : null}
      <form
        className="mt-8 max-w-lg"
        onSubmit={(submit) => {
          submit.preventDefault();
          void api("/account/sub-accounts", {
            method: "POST",
            body: JSON.stringify({ account_name: name }),
          })
            .then(() => {
              setName("");
              setMessage("Sub-account created");
              return load();
            })
            .catch((error: unknown) => {
              const code = error instanceof Error ? error.message : "";
              setMessage(code === "bundle_full" ? translate("agency.bundleFull") : sessionMessage(error));
            });
        }}
      >
        <label className="block text-sm font-semibold">
          {translate("agency.name")}
          <input
            required
            value={name}
            onChange={(input) => setName(input.target.value)}
            className="mt-1 h-11 w-full rounded-md border border-[#e5e5e5] px-3"
          />
        </label>
        <button type="submit" className="mt-4 rounded-md bg-[#3D38F5] px-4 py-2 text-sm font-semibold text-white">
          {translate("agency.create")}
        </button>
      </form>
      <ul className="mt-8 max-w-2xl flex flex-col gap-3">
        {list?.items.map((item) => (
          <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[#e5e5e5] px-4 py-3">
            <div>
              <p className="font-semibold">{item.account_name}</p>
              <p className="text-sm text-[#666666]">
                {item.suspended ? translate("agency.suspended") : translate("agency.active")}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {item.suspended ? (
                <button
                  type="button"
                  className="rounded-md border border-[#e5e5e5] px-3 py-2 text-sm font-semibold"
                  onClick={() => {
                    void api(`/account/sub-accounts/${item.id}/restore`, { method: "POST" })
                      .then(() => load())
                      .catch((error: unknown) => setMessage(sessionMessage(error)));
                  }}
                >
                  {translate("agency.restore")}
                </button>
              ) : (
                <button
                  type="button"
                  className="rounded-md border border-[#e5e5e5] px-3 py-2 text-sm font-semibold"
                  onClick={() => {
                    void api(`/account/sub-accounts/${item.id}/suspend`, { method: "POST" })
                      .then(() => load())
                      .catch((error: unknown) => setMessage(sessionMessage(error)));
                  }}
                >
                  {translate("agency.suspend")}
                </button>
              )}
              <button
                type="button"
                className="rounded-md bg-red-500 px-3 py-2 text-sm font-semibold text-white"
                onClick={() => {
                  void api(`/account/sub-accounts/${item.id}/close`, { method: "POST" })
                    .then(() => {
                      setMessage("Sub-account closed");
                      return load();
                    })
                    .catch((error: unknown) => setMessage(sessionMessage(error)));
                }}
              >
                {translate("agency.close")}
              </button>
            </div>
          </li>
        ))}
      </ul>
    </main>
  );
}
