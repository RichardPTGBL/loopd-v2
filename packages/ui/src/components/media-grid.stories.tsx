import { useState } from "react";
import { ImageOff } from "lucide-react";
import preview from "../../.storybook/preview";
import { EmptyState } from "./empty-state";
import { MediaGrid } from "./media-grid";
import { MediaTile } from "./media-tile";
import { Skeleton } from "./skeleton";

const hues = [255, 175, 10, 210, 35, 290];
const photo = (hue: number) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${hue} 80% 70%)"/><stop offset="1" stop-color="hsl(${hue + 50} 80% 55%)"/></linearGradient></defs><rect width="200" height="200" fill="url(#g)"/></svg>`,
  )}`;

function Demo({ count = 12, labels }: { count?: number; labels?: { video: string; text: string } }) {
  const [selected, setSelected] = useState<number | null>(1);
  return (
    <MediaGrid>
      {Array.from({ length: count }, (_, i) => {
        const kind = i === 3 ? "video" : i === 5 ? "text" : "photo";
        const label = kind === "video" ? (labels?.video ?? "clip-0412.mp4") : kind === "text" ? (labels?.text ?? "Congratulations Maya and Dev!") : undefined;
        return (
          <MediaTile
            key={i}
            kind={kind}
            src={photo(hues[i % hues.length])}
            alt={label ?? `Photo ${i + 1}`}
            label={label}
            selected={selected === i}
            onSelect={() => setSelected(i)}
          />
        );
      })}
    </MediaGrid>
  );
}

const meta = preview.meta({
  title: "Loopd/MediaGrid",
  component: MediaGrid,
  parameters: { layout: "padded" },
  tags: ["autodocs"],
});

export const Default = meta.story({ render: () => <Demo /> });

export const Loading = meta.story({
  render: () => (
    <MediaGrid aria-hidden="true">
      {Array.from({ length: 12 }, (_, i) => <Skeleton key={i} className="aspect-square rounded-xl" />)}
    </MediaGrid>
  ),
});

export const Empty = meta.story({ render: () => <EmptyState icon={<ImageOff />} title="No media yet" description="Photos and videos from guests appear here." /> });

export const BrokenThumbnailFallsBack = meta.story({
  render: () => (
    <MediaGrid>
      <MediaTile kind="photo" src="/missing.jpg" fallbackSrc={photo(255)} alt="Photo with a broken thumbnail" />
    </MediaGrid>
  ),
});

export const Mobile390 = meta.story({
  globals: { viewport: { value: "mobile1", isRotated: false } },
  render: () => <Demo />,
});

export const ArabicRtl = meta.story({
  globals: { direction: "rtl" },
  render: () => <Demo labels={{ video: "مقطع-0412.mp4", text: "مبروك مايا وديف!" }} />,
});
