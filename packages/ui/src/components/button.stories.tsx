import preview from "../../.storybook/preview";
import { Button } from "./button";

const meta = preview.meta({
  title: "Button",
  component: Button,
  parameters: {
    layout: "centered",
  },
  tags: ["autodocs"],
});

export const Default = meta.story({
  args: {
    children: "Button",
  },
});

export const Secondary = meta.story({
  args: {
    children: "Button",
    variant: "secondary",
  },
});

export const Outline = meta.story({
  args: {
    children: "Button",
    variant: "outline",
  },
});

export const Ghost = meta.story({
  args: {
    children: "Button",
    variant: "ghost",
  },
});

export const Destructive = meta.story({
  args: {
    children: "Button",
    variant: "destructive",
  },
});

export const Link = meta.story({
  args: {
    children: "Button",
    variant: "link",
  },
});
