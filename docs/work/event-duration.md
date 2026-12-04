# Event active duration

## Outcome

Each event is active for a fixed period that depends on its plan. Plus and Pro can be paid for before they start. The owner starts the event now, or on a later date. Free starts today. When the end date passes, the event is suspended. It is deleted a set number of days after that end date. The owner can buy a time add-on to push the end date later.

## Start and duration

- Free starts today. It cannot start on a later date. The active duration is 7 days. `event_end_at` is the start date plus 7 days.
- Plus can start now or on a later date. The active duration is 30 days.
- Pro can start now or on a later date. The active duration is 90 days.
- Plus and Pro can be paid before the start date. Payment sets `event_level` as in `E-14`. The event stays scheduled until its start date, then becomes active. A scheduled event is not open for guest uploads.
- Free is not paid for in advance.
- `event_end_at` is the start date plus the plan duration. The admin directory sorts on this date. The agency-close rule uses this same open period (`docs/work/agency-suspend-close.md`).

## After the end date

- On the end date, a daily job sets `event_status` to `suspended`.
- A suspended event rejects new guest uploads. Existing media and the photo wall stay readable until the event is deleted.
- The event and its media are deleted 7 days after `event_end_at`.
- An admin cancel is separate and terminal (`docs/work/admin-role.md`). It sets `event_closed_at` and does not wait for the duration.

## Time add-on

- The owner of an event can buy an add-on that moves `event_end_at` later.
- This is not the storage add-on in `E-15c`. Storage size and item caps stay as they are.
- Free and Plus: 20.00 GBP plus VAT at 20 percent, for 14 days.
- Pro: 30.00 GBP plus VAT at 20 percent, for 30 days.
- A purchase after the event is suspended, and before it is deleted, clears the suspension and sets the new end date.

## Acceptance

- [ ] A Free event starts today and ends 7 days later
- [ ] Plus and Pro accept start now or a later start date, and end 30 or 90 days after that start
- [ ] Plus and Pro can be paid before the start date and stay scheduled until then
- [ ] A scheduled event rejects a guest upload
- [ ] The day after `event_end_at`, the event is suspended and still serves existing media and the wall
- [ ] The event and its media are deleted 7 days after the end date
- [ ] A Free or Plus time add-on costs 20.00 GBP plus VAT and adds 14 days. A Pro time add-on costs 30.00 GBP plus VAT and adds 30 days. If the event was suspended and not yet deleted, the purchase makes it active again

## Tests

`pnpm --filter @loopd/api test` covers start rules per plan, the scheduled window, suspension on the end date, deletion after the delay, and a time add-on that extends the end date.

## Owns

`apps/api` event start and the daily job, `apps/web` start-now and start-on-date, `packages/domain` duration parameters, `db/migrations` for `event_start_at`, `event_end_at`, and `event_status`.

## Depends on

Event plan payment (`E-14`). Admin cancel stays in `docs/work/admin-role.md`.
