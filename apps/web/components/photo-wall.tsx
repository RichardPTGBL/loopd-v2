"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { normalizeLocale, t, type MessageKey } from "@loopd/i18n";
import { publicApi, type GuestMedia, type PublicEvent } from "../lib/guest";

const WALL_TYPES = new Set(["photo", "video", "text_post"]);

/** Picture for an item: its thumbnail, else the file itself for photos. A video without a thumbnail has none. */
function previewPath(item: GuestMedia): string | null {
  return item.thumbnail_path ?? (item.content_type === "photo" ? item.content_path : null);
}

/** After a thumbnail fails, try the full file once. Re-assigning the same failing address would loop. */
function fallBackToFile(image: HTMLImageElement, contentPath: string): void {
  const full = new URL(mediaUrl(contentPath), window.location.href).href;
  if (image.src !== full) {
    image.src = full;
  }
}

function mediaUrl(path: string) {
  return `/api${path}`;
}

function clampPercent(value: number | undefined, fallback: number) {
  if (typeof value !== "number" || Number.isNaN(value)) {
    return fallback;
  }
  return Math.min(100, Math.max(0, value));
}

function dwellSeconds(event: PublicEvent, item: GuestMedia) {
  if (item.content_type === "video") {
    return Math.max(3, event.video_seconds || 6);
  }
  return Math.max(3, event.image_seconds || 6);
}

