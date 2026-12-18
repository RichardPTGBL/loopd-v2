import preview from "../../.storybook/preview";
import { Label } from "./label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./select";

const meta = preview.meta({
  title: "Primitives/Select",
  component: Select,
  parameters: { layout: "centered" },
  tags: ["autodocs"],
});

const languages = [
  { value: "en", label: "English" },
  { value: "de", label: "Deutsch" },
  { value: "ar", label: "العربية" },
];

export const Language = meta.story({
  render: () => (
    <div className="glass flex w-80 flex-col gap-2 rounded-2xl p-6">
      <Label htmlFor="lang">Language</Label>
      <Select defaultValue="en" items={languages}>
        <SelectTrigger id="lang" aria-label="Language">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {languages.map((l) => (
            <SelectItem key={l.value} value={l.value}>{l.label}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  ),
});

const zones = Array.from({ length: 60 }, (_, i) => ({ value: `zone-${i + 1}`, label: `Time zone ${i + 1}` }));

export const LongList = meta.story({
  render: () => (
    <div className="glass flex w-80 flex-col gap-2 rounded-2xl p-6">
      <Label htmlFor="zone">Time zone</Label>
      <Select defaultValue="zone-1" items={zones}>
        <SelectTrigger id="zone" aria-label="Time zone">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {zones.map((z) => (
            <SelectItem key={z.value} value={z.value}>{z.label}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  ),
});
