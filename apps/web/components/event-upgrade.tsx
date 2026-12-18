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
import { Button } from "@loopd/ui/components/button";
import { Card } from "@loopd/ui/components/card";
import { Input } from "@loopd/ui/components/input";
import { PlanBadge } from "@loopd/ui/components/plan-badge";
import { cn } from "@loopd/ui/lib/utils";
import { api, type EventItem } from "../lib/api";
import { errorText } from "../lib/error-text";
import { formatDate } from "../lib/format";
import { useLocale } from "../lib/locale";
import { sessionMessage, Shell, Status } from "./shell";

type Translate = ReturnType<typeof useLocale>["translate"];

function buildPlans(translate: Translate): Array<{ id: "free" | PaidPlanName; name: string; price: string; blurb: string }> {
  return [
    { id: "free", name: translate("plan.free"), price: "£0", blurb: translate("upgrade.blurbFree", { days: eventActiveDays.free }) },
    { id: "plus", name: translate("plan.plus"), price: `£${planPrices.plus.amountGbpExVat}`, blurb: translate("upgrade.blurbPlus", { days: eventActiveDays.plus }) },
    { id: "pro", name: translate("plan.pro"), price: `£${planPrices.pro.amountGbpExVat}`, blurb: translate("upgrade.blurbPro", { days: eventActiveDays.pro }) },
  ];
}
type CheckoutBusy = PaidPlanName | "addon" | "time" | null;

export function EventUpgrade({ eventId }: { eventId: string }) {
  return (
    <Shell eventId={eventId}>
      <EventUpgradeBody eventId={eventId} />
    </Shell>
  );
}

