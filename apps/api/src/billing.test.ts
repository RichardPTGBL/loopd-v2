import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";
import {
  agencyBundleDowngradeRefundPenceInclusive,
  agencyBundleUpgradeAmountPenceInclusive,
  agencyBundles,
  agencyBundleUnitAmountPenceInclusive,
  planConfig,
  planUnitAmountPenceInclusive,
  planUpgradeAmountPenceInclusive,
  storageAddon,
  storageAddonUnitAmountPenceInclusive,
} from "@loopd/domain";
import { createServer } from "./server";
import { applyCheckoutCompleted, type StripeBilling } from "./billing";
import { createPool, migrate } from "./db";
import { createMemoryStore } from "./objects";
import { runRetention } from "./retention";
import { signSession } from "./session";

const databaseUrl = process.env.DATABASE_URL ?? "postgres://loopd:loopd@localhost:5432/loopd";
const pool = createPool(databaseUrl);
const sessionSecret = "test-session-billing";
const ownerId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const otherId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const agencyId = "a1111111-1111-4111-8111-111111111111";
const subOwnerId = "a2222222-2222-4222-8222-222222222222";

test.before(async () => {
  await migrate(pool);
});

test.beforeEach(async () => {
  await pool.query(
    `truncate table agency_billing_notice, agency_bundle_checkout, event_addon_checkout, event_addon, event_plan_checkout, event_guest, event_audit, event_invite, oauth_access_token, oauth_grant, oauth_code, oauth_client, event_editor, user_asset, event_folder, event, account, auth_session, auth_account, auth_verification, auth_user cascade`,
  );
  await pool.query(`insert into account (id, account_name) values ($1, 'Owner'), ($2, 'Other')`, [
    ownerId,
    otherId,
  ]);
});

test.after(async () => {
  await pool.end();
});

function mockStripe(
  sessions: Array<{
    id: string;
    metadata: Record<string, string>;
    mode?: string;
  }> = [],
): StripeBilling {
  return {
    async ensureCustomer(input) {
      return { id: input.existingCustomerId ?? `cus_${input.accountId.slice(0, 8)}` };
    },
    async createCheckoutSession(input) {
      const id = `cs_test_${sessions.length + 1}`;
      sessions.push({ id, metadata: { ...input.metadata }, mode: input.mode ?? "payment" });
      return {
        id,
        url: `https://checkout.stripe.test/${id}`,
        customerId: input.customerId ?? "cus_test",
        subscriptionId: input.mode === "subscription" ? `sub_${id}` : null,
      };
    },
    async createBillingPortalSession(input) {
      return { url: `https://billing.stripe.test/${input.customerId}` };
    },
    async updateSubscriptionPrice(input) {
      return { subscriptionId: input.subscriptionId, priceId: `price_${input.amountPence}` };
    },
    async refundSubscriptionCredit() {
      return { refundId: "re_test" };
    },
    async cancelSubscription() {},
    async cancelSubscriptionAtPeriodEnd() {},
    constructWebhookEvent(rawBody, signature) {
      assert.equal(signature, "sig_test");
      return JSON.parse(typeof rawBody === "string" ? rawBody : rawBody.toString("utf8"));
    },
  };
}

