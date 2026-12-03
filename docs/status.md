# Status

**Wave 6 (acceptance polish)** is ready to merge: storage add-on, agency bundle Checkout + storage cap, Sentry, remaining locales, live wall settings, account delete. Brief: `docs/work/W6-acceptance-polish.md`.

Agency Stripe **Subscriptions**, T-7 renewal reminder, and billing delinquency lifecycle (suspend → day 14/22/28 purge) are implemented — brief `docs/work/agency-stripe-renewals.md`, requirement `E-15g`.

Wave **4** is on `main`. Wave **4.5** authoring is on `main`; **plan/apply** still waits on Authory **RT-124** + token. Wave **5** waits on 4.5 apply.

Agency seat **downgrades** (usage gates, monthly no refund, annual delta refund) are implemented — `E-15f`, brief `docs/work/agency-seat-downgrades.md`.

**Open follow-ons:** voluntary/admin agency suspend/close (separate from billing delinquency) — `docs/12-open-items.md`.

Waves 0–3.5 are on `main`. `loopd-agents/` and `S-367.md` are not in this repository.
