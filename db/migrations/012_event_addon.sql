-- Wave 6: storage add-on purchases and agency bundle Stripe checkout tracking.
create table if not exists event_addon (
  id uuid primary key,
  event_uuid uuid not null references event (event_uuid) on delete cascade,
  bytes bigint not null,
  price_gbp numeric not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  payment_id text not null,
  created_at timestamptz not null default now()
);

create index if not exists event_addon_event_active
  on event_addon (event_uuid, ends_at);

create table if not exists event_addon_checkout (
  id uuid primary key,
  event_uuid uuid not null references event (event_uuid) on delete cascade,
  account_id uuid not null references account (id),
  stripe_session_id text not null unique,
  amount_pence integer not null,
  status text not null default 'open' check (status in ('open', 'completed', 'expired')),
  bytes bigint not null,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create index if not exists event_addon_checkout_event
  on event_addon_checkout (event_uuid, created_at desc);

-- One-time payment sets/updates bundle_size (recurring renewals are follow-up).
create table if not exists agency_bundle_checkout (
  id uuid primary key,
  account_id uuid not null references account (id),
  bundle_size integer not null check (bundle_size in (5, 10, 20)),
  stripe_session_id text not null unique,
  amount_pence integer not null,
  status text not null default 'open' check (status in ('open', 'completed', 'expired')),
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create index if not exists agency_bundle_checkout_account
  on agency_bundle_checkout (account_id, created_at desc);
