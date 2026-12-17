# Loopd v2 — frontend agent strategy brief

**Agent:** frontend  
**Goal:** Port Loopd **v1** screens onto the v2 API in the **glass UI** (violet, aqua and coral glassmorphism). Build a small, Storybook-tested component layer on **shadcn + Tailwind**.  
**Oracle:** v1 prototype UI for **behaviour, data fields and components**: every field, control, state and message on a v1 screen must still be on the migrated screen. The **visual style** is no longer held to v1; the glass UI leads it. Screenshots / running v1 beat speculation.  
**Non-goals:** changing behaviour or dropping data while restyling, Authory editor patterns, “Connect Authory”, marketing site rebuild.

Related: [`loopd-agents/frontend.md`](loopd-agents/frontend.md), [`loopd-project-start-briefing.md`](loopd-project-start-briefing.md), Authory OpenAPI (backend; frontend uses Loopd product client).

---

## 1. Stack (frontend)

| Choice | Rule |
| --- | --- |
| **shadcn/ui** | Base primitives in `packages/ui` via shadcn CLI. Theme tokens are the glass UI tokens in `packages/ui/src/styles/tokens.css`; the glass recipes are in `glass.css`. Do not add one-off brand colours. |
| **Tailwind CSS** | Layout, spacing, responsive utilities. Use the semantic tokens (CSS variables mapped into the Tailwind theme). No hex colours or `[#…]` classes in `apps/web` or `@loopd/ui`; the one exception is user data such as an event theme colour. |
| **Composition** | **Parent → child:** pages/features own routing, data fetching, and mutations; children are presentational or small controlled widgets. |
| **Hydration** | Use SSR/RSC only where it helps; interactive chrome as client components. Avoid hydration mismatches (auth chrome, dates, `localStorage`, random ids). Prefer client-only mounts for upload/QR widgets if v1 was client-heavy. |
| **Storybook** | Required for shared + listed feature components. Variants + a11y smoke. Catalogue before inventing duplicates. |
| **API** | Generated or typed client from Loopd OpenAPI. Mock handlers in Storybook/MSW for UI WPs before API is live. |

---

## 2. Parent → child design

```
Route / feature container (parent)
  ├─ loads session + event/media data
  ├─ owns mutations (create event, upload, pay)
  └─ passes props/callbacks to children
        ├─ EventHeader
        ├─ MediaGrid
        └─ UploadDropzone
```

- **Parents:** `app/(routes)/**` or `features/<name>/*Page.tsx` — data, permissions, URL state.
- **Children:** reusable UI — no direct `fetch` unless the brief explicitly allows a tiny hook co-located with that feature.
- **Shared:** only via `packages/ui` or `features/shared` — never import across unrelated features’ internals.
- Prefer **controlled** inputs (`value` + `onChange`) for forms that parents submit.

---

## 3. Hydration guidance

| Pattern | Prefer |
| --- | --- |
| Auth-gated nav | Client wrapper or render placeholder until session known |
| Timestamps | Server ISO string → format in client **or** fixed locale with suppress only if necessary |
| QR / camera / file drag | `"use client"` islands; dynamic import with `ssr: false` when libraries touch `window` |
| Upload progress | Client state only |
| Theme/dir | Inline boot script or class on `<html>` before paint if v1 flashes |

Do not block the whole app on client JS for static shells (sign-in layout, marketing if any).

---

## 4. Which UI elements become components

Extract when: reused ≥2 screens, needs Storybook variants, or wraps a shadcn primitive with Loopd behaviour.  
**Do not** extract one-off page chrome that only exists once — keep it in the feature folder.

### 4.1 `packages/ui` (shared primitives — shadcn-based)

Install/theme these first (names illustrative; use shadcn equivalents):

| Component | shadcn base | Loopd use |
| --- | --- | --- |
| `Button` | button | Primary/secondary/destructive actions |
| `Input` / `Textarea` / `Label` | input, textarea, label | Forms |
| `Select` / `DropdownMenu` | select, dropdown-menu | Folder filter, account menu |
| `Dialog` / `AlertDialog` | dialog, alert-dialog | Confirm delete, paywall |
| `Sheet` / `Drawer` | sheet | Mobile nav / detail |
| `Tabs` | tabs | Event sections if v1 uses tabs |
| `Badge` | badge | Live / paid / folder counts |
| `Card` | card | Event cards on home **only if v1 uses card chrome** — otherwise plain layout |
| `Avatar` | avatar | Contributor |
| `Progress` | progress | Upload |
| `Toast` / `Sonner` | sonner | Success/error |
| `Skeleton` | skeleton | Loading grids |
| `Separator` | separator | Settings |

