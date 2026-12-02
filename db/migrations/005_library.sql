alter table user_asset add column if not exists note text;

alter table event add column if not exists event_logo text;
alter table event add column if not exists album_background text;
alter table event add column if not exists wall_background text;
alter table event add column if not exists welcome_background text;
