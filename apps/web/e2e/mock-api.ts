import type { Page } from "@playwright/test";
import { DEFAULT_EVENT_COLOUR } from "../lib/guest";

const event = {
  event_id: "e1",
  event_uuid: "u1",
  event_name: "Maya and Dev's wedding",
  event_date: "2027-09-14",
  event_level: "pro",
  event_status: "active",
  event_start_at: null,
  event_end_at: "2027-09-14T23:00:00Z",
  created_at: "2026-03-02T10:00:00Z",
  role: "owner",
  locale: "en",
  theme_colour: DEFAULT_EVENT_COLOUR,
  welcome_title: "Maya and Dev's wedding",
  welcome_description: "Share your photos",
  welcome_submit: "Get started",
  guest_consent_message: "",
  photos_allowed: true,
  videos_allowed: true,
  text_posts_allowed: true,
  public_upload: true,
  album_rights: 1,
};

const events = [
  event,
  { ...event, event_id: "e2", event_uuid: "u2", event_name: "Office summer party", event_level: "free", role: "editor" },
];

const directoryRows = [
  { account_id: "a1", account_name: "Acme Weddings", agency_name: "Acme Agency", event_uuid: "e1", event_name: "Smith Wedding", event_status: "active", event_end_at: null, event_closed_at: null, storage_bytes: "1500000" },
  { account_id: "a2", account_name: "Solo Sam", agency_name: null, event_uuid: null, event_name: null, event_status: null, event_end_at: null, event_closed_at: null, storage_bytes: "0" },
];

const subAccounts = {
  bundle_size: 10,
  billing_interval: "annual",
  bundle_period_end: "2027-06-01T00:00:00Z",
  seats: 10,
  used: 2,
  items: [
    { id: "s1", account_name: "Client One", suspended: false, created_at: "2026-01-01" },
    { id: "s2", account_name: "Client Two", suspended: true, created_at: "2026-01-02" },
  ],
};

const media = ["published", "published", "needs_approval", "hidden"].map((group, i) => ({
  id: `m${i}`,
  content_type: "photo",
  filename: `photo-${i + 1}.jpg`,
  bytes: 2_000_000 + i * 100_000,
  folder_id: null,
  folder: null,
  note: i === 0 ? "First dance" : null,
  approved: group === "needs_approval" ? 0 : 1,
  asset_visible: group === "hidden" ? 0 : 1,
  deleted: 0,
  group,
  thumbnail_path: `/media/m${i}.svg`,
  content_path: `/media/m${i}.svg`,
}));

const guestMedia = media.slice(0, 2).map((item) => ({ id: item.id, content_type: item.content_type, filename: item.filename, guest_name: "Alex", thumbnail_path: item.thumbnail_path, content_path: item.content_path }));

const collaborators = {
  "/api/events/e1/editors": { items: [{ account_id: "a1", account_name: "Maya D", role: "owner" }, { account_id: "a2", account_name: "Dev P", role: "editor" }] },
  "/api/events/e1/invites": { items: [{ id: "i1", email: "sam@example.com", phone: "", status: "pending", email_delivery: "sent", sms_delivery: "none" }] },
  "/api/events/e1/audit": { items: [{ id: "l1", action: "invite_sent", subject: "sam@example.com", after_status: "pending" }] },
};

const placeholder = '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="#8b7cf6"/></svg>';

/** Mapping of GET paths to fixture bodies. Anything else answers 404. */
function fixture(path: string, search: string, kind: string, locale: string): unknown {
  const account = { kind, role: "owner", suspended: false, locale, given_name: "Maya", family_name: "Dee", account_name: "Maya D", avatar_path: null };
  const routes: Record<string, unknown> = {
    "/api/account": account,
    "/api/events": { items: events },
    "/api/events/e1": event,
    "/api/events/guest/e1": { ...event, locale },
    "/api/file": { captions: true, items: media },
    "/api/events/e1/folders": { items: [] },
    "/api/file/guest-list/e1": { items: guestMedia },
    ...collaborators,
    "/api/admin/summary": { open_agencies: 12, open_sub_accounts: 40, suspended_agencies: 2, mrr_gbp: 1234.5 },
    "/api/account/sub-accounts": subAccounts,
    "/api/agency/directory": { seats_used: 2, seats: 10, storage_bytes: "2000000000", storage_cap_bytes: "100000000000", bundle_price_gbp: 290, billing_interval: "annual", items: directoryRows },
  };
  if (path === "/api/admin/accounts" && search) return { items: directoryRows };
  return routes[path];
}

/** Answers every /api call from fixtures so screens render the same data on every run. */
export async function mockApi(page: Page, kind: "member" | "admin" | "agency", locale: string): Promise<void> {
  await page.route("**/api/**", (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.startsWith("/api/media/")) return route.fulfill({ contentType: "image/svg+xml", body: placeholder });
    const body = route.request().method() === "GET" ? fixture(url.pathname, url.search, kind, locale) : {};
    return body === undefined ? route.fulfill({ status: 404, json: {} }) : route.fulfill({ json: body });
  });
}
