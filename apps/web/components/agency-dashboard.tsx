"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import {
  agencyBundles,
  agencyBundleUnitAmountPenceInclusive,
  planVatRate,
  type AgencyBundleSize,
} from "@loopd/domain";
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

const bundleSizes = [5, 10, 20] as const satisfies readonly AgencyBundleSize[];

export function AgencyDashboard() {
  return (
    <Shell>
      <AgencyBody />
    </Shell>
  );
}

function AgencyBody() {
  const { translate } = useLocale();
  const search = useSearchParams();
  const checkoutState = search.get("checkout");
  const [list, setList] = useState<SubAccountList | null>(null);
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [bundleSize, setBundleSize] = useState<AgencyBundleSize>(5);
  const [checkoutBusy, setCheckoutBusy] = useState(false);

  async function load() {
    const body = await api<SubAccountList>("/account/sub-accounts");
    setList(body);
    setMessage("");
    if (body.bundle_size === 5 || body.bundle_size === 10 || body.bundle_size === 20) {
      setBundleSize(body.bundle_size);
    }
  }

  useEffect(() => {
    void load().catch((error: unknown) => setMessage(sessionMessage(error)));
  }, [checkoutState]);

  async function continueBundleCheckout() {
    setCheckoutBusy(true);
    setMessage("");
    try {
      const body = await api<{ checkout_url: string }>("/agency/checkout", {
        method: "POST",
        body: JSON.stringify({ bundle_size: bundleSize }),
      });
      window.location.assign(body.checkout_url);
    } catch (error: unknown) {
      setMessage(sessionMessage(error));
      setCheckoutBusy(false);
    }
  }

  return (
    <main className="px-5 py-8 md:ps-[45px]">
      <h1 className="text-[28px] font-extrabold">{translate("agency.title")}</h1>
      <p className="mt-2 text-base text-[#666666]">{translate("agency.subtitle")}</p>
      {list ? (
        <p className="mt-4 text-sm font-semibold">
          {translate("agency.seats", { used: list.used, seats: list.seats })}
        </p>
      ) : null}
      {checkoutState === "success" ? (
        <p className="mt-4 text-sm font-semibold text-[#0a7a3e]">
          Payment received. Bundle updates when Stripe confirms the webhook.
        </p>
      ) : null}
      {checkoutState === "cancel" ? (
        <p className="mt-4 text-sm text-[#666666]">Checkout cancelled. Your bundle is unchanged.</p>
      ) : null}
      <section className="mt-8 max-w-lg rounded-md border border-[#e5e5e5] p-4">
        <h2 className="font-bold">Agency bundle</h2>
        <p className="mt-1 text-sm text-[#666666]">
          Prices are before VAT at {Math.round(planVatRate * 100)} percent. Continue opens Stripe Checkout
          (first month).
        </p>
        <fieldset className="mt-4 flex flex-wrap gap-3">
          {bundleSizes.map((size) => {
            const bundle = agencyBundles[size];
            const inclusive = (agencyBundleUnitAmountPenceInclusive(size) / 100).toFixed(2);
            return (
              <label key={size} className="flex cursor-pointer items-start gap-2 text-sm">
                <input
                  type="radio"
                  name="bundle_size"
                  checked={bundleSize === size}
                  onChange={() => setBundleSize(size)}
                  className="mt-1"
                />
                <span>
                  <span className="font-semibold">{size} seats</span>
                  <span className="block text-[#666666]">
                    £{bundle.monthlyGbp}/mo · £{inclusive} incl. VAT · {bundle.storageBytes / 1_000_000_000} GB
                  </span>
                </span>
              </label>
            );
          })}
        </fieldset>
        <button
          type="button"
          disabled={checkoutBusy}
          onClick={() => void continueBundleCheckout()}
          className="mt-4 rounded-md bg-[#3D38F5] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
        >
          {checkoutBusy ? "Starting…" : "Continue to Checkout"}
        </button>
      </section>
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
