import { FileText, Film } from "lucide-react"
import type * as React from "react"
import { cn } from "@loopd/ui/lib/utils"

type MediaTileProps = {
  kind: "photo" | "video" | "text" | "other"
  /** Thumbnail URL for photos. */
  src?: string
  /** Used if the thumbnail fails to load, typically the full image. */
  fallbackSrc?: string
  alt: string
  /** Text shown for non-photo tiles: filename or post text. */
  label?: string
  selected?: boolean
  onSelect?: () => void
}

/** Square media thumbnail. Non-photo kinds show an icon and a text label. */
function MediaTile({ kind, src, fallbackSrc, alt, label, selected, onSelect }: MediaTileProps) {
  const Icon = kind === "video" ? Film : FileText
  return (
    <button
      type="button"
      data-slot="media-tile"
      aria-pressed={selected}
      aria-label={kind === "photo" ? undefined : alt}
      onClick={onSelect}
      className={cn(
        "glass aspect-square overflow-hidden rounded-xl text-start focus-visible:outline-none transition-all duration-200 hover:-translate-y-0.5 focus-visible:ring-3 focus-visible:ring-ring/50 motion-reduce:transition-none motion-reduce:hover:translate-y-0",
        selected && "outline-3 outline-offset-2 outline-primary"
      )}
    >
      {kind === "photo" ? (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          className="size-full object-cover"
          onError={(event: React.SyntheticEvent<HTMLImageElement>) => {
            if (fallbackSrc && event.currentTarget.src !== fallbackSrc) event.currentTarget.src = fallbackSrc
          }}
        />
      ) : (
        <span className="flex size-full flex-col items-center justify-center gap-2 p-2 text-center text-xs font-semibold">
          <Icon className="size-6 text-primary" aria-hidden="true" />
          <span dir="auto" className="line-clamp-3 break-words">{label}</span>
        </span>
      )}
    </button>
  )
}

export { MediaTile }
