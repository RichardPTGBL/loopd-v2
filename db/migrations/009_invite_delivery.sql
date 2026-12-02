alter table event_invite add column if not exists email_delivery text not null default 'not_configured';
alter table event_invite add column if not exists sms_delivery text not null default 'not_configured';
alter table event_invite add column if not exists last_sent_at timestamptz;

alter table event_invite drop constraint if exists event_invite_email_delivery_known;
alter table event_invite add constraint event_invite_email_delivery_known
  check (email_delivery in ('sent', 'failed', 'not_configured'));

alter table event_invite drop constraint if exists event_invite_sms_delivery_known;
alter table event_invite add constraint event_invite_sms_delivery_known
  check (sms_delivery in ('sent', 'failed', 'not_configured'));
