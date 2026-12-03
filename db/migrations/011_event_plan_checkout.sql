-- Wave 4: Stripe Checkout sessions for per-event Plus/Pro upgrades.
create table if not exists event_plan_checkout (
  id uuid primary key,
  event_uuid uuid not null references event (event_uuid) on delete cascade,
  account_id uuid not null references account (id),
  target_level text not null check (target_level in ('plus', 'pro')),
  stripe_session_id text not null unique,
  amount_pence integer not null,
  currency text not null default 'gbp',
  status text not null default 'open' check (status in ('open', 'completed', 'expired')),
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create index if not exists event_plan_checkout_event
  on event_plan_checkout (event_uuid, created_at desc);

do $$
begin
  alter table event
    add constraint event_level_check
    check (event_level in ('free', 'plus', 'pro'));
exception
  when duplicate_object then null;
end $$;
