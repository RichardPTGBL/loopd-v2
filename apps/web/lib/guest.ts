import { request } from "./api";

export type GuestSession = {
  id: string;
  event_id: string;
  name: string;
  email: string;
};

const key = "loopd_guest";

export function readGuestSession(eventId: string): GuestSession | null {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as GuestSession;
    if (parsed.event_id !== eventId) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function writeGuestSession(session: GuestSession) {
  window.localStorage.setItem(key, JSON.stringify(session));
}

/** Default event theme colour from the product spec, used until an event loads. */
// eslint-disable-next-line no-restricted-syntax -- default for user-chosen event data, not a UI colour
export const DEFAULT_EVENT_COLOUR = "#3A7BD5";

export type PublicEvent = {
  event_id: string;
  event_name: string;
  event_date: string | null;
  event_level: string;
  locale: string;
  theme_colour: string;
  image_seconds: number;
  video_seconds: number;
  side_images: boolean;
  qr_code: boolean;
  video_sound: boolean;
  captions: boolean;
  album_rights: number;
  public_upload: boolean;
  photos_allowed: boolean;
  videos_allowed: boolean;
  text_posts_allowed: boolean;
  wall_opacity: number;
  wall_blur: number;
  welcome_title: string;
  welcome_description: string;
  welcome_submit: string;
  guest_consent_message: string;
  guest_terms_link: string | null;
  guest_require_consent: boolean;
  remove_branding: boolean;
  custom_datafields: Array<{
    id: string;
    position: number;
    title: string;
    type: "text" | "number" | "email" | "phone" | "list";
    prompt?: string;
    required?: boolean;
    min_length?: number;
    max_length?: number;
    pattern?: string;
    min?: number;
    max?: number;
    step?: number;
    list_options?: string[];
    allow_other?: boolean;
  }>;
};

export type GuestMedia = {
  id: string;
  content_type: string;
  filename: string | null;
  guest_name: string | null;
  thumbnail_path: string | null;
  content_path: string;
};

export async function publicApi<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await request(`/api${path}`, {
    ...init,
    headers: {
      ...(init?.body instanceof FormData ? {} : { "content-type": "application/json" }),
      ...init?.headers,
    },
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { error?: string };
    throw Object.assign(new Error(body.error ?? "request_failed"), { status: response.status });
  }
  if (response.status === 204) {
    return undefined as T;
  }
  return response.json() as Promise<T>;
}
