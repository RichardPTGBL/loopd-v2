-- Voluntary agency suspension. Billing delinquency still uses billing / parent.
alter table account drop constraint if exists account_suspension_reason_known;
alter table account add constraint account_suspension_reason_known
  check (suspension_reason is null or suspension_reason in ('billing', 'parent', 'voluntary'));
