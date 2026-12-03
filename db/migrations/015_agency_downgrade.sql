-- Agency seat downgrade audit rows (no Stripe Checkout session).
alter table agency_bundle_checkout drop constraint if exists agency_bundle_checkout_kind_known;
alter table agency_bundle_checkout add constraint agency_bundle_checkout_kind_known
  check (checkout_kind in ('purchase', 'upgrade', 'downgrade'));
