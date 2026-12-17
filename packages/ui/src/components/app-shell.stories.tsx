import preview from "../../.storybook/preview";
import { AppShell, NavItem, NavSection } from "./app-shell";
import { Button } from "./button";
import { Card } from "./card";

const sidebar = (
  <>
    <NavSection heading="Account">
      <NavItem href="#profile">Profile</NavItem>
      <NavItem href="#agency">Agency</NavItem>
    </NavSection>
    <NavSection heading="Events">
      <NavItem href="#events">All events</NavItem>
      <NavItem href="#home" active>Home</NavItem>
      <NavItem href="#photos">Photos</NavItem>
      <NavItem href="#upload">Upload</NavItem>
      <NavItem href="#settings">Settings</NavItem>
      <NavItem href="#plans">Plans</NavItem>
      <NavItem href="#wall">Wall</NavItem>
    </NavSection>
  </>
);

const meta = preview.meta({
  title: "Loopd/AppShell",
  component: AppShell,
  parameters: { layout: "fullscreen" },
  tags: ["autodocs"],
  args: {
    brand: "Loopd",
    sidebar,
    openMenuLabel: "Open menu",
    closeMenuLabel: "Close menu",
    children: (
      <main className="p-6 md:ps-12">
        <h1 className="font-display text-3xl font-extrabold">Events</h1>
        <p className="mt-2 text-muted-foreground">Page content sits beside the sidebar.</p>
        <Button className="mt-6">Create event</Button>
        <Card className="mt-6 max-w-sm"><h2 className="text-xl font-bold">Maya and Dev's wedding</h2></Card>
      </main>
    ),
  },
});

export const Desktop = meta.story({});

export const Mobile390 = meta.story({
  globals: { viewport: { value: "mobile1", isRotated: false } },
});

export const ArabicRtl = meta.story({
  globals: { direction: "rtl" },
  args: { brand: "لوبد" },
});
