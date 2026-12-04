alter table event add column if not exists event_start_at timestamptz;
alter table event add column if not exists event_end_at timestamptz;
alter table event add column if not exists event_status text not null default 'active';

alter table event drop constraint if exists event_status_known;
alter table event add constraint event_status_known
  check (event_status in ('scheduled', 'active', 'suspended', 'cancelled'));

alter table event_plan_checkout add column if not exists event_start_at timestamptz;

create table if not exists event_time_addon_checkout (
  id uuid primary key,
  event_uuid uuid not null references event (event_uuid) on delete cascade,
  account_id uuid not null references account (id),
  stripe_session_id text not null unique,
  amount_pence integer not null,
  days integer not null,
  status text not null default 'open' check (status in ('open', 'completed', 'expired')),
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create index if not exists event_time_addon_checkout_event
  on event_time_addon_checkout (event_uuid, created_at desc);
