import preview from "../../.storybook/preview";
import { Input } from "./input";
import { Label } from "./label";
import { LockedControl } from "./locked-control";

const meta = preview.meta({
  title: "Loopd/LockedControl",
  component: LockedControl,
  parameters: { layout: "padded" },
  tags: ["autodocs"],
  decorators: [(Story) => <div className="max-w-sm"><Story /></div>],
});

const field = (
  <div className="flex flex-col gap-2">
    <Label htmlFor="bg">Wall background</Label>
    <Input id="bg" type="file" accept="image/*" />
  </div>
);

export const Locked = meta.story({
  render: () => (
    <LockedControl locked lockedLabel="Requires Pro" href="#upgrade">
      {field}
    </LockedControl>
  ),
});

export const Unlocked = meta.story({
  render: () => (
    <LockedControl locked={false} lockedLabel="Requires Pro" href="#upgrade">
      {field}
    </LockedControl>
  ),
});

export const ArabicRtl = meta.story({
  globals: { direction: "rtl" },
  render: () => (
    <LockedControl locked lockedLabel="يتطلب خطة برو" href="#upgrade">
      {field}
    </LockedControl>
  ),
});