function EventUpgradeBody({ eventId }: { eventId: string }) {
  const { translate, locale } = useLocale();
  const plans = buildPlans(translate);
  const search = useSearchParams();
  const checkoutState = search.get("checkout");
  const [currentLevel, setCurrentLevel] = useState("free");
  const [eventStatus, setEventStatus] = useState("active");
  const [eventStart, setEventStart] = useState<string | null>(null);
  const [eventEnd, setEventEnd] = useState<string | null>(null);
  const [startMode, setStartMode] = useState<"now" | "later">("now");
  const [startDate, setStartDate] = useState("");
  const [message, setMessage] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState<CheckoutBusy>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    void (async () => {
      try {
        const event = await api<EventItem>(`/events/${eventId}`);
        setCurrentLevel(event.event_level);
        setEventStatus(event.event_status ?? "active");
        setEventStart(event.event_start_at ?? null);
        setEventEnd(event.event_end_at ?? null);        setMessage("");
      } catch (err) {
        setMessage(sessionMessage(err));
      } finally {
        setLoaded(true);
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
      setError("start_not_later");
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
      setError(code);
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
      setError(code);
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
      setError(code === "event_cancelled" ? translate("upgrade.eventCancelled") : code);
      setBusy(null);
    }
  }

  const showAddon = currentLevel === "free" || currentLevel === "plus";
  const timeOffer = timeAddonFor(currentLevel);
  const timeInclusive = timeAddonUnitAmountPenceInclusive(currentLevel);
  const canChooseStart = currentLevel !== "pro";
  const addonInclusive = translate("upgrade.incl", { amount: (storageAddonUnitAmountPenceInclusive() / 100).toFixed(2) });  return (
      <main className="px-5 py-8 ps-6 md:ps-12">
        <h1 className="text-3xl font-extrabold">{translate("nav.plans")}</h1>
        <p className="mt-2 max-w-xl text-base text-muted-foreground">
          {translate("upgrade.intro", { vat: Math.round(planVatRate * 100) })}
        </p>
        <div className="mt-4 flex max-w-xl flex-col gap-3">
          {checkoutState === "success" ? (
            <p role="status" className={noticeClass + " font-semibold"}>
              {translate("upgrade.paymentReceived")}
            </p>
          ) : null}
          {checkoutState === "cancel" ? (
            <p role="status" className={noticeClass}>{translate("upgrade.cancelled")}</p>
          ) : null}
          {!loaded && !message ? <Status message={translate("upgrade.loading")} /> : null}
          {message ? <Status message={message} /> : null}
          {eventStatus === "scheduled" && eventStart ? (
            <p className={noticeClass}>{translate("upgrade.startsNotice", { date: formatDate(locale, eventStart) })}</p>
          ) : null}
          {eventStatus === "suspended" ? (
            <p className={noticeClass}>{translate("upgrade.suspendedNotice")}</p>
          ) : null}
          {eventStatus === "active" && eventEnd ? (
            <p className={noticeClass}>{translate("upgrade.endsNotice", { date: formatDate(locale, eventEnd) })}</p>
          ) : null}
        </div>
        {canChooseStart ? (
          <fieldset className="glass mt-6 flex max-w-xl flex-col gap-3 rounded-2xl p-5 text-sm">
            <legend className="float-start mb-3 w-full font-semibold">{translate("upgrade.startTitle")}</legend>
            <p className="clear-both text-muted-foreground">{translate("upgrade.startHint")}</p>
            <label className="flex items-center gap-3">
              <input
                type="radio"
                name="start"
                className={radioClass}
                checked={startMode === "now"}
                onChange={() => setStartMode("now")}
              />              {translate("upgrade.startNow")}
</label>
            <label className="flex flex-wrap items-center gap-3">
              <input
                type="radio"
                name="start"
                className={radioClass}
                checked={startMode === "later"}
                onChange={() => setStartMode("later")}
              />              {translate("upgrade.startLater")}
<Input
                type="date"
                value={startDate}
                min={tomorrowUtc()}
                onChange={(change) => {
                  setStartDate(change.target.value);
                  setStartMode("later");
                }}
                className="w-auto"
              />
            </label>
          </fieldset>
        ) : null}
        <ul className="mt-6 grid max-w-4xl grid-cols-[repeat(auto-fit,minmax(14rem,1fr))] gap-4">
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
                  : translate("upgrade.incl", { amount: (fullInclusive / 100).toFixed(2) })
                : showDelta
                  ? translate("upgrade.toUpgrade", { amount: (upgradeAmount / 100).toFixed(2) })
                  : translate("upgrade.incl", { amount: (upgradeAmount / 100).toFixed(2) });
            return (
              <li key={plan.id}>
                <Card className={cn("h-full gap-2 p-5", active && "outline-3 outline-offset-2 outline-primary")}>
                  <h2>
                    <PlanBadge level={plan.id}>{plan.name}</PlanBadge>
                  </h2>
                  <p className="font-display text-3xl font-bold">{plan.price}</p>
                  {inclusive ? <p className="text-xs text-muted-foreground">{inclusive}</p> : null}
                  <p className="text-sm text-muted-foreground">{plan.blurb}</p>
                  {active ? <p className="text-sm font-semibold">{translate("upgrade.current")}</p> : null}
                  {canBuy && (plan.id === "plus" || plan.id === "pro") ? (
                    <PaidContinue plan={plan.id} busy={busy} onContinue={continueCheckout} translate={translate} />
                  ) : null}
                </Card>
              </li>
            );
          })}
        </ul>
        {showAddon ? (
          <Card className="mt-8 max-w-xl gap-2 p-5">
            <h2 className="font-bold">{translate("upgrade.storageTitle")}</h2>
            <p className="font-display text-2xl font-bold">£{storageAddon.amountGbpExVat}</p>
            <p className="text-xs text-muted-foreground">{addonInclusive}</p>
            <p className="text-sm text-muted-foreground">
              {translate("upgrade.storageBlurb", { months: storageAddon.durationMonths })}
            </p>
            <Button type="button" disabled={busy !== null} onClick={() => void continueAddonCheckout()} className="mt-2 self-start">
              {busy === "addon" ? translate("bundle.starting") : translate("upgrade.buyStorage")}
            </Button>
          </Card>
        ) : null}
        {timeOffer && timeInclusive !== null && eventStatus !== "cancelled" ? (
          <Card className="mt-8 max-w-xl gap-2 p-5">
            <h2 className="font-bold">{translate("upgrade.timeTitle")}</h2>
            <p className="font-display text-2xl font-bold">£{timeOffer.amountGbpExVat}</p>
            <p className="text-xs text-muted-foreground">{translate("upgrade.incl", { amount: (timeInclusive / 100).toFixed(2) })}</p>
            <p className="text-sm text-muted-foreground">
              {translate("upgrade.timeBlurb", { days: timeOffer.days })}
            </p>
            <Button type="button" disabled={busy !== null} onClick={() => void continueTimeCheckout()} className="mt-2 self-start">
              {busy === "time" ? translate("bundle.starting") : translate("upgrade.addDays", { days: timeOffer.days })}
            </Button>
          </Card>
        ) : null}
        {error ? <p role="alert" className="mt-4 text-sm font-semibold text-destructive">{errorText(translate, error)}</p> : null}
        <Link href={`/events/${eventId}/settings`} className="mt-6 inline-block text-sm font-semibold text-primary underline-offset-4 hover:underline">          {translate("upgrade.backToSettings")}
</Link>      </main>
  );
}

const noticeClass = "glass rounded-xl px-4 py-3 text-sm text-foreground";
const radioClass = "size-5 accent-primary";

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
  busy,  onContinue,
  translate,
}: {
  plan: PaidPlanName;
  busy: CheckoutBusy;
  onContinue: (plan: PaidPlanName) => Promise<void>;
  translate: Translate;
}) {
  return (
    <Button type="button" disabled={busy !== null} onClick={() => void onContinue(plan)} className="mt-2 self-start">
      {busy === plan ? translate("bundle.starting") : translate("upgrade.continue")}
    </Button>
  );
}
