import type { Pool } from "./db";
import type { AgencyBillingMail } from "./agency-billing-mail";
import { escapeHtml } from "./agency-billing-mail";
import type { ObjectStore } from "./objects";
import { purgeAccountResources } from "./retention";

export type AgencyBillingLifecycleResult = {
  renewalReminders: number;
  suspended: number;
  day14: number;
  day22: number;
  day28: number;
};

const dayMs = 24 * 60 * 60 * 1000;

export async function runAgencyBillingLifecycle(options: {
  pool: Pool;
  objectStore: ObjectStore;
  mail: AgencyBillingMail;
  webUrl: string;
  now?: Date;
  cancelSubscription?: (subscriptionId: string) => Promise<void>;
}): Promise<AgencyBillingLifecycleResult> {
  const now = options.now ?? new Date();
  const result: AgencyBillingLifecycleResult = {
    renewalReminders: 0,
    suspended: 0,
    day14: 0,
    day22: 0,
    day28: 0,
  };

  result.renewalReminders = await sendRenewalReminders(options, now);
  result.suspended = await suspendPastDueAgencies(options, now);
  result.day14 = await sendDayNotice(options, now, 14, "day14");
  result.day22 = await markForDeletion(options, now);
  result.day28 = await purgeDelinquentAgencies(options, now);
  return result;
}

async function sendRenewalReminders(
  options: {
    pool: Pool;
    mail: AgencyBillingMail;
    webUrl: string;
  },
  now: Date,
): Promise<number> {
  const windowStart = new Date(now.getTime() + 6.5 * dayMs);
  const windowEnd = new Date(now.getTime() + 7.5 * dayMs);
  const rows = await options.pool.query<{
    id: string;
    email: string | null;
    account_name: string;
    bundle_size: number | null;
    bundle_interval: string | null;
    bundle_period_end: Date;
  }>(
    `select id, email, account_name, bundle_size, bundle_interval, bundle_period_end
     from account
     where kind = 'agency'
       and parent_account_id is null
       and closed_at is null
       and stripe_subscription_id is not null
       and bundle_period_end is not null
       and bundle_period_end >= $1
       and bundle_period_end < $2
       and coalesce(suspended, false) = false`,
    [windowStart, windowEnd],
  );

  let sent = 0;
  for (const row of rows.rows) {
    if (!row.email) {
      continue;
    }
    const periodKey = row.bundle_period_end.toISOString();
    const inserted = await tryInsertNotice(options.pool, row.id, "renewal_reminder", periodKey);
    if (!inserted) {
      continue;
    }
    const renewDate = row.bundle_period_end.toUTCString();
    const billingUrl = `${options.webUrl}/agency/billing`;
    await options.mail.send({
      to: row.email,
      subject: "Your Loopd agency plan renews in 7 days",
      html: [
        `<p>Hi ${escapeHtml(row.account_name)},</p>`,
        `<p>Your Loopd agency ${escapeHtml(String(row.bundle_size ?? ""))}-seat`,
        ` ${escapeHtml(row.bundle_interval ?? "")} plan renews on <strong>${escapeHtml(renewDate)}</strong>.</p>`,
        `<p>Payment will be taken automatically. Manage billing: <a href="${escapeHtml(billingUrl)}">${escapeHtml(billingUrl)}</a></p>`,
      ].join(""),
      text: `Your Loopd agency plan renews on ${renewDate}. Manage billing: ${billingUrl}`,
      idempotencyKey: `agency-renewal/${row.id}/${periodKey}`,
    });
    sent += 1;
  }
  return sent;
}

