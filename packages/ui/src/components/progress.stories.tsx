import preview from "../../.storybook/preview";
import { Progress } from "./progress";
import { Skeleton } from "./skeleton";

const meta = preview.meta({
  title: "Primitives/Progress and Skeleton",
  component: Progress,
  parameters: { layout: "centered" },
  tags: ["autodocs"],
});

export const UploadProgress = meta.story({
  render: () => (
    <div className="glass flex w-96 flex-col gap-3 rounded-2xl p-6">
      <span className="text-sm font-bold">Uploading 3 of 5</span>
      <Progress value={60} aria-label="Upload progress" />
    </div>
  ),
});

export const Loading = meta.story({
  render: () => (
    <div className="glass flex w-96 flex-col gap-3 rounded-2xl p-6">
      <Skeleton className="h-32 w-full" />
      <Skeleton className="h-5 w-2/3" />
      <Skeleton className="h-4 w-1/3" />
    </div>
  ),
});
