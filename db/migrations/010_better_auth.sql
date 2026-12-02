-- Better Auth tables (modelName overrides). auth_verification.id is text for magic-link tokens.
create table if not exists auth_user (
  id text primary key,
  name text not null,
  email text not null,
  "emailVerified" boolean not null default false,
  image text,
  "createdAt" timestamptz not null,
  "updatedAt" timestamptz not null,
  "phoneNumber" text,
  "phoneNumberVerified" boolean
);

create unique index if not exists auth_user_email_unique on auth_user (email);
create unique index if not exists auth_user_phone_unique on auth_user ("phoneNumber")
  where "phoneNumber" is not null;

create table if not exists auth_session (
  id text primary key,
  "expiresAt" timestamptz not null,
  token text not null,
  "createdAt" timestamptz not null,
  "updatedAt" timestamptz not null,
  "ipAddress" text,
  "userAgent" text,
  "userId" text not null references auth_user (id) on delete cascade,
  "activeAccountId" text
);

create unique index if not exists auth_session_token_unique on auth_session (token);
create index if not exists auth_session_user_id on auth_session ("userId");

create table if not exists auth_account (
  id text primary key,
  "accountId" text not null,
  "providerId" text not null,
  "userId" text not null references auth_user (id) on delete cascade,
  "accessToken" text,
  "refreshToken" text,
  "idToken" text,
  "accessTokenExpiresAt" timestamptz,
  "refreshTokenExpiresAt" timestamptz,
  scope text,
  password text,
  "createdAt" timestamptz not null,
  "updatedAt" timestamptz not null
);

create index if not exists auth_account_user_id on auth_account ("userId");

create table if not exists auth_verification (
  id text primary key,
  identifier text not null,
  value text not null,
  "expiresAt" timestamptz not null,
  "createdAt" timestamptz not null,
  "updatedAt" timestamptz not null
);

create index if not exists auth_verification_identifier on auth_verification (identifier);
