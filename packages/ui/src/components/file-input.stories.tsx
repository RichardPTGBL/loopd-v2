import preview from "../../.storybook/preview";
import { FileInput } from "./file-input";
import { Label } from "./label";

const meta = preview.meta({
  title: "Primitives/FileInput",
  component: FileInput,
  parameters: { layout: "centered" },
  tags: ["autodocs"],
  decorators: [(Story) => <div className="glass w-96 rounded-2xl p-6"><Story /></div>],
});

export const Default = meta.story({
  render: () => (
    <div className="flex flex-col gap-2">
      <Label htmlFor="logo">Logo</Label>
      <FileInput id="logo" accept="image/*" chooseLabel="Choose file" emptyLabel="No file chosen" onFile={() => {}} />
    </div>
  ),
});

export const Disabled = meta.story({
  render: () => (
    <div className="flex flex-col gap-2">
      <Label htmlFor="logo-off">Logo</Label>
      <FileInput id="logo-off" disabled chooseLabel="Choose file" emptyLabel="No file chosen" onFile={() => {}} />
    </div>
  ),
});
