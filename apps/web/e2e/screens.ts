export type Screen = { name: string; path: string; kind: "member" | "admin" | "agency"; visitor?: boolean };

/** Screens covered by the axe and visual checks. Add a row when a screen is added. */
export const screens: Screen[] = [
  { name: "sign-in", path: "/sign-in", kind: "member", visitor: true },
  { name: "sign-up", path: "/sign-up", kind: "member", visitor: true },
  { name: "events", path: "/events", kind: "member" },
  { name: "event-home", path: "/events/e1/home", kind: "member" },
  { name: "event-upgrade", path: "/events/e1/upgrade", kind: "member" },
  { name: "profile", path: "/profile", kind: "member" },
  { name: "guest-welcome", path: "/events/e1", kind: "member", visitor: true },
  { name: "admin-home", path: "/admin", kind: "admin" },
  { name: "admin-directory", path: "/admin/accounts", kind: "admin" },
  { name: "agency-dashboard", path: "/agency", kind: "agency" },
];

export const viewports = [
  { name: "desktop", width: 1200, height: 900 },
  { name: "mobile", width: 390, height: 844 },
];

/** Light theme in English and Arabic, plus dark in English. */
export const variants = [
  { locale: "en", theme: "light" },
  { locale: "ar", theme: "light" },
  { locale: "en", theme: "dark" },
] as const;
