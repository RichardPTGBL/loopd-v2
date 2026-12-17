"use client";

import { useSyncExternalStore } from "react";

export type Theme = "light" | "dark";

export const themeKey = "loopd_theme";
const changed = "loopd-theme";

function read(): Theme {
  return localStorage.getItem(themeKey) === "dark" ? "dark" : "light";
}

function subscribe(listener: () => void): () => void {
  window.addEventListener(changed, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(changed, listener);
    window.removeEventListener("storage", listener);
  };
}

/** Current theme, kept in localStorage and mirrored as the `dark` class on the root element. */
export function useTheme(): { theme: Theme; setTheme: (theme: Theme) => void } {
  const theme = useSyncExternalStore(subscribe, read, () => "light" as Theme);
  function setTheme(next: Theme): void {
    localStorage.setItem(themeKey, next);
    document.documentElement.classList.toggle("dark", next === "dark");
    window.dispatchEvent(new Event(changed));
  }
  return { theme, setTheme };
}
