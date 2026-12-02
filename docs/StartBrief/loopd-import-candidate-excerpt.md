# Loopd → Authory field mapping (ImportCandidate excerpt)

**Audience:** Loopd engineers mapping event/media JSON to what Authory’s live adapter expects.  
**Normative HTTP:** [`loopd-authory-api.openapi.yaml`](loopd-authory-api.openapi.yaml).  
**Product rules:** [`loopd-integration-briefing.md`](loopd-integration-briefing.md).  
**Consumer acceptance:** [`S-367.md`](S-367.md) (Authory WP that wires the live adapter).

Authory source of truth in code (pin when implementing S-367):

- `packages/integrations/imports/src/types.ts` — `importCandidateSchema`
- `packages/integrations/imports/src/loopd.ts` — `LoopdAdapter`, memory seed shape
- `packages/domain/src/import.ts` — `loopdEventCacheSchema`

---

## 1. Who fills which fields

| Field | Loopd HTTP response | Authory adapter |
| --- | --- | --- |
| `provider` | **Do not send** | Always sets `loopd` |
| `source_event_id` | **Do not send** on media items | Sets from `{event_id}` path |
| All other media fields below | **Loopd sends** | Pass-through / validate |
| Event list fields | **Loopd sends** | Cache as `LoopdEventSnapshot` (+ Authory adds `account_id`, `synced_at`) |

Memory adapter pattern (Authory tests):

```ts
// Seed item = ImportCandidate minus provider + source_event_id
item: Omit<ImportCandidate, 'provider' | 'source_event_id'>

// After listEventMedia:
{ ...item, provider: 'loopd', source_event_id: query.event_id }
```

---

## 2. Event list item (`GET /v1/events` → Authory `LoopdEventSnapshot`)

Maps to domain `loopdEventCacheSchema` **without** Authory-only `account_id` / `synced_at`.

| Field | Type | Notes |
| --- | --- | --- |
| `event_id` | uuid | Loopd internal event UUID. Not the 8-character guest-link id |
| `name` | non-empty string | |
| `event_date` | `YYYY-MM-DD` \| `null` | ISO date, not datetime |
| `media_count` | int ≥ 0 | |
| `folders` | `{ name: string, count: int ≥ 0 }[]` | Folder names unique per event |

Authory stores cache rows with `account_id` (Authory account) + `synced_at` after fetch.

---

## 3. Media item (`GET /v1/events/{event_id}/media` → Authory `ImportCandidate`)

### 3.1 Fields Loopd must return (wire)

Aligned with OpenAPI `LoopdMediaItem` and Authory `importCandidateSchema` (plus browse thumbs).

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `external_id` | string min 1 | yes | Stable within Loopd account/event |
| `kind` | `"photo"` \| `"video"` \| `"text_post"` | yes | `text_post` is agreed so a Loopd text post can be imported. Authory's current `assetKindSchema` still says photo or video and needs that value added |
| `filename` | string \| null | yes (nullable) | |
| `mime_type` | string min 1 | yes | |
| `bytes` | positive int \| null | yes (nullable) | Full object size when known |
| `width` | positive int \| null | yes (nullable) | |
| `height` | positive int \| null | yes (nullable) | |
| `taken_at` | ISO-8601 datetime w/ offset \| null | yes (nullable) | e.g. `2026-06-14T15:22:01.000Z` |
| `contributor_name` | string \| null | yes (nullable) | Guest/uploader display name |
| `folder` | string \| null | yes (nullable) | Must match a `folders[].name` when set |
| `source_url` | url | yes | Full bytes for Authory **import** worker |
| `source_url_requires_auth` | boolean | yes | If true, worker sends `Authorization: Bearer` |
| `thumbnail_url` | url | yes | Browse/preview; video = poster. **Not** on Authory `ImportCandidate` today — adapter/UI may carry separately until S-367 extends the type |
| `thumbnail_url_requires_auth` | boolean | yes | Default `false` if you omit in older drafts; OpenAPI requires the property |

### 3.2 Fields Authory adds after map

| Field | Value |
| --- | --- |
| `provider` | `"loopd"` |
| `source_event_id` | path `event_id` (uuid) |

### 3.3 Page envelope

