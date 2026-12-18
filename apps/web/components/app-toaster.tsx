"use client";

import { Toaster } from "@loopd/ui/components/sonner";
import { useTheme } from "../lib/theme";

/** Toast host for the whole app. Follows the theme and the page direction. */
export function AppToaster() {
  const { theme } = useTheme();
  return <Toaster position="bottom-center" theme={theme} dir="auto" />;
}
