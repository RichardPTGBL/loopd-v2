"use client";

import { useSyncExternalStore } from "react";

export type Theme = "light" | "dark";

export const themeKey = "loopd_theme";
const changed = "loopd-theme";
const osDark = "(prefers-color-scheme: dark)";

function read(): Theme {
  const stored = localStorage.getItem(themeKey);
  if (stored === "light" || stored === "dark") {
    return stored;
  }
  return matchMedia(osDark).matches ? "dark" : "light";
}

function subscribe(listener: () => void): () => void {
  const os = matchMedia(osDark);
  window.addEventListener(changed, listener);
  window.addEventListener("storage", listener);
  os.addEventListener("change", listener);
  return () => {
    window.removeEventListener(changed, listener);
    window.removeEventListener("storage", listener);
    os.removeEventListener("change", listener);
  };
}

/** Stores a theme on this device and applies it to the page. */
export function applyTheme(theme: Theme): void {
  localStorage.setItem(themeKey, theme);
  document.documentElement.classList.toggle("dark", theme === "dark");
  window.dispatchEvent(new Event(changed));
}

/** Current theme. Without a stored choice it follows the operating system. */
export function useTheme(): { theme: Theme; setTheme: (theme: Theme) => void } {
  const theme = useSyncExternalStore(subscribe, read, () => "light" as Theme);
  return { theme, setTheme: applyTheme };
}
