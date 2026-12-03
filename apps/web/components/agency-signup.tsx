"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  agencyAnnualPaidMonths,
  agencyBundles,
  agencyBundleUnitAmountPenceInclusive,
  planVatRate,
  type AgencyBillingInterval,
  type AgencyBundleSize,
} from "@loopd/domain";
import { api } from "../lib/api";
import { sessionMessage } from "./shell";

type AccountSnapshot = {
  kind: "owner" | "agency";
  bundle_size: number | null;
  account_name: string;
};

const bundleSizes = [5, 10, 20] as const satisfies readonly AgencyBundleSize[];

export function AgencySignup({
  code,
  initialBundle,
  initialInterval,
}: {
  code: string;
  initialBundle: AgencyBundleSize;
  initialInterval: AgencyBillingInterval;
}) {
  const router = useRouter();
  const returnPath = useMemo(() => {
    const params = new URLSearchParams({
      code,
      bundle: String(initialBundle),
      interval: initialInterval,
    });
    return `/agency/signup?${params.toString()}`;
  }, [code, initialBundle, initialInterval]);

  const [bundleSize, setBundleSize] = useState<AgencyBundleSize>(initialBundle);
  const [billingInterval, setBillingInterval] = useState<AgencyBillingInterval>(initialInterval);
  const [account, setAccount] = useState<AccountSnapshot | null | undefined>(undefined);
  const [mode, setMode] = useState<"sign-up" | "sign-in">("sign-up");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [givenName, setGivenName] = useState("");
  const [familyName, setFamilyName] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [checkoutBusy, setCheckoutBusy] = useState(false);

  function replaceQuery(nextBundle: AgencyBundleSize, nextInterval: AgencyBillingInterval) {
    const params = new URLSearchParams({
      code,
      bundle: String(nextBundle),
      interval: nextInterval,
    });
    router.replace(`/agency/signup?${params.toString()}`);
  }

  const signedInPath = useMemo(() => {
    const params = new URLSearchParams({
      code,
      bundle: String(bundleSize),
      interval: billingInterval,
    });
    return `/agency/signup?${params.toString()}`;
  }, [code, bundleSize, billingInterval]);

  useEffect(() => {
    void api<AccountSnapshot>("/account")
      .then((body) => {
        setAccount(body);
        if (body.kind === "agency" && body.bundle_size) {
          router.replace("/agency");
        }
      })
      .catch(() => setAccount(null));
  }, [router]);

  async function continueCheckout() {
    setCheckoutBusy(true);
    setMessage("");
    try {
      const body = await api<{ checkout_url: string }>("/agency/checkout", {
        method: "POST",
        body: JSON.stringify({ bundle_size: bundleSize, billing_interval: billingInterval }),
      });
      window.location.assign(body.checkout_url);
    } catch (error: unknown) {
      setMessage(sessionMessage(error));
      setCheckoutBusy(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col px-5 py-12">
      <p className="text-3xl font-extrabold tracking-tight">Loopd</p>
      <h1 className="mt-6 text-2xl font-bold">Agency signup</h1>
      <p className="mt-2 text-sm text-[#666666]">
        Choose a seat bundle and billing period, create your agency account, then continue to Stripe
        Checkout. Annual is 12 months for the price of {agencyAnnualPaidMonths}. Prices are before VAT
        at {Math.round(planVatRate * 100)} percent.
      </p>

      <fieldset className="mt-8 flex flex-wrap gap-4">
        {(["annual", "monthly"] as const).map((interval) => (
          <label key={interval} className="flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="radio"
              name="billing_interval"
              checked={billingInterval === interval}
              onChange={() => {
                setBillingInterval(interval);
                replaceQuery(bundleSize, interval);
              }}
            />
            <span className="font-semibold capitalize">{interval}</span>
          </label>
        ))}
      </fieldset>

      <section className="mt-4 space-y-3">
        {bundleSizes.map((size) => {
          const bundle = agencyBundles[size];
          const inclusive = (
            agencyBundleUnitAmountPenceInclusive(size, billingInterval) / 100
          ).toFixed(2);
          const selected = bundleSize === size;
          return (
            <label
              key={size}
              className={`flex cursor-pointer items-start gap-3 rounded-md border px-4 py-3 ${
                selected ? "border-[#3D38F5] bg-[#f5f5ff]" : "border-[#e5e5e5]"
              }`}
            >
              <input
                type="radio"
                name="bundle_size"
                className="mt-1"
                checked={selected}
                onChange={() => {
                  setBundleSize(size);
                  replaceQuery(size, billingInterval);
                }}
              />
              <span>
                <span className="font-semibold">{size} seats</span>
                <span className="mt-0.5 block text-sm text-[#666666]">
                  {billingInterval === "annual"
                    ? `£${bundle.monthlyGbp * agencyAnnualPaidMonths}/yr (2 months free) · £${inclusive} incl. VAT`
                    : `£${bundle.monthlyGbp}/mo · £${inclusive} incl. VAT`}
                  {" · "}
                  {bundle.storageBytes / 1_000_000_000} GB shared storage
                </span>
              </span>
            </label>
          );
        })}
      </section>

      {message ? <p className="mt-6 text-sm text-[#666666]">{message}</p> : null}

      {account === undefined ? (
        <p className="mt-8 text-sm text-[#666666]">Checking session…</p>
      ) : account ? (
        <section className="mt-8 space-y-4">
          <p className="text-sm text-[#666666]">
            Signed in as <span className="font-semibold text-[#111111]">{account.account_name}</span>.
            Continue opens Stripe Checkout for the {bundleSize}-seat bundle.
          </p>
          <button
            type="button"
            disabled={checkoutBusy}
            onClick={() => void continueCheckout()}
            className="w-full rounded-md bg-[#3D38F5] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
          >
            {checkoutBusy ? "Starting…" : "Continue to Checkout"}
          </button>
          <p className="text-sm text-[#666666]">
            Already paid? <Link href="/agency">Open agency dashboard</Link>
          </p>
        </section>
      ) : (
        <section className="mt-8">
          <div className="flex gap-3 text-sm">
            <button
              type="button"
              className={mode === "sign-up" ? "font-semibold text-[#111111]" : "text-[#666666]"}
              onClick={() => setMode("sign-up")}
            >
              Create account
            </button>
            <span className="text-[#cccccc]">·</span>
            <button
              type="button"
              className={mode === "sign-in" ? "font-semibold text-[#111111]" : "text-[#666666]"}
              onClick={() => setMode("sign-in")}
            >
              Sign in
            </button>
          </div>
          <form
            className="mt-4 space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              setBusy(true);
              setMessage("");
              void (async () => {
                try {
                  if (mode === "sign-up") {
                    await api("/auth/sign-up", {
                      method: "POST",
                      body: JSON.stringify({
                        email,
                        password,
                        given_name: givenName,
                        family_name: familyName,
                      }),
                    });
                    router.push(
                      `/verify-email?email=${encodeURIComponent(email)}&next=${encodeURIComponent(signedInPath)}`,
                    );
                    return;
                  }
                  await api("/auth/sign-in/password", {
                    method: "POST",
                    body: JSON.stringify({ email, password }),
                  });
                  router.push(signedInPath);
                  router.refresh();
                } catch (error) {
                  const status = (error as { status?: number }).status;
                  const text = error instanceof Error ? error.message : "request_failed";
                  if (text === "email_not_verified" || status === 403) {
                    setMessage("Verify your email before signing in.");
                    router.push(
                      `/verify-email?email=${encodeURIComponent(email)}&next=${encodeURIComponent(signedInPath)}`,
                    );
                    return;
                  }
                  if (text === "email_taken") {
                    setMessage("That email is already registered. Sign in instead.");
                    setMode("sign-in");
                    return;
                  }
                  if (text === "invalid_credentials") {
                    setMessage("Email or password is wrong.");
                    return;
                  }
                  setMessage(text);
                } finally {
                  setBusy(false);
                }
              })();
            }}
          >
            {mode === "sign-up" ? (
              <>
                <label className="block text-sm">
                  Given name
                  <input
                    className="mt-1 w-full rounded-md border border-[#e5e5e5] px-3 py-2"
                    value={givenName}
                    onChange={(change) => setGivenName(change.target.value)}
                    required
                    autoComplete="given-name"
                  />
                </label>
                <label className="block text-sm">
                  Family name
                  <input
                    className="mt-1 w-full rounded-md border border-[#e5e5e5] px-3 py-2"
                    value={familyName}
                    onChange={(change) => setFamilyName(change.target.value)}
                    required
                    autoComplete="family-name"
                  />
                </label>
              </>
            ) : null}
            <label className="block text-sm">
              Email
              <input
                className="mt-1 w-full rounded-md border border-[#e5e5e5] px-3 py-2"
                type="email"
                value={email}
                onChange={(change) => setEmail(change.target.value)}
                required
                autoComplete="email"
              />
            </label>
            <label className="block text-sm">
              Password
              <input
                className="mt-1 w-full rounded-md border border-[#e5e5e5] px-3 py-2"
                type="password"
                value={password}
                onChange={(change) => setPassword(change.target.value)}
                required
                minLength={8}
                maxLength={128}
                autoComplete={mode === "sign-up" ? "new-password" : "current-password"}
              />
            </label>
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-md bg-[#ff4d6d] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
            >
              {busy ? "Working…" : mode === "sign-up" ? "Create account" : "Sign in"}
            </button>
          </form>
          <p className="mt-4 text-xs text-[#666666]">
            After email verification you will return here to pay for the selected bundle. Bookmark{" "}
            <span className="break-all">{returnPath}</span> if you close this tab.
          </p>
        </section>
      )}
    </main>
  );
}
