export type EventItem = {
  event_uuid: string;
  event_id: string;
  event_name: string;
  event_date: string | null;
  event_level: string;
  created_at: string;
  role: "owner" | "editor";
  event_status?: string;
  event_start_at?: string | null;
  event_end_at?: string | null;
};

export type MediaItem = {
  id: string;
  content_type: string;
  filename: string | null;
  bytes: number | null;
  folder_id: string | null;
  folder: string | null;
  note: string | null;
  approved: number;
  asset_visible: number;
  deleted: number;
  group: "published" | "needs_approval" | "hidden" | "deleted";
  thumbnail_path: string | null;
  content_path: string;
};

const apiBase = "/api";

/** fetch that turns a browser network failure into the translatable `network_error` code. */
export async function request(url: string, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(url, init);
  } catch {
    throw new Error("network_error");
  }
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await request(`${apiBase}${path}`, {
    ...init,
    headers: {
      ...(init?.body instanceof FormData ? {} : { "content-type": "application/json" }),
      ...init?.headers,
    },
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    const error = typeof body.error === "string" ? body.error : "request_failed";
    throw Object.assign(new Error(error), { status: response.status, body });
  }
  if (response.status === 204) {
    return undefined as T;
  }
  return response.json() as Promise<T>;
}

export function mediaUrl(path: string): string {
  return `${apiBase}${path}`;
}
