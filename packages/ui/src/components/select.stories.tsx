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
