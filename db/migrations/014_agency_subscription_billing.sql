-- Agency Stripe subscriptions + billing delinquency lifecycle.
alter table account add column if not exists stripe_customer_id text;
alter table account add column if not exists stripe_subscription_id text;
alter table account add column if not exists stripe_price_id text;
alter table account add column if not exists billing_past_due_at timestamptz;
alter table account add column if not exists billing_suspended_at timestamptz;
alter table account add column if not exists billing_delete_marked_at timestamptz;
alter table account add column if not exists suspension_reason text;

alter table account drop constraint if exists account_suspension_reason_known;
alter table account add constraint account_suspension_reason_known
  check (suspension_reason is null or suspension_reason in ('billing', 'parent', 'voluntary'));

create unique index if not exists account_stripe_customer_unique
  on account (stripe_customer_id)
  where stripe_customer_id is not null;

create unique index if not exists account_stripe_subscription_unique
  on account (stripe_subscription_id)
  where stripe_subscription_id is not null;

create table if not exists agency_billing_notice (
  id uuid primary key,
  account_id uuid not null references account (id) on delete cascade,
  notice_type text not null,
  period_key text not null,
  sent_at timestamptz not null default now(),
  unique (account_id, notice_type, period_key)
);

alter table agency_billing_notice drop constraint if exists agency_billing_notice_type_known;
alter table agency_billing_notice add constraint agency_billing_notice_type_known
  check (notice_type in (
    'renewal_reminder',
    'past_due_suspend',
    'day14',
    'day22',
    'day28'
  ));

create index if not exists agency_billing_notice_account
  on agency_billing_notice (account_id, sent_at desc);
