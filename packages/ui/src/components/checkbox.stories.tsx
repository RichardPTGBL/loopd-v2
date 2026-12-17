import preview from "../../.storybook/preview";
import { Checkbox } from "./checkbox";
import { Label } from "./label";

const meta = preview.meta({
  title: "Primitives/Checkbox",
  component: Checkbox,
  parameters: { layout: "centered" },
  tags: ["autodocs"],
});

export const States = meta.story({
  render: () => (
    <div className="glass flex w-96 flex-col gap-4 rounded-2xl p-6">
      <div className="flex items-center gap-3"><Checkbox id="c1" defaultChecked /><Label htmlFor="c1">I agree that my uploads can be shown at the event.</Label></div>
      <div className="flex items-center gap-3"><Checkbox id="c2" /><Label htmlFor="c2">Send me news from the hosts.</Label></div>
      <div className="flex items-center gap-3"><Checkbox id="c3" disabled /><Label htmlFor="c3">Unavailable on this plan</Label></div>
    </div>
  ),
});
