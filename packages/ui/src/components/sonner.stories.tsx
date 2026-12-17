import { toast } from "sonner";
import preview from "../../.storybook/preview";
import { Button } from "./button";
import { Toaster } from "./sonner";

const meta = preview.meta({
  title: "Primitives/Toast",
  component: Toaster,
  parameters: { layout: "centered" },
  tags: ["autodocs"],
});

export const Success = meta.story({
  render: () => (
    <>
      <Toaster />
      <Button onClick={() => toast.success("Settings saved")}>Save settings</Button>
    </>
  ),
});