```json
{
  "items": [ /* LoopdMediaItem */ ],
  "next_cursor": "50"
}
```

- `next_cursor`: opaque string or `null` when exhausted.
- Query: `folder?`, `added_since?` (ISO datetime — filter on Loopd **add** time, not `taken_at`), `cursor?`, `limit?` (default 50, max 200).

---

## 4. Example media item (Loopd → Authory)

**Loopd response item:**

```json
{
  "external_id": "loopd-media-001",
  "kind": "photo",
  "filename": "DSC_0123.jpg",
  "mime_type": "image/jpeg",
  "bytes": 4200000,
  "width": 6000,
  "height": 4000,
  "taken_at": "2026-06-14T15:22:01.000Z",
  "contributor_name": "Alex",
  "folder": "Ceremony",
  "source_url": "https://cdn.loopd.example/events/.../full.jpg",
  "source_url_requires_auth": true,
  "thumbnail_url": "https://cdn.loopd.example/events/.../thumb.webp",
  "thumbnail_url_requires_auth": false
}
```

**After Authory adapter (import enqueue shape):**

```json
{
  "provider": "loopd",
  "external_id": "loopd-media-001",
  "kind": "photo",
  "filename": "DSC_0123.jpg",
  "mime_type": "image/jpeg",
  "bytes": 4200000,
  "width": 6000,
  "height": 4000,
  "taken_at": "2026-06-14T15:22:01.000Z",
  "source_event_id": "550e8400-e29b-41d4-a716-446655440000",
  "contributor_name": "Alex",
  "folder": "Ceremony",
  "source_url": "https://cdn.loopd.example/events/.../full.jpg",
  "source_url_requires_auth": true
}
```

Browse UI uses `thumbnail_url` from the wire response (not stored on `ImportCandidate` until the type is extended in S-367 if needed).

---

## 5. OAuth grant → Authory `ConnectionGrant`

Loopd token response must include `loopd_account_id` (uuid). Authory maps:

| Loopd | Authory |
| --- | --- |
| `loopd_account_id` | `ConnectionGrant.external_account_id` / `integration_connection.external_account_id` / optional `account.loopd_account_id` |
| access + refresh tokens | encrypted opaque `token_blob` (never returned to browser) |
| `scope` | `scopes: string[]` (split) |
| access expiry | `expires_at` |

Launch scopes: `events.read`, `media.read`.

---

## 6. Authory zod (reference — do not drift)

From `packages/integrations/imports/src/types.ts` (excerpt):

```ts
export const importCandidateSchema = z.object({
  provider: importProviderSchema, // includes 'loopd'
  external_id: z.string().min(1),
  kind: assetKindSchema, // 'photo' | 'video' | 'text_post' — text_post is the agreed Loopd extension
  filename: z.string().nullable(),
  mime_type: z.string().min(1),
  bytes: z.number().int().positive().nullable(),
  width: z.number().int().positive().nullable(),
  height: z.number().int().positive().nullable(),
  taken_at: z.iso.datetime({ offset: true }).nullable(),
  source_event_id: z.uuid().nullable(),
  contributor_name: z.string().nullable(),
  folder: z.string().nullable(),
  source_url: z.url().nullable(),
  source_url_requires_auth: z.boolean(),
});
```

**Gap note:** `thumbnail_url` / `thumbnail_url_requires_auth` are required on the **Loopd OpenAPI** for Event browse. They are not yet on `importCandidateSchema`. S-367 should either extend the candidate/DTO used by Event UI or keep a parallel browse DTO — Loopd must still send the thumb fields on the wire.

---

## 7. Consumer acceptance (Authory)

Implementations are “done” for Authory when they satisfy **[`S-367.md`](S-367.md)** acceptance criteria against a Loopd staging base URL + client credentials that implement [`loopd-authory-api.openapi.yaml`](loopd-authory-api.openapi.yaml).

Share this excerpt + the OpenAPI + briefing + foundation with the Loopd project; do not require Loopd to clone Authory packages.

---

## Document control

| | |
| --- | --- |
| Created | 2 Dec 2026 |
| Owner | Authory orchestrator (consumer contract) |
| Update when | `importCandidateSchema` or Loopd OpenAPI media schema changes |
