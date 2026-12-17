import preview from "../../.storybook/preview";
import { Badge } from "./badge";

const meta = preview.meta({
  title: "Primitives/Badge",
  component: Badge,
  parameters: { layout: "centered" },
  tags: ["autodocs"],
});

export const Default = meta.story({ args: { children: "Free" } });

export const AllVariants = meta.story({
  render: () => (
    <div className="flex flex-wrap gap-3">
      <Badge>Free</Badge>
      <Badge variant="info">Plus</Badge>
      <Badge variant="pro">Pro</Badge>
      <Badge variant="live">Live</Badge>
      <Badge variant="attention">12 need approval</Badge>
      <Badge variant="scheduled">Scheduled 20 Jun</Badge>
      <Badge variant="destructive">Suspended</Badge>
    </div>
  ),
});
