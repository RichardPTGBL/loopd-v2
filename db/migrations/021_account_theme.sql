alter table account add column if not exists theme text;

alter table account drop constraint if exists account_theme_known;
alter table account add constraint account_theme_known
  check (theme is null or theme in ('light', 'dark'));
