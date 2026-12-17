import { LockIcon, PlusIcon } from "lucide-react";
import preview from "../../.storybook/preview";
import { Button } from "./button";

const meta = preview.meta({
  title: "Primitives/Button",
  component: Button,
  parameters: { layout: "centered" },
  tags: ["autodocs"],
});

export const Default = meta.story({ args: { children: "Create event" } });
export const Secondary = meta.story({ args: { children: "Cancel", variant: "secondary" } });
export const Outline = meta.story({ args: { children: "Outline", variant: "outline" } });
export const Ghost = meta.story({ args: { children: "Ghost", variant: "ghost" } });
export const Destructive = meta.story({ args: { children: "Delete event", variant: "destructive" } });
export const Live = meta.story({ args: { children: "Approve all", variant: "live" } });
export const Link = meta.story({ args: { children: "Learn more", variant: "link" } });
export const Disabled = meta.story({ args: { children: "Disabled", disabled: true } });

export const WithIcon = meta.story({
  render: () => (
    <Button>
      <PlusIcon />
      Create event
    </Button>
  ),
});

export const LockedControl = meta.story({
  render: () => (
    <Button variant="upgrade">
      <LockIcon />
      Plus plan to unlock
    </Button>
  ),
});

export const Sizes = meta.story({
  render: () => (
    <div className="flex items-center gap-4">
      <Button size="sm">Small</Button>
      <Button>Default</Button>
      <Button size="lg">Large</Button>
      <Button size="icon" aria-label="Add">
        <PlusIcon />
      </Button>
    </div>
  ),
});
