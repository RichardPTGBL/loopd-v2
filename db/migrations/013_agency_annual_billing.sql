-- Agency annual billing (10 months charged / 12 month term) and upgrade period tracking.
alter table account add column if not exists bundle_interval text;
alter table account add column if not exists bundle_period_start timestamptz;
alter table account add column if not exists bundle_period_end timestamptz;

alter table account drop constraint if exists account_bundle_interval_known;
alter table account add constraint account_bundle_interval_known
  check (bundle_interval is null or bundle_interval in ('monthly', 'annual'));

alter table agency_bundle_checkout
  add column if not exists billing_interval text not null default 'monthly';
alter table agency_bundle_checkout
  add column if not exists checkout_kind text not null default 'purchase';
alter table agency_bundle_checkout
  add column if not exists previous_bundle_size integer;

alter table agency_bundle_checkout drop constraint if exists agency_bundle_checkout_interval_known;
alter table agency_bundle_checkout add constraint agency_bundle_checkout_interval_known
  check (billing_interval in ('monthly', 'annual'));

alter table agency_bundle_checkout drop constraint if exists agency_bundle_checkout_kind_known;
alter table agency_bundle_checkout add constraint agency_bundle_checkout_kind_known
  check (checkout_kind in ('purchase', 'upgrade'));

alter table agency_bundle_checkout drop constraint if exists agency_bundle_checkout_previous_size_known;
alter table agency_bundle_checkout add constraint agency_bundle_checkout_previous_size_known
  check (previous_bundle_size is null or previous_bundle_size in (5, 10, 20));