test("owner checkout creates a Stripe session and webhook upgrades the event", async () => {
  const sessions: Array<{ id: string; metadata: Record<string, string>; mode?: string }> = [];
  const stripe = mockStripe(sessions);

  const app = await createServer({
    pool,
    sessionSecret,
    objectStore: createMemoryStore(),
    stripe,
    webUrl: "http://127.0.0.1:3000",
  });
  const owner = cookie(ownerId);
  const created = await app.inject({
    method: "POST",
    url: "/events",
    headers: { cookie: owner },
    payload: { event_name: "Wedding" },
  });
  assert.equal(created.statusCode, 201);
  const event = created.json() as { event_id: string; event_uuid: string; event_level: string };
  assert.equal(event.event_level, "free");

  const checkout = await app.inject({
    method: "POST",
    url: `/events/${event.event_id}/checkout`,
    headers: { cookie: owner },
    payload: { plan: "plus" },
  });
  assert.equal(checkout.statusCode, 200);
  assert.equal(checkout.json().plan, "plus");
  assert.equal(checkout.json().amount_pence, planUnitAmountPenceInclusive("plus"));
  assert.match(checkout.json().checkout_url, /^https:\/\/checkout\.stripe\.test\//);

  const forbidden = await app.inject({
    method: "POST",
    url: `/events/${event.event_id}/checkout`,
    headers: { cookie: cookie(otherId) },
    payload: { plan: "plus" },
  });
  assert.equal(forbidden.statusCode, 403);

  const session = sessions[0];
  const webhookBody = JSON.stringify({
    id: "evt_1",
    type: "checkout.session.completed",
    data: {
      object: {
        id: session.id,
        payment_status: "paid",
        metadata: session.metadata,
      },
    },
  });
  const webhook = await app.inject({
    method: "POST",
    url: "/webhooks/stripe",
    headers: { "content-type": "application/json", "stripe-signature": "sig_test" },
    payload: webhookBody,
  });
  assert.equal(webhook.statusCode, 200);

  const after = await pool.query<{ event_level: string }>(
    `select event_level from event where event_uuid = $1`,
    [event.event_uuid],
  );
  assert.equal(after.rows[0]?.event_level, "plus");

  const upgradeToPro = await app.inject({
    method: "POST",
    url: `/events/${event.event_id}/checkout`,
    headers: { cookie: owner },
    payload: { plan: "pro" },
  });
  assert.equal(upgradeToPro.statusCode, 200);
  assert.equal(upgradeToPro.json().plan, "pro");
  assert.equal(
    upgradeToPro.json().amount_pence,
    planUpgradeAmountPenceInclusive("plus", "pro"),
  );
  assert.equal(
    upgradeToPro.json().amount_pence,
    planUnitAmountPenceInclusive("pro") - planUnitAmountPenceInclusive("plus"),
  );

  const replay = await applyCheckoutCompleted(pool, {
    id: session.id,
    payment_status: "paid",
    metadata: session.metadata,
  });
  assert.equal(replay, "ignored");

  const unpaid = await applyCheckoutCompleted(pool, {
    id: "cs_unpaid",
    payment_status: "unpaid",
    metadata: session.metadata,
  });
  assert.equal(unpaid, "ignored");

  await app.close();
});

test("expired checkout does not change event_level", async () => {
  const stripe = mockStripe();
  const originalCreate = stripe.createCheckoutSession.bind(stripe);
  stripe.createCheckoutSession = async (input) => {
    await originalCreate(input);
    return { id: "cs_expire", url: "https://checkout.stripe.test/cs_expire" };
  };
  stripe.constructWebhookEvent = (rawBody) =>
    JSON.parse(typeof rawBody === "string" ? rawBody : rawBody.toString("utf8"));
  const app = await createServer({
    pool,
    sessionSecret,
    objectStore: createMemoryStore(),
    stripe,
    webUrl: "http://127.0.0.1:3000",
  });
  const owner = cookie(ownerId);
  const created = await app.inject({
    method: "POST",
    url: "/events",
    headers: { cookie: owner },
    payload: { event_name: "Party" },
  });
  const event = created.json() as { event_id: string; event_uuid: string };
  await app.inject({
    method: "POST",
    url: `/events/${event.event_id}/checkout`,
    headers: { cookie: owner },
    payload: { plan: "pro" },
  });

  const expired = await app.inject({
    method: "POST",
    url: "/webhooks/stripe",
    headers: { "content-type": "application/json", "stripe-signature": "sig" },
    payload: JSON.stringify({
      id: "evt_exp",
      type: "checkout.session.expired",
      data: { object: { id: "cs_expire" } },
    }),
  });
  assert.equal(expired.statusCode, 200);
  const level = await pool.query<{ event_level: string; status: string }>(
    `select e.event_level, c.status
     from event e
     join event_plan_checkout c on c.event_uuid = e.event_uuid
     where e.event_uuid = $1`,
    [event.event_uuid],
  );
  assert.equal(level.rows[0]?.event_level, "free");
  assert.equal(level.rows[0]?.status, "expired");
  await app.close();
});

test("storage addon checkout webhook inserts event_addon and raises the storage cap", async () => {
  const sessions: Array<{ id: string; metadata: Record<string, string>; mode?: string }> = [];
  const stripe = mockStripe(sessions);
  const store = createMemoryStore();
  const app = await createServer({
    pool,
    sessionSecret,
    objectStore: store,
    stripe,
    webUrl: "http://127.0.0.1:3000",
    plans: { free: { ...planConfig.free, storageBytes: 1 } },
  });
  const owner = cookie(ownerId);
  const created = await app.inject({
    method: "POST",
    url: "/events",
    headers: { cookie: owner },
    payload: { event_name: "Addon party" },
  });
  const event = created.json() as { event_id: string; event_uuid: string };

  const addonCheckout = await app.inject({
    method: "POST",
    url: `/events/${event.event_id}/addon/checkout`,
    headers: { cookie: owner },
  });
  assert.equal(addonCheckout.statusCode, 200);
  assert.equal(addonCheckout.json().amount_pence, storageAddonUnitAmountPenceInclusive());
  assert.equal(addonCheckout.json().bytes, storageAddon.bytes);

  const overCap = await upload(app, owner, event.event_id, await jpeg(40));
  assert.equal(overCap.statusCode, 400);
  assert.equal(overCap.json().error, "storage_cap");

  const session = sessions[0];
  const webhook = await app.inject({
    method: "POST",
    url: "/webhooks/stripe",
    headers: { "content-type": "application/json", "stripe-signature": "sig_test" },
    payload: JSON.stringify({
      id: "evt_addon",
      type: "checkout.session.completed",
      data: {
        object: {
          id: session.id,
          payment_status: "paid",
          metadata: session.metadata,
        },
      },
    }),
  });
  assert.equal(webhook.statusCode, 200);
  assert.equal(session.metadata.product_kind, "storage_addon");

  const addon = await pool.query<{ bytes: string; payment_id: string }>(
    `select bytes::text as bytes, payment_id from event_addon where event_uuid = $1`,
    [event.event_uuid],
  );
  assert.equal(addon.rows.length, 1);
  assert.equal(Number(addon.rows[0]?.bytes), storageAddon.bytes);
  assert.equal(addon.rows[0]?.payment_id, session.id);

  const after = await upload(app, owner, event.event_id, await jpeg(40));
  assert.equal(after.statusCode, 201);

  await pool.query(`update event set event_level = 'pro' where event_uuid = $1`, [event.event_uuid]);
  const proBlocked = await app.inject({
    method: "POST",
    url: `/events/${event.event_id}/addon/checkout`,
    headers: { cookie: owner },
  });
  assert.equal(proBlocked.statusCode, 400);
  assert.equal(proBlocked.json().error, "addon_not_available");

  await app.close();
});

test("agency checkout webhook sets bundle_size and upload rejects over bundle storage", async () => {
  const sessions: Array<{ id: string; metadata: Record<string, string>; mode?: string }> = [];
  const stripe = mockStripe(sessions);
  await pool.query(
    `insert into account (id, account_name, kind, bundle_size)
     values ($1, 'Agency', 'agency', null)`,
    [agencyId],
  );
  await pool.query(
    `insert into account (id, account_name, kind, parent_account_id)
     values ($1, 'Sub', 'owner', $2)`,
    [subOwnerId, agencyId],
  );

  // Tiny bundle cap so integer user_asset.bytes can fill it in tests.
  const tinyAgencyBundles = {
    5: { ...agencyBundles[5], storageBytes: 1_000 },
    10: agencyBundles[10],
    20: agencyBundles[20],
  };
  const app = await createServer({
    pool,
    sessionSecret,
    objectStore: createMemoryStore(),
    stripe,
    webUrl: "http://127.0.0.1:3000",
    plans: { free: { ...planConfig.free, storageBytes: 100_000_000 } },
    agencyBundles: tinyAgencyBundles,
  });

  const agency = cookie(agencyId);
  const checkout = await app.inject({
    method: "POST",
    url: "/agency/checkout",
    headers: { cookie: agency },
    payload: { bundle_size: 5 },
  });
  assert.equal(checkout.statusCode, 200);
  assert.equal(checkout.json().bundle_size, 5);
  assert.equal(checkout.json().billing_interval, "monthly");
  assert.equal(checkout.json().amount_pence, agencyBundleUnitAmountPenceInclusive(5, "monthly"));

  const session = sessions[0];
  assert.equal(session.metadata.product_kind, "agency_bundle");
  assert.equal(session.mode, "subscription");
  const webhook = await app.inject({
    method: "POST",
    url: "/webhooks/stripe",
    headers: { "content-type": "application/json", "stripe-signature": "sig_test" },
    payload: JSON.stringify({
      id: "evt_agency",
      type: "checkout.session.completed",
      data: {
        object: {
          id: session.id,
          mode: "subscription",
          payment_status: "paid",
          customer: "cus_agency",
          subscription: "sub_agency",
          metadata: session.metadata,
        },
      },
    }),
  });
  assert.equal(webhook.statusCode, 200);

  const account = await pool.query<{
    kind: string;
    bundle_size: number;
    bundle_interval: string;
    stripe_customer_id: string | null;
    stripe_subscription_id: string | null;
  }>(
    `select kind, bundle_size, bundle_interval, stripe_customer_id, stripe_subscription_id
     from account where id = $1`,
    [agencyId],
  );
  assert.equal(account.rows[0]?.kind, "agency");
  assert.equal(account.rows[0]?.bundle_size, 5);
  assert.equal(account.rows[0]?.bundle_interval, "monthly");
  assert.equal(account.rows[0]?.stripe_customer_id, "cus_agency");
  assert.equal(account.rows[0]?.stripe_subscription_id, "sub_agency");

  const eventUuid = "b3333333-3333-4333-8333-333333333333";
  await pool.query(
    `insert into event (event_uuid, owner_uuid, event_id, event_name)
     values ($1, $2, 'subevt01', 'Sub event')`,
    [eventUuid, subOwnerId],
  );
  await pool.query(
    `insert into user_asset (
       id, account_id, event_uuid, event_id, filename, content_type, mime_type, bytes, object_key
     ) values ($1, $2, $3, 'subevt01', 'fill.bin', 'photo', 'image/jpeg', $4, 'fill-key')`,
    ["b4444444-4444-4444-8444-444444444444", subOwnerId, eventUuid, 900],
  );

  const sub = cookie(subOwnerId);
  const overBundle = await upload(app, sub, "subevt01", await jpeg(40));
  assert.equal(overBundle.statusCode, 400);
  assert.equal(overBundle.json().error, "agency_storage_cap");

  await app.close();
});

test("agency annual purchase and mid-term upgrade charge pro-rata with partial month full", async () => {
  const sessions: Array<{ id: string; metadata: Record<string, string>; mode?: string }> = [];
  const stripe = mockStripe(sessions);
  await pool.query(
    `insert into account (id, account_name, kind)
     values ($1, 'Annual Agency', 'owner')`,
    [agencyId],
  );
  const app = await createServer({
    pool,
    sessionSecret,
    objectStore: createMemoryStore(),
    stripe,
    webUrl: "http://127.0.0.1:3000",
  });
  const agency = cookie(agencyId);

  const purchase = await app.inject({
    method: "POST",
    url: "/agency/checkout",
    headers: { cookie: agency },
    payload: { bundle_size: 5, billing_interval: "annual" },
  });
  assert.equal(purchase.statusCode, 200);
  assert.equal(purchase.json().billing_interval, "annual");
  assert.equal(purchase.json().checkout_kind, "purchase");
  assert.equal(purchase.json().amount_pence, agencyBundleUnitAmountPenceInclusive(5, "annual"));

  assert.equal(sessions[0].mode, "subscription");
  const paid = await app.inject({
    method: "POST",
    url: "/webhooks/stripe",
    headers: { "content-type": "application/json", "stripe-signature": "sig_test" },
    payload: JSON.stringify({
      id: "evt_agency_annual",
      type: "checkout.session.completed",
      data: {
        object: {
          id: sessions[0].id,
          mode: "subscription",
          payment_status: "paid",
          customer: "cus_annual",
          subscription: "sub_annual",
          metadata: sessions[0].metadata,
        },
      },
    }),
  });
  assert.equal(paid.statusCode, 200);

  // Start ~2 months ago so upgrade is mid-term (partial current month counts as full).
  const now = new Date();
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 2, 15));
  const end = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 12, start.getUTCDate()));
  await pool.query(
    `update account set bundle_period_start = $2, bundle_period_end = $3 where id = $1`,
    [agencyId, start, end],
  );

  const expectedUpgrade = agencyBundleUpgradeAmountPenceInclusive({
    fromSize: 5,
    toSize: 10,
    periodStart: start,
    periodEnd: end,
    now,
  });
  assert.ok(expectedUpgrade && expectedUpgrade > 0);

  const upgrade = await app.inject({
    method: "POST",
    url: "/agency/checkout",
    headers: { cookie: agency },
    payload: { bundle_size: 10, billing_interval: "annual" },
  });
  assert.equal(upgrade.statusCode, 200);
  assert.equal(upgrade.json().checkout_kind, "upgrade");
  assert.equal(upgrade.json().amount_pence, expectedUpgrade);

  const upgradePaid = await app.inject({
    method: "POST",
    url: "/webhooks/stripe",
    headers: { "content-type": "application/json", "stripe-signature": "sig_test" },
    payload: JSON.stringify({
      id: "evt_agency_upgrade",
      type: "checkout.session.completed",
      data: {
        object: {
          id: sessions[1].id,
          payment_status: "paid",
          metadata: sessions[1].metadata,
        },
      },
    }),
  });
  assert.equal(upgradePaid.statusCode, 200);
  const upgraded = await pool.query<{ bundle_size: number }>(
    `select bundle_size from account where id = $1`,
    [agencyId],
  );
  assert.equal(upgraded.rows[0]?.bundle_size, 10);

  await app.close();
});

