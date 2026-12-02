# Messaging dual-path (post-G5)

**Loopd:** this file is Authory’s messaging train. It is not a Loopd requirement. Loopd editor invites use Resend and Twilio. Novu stays on Authory.



**Status:** formalized after G5 (24 Nov 2026). QA skim: **OK with nits** (24 Nov). **MSG-VERIFY** signed (pass with waivers). **Train gate MSG-Q** signed **pass-with-waivers** 25 Nov (`docs/work/gate-MSG.md`) — ready for `messagev2` → `main` after Richard OK.  
**Integration branch:** `messagev2` (long-lived) — all dual-path MSG-* product work lands here first; merge `messagev2` → `main` only when the train’s tests pass.  
**Decision:** 05 decision **81**; stack: 01 §2 Messaging; packages: 07 Phase 7 + MSG-* table.  
**Holding Cursor plan:** `dual-path_messaging_replan_90fc34f5` (superseded for docs by this file + 01/05/07).

## Intent

Restore v1-style split: **transactional** mail/SMS vs **notification** collaboration/ops messages. Until Phase 7, **both** transports deliver via **Resend/Mailpit** (and Twilio for SMS). Phase 7 flips **notification** to **Novu** (inbox + bell) and finishes **GrowSurf** referrals UX. Transactional stays on Resend.

## Integration branch workflow (`messagev2`)

Richard’s rule for this train (24 Nov 2026):

1. **Base:** keep `messagev2` current with `origin/main` at train start (and rebase/FF from `main` if unrelated main moves land mid-train).
2. **Per WP:** branch `ws/MSG-<ID>-…` from `messagev2`; open the MR **into `messagev2`**, not `main`. Still one WP per MR; wp-audit + reviewer APPROVE before land onto `messagev2`.
3. **Regression:** after each WP merges to `messagev2`, run the shared regression bar (below) on that tip before starting the next.
4. **Board / queues:** prefer updating shared board paths on `messagev2` for this train (so the dual-path story stays in one place). When the train is done, the single `messagev2` → `main` MR brings board + product together. Do **not** open parallel MSG feature MRs into `main` while the train is open.
5. **Final land:** when MSG-A…C (+ ORDER-CONFIRMED as scoped) and the regression bar are green on `messagev2`, open **one** MR `messagev2` → `main` (merge sergeant / Richard as for any large tip). No Kamal/prod from the train loop.
6. **Unrelated main work** (P6, DEF-044, etc.) continues on `main` as usual; rebase `messagev2` onto `main` when product conflicts appear.

## Sequence

1. **G5** — done (signed with waivers).
2. **QA skim** — done (OK with nits; applied).
3. **MSG-VERIFY** — done (RT-MSG-VERIFY pass with waivers; baseline on `main` / tip also on `messagev2` after FF).
4. **MSG-A → MSG-B → MSG-C** — one WP per MR **into `messagev2`**; shared regression bar after each (below).
5. **MSG-ORDER-CONFIRMED** — before G6 (depends on MSG-A; may parallel MSG-C); same target branch.
6. **Train merge** — `messagev2` → `main` when tests pass.
7. **Phase 6** — launch hardening on `main` (no Novu required; **live Resend** production proof required — not Mailpit).
8. **Phase 7** — Messaging inbox + referrals UX (after G6).

## Shared regression bar (MSG-A / B / C)

After each WP lands **on `messagev2`**, before starting the next:

1. `pnpm --filter @authory/messaging test` green.
2. Relevant app tests green (`auth` / `@authory/api` / `@authory/worker` as touched).
3. Mailpit (or memory) proof for that WP’s HOW-TESTED flows.
4. Api/worker boot without `NOVU_SECRET_KEY` when drivers are mailpit/resend/memory.
5. `pnpm check:push` clean on the WP branch (board paths OK on `messagev2` train commits; still avoid dumping unrelated queue noise on a single WP tip).
6. No regression vs MSG-VERIFY baseline for auth verify-email + invite.book email (re-check after MSG-A and after any deploy YAML change).

## G6 messaging waiver (decision 81)

G5 and G6 do not require a live Novu inbox, NotificationBell, digests or push; those are Phase 7. The launch messaging bar is: transactional types, including the required `order.confirmed`, delivered through **live Resend** with Twilio for SMS where required, and notification types delivered as per-event **email through Resend** with preference mute honoured. Staging and local use Mailpit as a stand-in only; Mailpit is not accepted as production evidence. `in_app` is a no-op until Phase 7. Old Novu-live residuals (DT-074 / N38 and G3/G4 carries) are re-homed to Phase 7 and are not G6 blockers. GrowSurf: webhook and ledger stay in scope; embed and admin Credits/referrals console (DT-161) are Phase 7.

## GrowSurf

| Keep (already on main) | Phase 7 |
|---|---|
| P5-06 credit ledger + GrowSurf webhook | Referrals page / GrowSurf embed |
| P5-TB webhook coverage | Admin Credits & referrals (**DT-161**) |

## Suggested DT / RT seeds (queue on **`messagev2`** during the train; arrive on `main` with the train merge)

| ID | Notes |
|---|---|
| DT-MSG-01 | **done** 25 Nov — staging-with-Resend `order.confirmed` delivered; Mailpit restored |
| DT-MSG-02 | Split DT-074 / N38: Resend delivery vs Novu live (Novu → Phase 7) |
| DT-MSG-03 | Live Twilio SMS for `auth.verify_mobile` |
| DT-MSG-04 | Target-date reminder scheduler + idempotency |
| DT-MSG-05 | Phase 7 cutover — no double email (Resend vs Novu) |
| RT-MSG-VERIFY | Staging Mailpit baseline (see MSG-VERIFY) |
| RT-MSG-ORDER | `order.confirmed` after paid transition |
| RT-MSG-MUTE | Comment notification muted vs unmuted |

## Briefs

| ID | File |
|---|---|
| MSG-VERIFY | [MSG-VERIFY.md](./MSG-VERIFY.md) |
| MSG-A | [MSG-A.md](./MSG-A.md) |
| MSG-B | [MSG-B.md](./MSG-B.md) |
| MSG-C | [MSG-C.md](./MSG-C.md) |
| MSG-ORDER-CONFIRMED | [MSG-ORDER-CONFIRMED.md](./MSG-ORDER-CONFIRMED.md) |

## Board

During this train, update shared board/queue paths on **`messagev2`** (see workflow §4). Individual `ws/MSG-*` MRs still prefer product + `docs/work/<ID>.md` only when possible; orchestrator may fold board stamps into `messagev2` between WP lands. After `messagev2` → `main`, resume normal **main-only** board policy for non-messaging work.
