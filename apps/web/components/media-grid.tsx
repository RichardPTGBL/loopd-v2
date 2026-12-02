"use client";

import { useEffect, useState } from "react";
import { api, mediaUrl, type MediaItem } from "../lib/api";
import { sessionMessage, Shell, Status } from "./shell";

const groups = [
  ["published", "Published"],
  ["needs_approval", "Needs approval"],
  ["hidden", "Hidden"],
  ["deleted", "Deleted"],
] as const;

type Group = (typeof groups)[number][0];

export function MediaGrid({ eventId }: { eventId: string }) {
  const [items, setItems] = useState<MediaItem[]>([]);
  const [folders, setFolders] = useState<Array<{ id: string; name: string }>>([]);
  const [folder, setFolder] = useState("");
  const [group, setGroup] = useState<Group>("published");
  const [selected, setSelected] = useState<string | null>(null);
  const [caption, setCaption] = useState("");
  const [captionsEnabled, setCaptionsEnabled] = useState(true);
  const [message, setMessage] = useState("Loading photos");

  async function load() {
    const [media, folderList] = await Promise.all([
      api<{ captions: boolean; items: MediaItem[] }>(`/file?event_id=${eventId}`),
      api<{ items: Array<{ id: string; name: string }> }>(`/events/${eventId}/folders`),
    ]);
    setItems(media.items);
    setCaptionsEnabled(media.captions);
    setFolders(folderList.items);
    setMessage(media.items.length === 0 ? "No media yet" : "");
  }

  useEffect(() => {
    void load().catch((error: unknown) => setMessage(sessionMessage(error)));
  }, [eventId]);

  useEffect(() => {
    const current = items.find((item) => item.id === selected);
    setCaption(current?.note ?? "");
  }, [selected, items]);

  const visible = items.filter((item) => {
    if (folder && item.folder !== folder) {
      return false;
    }
    return item.group === group;
  });

  async function setStatus(patch: {
    ids?: string[];
    approved?: 0 | 1;
    asset_visible?: 0 | 1;
    deleted?: 0 | 1;
    approve_all?: boolean;
  }) {
    try {
      await api("/file/status", {
        method: "PUT",
        body: JSON.stringify({ event_id: eventId, ...patch }),
      });
      await load();
      setMessage(patch.approve_all ? "Waiting items approved" : "Updated");
    } catch (error) {
      setMessage(sessionMessage(error));
    }
  }

  async function saveCaption() {
    if (!selected) {
      return;
    }
    try {
      await api("/file", { method: "PUT", body: JSON.stringify({ id: selected, note: caption }) });
      await load();
      setMessage("Caption saved");
    } catch (error) {
      setMessage(sessionMessage(error));
    }
  }

  const active = items.find((item) => item.id === selected) ?? null;
  const waiting = items.some((item) => item.group === "needs_approval");

  return (
    <Shell eventId={eventId}>
      <main className="px-5 py-8 md:pl-[45px]">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h1 className="text-[28px] font-extrabold">Photos & Videos</h1>
          {waiting ? (
            <button
              type="button"
              className="rounded-md bg-[#3D38F5] px-4 py-2 text-sm font-semibold text-white"
              onClick={() => void setStatus({ approve_all: true })}
            >
              Approve all waiting
            </button>
          ) : null}
        </div>
        <div className="mt-6 flex flex-wrap gap-2">
          {groups.map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setGroup(id);
                setSelected(null);
              }}
              className={`rounded-md px-3 py-2 text-sm font-semibold ${group === id ? "bg-[#fff0f6] text-[#fd0890]" : "border border-[#e5e5e5]"}`}
            >
              {label}
              <span className="ml-2 text-[#666666]">
                {items.filter((item) => item.group === id && (!folder || item.folder === folder)).length}
              </span>
            </button>
          ))}
        </div>
        <label className="mt-4 block text-sm font-semibold">
          Folder
          <select
            value={folder}
            onChange={(event) => setFolder(event.target.value)}
            className="mt-1 h-11 rounded-md border border-[#e5e5e5] px-3"
          >
            <option value="">All folders</option>
            {folders.map((item) => (
              <option key={item.id} value={item.name}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        {message ? <div className="mt-6"><Status message={message} /></div> : null}
        <div className="mt-6 grid grid-cols-3 gap-1 md:grid-cols-6 md:gap-2">
          {visible.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelected(item.id)}
              className={`aspect-square overflow-hidden rounded-lg bg-[#f5f5f5] text-left ${selected === item.id ? "ring-2 ring-[#3D38F5]" : ""}`}
            >
              {item.content_type === "photo" ? (
                <img
                  src={mediaUrl(item.thumbnail_path ?? item.content_path)}
                  alt={item.filename ?? "Photo"}
                  className="h-full w-full object-cover"
                  onError={(event) => {
                    event.currentTarget.src = mediaUrl(item.content_path);
                  }}
                />
              ) : (
                <span className="flex h-full items-center justify-center p-2 text-center text-xs">
                  {item.content_type === "text_post" ? item.note || "Text post" : item.filename ?? item.content_type}
                </span>
              )}
            </button>
          ))}
        </div>
        {active ? (
          <section className="mt-8 max-w-lg rounded-lg border border-[#e5e5e5] p-4">
            <h2 className="text-lg font-bold">Selected media</h2>
            <p className="mt-1 text-sm text-[#666666]">{active.filename ?? active.content_type}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {active.group === "needs_approval" ? (
                <Action label="Approve" onClick={() => void setStatus({ ids: [active.id], approved: 1 })} />
              ) : null}
              {active.group !== "hidden" && active.group !== "deleted" ? (
                <Action label="Hide" onClick={() => void setStatus({ ids: [active.id], asset_visible: 0 })} />
              ) : null}
              {active.group === "hidden" ? (
                <Action label="Show" onClick={() => void setStatus({ ids: [active.id], asset_visible: 1 })} />
              ) : null}
              {active.group !== "deleted" ? (
                <Action label="Delete" tone="danger" onClick={() => void setStatus({ ids: [active.id], deleted: 1 })} />
              ) : (
                <Action
                  label="Restore"
                  onClick={() => void setStatus({ ids: [active.id], deleted: 0, asset_visible: 1, approved: 1 })}
                />
              )}
              <a
                href={mediaUrl(active.content_path)}
                download={active.filename ?? undefined}
                className="rounded-md border border-[#e5e5e5] px-3 py-2 text-sm font-semibold"
              >
                Download
              </a>
            </div>
            {captionsEnabled ? (
              <label className="mt-4 block text-sm font-semibold">
                Caption
                <textarea
                  value={caption}
                  onChange={(event) => setCaption(event.target.value)}
                  className="mt-1 min-h-24 w-full rounded-md border border-[#e5e5e5] px-3 py-2"
                />
              </label>
            ) : (
              <p className="mt-4 text-sm text-[#666666]">Captions are off for this event.</p>
            )}
            {captionsEnabled ? (
              <button
                type="button"
                className="mt-3 rounded-md bg-[#3D38F5] px-4 py-2 text-sm font-semibold text-white"
                onClick={() => void saveCaption()}
              >
                Save caption
              </button>
            ) : null}
          </section>
        ) : null}
      </main>
    </Shell>
  );
}

function Action({
  label,
  onClick,
  tone = "default",
}: {
  label: string;
  onClick: () => void;
  tone?: "default" | "danger";
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-md px-3 py-2 text-sm font-semibold ${tone === "danger" ? "bg-red-500 text-white" : "border border-[#e5e5e5]"}`}
    >
      {label}
    </button>
  );
}
