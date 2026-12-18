"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  agencyAnnualPaidMonths,
  agencyBundles,
  agencyBundleUnitAmountPenceInclusive,
  planVatRate,
  type AgencyBillingInterval,
  type AgencyBundleSize,
} from "@loopd/domain";
import { Badge } from "@loopd/ui/components/badge";
import { Button } from "@loopd/ui/components/button";
import { Card } from "@loopd/ui/components/card";
import { ConfirmDialog } from "@loopd/ui/components/confirm-dialog";
import { Field } from "@loopd/ui/components/field";
import { Input } from "@loopd/ui/components/input";
import { api } from "../lib/api";
import { formatDate } from "../lib/format";
import { useLocale } from "../lib/locale";
import { AgencyDirectory } from "./agency-directory";
import { sessionMessage, Shell, Status } from "./shell";

type SubAccount = {
  id: string;
  account_name: string;
  suspended: boolean;
  created_at: string;
};

type SubAccountList = {
  bundle_size: number | null;
  billing_interval: AgencyBillingInterval | null;
  bundle_period_end: string | null;
  seats: number;
  used: number;
  items: SubAccount[];
};

type Pending = { kind: "suspend-self" } | { kind: "close-self" } | { kind: "close-sub"; item: SubAccount };

const bundleSizes = [5, 10, 20] as const satisfies readonly AgencyBundleSize[];

export function AgencyDashboard() {
  return (
    <Shell>
      <AgencyBody />
    </Shell>
  );
}

