alter table account add column if not exists role text not null default 'user';

alter table account drop constraint if exists account_role_known;
alter table account add constraint account_role_known
  check (role in ('user', 'admin', 'designer'));

create table if not exists admin_invite (
  id uuid primary key,
  email text not null,
  invited_by uuid not null references account (id),
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);

create unique index if not exists admin_invite_open_email
  on admin_invite (email)
  where accepted_at is null;

alter table account drop column if exists system_admin;
