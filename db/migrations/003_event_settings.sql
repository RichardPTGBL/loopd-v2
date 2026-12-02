alter table event add column if not exists event_type text not null default 'Other';
alter table event add column if not exists locale text not null default 'en';
alter table event add column if not exists theme_colour text not null default '#3A7BD5';
alter table event add column if not exists theme_shade boolean not null default false;
alter table event add column if not exists image_seconds integer not null default 6;
alter table event add column if not exists video_seconds integer not null default 15;
alter table event add column if not exists side_images boolean not null default true;
alter table event add column if not exists qr_code boolean not null default true;
alter table event add column if not exists video_sound boolean not null default false;
alter table event add column if not exists captions boolean not null default true;
alter table event add column if not exists approval_needed boolean not null default false;
alter table event add column if not exists photos_allowed boolean not null default true;
alter table event add column if not exists text_posts_allowed boolean not null default true;
alter table event add column if not exists album_rights smallint not null default 1;
alter table event add column if not exists guest_download boolean not null default true;
alter table event add column if not exists wall_opacity integer not null default 100;
alter table event add column if not exists wall_blur integer not null default 0;
alter table event add column if not exists remove_branding boolean not null default false;

alter table event drop constraint if exists event_type_known;
alter table event add constraint event_type_known
  check (event_type in ('Wedding', 'Party', 'Conference', 'Birthday', 'Other'));

alter table event drop constraint if exists event_locale_known;
alter table event add constraint event_locale_known
  check (locale in ('en', 'fr', 'es', 'de', 'ru', 'vi', 'it', 'hi', 'ar', 'pl', 'tr'));

create table if not exists event_invite (
  id uuid primary key,
  event_uuid uuid not null references event (event_uuid) on delete cascade,
  email text not null,
  phone text not null,
  status text not null default 'pending',
  created_at timestamptz not null default now()
);

create table if not exists event_audit (
  id uuid primary key,
  event_uuid uuid not null references event (event_uuid) on delete cascade,
  actor_id uuid not null,
  action text not null,
  subject text not null,
  before_status text,
  after_status text,
  created_at timestamptz not null default now()
);
