"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import {
  eventActiveDays,
  planPrices,
  planUnitAmountPenceInclusive,
  planUpgradeAmountPenceInclusive,
  planVatRate,
  storageAddon,
  storageAddonUnitAmountPenceInclusive,
  timeAddonFor,
  timeAddonUnitAmountPenceInclusive,
  type PaidPlanName,
} from "@loopd/domain";
import { api, type EventItem } from "../lib/api";
import { sessionMessage, Shell, Status } from "./shell";

const plans: Array<{
  id: "free" | PaidPlanName;
  name: string;
  price: string;
  blurb: string;
}> = [
  { id: "free", name: "Free", price: "£0", blurb: `100 items or 1 GB. Active for ${eventActiveDays.free} days from today.` },
  { id: "plus", name: "Plus", price: `£${planPrices.plus.amountGbpExVat}`, blurb: `500 items or 10 GB. Active for ${eventActiveDays.plus} days from the start date.` },
  { id: "pro", name: "Pro", price: `£${planPrices.pro.amountGbpExVat}`, blurb: `Unlimited items and storage. Active for ${eventActiveDays.pro} days from the start date.` },
];

type CheckoutBusy = PaidPlanName | "addon" | "time" | null;

export function EventUpgrade({ eventId }: { eventId: string }) {
  const search = useSearchParams();
  const checkoutState = search.get("checkout");
  const [currentLevel, setCurrentLevel] = useState("free");
  const [eventStatus, setEventStatus] = useState("active");
  const [eventStart, setEventStart] = useState<string | null>(null);
  const [eventEnd, setEventEnd] = useState<string | null>(null);
  const [startMode, setStartMode] = useState<"now" | "later">("now");
  const [startDate, setStartDate] = useState("");
  const [message, setMessage] = useState("Loading plans");
  const [busy, setBusy] = useState<CheckoutBusy>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    void (async () => {
      try {
        const event = await api<EventItem>(`/events/${eventId}`);
        setCurrentLevel(event.event_level);
        setEventStatus(event.event_status ?? "active");
        setEventStart(event.event_start_at ?? null);
        setEventEnd(event.event_end_at ?? null);
        setMessage("");
      } catch (err) {
        setMessage(sessionMessage(err));
      }
    })();
  }, [eventId, checkoutState]);

  function chosenStart(): string | null {
    if (startMode === "now") {
      return "now";
    }
    const today = new Date().toISOString().slice(0, 10);
    if (!startDate || startDate <= today) {
      return null;
    }
    return startDate;
  }

  async function continueCheckout(plan: PaidPlanName) {
    const start = chosenStart();
    if (!start) {
      setError("Choose a start date after today.");
      return;
    }
    setBusy(plan);
    setError("");
    try {
      const body = await api<{ checkout_url: string }>(`/events/${eventId}/checkout`, {
        method: "POST",
        body: JSON.stringify({ plan, start }),
      });
      window.location.assign(body.checkout_url);
    } catch (err) {
      const code = err instanceof Error ? err.message : "checkout_failed";
      setError(
        code === "plan_not_upgrade"
          ? "That plan is already active or lower."
          : code === "start_not_later"
            ? "Choose a start date after today."
            : code,
      );
      setBusy(null);
    }
  }

  async function continueAddonCheckout() {
    setBusy("addon");
    setError("");
    try {
      const body = await api<{ checkout_url: string }>(`/events/${eventId}/addon/checkout`, {
        method: "POST",
      });
      window.location.assign(body.checkout_url);
    } catch (err) {
      const code = err instanceof Error ? err.message : "checkout_failed";
      setError(code === "addon_not_available" ? "Storage add-on is only for Free or Plus events." : code);
      setBusy(null);
    }
  }

  async function continueTimeCheckout() {
    setBusy("time");
    setError("");
    try {
      const body = await api<{ checkout_url: string }>(`/events/${eventId}/time-addon/checkout`, {
        method: "POST",
      });
      window.location.assign(body.checkout_url);
    } catch (err) {
      const code = err instanceof Error ? err.message : "checkout_failed";
      setError(code === "event_cancelled" ? "A cancelled event cannot be extended." : code);
      setBusy(null);
    }
  }

  const showAddon = currentLevel === "free" || currentLevel === "plus";
  const timeOffer = timeAddonFor(currentLevel);
  const timeInclusive = timeAddonUnitAmountPenceInclusive(currentLevel);
  const canChooseStart = currentLevel !== "pro";
  const addonInclusive = `£${(storageAddonUnitAmountPenceInclusive() / 100).toFixed(2)} incl. VAT`;

  return (
    <Shell eventId={eventId}>
      <main className="px-5 py-8 md:pl-[45px]">
        <h1 className="text-[28px] font-extrabold">Plans</h1>
        <p className="mt-2 max-w-xl text-[#666666]">
          Prices are before VAT at {Math.round(planVatRate * 100)} percent. Continue opens Stripe Checkout for this
          event only.
        </p>
        {checkoutState === "success" ? (
          <p className="mt-4 text-sm font-semibold text-[#0a7a3e]">
            Payment received. Your plan updates when Stripe confirms the webhook.
          </p>
        ) : null}
        {checkoutState === "cancel" ? (
          <p className="mt-4 text-sm text-[#666666]">Checkout cancelled. Your plan is unchanged.</p>
        ) : null}
        {message ? <Status message={message} /> : null}
        {eventStatus === "scheduled" && eventStart ? (
          <p className="mt-4 text-sm text-[#666666]">
            Starts {new Date(eventStart).toLocaleDateString()}. Uploads open on that date.
          </p>
        ) : null}
        {eventStatus === "suspended" ? (
          <p className="mt-4 text-sm text-[#666666]">
            This event is suspended. A time add-on opens it again until the new end date.
          </p>
        ) : null}
        {eventStatus === "active" && eventEnd ? (
          <p className="mt-4 text-sm text-[#666666]">Ends {new Date(eventEnd).toLocaleDateString()}.</p>
        ) : null}
        {canChooseStart ? (
          <fieldset className="mt-6 max-w-xl text-sm">
            <legend className="font-semibold">Start date for Plus or Pro</legend>
            <p className="mt-1 text-[#666666]">Free always starts today. Plus and Pro can start now or on a later date, and can be paid before they start.</p>
            <label className="mt-3 flex items-center gap-2">
              <input
                type="radio"
                name="start"
                checked={startMode === "now"}
                onChange={() => setStartMode("now")}
              />
              Start now
            </label>
            <label className="mt-2 flex items-center gap-2">
              <input
                type="radio"
                name="start"
                checked={startMode === "later"}
                onChange={() => setStartMode("later")}
              />
              Start on a later date
              <input
                type="date"
                value={startDate}
                min={tomorrowUtc()}
                onChange={(change) => {
                  setStartDate(change.target.value);
                  setStartMode("later");
                }}
                className="rounded-md border border-[#e5e5e5] px-2 py-1"
              />
            </label>
          </fieldset>
        ) : null}
        <ul className="mt-6 grid max-w-3xl gap-4 md:grid-cols-3">
          {plans.map((plan) => {
            const active = currentLevel === plan.id;
            const canBuy = plan.id !== "free" && planRankAbove(currentLevel, plan.id);
            const upgradeAmount =
              plan.id === "free" ? null : planUpgradeAmountPenceInclusive(currentLevel, plan.id);
            const fullInclusive =
              plan.id === "free" ? null : planUnitAmountPenceInclusive(plan.id);
            const showDelta =
              canBuy && upgradeAmount !== null && fullInclusive !== null && upgradeAmount < fullInclusive;
            const inclusive =
              upgradeAmount === null
                ? fullInclusive === null
                  ? null
                  : `£${(fullInclusive / 100).toFixed(2)} incl. VAT`
                : showDelta
                  ? `£${(upgradeAmount / 100).toFixed(2)} to upgrade (incl. VAT)`
                  : `£${(upgradeAmount / 100).toFixed(2)} incl. VAT`;
            return (
              <li key={plan.id} className="rounded-lg border border-[#e5e5e5] p-4">
                <h2 className="font-bold">{plan.name}</h2>
                <p className="mt-1 text-lg">{plan.price}</p>
                {inclusive ? <p className="text-xs text-[#666666]">{inclusive}</p> : null}
                <p className="mt-2 text-sm text-[#666666]">{plan.blurb}</p>
                {active ? <p className="mt-4 text-sm font-semibold">Current plan</p> : null}
                {canBuy && (plan.id === "plus" || plan.id === "pro") ? (
                  <PaidContinue plan={plan.id} busy={busy} onContinue={continueCheckout} />
                ) : null}
              </li>
            );
          })}
        </ul>
        {showAddon ? (
          <section className="mt-8 max-w-xl rounded-lg border border-[#e5e5e5] p-4">
            <h2 className="font-bold">{storageAddon.label}</h2>
            <p className="mt-1 text-lg">£{storageAddon.amountGbpExVat}</p>
            <p className="text-xs text-[#666666]">{addonInclusive}</p>
            <p className="mt-2 text-sm text-[#666666]">
              Adds 10 GB for {storageAddon.durationMonths} months. Does not change the plan or item cap.
            </p>
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => void continueAddonCheckout()}
              className="mt-4 rounded-md bg-[#fd0890] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            >
              {busy === "addon" ? "Starting…" : "Buy storage add-on"}
            </button>
          </section>
        ) : null}
        {timeOffer && timeInclusive !== null && eventStatus !== "cancelled" ? (
          <section className="mt-8 max-w-xl rounded-lg border border-[#e5e5e5] p-4">
            <h2 className="font-bold">{timeOffer.label}</h2>
            <p className="mt-1 text-lg">£{timeOffer.amountGbpExVat}</p>
            <p className="text-xs text-[#666666]">£{(timeInclusive / 100).toFixed(2)} incl. VAT</p>
            <p className="mt-2 text-sm text-[#666666]">
              Adds {timeOffer.days} days. Does not change the plan or storage. A suspended event becomes active again.
            </p>
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => void continueTimeCheckout()}
              className="mt-4 rounded-md bg-[#fd0890] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            >
              {busy === "time" ? "Starting…" : `Add ${timeOffer.days} days`}
            </button>
          </section>
        ) : null}
        {error ? <p className="mt-4 text-sm text-[#b00020]">{error}</p> : null}
        <Link href={`/events/${eventId}/settings`} className="mt-6 inline-block text-sm font-semibold text-[#fd0890]">
          Back to settings
        </Link>
      </main>
    </Shell>
  );
}

function tomorrowUtc(): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}

function planRankAbove(current: string, target: PaidPlanName): boolean {
  const rank = (level: string) => (level === "pro" ? 2 : level === "plus" ? 1 : 0);
  return rank(target) > rank(current);
}

function PaidContinue({
  plan,
  busy,
  onContinue,
}: {
  plan: PaidPlanName;
  busy: CheckoutBusy;
  onContinue: (plan: PaidPlanName) => Promise<void>;
}) {
  return (
    <button
      type="button"
      disabled={busy !== null}
      onClick={() => void onContinue(plan)}
      className="mt-4 rounded-md bg-[#fd0890] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
    >
      {busy === plan ? "Starting…" : "Continue"}
    </button>
  );
}
