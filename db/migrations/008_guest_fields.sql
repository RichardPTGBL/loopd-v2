alter table event add column if not exists custom_datafields jsonb not null default '[]'::jsonb;

alter table event_guest add column if not exists custom_data jsonb not null default '{}'::jsonb;
