alter table account add column if not exists given_name text not null default '';
alter table account add column if not exists family_name text not null default '';
alter table account add column if not exists email text;
alter table account add column if not exists locale text not null default 'en';
alter table account add column if not exists avatar_key text;
alter table account add column if not exists kind text not null default 'owner';
alter table account add column if not exists parent_account_id uuid references account (id);
alter table account add column if not exists bundle_size integer;
alter table account add column if not exists closed_at timestamptz;

alter table account drop constraint if exists account_locale_known;
alter table account add constraint account_locale_known
  check (locale in ('en', 'fr', 'es', 'de', 'ru', 'vi', 'it', 'hi', 'ar', 'pl', 'tr'));

alter table account drop constraint if exists account_kind_known;
alter table account add constraint account_kind_known
  check (kind in ('owner', 'agency'));

alter table account drop constraint if exists account_bundle_size_known;
alter table account add constraint account_bundle_size_known
  check (bundle_size is null or bundle_size in (5, 10, 20));

create unique index if not exists account_email_unique
  on account (email)
  where email is not null;