async function suspendPastDueAgencies(
  options: {
    pool: Pool;
    mail: AgencyBillingMail;
    webUrl: string;
  },
  now: Date,
): Promise<number> {
  const cutoff = new Date(now.getTime() - dayMs);
  const rows = await options.pool.query<{
    id: string;
    email: string | null;
    account_name: string;
    billing_past_due_at: Date;
  }>(
    `select id, email, account_name, billing_past_due_at
     from account
     where kind = 'agency'
       and parent_account_id is null
       and closed_at is null
       and billing_past_due_at is not null
       and billing_past_due_at <= $1
       and billing_suspended_at is null`,
    [cutoff],
  );

  let count = 0;
  for (const row of rows.rows) {
    await options.pool.query(
      `update account
       set suspended = true,
           suspension_reason = 'billing',
           billing_suspended_at = $2,
           updated_at = now()
       where id = $1`,
      [row.id, now],
    );
    await options.pool.query(
      `update account
       set suspended = true,
           suspension_reason = 'parent',
           updated_at = now()
       where parent_account_id = $1 and closed_at is null`,
      [row.id],
    );

    const periodKey = row.billing_past_due_at.toISOString();
    const inserted = await tryInsertNotice(options.pool, row.id, "past_due_suspend", periodKey);
    if (inserted && row.email) {
      const billingUrl = `${options.webUrl}/agency/billing`;
      await options.mail.send({
        to: row.email,
        subject: "Your Loopd agency account is suspended",
        html: [
          `<p>Hi ${escapeHtml(row.account_name)},</p>`,
          `<p>Your agency account is suspended because the renewal payment failed.</p>`,
          `<p>Pay now to reactivate. If payment is not received, the account and all event data will be deleted in 21 days.</p>`,
          `<p><a href="${escapeHtml(billingUrl)}">Open payment screen</a></p>`,
        ].join(""),
        text: `Your Loopd agency account is suspended. Pay within 21 days or the account and all event data will be deleted. ${billingUrl}`,
        idempotencyKey: `agency-suspend/${row.id}/${periodKey}`,
      });
    }
    count += 1;
  }
  return count;
}

async function sendDayNotice(
  options: {
    pool: Pool;
    mail: AgencyBillingMail;
    webUrl: string;
  },
  now: Date,
  days: number,
  noticeType: "day14",
): Promise<number> {
  const windowStart = new Date(now.getTime() - (days + 0.5) * dayMs);
  const windowEnd = new Date(now.getTime() - (days - 0.5) * dayMs);
  const rows = await options.pool.query<{
    id: string;
    email: string | null;
    account_name: string;
    billing_suspended_at: Date;
  }>(
    `select id, email, account_name, billing_suspended_at
     from account
     where kind = 'agency'
       and parent_account_id is null
       and closed_at is null
       and billing_suspended_at is not null
       and billing_suspended_at >= $1
       and billing_suspended_at < $2
       and billing_delete_marked_at is null`,
    [windowStart, windowEnd],
  );

  let count = 0;
  for (const row of rows.rows) {
    const periodKey = row.billing_suspended_at.toISOString();
    const inserted = await tryInsertNotice(options.pool, row.id, noticeType, periodKey);
    if (!inserted || !row.email) {
      continue;
    }
    const billingUrl = `${options.webUrl}/agency/billing`;
    await options.mail.send({
      to: row.email,
      subject: "Loopd agency account deletion warning",
      html: [
        `<p>Hi ${escapeHtml(row.account_name)},</p>`,
        `<p>Your agency account remains suspended. If payment is not received, the account and all event data will be deleted.</p>`,
        `<p><a href="${escapeHtml(billingUrl)}">Pay to reactivate</a></p>`,
      ].join(""),
      text: `Your Loopd agency account will be deleted with all event data if payment is not received. ${billingUrl}`,
      idempotencyKey: `agency-${noticeType}/${row.id}/${periodKey}`,
    });
    count += 1;
  }
  return count;
}

async function markForDeletion(
  options: {
    pool: Pool;
    mail: AgencyBillingMail;
    webUrl: string;
  },
  now: Date,
): Promise<number> {
  const cutoff = new Date(now.getTime() - 22 * dayMs);
  const rows = await options.pool.query<{
    id: string;
    email: string | null;
    account_name: string;
    billing_suspended_at: Date;
  }>(
    `select id, email, account_name, billing_suspended_at
     from account
     where kind = 'agency'
       and parent_account_id is null
       and closed_at is null
       and billing_suspended_at is not null
       and billing_suspended_at <= $1
       and billing_delete_marked_at is null`,
    [cutoff],
  );

  let count = 0;
  for (const row of rows.rows) {
    await options.pool.query(
      `update account set billing_delete_marked_at = $2, updated_at = now() where id = $1`,
      [row.id, now],
    );
    const periodKey = row.billing_suspended_at.toISOString();
    const inserted = await tryInsertNotice(options.pool, row.id, "day22", periodKey);
    if (inserted && row.email) {
      const billingUrl = `${options.webUrl}/agency/billing`;
      await options.mail.send({
        to: row.email,
        subject: "Your Loopd agency account is marked for deletion",
        html: [
          `<p>Hi ${escapeHtml(row.account_name)},</p>`,
          `<p>Your agency account is marked for deletion. Pay before day 28 from suspension to keep your data.</p>`,
          `<p><a href="${escapeHtml(billingUrl)}">Pay to reactivate</a></p>`,
        ].join(""),
        text: `Your Loopd agency account is marked for deletion. Pay to reactivate: ${billingUrl}`,
        idempotencyKey: `agency-day22/${row.id}/${periodKey}`,
      });
    }
    count += 1;
  }
  return count;
}

