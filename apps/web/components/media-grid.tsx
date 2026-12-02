"use client";

import { useEffect, useState } from "react";
import { api, mediaUrl, type MediaItem } from "../lib/api";
import { sessionMessage, Shell, Status } from "./shell";

export function MediaGrid({ eventId }: { eventId: string }) {
  const [items, setItems] = useState<MediaItem[]>([]);
  const [folders, setFolders] = useState<Array<{ id: string; name: string }>>([]);
  const [folder, setFolder] = useState("");
  const [message, setMessage] = useState("Loading photos");

  useEffect(() => {
    void (async () => {
        try {
          const [media, folderList] = await Promise.all([
            api<{ items: MediaItem[] }>(`/file?event_id=${eventId}`),
            api<{ items: Array<{ id: string; name: string }> }>(`/events/${eventId}/folders`),
          ]);
          setItems(media.items);
          setFolders(folderList.items);
          setMessage(media.items.length === 0 ? "No media yet" : "");
        } catch (error) {
          setMessage(sessionMessage(error));
        }
      })();
  }, [eventId]);

  const visible = folder ? items.filter((item) => item.folder === folder) : items;

  return (
    <Shell eventId={eventId}>
      <main className="px-5 py-8 md:pl-[45px]">
        <h1 className="text-[28px] font-extrabold">Photos & Videos</h1>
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
            <figure key={item.id} className="aspect-square overflow-hidden rounded-lg bg-[#f5f5f5]">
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
                <figcaption className="flex h-full items-center justify-center p-2 text-center text-xs">
                  {item.content_type === "text_post" ? "Text post" : item.filename ?? item.content_type}
                </figcaption>
              )}
            </figure>
          ))}
        </div>
      </main>
    </Shell>
  );
}