test("agency downgrade blocked when seats or storage exceed target", async () => {
  const refunds: Array<{ amountPence: number }> = [];
  const priceUpdates: Array<{ amountPence: number }> = [];
  const stripe = mockStripe();
  stripe.refundSubscriptionCredit = async (input) => {
    refunds.push({ amountPence: input.amountPence });
    return { refundId: "re_block" };
  };
  stripe.updateSubscriptionPrice = async (input) => {
    priceUpdates.push({ amountPence: input.amountPence });
    return { subscriptionId: input.subscriptionId, priceId: "price_block" };
  };

  await pool.query(
    `insert into account (
       id, account_name, kind, bundle_size, bundle_interval,
       stripe_subscription_id, stripe_customer_id
     ) values ($1, 'Agency', 'agency', 10, 'monthly', 'sub_block', 'cus_block')`,
    [agencyId],
  );
  for (let i = 0; i < 6; i += 1) {
    await pool.query(
      `insert into account (id, account_name, kind, parent_account_id)
       values ($1, $2, 'owner', $3)`,
      [`d${i}111111-1111-4111-8111-111111111111`, `Sub ${i}`, agencyId],
    );
  }

  const app = await createServer({
    pool,
    sessionSecret,
    objectStore: createMemoryStore(),
    stripe,
    webUrl: "http://127.0.0.1:3000",
  });
  const overSeats = await app.inject({
    method: "POST",
    url: "/agency/checkout",
    headers: { cookie: cookie(agencyId) },
    payload: { bundle_size: 5, billing_interval: "monthly" },
  });
  assert.equal(overSeats.statusCode, 400);
  assert.equal(overSeats.json().error, "downgrade_limits_exceeded");
  assert.equal(overSeats.json().used_seats, 6);
  assert.equal(overSeats.json().seat_cap, 5);
  assert.equal(refunds.length, 0);
  assert.equal(priceUpdates.length, 0);

  await app.close();

  await pool.query(`update account set closed_at = now() where parent_account_id = $1`, [agencyId]);
  await pool.query(
    `insert into account (id, account_name, kind, parent_account_id)
     values ($1, 'Keep', 'owner', $2)`,
    [subOwnerId, agencyId],
  );
  const eventUuid = "d5555555-5555-4555-8555-555555555555";
  await pool.query(
    `insert into event (event_uuid, owner_uuid, event_id, event_name)
     values ($1, $2, 'downstor', 'Storage')`,
    [eventUuid, subOwnerId],
  );
  await pool.query(
    `insert into user_asset (
       id, account_id, event_uuid, event_id, filename, content_type, mime_type, bytes, object_key
     ) values ($1, $2, $3, 'downstor', 'big.bin', 'photo', 'image/jpeg', $4, 'big-key')`,
    ["d6666666-6666-4666-8666-666666666666", subOwnerId, eventUuid, 2_000],
  );

  const tinyTarget = {
    5: { ...agencyBundles[5], storageBytes: 1_000 },
    10: agencyBundles[10],
    20: agencyBundles[20],
  };
  const storageApp = await createServer({
    pool,
    sessionSecret,
    objectStore: createMemoryStore(),
    stripe,
    webUrl: "http://127.0.0.1:3000",
    agencyBundles: tinyTarget,
  });
  const overStorage = await storageApp.inject({
    method: "POST",
    url: "/agency/checkout",
    headers: { cookie: cookie(agencyId) },
    payload: { bundle_size: 5, billing_interval: "monthly" },
  });
  assert.equal(overStorage.statusCode, 400);
  assert.equal(overStorage.json().error, "downgrade_limits_exceeded");
  assert.equal(overStorage.json().storage_cap_bytes, 1_000);
  assert.equal(overStorage.json().used_storage_bytes, 2_000);
  assert.equal(refunds.length, 0);

  await storageApp.close();
});
test("agency monthly downgrade applies with zero refund; annual refunds delta", async () => {
  const refunds: Array<{ amountPence: number; subscriptionId: string }> = [];
  const priceUpdates: Array<{ amountPence: number; recurringInterval: string }> = [];
  const stripe = mockStripe();
  stripe.refundSubscriptionCredit = async (input) => {
    refunds.push({ amountPence: input.amountPence, subscriptionId: input.subscriptionId });
    return { refundId: "re_down" };
  };
  stripe.updateSubscriptionPrice = async (input) => {
    priceUpdates.push({
      amountPence: input.amountPence,
      recurringInterval: input.recurringInterval,
    });
    return { subscriptionId: input.subscriptionId, priceId: `price_${input.amountPence}` };
  };

  const now = new Date();
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 2, 1));
  const end = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 12, start.getUTCDate()));

  await pool.query(
    `insert into account (
       id, account_name, kind, bundle_size, bundle_interval,
       bundle_period_start, bundle_period_end,
       stripe_subscription_id, stripe_customer_id
     ) values ($1, 'Agency', 'agency', 10, 'monthly', $2, $3, 'sub_month', 'cus_month')`,
    [agencyId, start, end],
  );

  const app = await createServer({
    pool,
    sessionSecret,
    objectStore: createMemoryStore(),
    stripe,
    webUrl: "http://127.0.0.1:3000",
  });

  const monthly = await app.inject({
    method: "POST",
    url: "/agency/checkout",
    headers: { cookie: cookie(agencyId) },
    payload: { bundle_size: 5, billing_interval: "monthly" },
  });
  assert.equal(monthly.statusCode, 200);
  assert.equal(monthly.json().applied, true);
  assert.equal(monthly.json().checkout_kind, "downgrade");
  assert.equal(monthly.json().refund_pence, 0);
  assert.equal(refunds.length, 0);
  assert.equal(priceUpdates.length, 1);
  assert.equal(priceUpdates[0]?.recurringInterval, "month");
  assert.equal(
    priceUpdates[0]?.amountPence,
    agencyBundleUnitAmountPenceInclusive(5, "monthly"),
  );

  const afterMonthly = await pool.query<{ bundle_size: number }>(
    `select bundle_size from account where id = $1`,
    [agencyId],
  );
  assert.equal(afterMonthly.rows[0]?.bundle_size, 5);

  await pool.query(
    `update account
     set bundle_size = 10, bundle_interval = 'annual',
         bundle_period_start = $2, bundle_period_end = $3,
         stripe_subscription_id = 'sub_annual_down'
     where id = $1`,
    [agencyId, start, end],
  );

  const expectedRefund = agencyBundleDowngradeRefundPenceInclusive({
    fromSize: 10,
    toSize: 5,
    periodStart: start,
    periodEnd: end,
    now,
  });
  assert.ok(expectedRefund && expectedRefund > 0);

  const annual = await app.inject({
    method: "POST",
    url: "/agency/checkout",
    headers: { cookie: cookie(agencyId) },
    payload: { bundle_size: 5, billing_interval: "annual" },
  });
  assert.equal(annual.statusCode, 200);
  assert.equal(annual.json().refund_pence, expectedRefund);
  assert.equal(refunds.length, 1);
  assert.equal(refunds[0]?.amountPence, expectedRefund);
  assert.equal(refunds[0]?.subscriptionId, "sub_annual_down");
  assert.equal(priceUpdates.at(-1)?.recurringInterval, "year");

  const afterAnnual = await pool.query<{
    bundle_size: number;
    bundle_period_end: Date;
  }>(`select bundle_size, bundle_period_end from account where id = $1`, [agencyId]);
  assert.equal(afterAnnual.rows[0]?.bundle_size, 5);
  assert.equal(afterAnnual.rows[0]?.bundle_period_end.getTime(), end.getTime());

  await app.close();
});

