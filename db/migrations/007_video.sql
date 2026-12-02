alter table user_asset add column if not exists source_key text;
alter table user_asset add column if not exists duration_seconds double precision;