function AgencyBody() {
  const { translate, locale } = useLocale();
  const search = useSearchParams();
  const checkoutState = search.get("checkout");
  const [list, setList] = useState<SubAccountList | null>(null);
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [bundleSize, setBundleSize] = useState<AgencyBundleSize>(5);
  const [billingInterval, setBillingInterval] = useState<AgencyBillingInterval>("annual");
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [directoryRevision, setDirectoryRevision] = useState(0);
  const [pending, setPending] = useState<Pending | null>(null);

  const applyList = useCallback((body: SubAccountList) => {
    setList(body);
    if (body.bundle_size === 5 || body.bundle_size === 10 || body.bundle_size === 20) {
      setBundleSize(body.bundle_size);
    }
    if (body.billing_interval === "monthly" || body.billing_interval === "annual") {
      setBillingInterval(body.billing_interval);
    }
  }, []);

  /** Refresh after an action. The directory reloads too; it loads itself on first open. */
  async function load() {
    applyList(await api<SubAccountList>("/account/sub-accounts"));
    setDirectoryRevision((revision) => revision + 1);
  }

  useEffect(() => {
    let cancelled = false;
    void api<SubAccountList>("/account/sub-accounts")
      .then((body) => {
        if (!cancelled) {
          applyList(body);
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setMessage(sessionMessage(error));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [checkoutState, applyList]);

  async function continueBundleCheckout() {
    setCheckoutBusy(true);
    setMessage("");
    try {
      const body = await api<{
        checkout_url?: string;
        applied?: boolean;
        checkout_kind?: string;
        refund_pence?: number;
      }>("/agency/checkout", {
        method: "POST",
        body: JSON.stringify({ bundle_size: bundleSize, billing_interval: billingInterval }),
      });
      if (body.checkout_url) {
        window.location.assign(body.checkout_url);
        return;
      }
      if (body.applied && body.checkout_kind === "downgrade") {
        const refund = body.refund_pence ?? 0;
        setMessage(
          refund > 0
            ? translate("agency.downgradedRefund", { size: bundleSize, amount: (refund / 100).toFixed(2) })
            : translate("agency.downgraded", { size: bundleSize }),
        );
        await load();
        setCheckoutBusy(false);
        return;
      }
      setMessage(translate("agency.unexpectedCheckout"));
      setCheckoutBusy(false);
    } catch (error: unknown) {
      const code = error instanceof Error ? error.message : "";
      if (code === "downgrade_limits_exceeded") {
        const details =
          typeof error === "object" && error && "body" in error
            ? (error.body as {
                used_seats?: number;
                seat_cap?: number;
                used_storage_bytes?: number;
                storage_cap_bytes?: number;
              })
            : {};
        const seats =
          details.used_seats !== undefined && details.seat_cap !== undefined
            ? translate("agency.seatsInUse", { used: details.used_seats, max: details.seat_cap })
            : "";
        const storage =
          details.used_storage_bytes !== undefined && details.storage_cap_bytes !== undefined
            ? translate("agency.storageUsed", { used: Math.ceil(details.used_storage_bytes / 1_000_000_000), max: Math.floor(details.storage_cap_bytes / 1_000_000_000) })
            : "";
        setMessage([translate("agency.cannotDowngrade"), seats, storage].filter(Boolean).join(" "));
      } else if (code === "plan_unchanged") {
        setMessage(translate("agency.planUnchanged"));
      } else {
        setMessage(sessionMessage(error));
      }
      setCheckoutBusy(false);
    }
  }

  function confirmFor(current: Pending | null) {
    if (current?.kind === "suspend-self") {
      return {
        title: translate("agency.suspendSelf"),
        description: translate("agency.suspendSelfConfirm"),
        label: translate("agency.suspendSelf"),
        variant: "default" as const,
        run: () => {
          void api("/account/suspend", { method: "POST" })
            .then(() => {
              // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- full page load clears the session state
              window.location.assign("/agency/suspended");
            })
            .catch((error: unknown) => setMessage(sessionMessage(error)));
        },
      };
    }
    if (current?.kind === "close-self") {
      return {
        title: translate("agency.closeSelf"),
        description: translate("agency.closeSelfConfirm"),
        label: translate("agency.closeSelf"),
        variant: "destructive" as const,
        run: () => {
          void api("/account/close", { method: "POST" })
            .then(() => {
              // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- full page load clears the session state
              window.location.assign("/sign-in");
            })
            .catch((error: unknown) => setMessage(sessionMessage(error)));
        },
      };
    }
    const item = current?.kind === "close-sub" ? current.item : null;
    return {
      title: translate("agency.close"),
      description: translate("agency.closeSubConfirm", { name: item?.account_name ?? "" }),
      label: translate("agency.close"),
      variant: "destructive" as const,
      run: () => {
        if (!item) {
          return;
        }
        void api(`/account/sub-accounts/${item.id}/close`, { method: "POST" })
          .then(() => {
            setMessage(translate("agency.subClosed"));
            return load();
          })
          .catch((error: unknown) => setMessage(sessionMessage(error)));
      },
    };
  }

  const confirm = confirmFor(pending);

  const hasBundle = list?.bundle_size === 5 || list?.bundle_size === 10 || list?.bundle_size === 20;
  const isUpgrade = hasBundle && bundleSize > (list?.bundle_size ?? 0);
  const isDowngrade = hasBundle && bundleSize < (list?.bundle_size ?? 0);

  return (
    <main className="px-5 py-8 ps-6 md:ps-12">
      <h1 className="text-3xl font-extrabold">{translate("agency.title")}</h1>
      <p className="mt-2 text-base text-muted-foreground">{translate("agency.subtitle")}</p>
      {list ? (
        <p className="mt-4 text-sm font-semibold">
          {translate("agency.seats", { used: list.used, seats: list.seats })}
          {list.billing_interval ? ` · ${translate(list.billing_interval === "annual" ? "bundle.annual" : "bundle.monthly").toLowerCase()}` : ""}
          {list.bundle_period_end
            ? ` · ${translate("agency.renews", { date: formatDate(locale, list.bundle_period_end) })}`
            : ""}
        </p>
      ) : null}
      <AgencyDirectory revision={directoryRevision} />
      {checkoutState === "success" ? (
        <p role="status" className="glass mt-4 max-w-lg rounded-xl px-4 py-3 text-sm font-semibold">
          {translate("agency.paymentReceived")}
        </p>
      ) : null}
      {checkoutState === "cancel" ? (
        <p role="status" className="glass mt-4 max-w-lg rounded-xl px-4 py-3 text-sm">{translate("agency.checkoutCancelled")}</p>
      ) : null}
      <Card className="mt-8 max-w-lg gap-3 p-6">
        <h2 className="font-bold">{translate("bundle.title")}</h2>
        <p className="text-sm text-muted-foreground">
          {translate("bundle.pricingNote", { vat: Math.round(planVatRate * 100), months: agencyAnnualPaidMonths })}
        </p>
        <fieldset className="mt-2 flex flex-wrap gap-4">
          {(["annual", "monthly"] as const).map((interval) => (
            <label key={interval} className="flex cursor-pointer items-center gap-3 text-sm">
              <input
                type="radio"
                name="billing_interval"
                className={radioClass}
                checked={billingInterval === interval}
                onChange={() => setBillingInterval(interval)}
              />
              <span className="font-semibold">{translate(interval === "annual" ? "bundle.annual" : "bundle.monthly")}</span>
            </label>
          ))}
        </fieldset>
        <fieldset className="flex flex-col gap-3">
          {bundleSizes.map((size) => {
            const bundle = agencyBundles[size];
            const inclusive = (
              agencyBundleUnitAmountPenceInclusive(size, billingInterval) / 100
            ).toFixed(2);
            return (
              <label key={size} className="flex cursor-pointer items-start gap-3 text-sm">
                <input
                  type="radio"
                  name="bundle_size"
                  checked={bundleSize === size}
                  onChange={() => setBundleSize(size)}
                  className={radioClass + " mt-0.5"}
                />
                <span>
                  <span className="font-semibold">{translate("bundle.seats", { size })}</span>
                  <span className="block text-muted-foreground">
                    {billingInterval === "annual"
                      ? translate("bundle.priceAnnual", { price: bundle.monthlyGbp * agencyAnnualPaidMonths, free: 12 - agencyAnnualPaidMonths, inclusive })
                      : translate("bundle.priceMonthly", { price: bundle.monthlyGbp, inclusive })}
                    {" · "}
                    {translate("bundle.storage", { gb: bundle.storageBytes / 1_000_000_000 })}
                  </span>
                </span>
              </label>
            );
          })}
        </fieldset>
        <Button type="button" disabled={checkoutBusy} onClick={() => void continueBundleCheckout()} className="mt-2 self-start">
          {checkoutBusy
            ? translate("common.working")
            : isUpgrade
              ? translate("bundle.upgrade")
              : isDowngrade
                ? translate("bundle.downgrade")
                : translate("bundle.checkout")}
        </Button>
      </Card>
      <Card className="mt-8 max-w-lg gap-3 p-6">
        <h2 className="text-base font-extrabold">{translate("agency.suspendSelf")}</h2>
        <p className="text-sm text-muted-foreground">{translate("agency.suspendSelfConfirm")}</p>
        <Button type="button" variant="secondary" className="self-start" onClick={() => setPending({ kind: "suspend-self" })}>
          {translate("agency.suspendSelf")}
        </Button>
        <h2 className="mt-4 text-base font-extrabold">{translate("agency.closeSelf")}</h2>
        <p className="text-sm text-muted-foreground">{translate("agency.closeSelfConfirm")}</p>
        <Button type="button" variant="destructive" className="self-start" onClick={() => setPending({ kind: "close-self" })}>
          {translate("agency.closeSelf")}
        </Button>
      </Card>
      {message ? <div className="mt-6 max-w-lg"><Status message={message} /></div> : null}
      <form
        className="glass mt-8 flex max-w-lg flex-col gap-4 rounded-2xl p-6"
        onSubmit={(submit) => {
          submit.preventDefault();
          void api("/account/sub-accounts", {
            method: "POST",
            body: JSON.stringify({ account_name: name }),
          })
            .then(() => {
              setName("");
              setMessage(translate("agency.subCreated"));
              return load();
            })
            .catch((error: unknown) => {
              const code = error instanceof Error ? error.message : "";
              setMessage(code === "bundle_full" ? translate("agency.bundleFull") : sessionMessage(error));
            });
        }}
      >
        <Field label={translate("agency.name")}>
          <Input required value={name} onChange={(input) => setName(input.target.value)} />
        </Field>
        <Button type="submit" className="self-start">
          {translate("agency.create")}
        </Button>
      </form>
      <ul className="mt-8 flex max-w-3xl flex-col gap-3">
        {list?.items.map((item) => (
          <li key={item.id} className="glass flex flex-wrap items-center justify-between gap-3 rounded-2xl px-5 py-4">
            <div className="flex min-w-0 flex-col gap-1 wrap-anywhere">
              <p className="font-semibold">{item.account_name}</p>
              <Badge variant={item.suspended ? "attention" : "live"} className="self-start">
                {item.suspended ? translate("agency.suspended") : translate("agency.active")}
              </Badge>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  void api(`/account/sub-accounts/${item.id}/${item.suspended ? "restore" : "suspend"}`, { method: "POST" })
                    .then(() => load())
                    .catch((error: unknown) => setMessage(sessionMessage(error)));
                }}
              >
                {item.suspended ? translate("agency.restore") : translate("agency.suspend")}
              </Button>
              <Button type="button" variant="destructive" size="sm" onClick={() => setPending({ kind: "close-sub", item })}>
                {translate("agency.close")}
              </Button>
            </div>
          </li>
        ))}
      </ul>
      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(next) => !next && setPending(null)}
        title={confirm.title}
        description={confirm.description}
        confirmLabel={confirm.label}
        cancelLabel={translate("common.cancel")}
        confirmVariant={confirm.variant}
        onConfirm={confirm.run}
      />
    </main>
  );
}

const radioClass = "size-5 accent-primary";
