# Status

**Wave 6 (acceptance polish)** is ready to merge: storage add-on, agency bundle Checkout + storage cap, Sentry, remaining locales, live wall settings, account delete. Brief: `docs/work/W6-acceptance-polish.md`.

Agency Stripe **Subscriptions** and the T-7 renewal reminder are implemented — brief `docs/work/agency-stripe-renewals.md`. A failed renewal suspends the agency and leaves it for a staff admin to close. It is not purged on a clock (`E-15g`).

Wave **4** is on `main`. Wave **4.5** authoring is on `main`; **plan/apply** still waits on Authory **RT-124** + token. Wave **5** waits on 4.5 apply.

Agency seat **downgrades** (usage gates, monthly no refund, annual delta refund) are implemented — `E-15f`, brief `docs/work/agency-seat-downgrades.md`.

Agency suspend, restore, and close (sub-accounts become owner accounts) are in `docs/work/agency-suspend-close.md`. That work is next onto `main`. It is not part of Waves 0–6.

**Next product wave**, after that close work merges. Three briefs, in this order:

1. Staff admin — `docs/work/admin-role.md`. First merge request: role `admin`, the seed, invites, and failed payments. Second: the directory and account and event manage actions.
2. Event active duration — `docs/work/event-duration.md`. Free 7 days from today. Plus 30 days and Pro 90 days, start now or on a later date, payable in advance. Suspend at the end date, delete 7 days later. A time add-on is 20.00 GBP plus VAT for 14 days on Free and Plus, and 30.00 GBP plus VAT for 30 days on Pro.
3. Agency management dashboard — `docs/work/agency-management-dashboard.md`. The same directory as staff admin, limited to that agency and its sub-accounts.

Waves 0–3.5 are on `main`. `loopd-agents/` and `S-367.md` are not in this repository.
