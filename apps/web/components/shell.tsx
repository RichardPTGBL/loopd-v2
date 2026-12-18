"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AppShell, NavItem, NavSection } from "@loopd/ui/components/app-shell";
import { Button } from "@loopd/ui/components/button";
import { errorText } from "../lib/error-text";
import { api } from "../lib/api";
import { applyTheme } from "../lib/theme";
import { LanguageSwitcher, LocaleProvider, useLocale } from "../lib/locale";
import type { MessageKey } from "@loopd/i18n";

const links: Array<{ key: MessageKey; href: (eventId: string) => string }> = [
  { key: "nav.home", href: (eventId) => `/events/${eventId}/home` },
  { key: "nav.photos", href: (eventId) => `/events/${eventId}/photos` },
  { key: "nav.upload", href: (eventId) => `/events/${eventId}/upload` },
  { key: "nav.settings", href: (eventId) => `/events/${eventId}/settings` },
  { key: "nav.plans", href: (eventId) => `/events/${eventId}/upgrade` },
  { key: "nav.wall", href: (eventId) => `/events/${eventId}/wall` },
];

export function Shell({
  eventId,
  children,
}: {
  eventId?: string;
  children: React.ReactNode;
}) {
  return (
    <LocaleProvider mode="member">
      <ShellFrame eventId={eventId}>{children}</ShellFrame>
    </LocaleProvider>
  );
}

function ShellFrame({
  eventId,
  children,
}: {
  eventId?: string;
  children: React.ReactNode;
}) {
  const { translate } = useLocale();
  return (
    <BillingSuspendedGate>
      <AppShell
        brand="Loopd"
        sidebar={<SideNav eventId={eventId} />}
        openMenuLabel={translate("nav.openMenu")}
        closeMenuLabel={translate("nav.closeMenu")}
      >
        {children}
      </AppShell>
    </BillingSuspendedGate>
  );
}

function BillingSuspendedGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  useEffect(() => {
    if (pathname.startsWith("/agency/billing")) {
      return;
    }
    void api<{ kind: string; suspended?: boolean; suspension_reason?: string | null }>("/account")
      .then((account) => {
        if (
          account.kind === "agency" &&
          account.suspended &&
          account.suspension_reason === "billing"
        ) {
          window.location.replace("/agency/billing");
        }
        if (
          account.kind === "agency" &&
          account.suspended &&
          account.suspension_reason === "voluntary" &&
          !pathname.startsWith("/agency/suspended")
        ) {
          window.location.replace("/agency/suspended");
        }
      })
      .catch(() => {
        /* unauthenticated screens handle their own errors */
      });
  }, [pathname]);
  return <>{children}</>;
}

function SideNav({ eventId }: { eventId?: string }) {
  const { translate } = useLocale();
  const pathname = usePathname();
  const [isAgency, setIsAgency] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  useEffect(() => {
    void api<{
      kind: string;
      suspended?: boolean;
      suspension_reason?: string | null;
      role?: string;
      theme?: "light" | "dark" | null;
    }>("/account")
      .then((account) => {
        if (
          account.kind === "agency" &&
          account.suspended &&
          account.suspension_reason === "billing"
        ) {
          window.location.replace("/agency/billing");
          return;
        }
        if (
          account.kind === "agency" &&
          account.suspended &&
          account.suspension_reason === "voluntary"
        ) {
          window.location.replace("/agency/suspended");
          return;
        }
        if (account.theme) {
          applyTheme(account.theme);
        }
        setIsAgency(account.kind === "agency");
        setIsAdmin(account.role === "admin");
      })
      .catch(() => {
        setIsAgency(false);
        setIsAdmin(false);
      });
  }, []);

  return (
    <>
      <LanguageSwitcher />
      <NavSection heading={translate("nav.accountHeading")} className="mt-6">
        <NavItem render={<Link href="/profile" />}>{translate("nav.profile")}</NavItem>
        {isAgency ? <NavItem render={<Link href="/agency" />}>{translate("nav.agency")}</NavItem> : null}
        {isAdmin ? <NavItem render={<Link href="/admin" />}>{translate("admin.title")}</NavItem> : null}
      </NavSection>
      <NavSection heading={translate("nav.eventsHeading")}>
        <NavItem render={<Link href="/events" />} active={pathname === "/events"}>
          {translate("nav.events")}
        </NavItem>
        {eventId ? (
          <Suspense fallback={null}>
            <EventNav eventId={eventId} />
          </Suspense>
        ) : null}
      </NavSection>
    </>
  );
}

function EventNav({ eventId }: { eventId: string }) {
  const pathname = usePathname();
  const { translate } = useLocale();
  return (
    <>
      {links.map((link) => {
        const href = link.href(eventId);
        return (
          <NavItem key={href} render={<Link href={href} />} active={pathname === href}>
            {translate(link.key)}
          </NavItem>
        );
      })}
    </>
  );
}

export function Notice({ children }: { children: React.ReactNode }) {
  return <p className="text-sm text-muted-foreground">{children}</p>;
}

export function Status({ message }: { message: string }) {
  const { translate } = useLocale();
  if (!message) {
    return null;
  }
  return (
    <div>
      <div role="status">
        <Notice>{errorText(translate, message)}</Notice>
      </div>
      {message === "signed_out" ? <LocalSessionButton /> : null}
    </div>
  );
}

function LocalSessionButton() {
  const { translate } = useLocale();
  const [error, setError] = useState("");
  return (
    <form
      className="mt-4"
      onSubmit={(event) => {
        event.preventDefault();
        setError("");
        void fetch("/api/dev/session", { method: "POST" }).then((response) => {
          if (!response.ok) {
            setError(translate("shell.localUnavailable"));
            return;
          }
          window.location.reload();
        });
      }}
    >
      <Button type="submit">{translate("shell.continueLocal")}</Button>
      {error ? <p className="mt-2 text-sm text-muted-foreground">{error}</p> : null}
    </form>
  );
}

export function sessionMessage(error: unknown): string {
  const status = typeof error === "object" && error && "status" in error ? error.status : 0;
  const code = error instanceof Error ? error.message : "";
  if (status === 401) {
    return "signed_out";
  }
  if (status === 403 && code === "account_suspended") {
    return "account_suspended";
  }
  if (error instanceof Error) {
    return error.message;
  }
  return "request_failed";
}

export function SignOutButton({ onError }: { onError?: (message: string) => void }) {
  const { translate } = useLocale();
  return (
    <Button
      variant="secondary"
      className="mt-4"
      onClick={() => {
        void api("/session/sign-out", { method: "POST" })
          .then(() => {
            // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- full page load clears the session state
            window.location.href = "/events";
          })
          .catch((error: unknown) => onError?.(sessionMessage(error)));
      }}
    >
      {translate("common.signOut")}
    </Button>
  );
}