export function PhotoWall({ eventId }: { eventId: string }) {
  const [event, setEvent] = useState<PublicEvent | null>(null);
  const [items, setItems] = useState<GuestMedia[]>([]);
  const [index, setIndex] = useState(0);
  const [cycle, setCycle] = useState(0);
  const [message, setMessage] = useState<MessageKey | "">("wall.loading");
  const [loadedText, setLoadedText] = useState<{ id: string; body: string } | null>(null);

  const advance = useCallback(() => {
    setIndex((value) => (items.length === 0 ? 0 : (value + 1) % items.length));
    setCycle((value) => value + 1);
  }, [items.length]);

  useEffect(() => {
    void (async () => {
      try {
        const [found, media] = await Promise.all([
          publicApi<PublicEvent>(`/events/guest/${eventId}`),
          publicApi<{ items: GuestMedia[] }>(`/file/guest-list/${eventId}`),
        ]);
        const playlist = media.items.filter((item) => WALL_TYPES.has(item.content_type));
        setEvent(found);
        setItems(playlist);
        setMessage(playlist.length === 0 ? "wall.empty" : "");
      } catch {
        setMessage("wall.notFound");
      }
    })();
  }, [eventId]);

  const tr = (key: MessageKey) => t(normalizeLocale(event?.locale), key);
  const current = items[index];
  const previous = items.length > 1 ? items[(index - 1 + items.length) % items.length] : null;
  const next = items.length > 1 ? items[(index + 1) % items.length] : null;

  useEffect(() => {
    if (!current || current.content_type !== "text_post") {
      return;
    }
    const id = current.id;
    let cancelled = false;
    void (async () => {
      try {
        const response = await fetch(mediaUrl(current.content_path));
        const text = response.ok ? await response.text() : "";
        if (!cancelled) {
          setLoadedText({ id, body: text.trim() });
        }
      } catch {
        if (!cancelled) {
          setLoadedText({ id, body: "" });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [current]);

  useEffect(() => {
    if (!event || !current || items.length === 0 || current.content_type === "video") {
      return;
    }
    const timer = window.setTimeout(advance, dwellSeconds(event, current) * 1000);
    return () => window.clearTimeout(timer);
  }, [event, current, items.length, index, cycle, advance]);

  const textBody = loadedText?.id === current?.id ? loadedText?.body : "";

  const opacity = clampPercent(event?.wall_opacity, 100) / 100;
  const blurPx = Math.round((clampPercent(event?.wall_blur, 0) / 100) * 24);
  const showSides = Boolean(event?.side_images && previous && next);
  const showCaption = Boolean(event?.captions && current?.guest_name);

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden dark bg-background text-foreground">
      {current && previewPath(current) ? (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 scale-110 bg-cover bg-center"
          style={{
            backgroundImage: `url(${mediaUrl(previewPath(current) ?? "")})`,
            filter: blurPx > 0 ? `blur(${blurPx}px)` : undefined,
            opacity: Math.min(opacity, 0.45),
          }}
        />
      ) : null}
      <div aria-hidden className="absolute inset-0 bg-black" style={{ opacity: 1 - opacity * 0.85 }} />

      <div className="relative z-10 flex w-full max-w-7xl items-center justify-center gap-4 px-4">
        {showSides && previous ? <SideThumb item={previous} label={tr(previous.content_type === "video" ? "wall.video" : "wall.text")} /> : null}

        <div className="relative flex max-h-screen min-h-[40vh] w-full max-w-5xl flex-col items-center justify-center">
          {current?.content_type === "photo" ? (
            // eslint-disable-next-line @next/next/no-img-element -- user media from the API has unknown size, so next/image cannot optimise it
            <img
              src={mediaUrl(current.thumbnail_path ?? current.content_path)}
              alt={current.filename ?? tr("wall.photo")}
              className="max-h-[85vh] max-w-full object-contain"
              style={{ opacity }}
              onError={(image) => fallBackToFile(image.currentTarget, current.content_path)}
            />
          ) : null}

          {current?.content_type === "video" && event ? (
            <WallVideo
              key={`${current.id}-${cycle}`}
              src={mediaUrl(current.content_path)}
              sound={event.video_sound}
              seconds={Math.max(3, event.video_seconds || 6)}
              opacity={opacity}
              onDone={advance}
            />
          ) : null}

          {current?.content_type === "text_post" ? (
            <p className="glass-strong max-w-xl rounded-3xl px-8 py-6 text-center text-3xl font-bold" style={{ opacity }}>
              {textBody || tr("wall.textPost")}
            </p>
          ) : null}

          {showCaption ? (
            <p className="glass mt-4 rounded-full px-4 py-1.5 text-sm font-semibold tracking-wide">{current?.guest_name}</p>
          ) : null}
        </div>

        {showSides && next ? <SideThumb item={next} label={tr(next.content_type === "video" ? "wall.video" : "wall.text")} /> : null}
      </div>

      {message ? <p className="glass absolute bottom-8 z-10 rounded-full px-4 py-1.5 text-sm">{tr(message)}</p> : null}
      {event && !event.remove_branding ? (
        <p className="glass absolute top-6 z-10 rounded-full px-4 py-1.5 text-sm text-muted-foreground">{tr("guest.madeWith")}</p>
      ) : null}
    </main>
  );
}

/** Advance after `seconds`. Short clips hold on the last frame until then. */
function WallVideo({
  src,
  sound,
  seconds,
  opacity,
  onDone,
}: {
  src: string;
  sound: boolean;
  seconds: number;
  opacity: number;
  onDone: () => void;
}) {
  const onDoneRef = useRef(onDone);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  useEffect(() => {
    const video = videoRef.current;
    const timer = window.setTimeout(() => {
      video?.pause();
      onDoneRef.current();
    }, seconds * 1000);

    if (video) {
      video.muted = !sound;
      video.currentTime = 0;
      void video.play().catch(() => {
        // Autoplay with sound can fail; the dwell timer still advances the wall.
      });
    }

    return () => window.clearTimeout(timer);
  }, [src, sound, seconds]);

  return (
    <video
      ref={videoRef}
      src={src}
      className="max-h-[85vh] max-w-full object-contain"
      style={{ opacity }}
      playsInline
      muted={!sound}
      controls={false}
    />
  );
}

function SideThumb({ item, label }: { item: GuestMedia; label: string }) {
  const path = previewPath(item);
  const src = path ? mediaUrl(path) : null;

  return (
    <div className="hidden h-40 w-28 shrink-0 overflow-hidden rounded-xl bg-foreground/10 md:block lg:h-52 lg:w-36">
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- user media from the API has unknown size, so next/image cannot optimise it
        <img
          src={src}
          alt=""
          className="h-full w-full object-cover opacity-70"
          onError={(image) => fallBackToFile(image.currentTarget, item.content_path)}
        />
      ) : (
        <div className="flex h-full items-center justify-center p-2 text-center text-xs text-muted-foreground">          {label}
        </div>
      )}
    </div>
  );
}
