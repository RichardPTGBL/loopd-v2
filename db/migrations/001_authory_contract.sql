create table if not exists account (
  id uuid primary key,
  account_name text not null,
  suspended boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists event (
  event_uuid uuid primary key,
  owner_uuid uuid not null references account (id),
  event_id text not null unique,
  event_name text not null,
  event_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists event_folder (
  id uuid primary key,
  event_uuid uuid not null references event (event_uuid),
  name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (event_uuid, name)
);

create table if not exists user_asset (
  id uuid primary key,
  account_id uuid not null references account (id),
  event_uuid uuid not null references event (event_uuid),
  event_id text not null,
  folder_id uuid references event_folder (id),
  filename text,
  content_type text not null,
  mime_type text not null,
  bytes integer,
  width integer,
  height integer,
  taken_at timestamptz,
  guest_name text,
  asset_visible smallint not null default 1,
  deleted smallint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (content_type in ('photo', 'video', 'text_post'))
);

create index if not exists user_asset_event_added
  on user_asset (event_uuid, created_at, id);

create table if not exists oauth_client (
  client_id text primary key,
  secret_hash text not null,
  redirect_uris text[] not null
);

create table if not exists oauth_code (
  code_hash text primary key,
  client_id text not null references oauth_client (client_id),
  account_id uuid not null references account (id),
  redirect_uri text not null,
  scope text not null,
  expires_at timestamptz not null,
  used_at timestamptz
);

create table if not exists oauth_grant (
  id uuid primary key,
  client_id text not null references oauth_client (client_id),
  account_id uuid not null references account (id),
  refresh_hash text not null unique,
  scope text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked_at timestamptz
);

create table if not exists oauth_access_token (
  token_hash text primary key,
  grant_id uuid not null references oauth_grant (id),
  expires_at timestamptz not null,
  revoked_at timestamptz
);
