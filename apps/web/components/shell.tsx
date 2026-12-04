"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { api } from "../lib/api";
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
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);

  return (
    <BillingSuspendedGate>
      <div className="min-h-screen bg-white text-[#000000e0] md:flex">
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-[#ffdbe3] bg-white px-4 py-3 md:hidden">
          <button
            type="button"
            className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-[#e5e5e5]"
            aria-expanded={menuOpen}
            aria-controls="mobile-nav"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            onClick={() => setMenuOpen((open) => !open)}
          >
            <MenuIcon open={menuOpen} />
          </button>
          <p className="text-lg font-extrabold tracking-tight">Loopd</p>
        </header>
        {menuOpen ? (
          <div className="md:hidden">
            <button
              type="button"
              className="fixed inset-0 z-20 bg-black/40"
              aria-label="Close menu"
              onClick={closeMenu}
            />
            <div
              id="mobile-nav"
              className="fixed top-16 start-0 z-30 h-[calc(100%-4rem)] w-[280px] overflow-y-auto border-e border-[#ffdbe3] bg-white"
            >
              <SideNav eventId={eventId} onNavigate={closeMenu} />
            </div>
          </div>
        ) : null}
        <aside className="hidden w-[280px] shrink-0 border-e border-[#ffdbe3] bg-white md:block">
          <SideNav eventId={eventId} />
        </aside>
        <div className="min-w-0 flex-1">{children}</div>
      </div>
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

function SideNav({ eventId, onNavigate }: { eventId?: string; onNavigate?: () => void }) {
  const { translate } = useLocale();
  const [isAgency, setIsAgency] = useState(false);
  const [systemAdmin, setSystemAdmin] = useState(false);
  useEffect(() => {
    void api<{
      kind: string;
      suspended?: boolean;
      suspension_reason?: string | null;
      system_admin?: boolean;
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
        setIsAgency(account.kind === "agency");
        setSystemAdmin(account.system_admin === true);
      })
      .catch(() => {
        setIsAgency(false);
        setSystemAdmin(false);
      });
  }, []);

  return (
    <div className="px-6 pt-8 pb-8">
      <p className="text-lg font-extrabold tracking-tight">Loopd</p>
      <LanguageSwitcher className="mt-6" />
      <p className="mt-6 text-xs font-semibold uppercase tracking-wide text-[#666666]">Account</p>
      <Link href="/profile" onClick={() => closeAfterNavigate(onNavigate)} className="mt-2 block text-sm font-semibold text-[#242424]">
        {translate("nav.profile")}
      </Link>
      {isAgency ? (
        <Link href="/agency" onClick={() => closeAfterNavigate(onNavigate)} className="mt-2 block text-sm font-semibold text-[#242424]">
          {translate("nav.agency")}
        </Link>
      ) : null}
      {systemAdmin ? (
        <Link href="/admin/payments" onClick={() => closeAfterNavigate(onNavigate)} className="mt-2 block text-sm font-semibold text-[#242424]">
          {translate("admin.failedPayments")}
        </Link>
      ) : null}
      <p className="mt-6 text-xs font-semibold uppercase tracking-wide text-[#666666]">Events</p>
      <Link href="/events" onClick={() => closeAfterNavigate(onNavigate)} className="mt-2 block text-sm font-semibold text-[#fd0890]">
        {translate("nav.events")}
      </Link>
      {eventId ? (
        <Suspense fallback={null}>
          <EventNav eventId={eventId} onNavigate={onNavigate} />
        </Suspense>
      ) : null}
    </div>
  );
}

function EventNav({ eventId, onNavigate }: { eventId: string; onNavigate?: () => void }) {
  const pathname = usePathname();
  const { translate } = useLocale();
  return (
    <nav className="mt-8 flex flex-col gap-1">
      {links.map((link) => {
        const href = link.href(eventId);
        const active = pathname === href;
        return (
          <Link
            key={href}
            href={href}
            onClick={() => closeAfterNavigate(onNavigate)}
            className={`rounded-md px-3 py-2 text-sm font-semibold ${active ? "bg-[#fff0f6] text-[#fd0890]" : "text-[#242424]"}`}
          >
            {translate(link.key)}
          </Link>
        );
      })}
    </nav>
  );
}

function closeAfterNavigate(onNavigate?: () => void) {
  window.setTimeout(() => onNavigate?.(), 0);
}

function MenuIcon({ open }: { open: boolean }) {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      {open ? (
        <path d="M4 4l10 10M14 4L4 14" stroke="currentColor" strokeWidth="1.8" />
      ) : (
        <path d="M3 5h12M3 9h12M3 13h12" stroke="currentColor" strokeWidth="1.8" />
      )}
    </svg>
  );
}

export function Notice({ children }: { children: React.ReactNode }) {
  return <p className="text-sm text-[#666666]">{children}</p>;
}

export function Status({ message }: { message: string }) {
  if (!message) {
    return null;
  }
  return (
    <div>
      <Notice>{message}</Notice>
      {message.startsWith("Sign-in is not available yet") ? <LocalSessionButton /> : null}
    </div>
  );
}

function LocalSessionButton() {
  const [error, setError] = useState("");
  return (
    <form
      className="mt-4"
      onSubmit={(event) => {
        event.preventDefault();
        setError("");
        void fetch("/api/dev/session", { method: "POST" }).then((response) => {
          if (!response.ok) {
            setError("The local session is not available.");
            return;
          }
          window.location.reload();
        });
      }}
    >
      <button type="submit" className="rounded-md bg-[#3D38F5] px-4 py-2 text-sm font-semibold text-white">
        Continue on this computer
      </button>
      {error ? <p className="mt-2 text-sm text-[#666666]">{error}</p> : null}
    </form>
  );
}

export function sessionMessage(error: unknown): string {
  const status = typeof error === "object" && error && "status" in error ? error.status : 0;
  const code = error instanceof Error ? error.message : "";
  if (status === 401) {
    return "Sign-in is not available yet. These screens need a Loopd session.";
  }
  if (status === 403 && code === "account_suspended") {
    return "account_suspended";
  }
  if (error instanceof Error) {
    return error.message;
  }
  return "Something went wrong.";
}

export function SignOutButton({ onError }: { onError?: (message: string) => void }) {
  const { translate } = useLocale();
  return (
    <button
      type="button"
      className="mt-4 rounded-md border border-[#e5e5e5] px-4 py-2 text-sm font-semibold"
      onClick={() => {
        void api("/session/sign-out", { method: "POST" })
          .then(() => {
            window.location.href = "/events";
          })
          .catch((error: unknown) => onError?.(sessionMessage(error)));
      }}
    >
      {translate("common.signOut")}
    </button>
  );
}