test("retention purges soft-deleted assets and abandoned video sources", async () => {
  const store = createMemoryStore();
  const eventUuid = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
  await pool.query(
    `insert into event (event_uuid, owner_uuid, event_id, event_name)
     values ($1, $2, 'abcd1234', 'Cleanup')`,
    [eventUuid, ownerId],
  );
  const softId = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
  const tempId = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";
  await store.put("soft-key", Buffer.from("soft"), "image/jpeg");
  await store.put("temp-source", Buffer.from("video"), "video/mp4");
  await pool.query(
    `insert into user_asset (
       id, account_id, event_uuid, event_id, filename, content_type, mime_type, bytes, object_key, deleted, updated_at
     ) values ($1, $2, $3, 'abcd1234', 'a.jpg', 'photo', 'image/jpeg', 4, 'soft-key', 1, now() - interval '8 days')`,
    [softId, ownerId, eventUuid],
  );
  await pool.query(
    `insert into user_asset (
       id, account_id, event_uuid, event_id, filename, content_type, mime_type, bytes, source_key, deleted, updated_at
     ) values ($1, $2, $3, 'abcd1234', 'b.mp4', 'video', 'video/mp4', 5, 'temp-source', 0, now() - interval '2 days')`,
    [tempId, ownerId, eventUuid],
  );

  const result = await runRetention({
    pool,
    objectStore: store,
    softDeleteTtlMs: 7 * 24 * 60 * 60 * 1000,
    tempUploadTtlMs: 24 * 60 * 60 * 1000,
  });
  assert.equal(result.purgedAssets, 1);
  assert.equal(result.clearedTempSources, 1);
  assert.equal(await store.get("soft-key"), null);
  assert.equal(await store.get("temp-source"), null);
  const left = await pool.query(`select count(*)::int as count from user_asset where event_uuid = $1`, [
    eventUuid,
  ]);
  assert.equal(left.rows[0].count, 0);
});

function cookie(accountId: string): string {
  return `loopd_account=${signSession(accountId, sessionSecret)}`;
}

async function jpeg(size: number): Promise<Buffer> {
  return sharp({
    create: { width: size, height: size, channels: 3, background: { r: 200, g: 40, b: 120 } },
  })
    .jpeg()
    .toBuffer();
}

async function upload(
  app: Awaited<ReturnType<typeof createServer>>,
  cookieHeader: string,
  eventId: string,
  body: Buffer,
) {
  const payload = Buffer.concat([
    Buffer.from(
      `--loopd\r\nContent-Disposition: form-data; name="event_id"\r\n\r\n${eventId}\r\n` +
        `--loopd\r\nContent-Disposition: form-data; name="file"; filename="shot.jpg"\r\nContent-Type: image/jpeg\r\n\r\n`,
    ),
    body,
    Buffer.from("\r\n--loopd--\r\n"),
  ]);
  return app.inject({
    method: "POST",
    url: "/file/upload",
    headers: {
      cookie: cookieHeader,
      "content-type": "multipart/form-data; boundary=loopd",
      "content-length": String(payload.length),
    },
    payload,
  });
}
