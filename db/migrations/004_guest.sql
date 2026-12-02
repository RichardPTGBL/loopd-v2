alter table event add column if not exists welcome_title text;
alter table event add column if not exists welcome_description text not null default 'Join the fun, share your photo''s with us!';
alter table event add column if not exists welcome_submit text not null default 'Agree';
alter table event add column if not exists guest_consent_message text not null default 'I agree to the event organizer using my photos and videos for marketing purposes.';
alter table event add column if not exists guest_terms_link text;
alter table event add column if not exists guest_require_consent boolean not null default true;

alter table user_asset add column if not exists approved smallint not null default 1;
alter table user_asset add column if not exists guest_email text;

create table if not exists event_guest (
  id uuid primary key,
  event_uuid uuid not null references event (event_uuid) on delete cascade,
  name text not null,
  email text not null,
  marketing_opt_in boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists event_guest_event_created
  on event_guest (event_uuid, created_at);
