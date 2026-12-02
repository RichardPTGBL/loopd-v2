alter table event add column if not exists event_level text not null default 'free';
alter table event add column if not exists public_upload boolean not null default false;
alter table event add column if not exists videos_allowed boolean not null default false;

alter table user_asset add column if not exists object_key text;
alter table user_asset add column if not exists thumbnail_key text;

create table if not exists event_editor (
  event_uuid uuid not null references event (event_uuid) on delete cascade,
  account_id uuid not null references account (id),
  primary key (event_uuid, account_id)
);
