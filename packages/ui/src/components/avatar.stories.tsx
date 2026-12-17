import preview from "../../.storybook/preview";
import { Avatar, AvatarFallback } from "./avatar";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "./tooltip";
import { Button } from "./button";

const meta = preview.meta({
  title: "Primitives/Avatar and Tooltip",
  component: Avatar,
  parameters: { layout: "centered" },
  tags: ["autodocs"],
});

export const Initials = meta.story({
  render: () => (
    <div className="flex gap-3">
      <Avatar><AvatarFallback>PR</AvatarFallback></Avatar>
      <Avatar><AvatarFallback>DM</AvatarFallback></Avatar>
    </div>
  ),
});

export const WithTooltip = meta.story({
  render: () => (
    <TooltipProvider>
      <Tooltip defaultOpen>
        <TooltipTrigger render={<Button variant="secondary" />}>Hover me</TooltipTrigger>
        <TooltipContent>Plus plan required</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  ),
});
