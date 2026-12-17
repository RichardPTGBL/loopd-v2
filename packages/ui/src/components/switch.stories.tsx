import { useState } from "react";
import preview from "../../.storybook/preview";
import { Switch } from "./switch";

const meta = preview.meta({
  title: "Primitives/Switch",
  component: Switch,
  parameters: { layout: "centered" },
  tags: ["autodocs"],
});

function ThemeSwitch() {
  const [dark, setDark] = useState(false);
  return (
    <div className="glass flex items-center gap-3 rounded-2xl p-6 text-sm font-semibold">
      <span>Light</span>
      <Switch aria-label="Dark theme" checked={dark} onCheckedChange={setDark} />
      <span>Dark</span>
    </div>
  );
}

export const LightDark = meta.story({ render: () => <ThemeSwitch /> });
export const Disabled = meta.story({ args: { "aria-label": "Disabled", disabled: true } });