async function purgeDelinquentAgencies(
  options: {
    pool: Pool;
    objectStore: ObjectStore;
    mail: AgencyBillingMail;
    cancelSubscription?: (subscriptionId: string) => Promise<void>;
  },
  now: Date,
): Promise<number> {
  const cutoff = new Date(now.getTime() - 28 * dayMs);
  const rows = await options.pool.query<{
    id: string;
    email: string | null;
    account_name: string;
    billing_suspended_at: Date;
    stripe_subscription_id: string | null;
  }>(
    `select id, email, account_name, billing_suspended_at, stripe_subscription_id
     from account
     where kind = 'agency'
       and parent_account_id is null
       and closed_at is null
       and billing_suspended_at is not null
       and billing_suspended_at <= $1`,
    [cutoff],
  );

  let count = 0;
  for (const row of rows.rows) {
    const periodKey = row.billing_suspended_at.toISOString();
    const inserted = await tryInsertNotice(options.pool, row.id, "day28", periodKey);
    if (!inserted) {
      continue;
    }

    if (row.stripe_subscription_id && options.cancelSubscription) {
      try {
        await options.cancelSubscription(row.stripe_subscription_id);
      } catch {
        /* continue purge even if Stripe cancel fails */
      }
    }

    const subs = await options.pool.query<{ id: string }>(
      `select id from account where parent_account_id = $1 and closed_at is null`,
      [row.id],
    );
    for (const sub of subs.rows) {
      await purgeAccountResources({
        pool: options.pool,
        objectStore: options.objectStore,
        accountId: sub.id,
      });
    }
    await purgeAccountResources({
      pool: options.pool,
      objectStore: options.objectStore,
      accountId: row.id,
    });

    if (row.email) {
      await options.mail.send({
        to: row.email,
        subject: "Your Loopd agency account has been deleted",
        html: [
          `<p>Hi ${escapeHtml(row.account_name)},</p>`,
          `<p>Your Loopd agency account and associated event data have been deleted after the unpaid renewal period.</p>`,
        ].join(""),
        text: "Your Loopd agency account and associated event data have been deleted after the unpaid renewal period.",
        idempotencyKey: `agency-day28/${row.id}/${periodKey}`,
      });
    }
    count += 1;
  }
  return count;
}

async function tryInsertNotice(
  pool: Pool,
  accountId: string,
  noticeType: string,
  periodKey: string,
): Promise<boolean> {
  const result = await pool.query(
    `insert into agency_billing_notice (id, account_id, notice_type, period_key)
     values ($1, $2, $3, $4)
     on conflict (account_id, notice_type, period_key) do nothing
     returning id`,
    [crypto.randomUUID(), accountId, noticeType, periodKey],
  );
  return result.rowCount === 1;
}

/** Clear delinquency and unsuspend after successful payment. */
export async function clearAgencyBillingDelinquency(
  pool: Pool,
  accountId: string,
): Promise<void> {
  await pool.query(
    `update account
     set billing_past_due_at = null,
         billing_suspended_at = null,
         billing_delete_marked_at = null,
         suspended = false,
         suspension_reason = null,
         updated_at = now()
     where id = $1 and parent_account_id is null`,
    [accountId],
  );
  await pool.query(
    `update account
     set suspended = false,
         suspension_reason = null,
         updated_at = now()
     where parent_account_id = $1
       and suspension_reason = 'parent'
       and closed_at is null`,
    [accountId],
  );
}
