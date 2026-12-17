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
import { Button } from "@loopd/ui/components/button";
import { Field } from "@loopd/ui/components/field";
import { Input } from "@loopd/ui/components/input";
import { cn } from "@loopd/ui/lib/utils";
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
    <main className="mx-auto flex min-h-screen max-w-xl flex-col gap-4 px-5 py-12">
      <p className="font-display text-3xl font-extrabold tracking-tight">Loopd</p>
      <h1 className="mt-2 text-2xl font-bold">Agency signup</h1>
      <p className="text-sm text-muted-foreground">
        Choose a seat bundle and billing period, create your agency account, then continue to Stripe
        Checkout. Annual is 12 months for the price of {agencyAnnualPaidMonths}. Prices are before VAT
        at {Math.round(planVatRate * 100)} percent.
      </p>

      <fieldset className="mt-4 flex flex-wrap gap-6">
        {(["annual", "monthly"] as const).map((interval) => (
          <label key={interval} className="flex cursor-pointer items-center gap-3 text-sm">
            <input
              type="radio"
              name="billing_interval"
              className={radioClass}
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

      <section className="flex flex-col gap-3">
        {bundleSizes.map((size) => {
          const bundle = agencyBundles[size];
          const inclusive = (
            agencyBundleUnitAmountPenceInclusive(size, billingInterval) / 100
          ).toFixed(2);
          const selected = bundleSize === size;
          return (
            <label
              key={size}
              className={cn(
                "glass flex cursor-pointer items-start gap-3 rounded-2xl px-5 py-4",
                selected && "outline-3 outline-offset-2 outline-primary"
              )}
            >
              <input
                type="radio"
                name="bundle_size"
                className={radioClass + " mt-0.5"}
                checked={selected}
                onChange={() => {
                  setBundleSize(size);
                  replaceQuery(size, billingInterval);
                }}
              />
              <span>
                <span className="font-semibold">{size} seats</span>
                <span className="mt-0.5 block text-sm text-muted-foreground">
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

      {message ? <p role="status" className="text-sm font-semibold">{message}</p> : null}

      {account === undefined ? (
        <p className="text-sm text-muted-foreground">Checking session…</p>
      ) : account ? (
        <section className="glass flex flex-col gap-4 rounded-2xl p-6">
          <p className="text-sm text-muted-foreground">
            Signed in as <span className="font-semibold text-foreground">{account.account_name}</span>.
            Continue opens Stripe Checkout for the {bundleSize}-seat bundle.
          </p>
          <Button type="button" size="lg" disabled={checkoutBusy} onClick={() => void continueCheckout()} className="w-full">
            {checkoutBusy ? "Starting…" : "Continue to Checkout"}
          </Button>
          <p className="text-sm text-muted-foreground">
            Already paid?{" "}
            <Link href="/agency" className="font-semibold text-primary underline underline-offset-4">
              Open agency dashboard
            </Link>
          </p>
        </section>
      ) : (
        <section className="glass flex flex-col gap-4 rounded-2xl p-6">
          <div className="flex gap-2">
            <Button type="button" size="sm" variant={mode === "sign-up" ? "default" : "ghost"} aria-pressed={mode === "sign-up"} onClick={() => setMode("sign-up")}>
              Create account
            </Button>
            <Button type="button" size="sm" variant={mode === "sign-in" ? "default" : "ghost"} aria-pressed={mode === "sign-in"} onClick={() => setMode("sign-in")}>
              Sign in
            </Button>
          </div>
          <form
            className="flex flex-col gap-4"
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
                <Field label="Given name">
                  <Input value={givenName} onChange={(change) => setGivenName(change.target.value)} required autoComplete="given-name" />
                </Field>
                <Field label="Family name">
                  <Input value={familyName} onChange={(change) => setFamilyName(change.target.value)} required autoComplete="family-name" />
                </Field>
              </>
            ) : null}
            <Field label="Email">
              <Input type="email" value={email} onChange={(change) => setEmail(change.target.value)} required autoComplete="email" />
            </Field>
            <Field label="Password">
              <Input
                type="password"
                value={password}
                onChange={(change) => setPassword(change.target.value)}
                required
                minLength={8}
                maxLength={128}
                autoComplete={mode === "sign-up" ? "new-password" : "current-password"}
              />
            </Field>
            <Button type="submit" size="lg" disabled={busy} className="w-full">
              {busy ? "Working…" : mode === "sign-up" ? "Create account" : "Sign in"}
            </Button>
          </form>
          <p className="text-xs text-muted-foreground">
            After email verification you will return here to pay for the selected bundle. Bookmark{" "}
            <span className="break-all">{returnPath}</span> if you close this tab.
          </p>
        </section>
      )}
    </main>
  );
}

const radioClass = "size-5 accent-primary";
