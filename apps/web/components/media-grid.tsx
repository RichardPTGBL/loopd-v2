"use client";

import { useEffect, useState } from "react";
import { ImageOff } from "lucide-react";
import { Button, buttonVariants } from "@loopd/ui/components/button";
import { Card, CardTitle } from "@loopd/ui/components/card";
import { ConfirmDialog } from "@loopd/ui/components/confirm-dialog";
import { EmptyState } from "@loopd/ui/components/empty-state";
import { Label } from "@loopd/ui/components/label";
import { MediaGrid as TileGrid } from "@loopd/ui/components/media-grid";
import { MediaTile } from "@loopd/ui/components/media-tile";
import { NativeSelect } from "@loopd/ui/components/native-select";
import { Skeleton } from "@loopd/ui/components/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@loopd/ui/components/tabs";
import { Textarea } from "@loopd/ui/components/textarea";
import { api, mediaUrl, type MediaItem } from "../lib/api";
import { errorText } from "../lib/error-text";
import { useLocale } from "../lib/locale";
import { sessionMessage, Shell, Status } from "./shell";

const groups = [
  ["published", "media.published"],
  ["needs_approval", "media.needsApproval"],
  ["hidden", "media.hidden"],
  ["deleted", "media.deleted"],
] as const;

type Group = (typeof groups)[number][0];
type Confirm = "delete" | "approve_all" | null;

function tileKind(item: MediaItem): "photo" | "video" | "text" | "other" {
  if (item.content_type === "photo") return "photo";
  if (item.content_type === "text_post") return "text";
  return item.content_type.includes("video") ? "video" : "other";
}

type Translate = ReturnType<typeof useLocale>["translate"];

function tileLabel(item: MediaItem, translate: Translate): string {
  return item.content_type === "text_post" ? item.note || translate("media.textPost") : (item.filename ?? item.content_type);
}

export function MediaGrid({ eventId }: { eventId: string }) {
  return (
    <Shell eventId={eventId}>
      <MediaGridBody eventId={eventId} />
    </Shell>
  );
}

