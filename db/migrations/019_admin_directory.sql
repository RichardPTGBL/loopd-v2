alter table event add column if not exists event_status text not null default 'active';
alter table event add column if not exists event_closed_at timestamptz;
alter table event add column if not exists event_end_at timestamptz;

alter table event drop constraint if exists event_status_known;
alter table event add constraint event_status_known
  check (event_status in ('scheduled', 'active', 'suspended', 'cancelled'));
