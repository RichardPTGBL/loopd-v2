import preview from "../../.storybook/preview";
import { Input } from "./input";
import { Label } from "./label";
import { Textarea } from "./textarea";

const meta = preview.meta({
  title: "Primitives/Fields",
  component: Input,
  parameters: { layout: "centered" },
  tags: ["autodocs"],
  decorators: [(Story) => <div className="glass w-96 rounded-2xl p-6"><Story /></div>],
});

export const Default = meta.story({
  render: () => (
    <div className="flex flex-col gap-2">
      <Label htmlFor="name">Event name</Label>
      <Input id="name" placeholder="Maya and Dev's wedding" />
    </div>
  ),
});

export const Invalid = meta.story({
  render: () => (
    <div className="flex flex-col gap-2">
      <Label htmlFor="date">Event date</Label>
      <Input id="date" defaultValue="14 June 2020" aria-invalid aria-describedby="date-error" />
      <p id="date-error" className="text-sm font-bold text-destructive">Pick a date from today onward.</p>
    </div>
  ),
});

export const Disabled = meta.story({
  render: () => (
    <div className="flex flex-col gap-2">
      <Label htmlFor="locked">Custom domain</Label>
      <Input id="locked" disabled placeholder="Pro plan only" />
    </div>
  ),
});

export const MultiLine = meta.story({
  render: () => (
    <div className="flex flex-col gap-2">
      <Label htmlFor="welcome">Welcome message</Label>
      <Textarea id="welcome" placeholder="Say hello to your guests" />
    </div>
  ),
});