function MediaGridBody({ eventId }: { eventId: string }) {
  const { translate } = useLocale();
const [items, setItems] = useState<MediaItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [folders, setFolders] = useState<Array<{ id: string; name: string }>>([]);
  const [folder, setFolder] = useState("");
  const [group, setGroup] = useState<Group>("published");
  const [selected, setSelected] = useState<string | null>(null);
  const [captionsEnabled, setCaptionsEnabled] = useState(true);
  const [message, setMessage] = useState("");
  const [confirm, setConfirm] = useState<Confirm>(null);

  async function load() {
    const [media, folderList] = await Promise.all([
      api<{ captions: boolean; items: MediaItem[] }>(`/file?event_id=${eventId}`),
      api<{ items: Array<{ id: string; name: string }> }>(`/events/${eventId}/folders`),
    ]);
    setItems(media.items);
    setCaptionsEnabled(media.captions);
    setFolders(folderList.items);
    setMessage(media.items.length === 0 ? translate("media.empty") : "");
  }

  useEffect(() => {
    let cancelled = false;
    async function loadInitial() {
      try {
        const [media, folderList] = await Promise.all([
          api<{ captions: boolean; items: MediaItem[] }>(`/file?event_id=${eventId}`),
          api<{ items: Array<{ id: string; name: string }> }>(`/events/${eventId}/folders`),
        ]);
        if (cancelled) return;
        setItems(media.items);
        setCaptionsEnabled(media.captions);
        setFolders(folderList.items);        setMessage(media.items.length === 0 ? translate("media.empty") : "");
      } catch (error) {
        if (cancelled) return;
        setMessage(sessionMessage(error));
      }
      if (!cancelled) setLoaded(true);
    }
    void loadInitial();
    return () => {
      cancelled = true;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- translate only builds error text, and a language switch should not reload the media
  }, [eventId]);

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
      setMessage(patch.approve_all ? translate("media.approvedWaiting") : translate("media.updated"));
    } catch (error) {
      setMessage(sessionMessage(error));
    }
  }

  async function saveCaption(id: string, caption: string) {
    try {
      await api("/file", { method: "PUT", body: JSON.stringify({ id, note: caption }) });
      await load();
      setMessage(translate("media.captionSaved"));
    } catch (error) {
      setMessage(sessionMessage(error));
    }
  }

  const active = items.find((item) => item.id === selected) ?? null;
  const waiting = items.some((item) => item.group === "needs_approval");
  const noMedia = loaded && items.length === 0 && message === translate("media.empty");  return (
    <>
      <main className="px-5 py-8 ps-6 md:ps-12">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h1 className="text-3xl font-extrabold">{translate("nav.photos")}</h1>
          {waiting ? <Button onClick={() => setConfirm("approve_all")}>{translate("media.approveAll")}</Button> : null}
        </div>
        <Tabs
          className="mt-6"
          value={group}
          onValueChange={(value) => {
            setGroup(value as Group);
            setSelected(null);
          }}
        >
          <TabsList className="flex-wrap">
            {groups.map(([id, labelKey]) => (
              <TabsTrigger key={id} value={id}>                {translate(labelKey)}
                <span className="ms-2 opacity-80">
                  {items.filter((item) => item.group === id && (!folder || item.folder === folder)).length}
                </span>
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <div className="mt-4 flex max-w-xs flex-col gap-2">
          <Label htmlFor="media-folder">{translate("media.folder")}</Label>
          <NativeSelect id="media-folder" value={folder} onChange={(event) => setFolder(event.target.value)}>
            <option value="">{translate("media.allFolders")}</option>
            {folders.map((item) => (
              <option key={item.id} value={item.name}>
                {item.name}
              </option>
            ))}
          </NativeSelect>
        </div>
        {message && !noMedia ? <div className="mt-6"><Status message={message} /></div> : null}
        <div className="mt-6">
          {!loaded ? (
            <TileGrid aria-hidden="true">
              {Array.from({ length: 12 }, (_, key) => (
                <Skeleton key={key} className="aspect-square rounded-xl" />
              ))}
            </TileGrid>
          ) : noMedia ? (
            <EmptyState icon={<ImageOff />} title={errorText(translate, message)} description={translate("media.emptyHint")} />
          ) : (
            <TileGrid>
              {visible.map((item) => (
                <MediaTile
                  key={item.id}
                  kind={tileKind(item)}
                  src={mediaUrl(item.thumbnail_path ?? item.content_path)}
                  fallbackSrc={mediaUrl(item.content_path)}
                  alt={tileKind(item) === "photo" ? (item.filename ?? translate("media.photo")) : tileLabel(item, translate)}
                  label={tileLabel(item, translate)}
                  selected={selected === item.id}
                  onSelect={() => setSelected(item.id)}
                />
              ))}
            </TileGrid>
          )}
        </div>
        {active ? (
          <SelectedMedia
            key={active.id}
            item={active}
            captionsEnabled={captionsEnabled}
            onStatus={(patch) => void setStatus({ ids: [active.id], ...patch })}
            onDelete={() => setConfirm("delete")}
            onSaveCaption={(caption) => void saveCaption(active.id, caption)}
          />
        ) : null}
      </main>
      <ConfirmDialog
        open={confirm === "approve_all"}
        onOpenChange={(next) => !next && setConfirm(null)}
        title={translate("media.approveAll")}
        description={translate("media.approveAllConfirm")}
        confirmLabel={translate("media.approveAllButton")}
        cancelLabel={translate("common.cancel")}
        confirmVariant="default"
        onConfirm={() => void setStatus({ approve_all: true })}
      />
      <ConfirmDialog
        open={confirm === "delete"}
        onOpenChange={(next) => !next && setConfirm(null)}
        title={translate("media.deleteTitle")}
        description={translate("media.deleteConfirm", { name: active ? tileLabel(active, translate) : translate("media.thisItem") })}
        confirmLabel={translate("common.delete")}
        cancelLabel={translate("common.cancel")}
        onConfirm={() => active && void setStatus({ ids: [active.id], deleted: 1 })}
      />    </>
  );
}

function SelectedMedia({
  item,
  captionsEnabled,
  onStatus,
  onDelete,
  onSaveCaption,
}: {
  item: MediaItem;
  captionsEnabled: boolean;
  onStatus: (patch: { approved?: 0 | 1; asset_visible?: 0 | 1; deleted?: 0 | 1 }) => void;
  onDelete: () => void;
  onSaveCaption: (caption: string) => void;
}) {
  const { translate } = useLocale();
  const [caption, setCaption] = useState(item.note ?? "");
  return (
    <Card className="mt-8 max-w-lg">
      <div>
        <CardTitle as="h2">{translate("media.selected")}</CardTitle>
        <p className="mt-1 text-sm text-muted-foreground">{item.filename ?? item.content_type}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {item.group === "needs_approval" ? (
          <Button size="sm" onClick={() => onStatus({ approved: 1 })}>{translate("media.approve")}</Button>
        ) : null}
        {item.group !== "hidden" && item.group !== "deleted" ? (
          <Button size="sm" variant="secondary" onClick={() => onStatus({ asset_visible: 0 })}>{translate("media.hide")}</Button>
        ) : null}
        {item.group === "hidden" ? (
          <Button size="sm" variant="secondary" onClick={() => onStatus({ asset_visible: 1 })}>{translate("media.show")}</Button>
        ) : null}
        {item.group !== "deleted" ? (
          <Button size="sm" variant="destructive" onClick={onDelete}>{translate("common.delete")}</Button>
        ) : (
          <Button size="sm" variant="secondary" onClick={() => onStatus({ deleted: 0, asset_visible: 1, approved: 1 })}>            {translate("media.restore")}
</Button>
        )}
        <a
          href={mediaUrl(item.content_path)}
          download={item.filename ?? undefined}
          className={buttonVariants({ variant: "secondary", size: "sm" })}
        >          {translate("media.download")}
</a>
      </div>
      {captionsEnabled ? (
        <>
          <div className="flex flex-col gap-2">
            <Label htmlFor="media-caption">{translate("media.caption")}</Label>
            <Textarea id="media-caption" dir="auto" value={caption} onChange={(event) => setCaption(event.target.value)} />
          </div>
          <Button size="sm" className="self-start" onClick={() => onSaveCaption(caption)}>{translate("media.saveCaption")}</Button>
        </>
      ) : (
        <p className="text-sm text-muted-foreground">{translate("media.captionsOff")}</p>
      )}
    </Card>
  );
}