Theme: override CSS variables so defaults look like **v1**, not shadcn demo purple.

### 4.2 Feature components (Storybook required)

Confirm against v1; adjust names to match existing copy.

| Component | Parent screen(s) | Responsibility |
| --- | --- | --- |
| `AppShell` | all signed-in | Nav, account menu, logout — same items as v1, glass style |
| `SignInForm` / `SignUpForm` | auth | Loopd auth only |
| `EventList` / `EventCard` | home / dashboard | List events; paid badge if v1 has it |
| `EventHeader` | event detail | Name, date, media count, actions |
| `FolderChips` / `FolderNav` | event detail | Folder filter (`folders[]`) |
| `MediaGrid` | event detail / guest | Tile grid using **`thumbnail_url`**; lazy load |
| `MediaTile` | MediaGrid | Thumb, contributor, kind icon; click → detail/lightbox |
| `MediaLightbox` | event detail | Full/preview; do not block grid on `source_url` |
| `UploadDropzone` | event detail / upload | Drag-drop + file picker |
| `UploadQueue` | upload | Per-file progress/errors |
| `ContributorBar` / `InvitePanel` | event | Guest invite / QR entry if v1 has it |
| `QrInvite` | invite | QR + link copy (client island) |
| `BillingPanel` / `PayEventDialog` | event / settings | Paid-event upgrade (v1 parity) |
| `SettingsForm` | settings | Account profile |
| `EmptyState` | list/grid | Match v1 empty copy/layout |
| `ConnectStatus` (optional later) | settings | **Out of scope** for Authory Connect inside Loopd |

### 4.3 Stay page-local (usually not shared packages)

- One-off legal/footer blurb
- Single-use marketing hero (if any)
- Debug panels
- Thin route wrappers that only compose feature components

### 4.4 Authory Event browse (not Loopd frontend)

Authory’s library Event scope is **Authory frontend** (S-367). Loopd frontend only ensures API + thumbs exist.

---

## 5. Storybook requirements

For each component in §4.1 (customised) and §4.2:

1. `*.stories.tsx` co-located or under `packages/ui` / `features/...`
2. Variants: empty, loading, error, populated, mobile width
3. `MediaGrid` / `MediaTile`: mock `thumbnail_url` images; one story with `thumbnail_url_requires_auth` labelling (UI may show placeholder if blob fetch fails)
4. a11y addon / axe smoke on default story
5. CI job builds Storybook (lean; not full Playwright matrix per component)

**Done for a UI WP:** stories render in Storybook with no axe violations; every v1 data field, control and state is still present and behaves as before (checked by a before-and-after run or side-by-side screenshot); the screen is checked at 390px and in an RTL locale. Pixel match to v1 is not required.

---

## 6. Suggested frontend WPs (order)

1. **FE-0** — Tailwind + shadcn init in `packages/ui`, glass UI tokens, Storybook shell  
2. **FE-1** — `AppShell` + auth forms (against mock auth)  
3. **FE-2** — Event list + empty states  
4. **FE-3** — Event detail: header, folders, `MediaGrid`/`MediaTile`  
5. **FE-4** — Upload dropzone + queue  
6. **FE-5** — Invite / QR (if v1)  
7. **FE-6** — Billing / pay dialog (if v1)  
8. **FE-7** — Wire live API client; remove mocks  

Parallelise FE-2+ with api wave 2 once OpenAPI client exists.

---

## 7. Acceptance (frontend slice)

1. Side-by-side with v1: same structure and primary flows for in-scope screens.  
2. No new design system unrelated to v1.  
3. All §4.2 components used in the WP have Storybook stories.  
4. Grid uses thumbnails, not full originals.  
5. Non-goals respected (no Connect Authory, no Authory UUID merge UX).

---

## 8. Read first (frontend agent)

- This brief  
- v1 screens for the WP  
- `docs/StartBrief/loopd-agent-non-goals.md`  
- Loopd product OpenAPI / api-client  
- `.claude/agents/frontend.md`

---

## Document control

| | |
| --- | --- |
| Created | 2 Dec 2026 |
| Update when | v1 parity inventory names screens differently — rename §4.2 to match |
