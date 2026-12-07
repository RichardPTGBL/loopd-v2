"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "../lib/api";

type Mode = "sign-in" | "sign-up" | "verify";

export function MemberAuth({
  mode,
  initialEmail = "",
  nextPath = "/events",
}: {
  mode: Mode;
  initialEmail?: string;
  nextPath?: string;
}) {
  const router = useRouter();
  const safeNext =
    authorizeReturn(nextPath) ??
    (nextPath.startsWith("/") && !nextPath.startsWith("//") ? nextPath : "/events");
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState("");
  const [givenName, setGivenName] = useState("");
  const [familyName, setFamilyName] = useState("");
  const [code, setCode] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-5 py-12">
      <p className="text-3xl font-extrabold tracking-tight">Loopd</p>
      <h1 className="mt-6 text-2xl font-bold">
        {mode === "sign-in" ? "Sign in" : mode === "sign-up" ? "Create account" : "Verify email"}
      </h1>
      <p className="mt-2 text-sm text-[#666666]">
        {mode === "sign-in"
          ? "Use your Loopd email and password."
          : mode === "sign-up"
            ? "Members sign up here. Guests use the event link."
            : "Enter the code from your email, then sign in."}
      </p>
      {message ? <p className="mt-4 text-sm text-[#666666]">{message}</p> : null}
      <form
        className="mt-8 space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          setBusy(true);
          setMessage("");
          void (async () => {
            try {
              if (mode === "sign-up") {
                await api("/auth/sign-up", {
                  method: "POST",
                  body: JSON.stringify({
                    email,
                    password,
                    given_name: givenName,
                    family_name: familyName,
                  }),
                });
                setMessage("Check your email for a verification code.");
                router.push(
                  `/verify-email?email=${encodeURIComponent(email)}&next=${encodeURIComponent(safeNext)}`,
                );
                return;
              }
              if (mode === "verify") {
                await api("/auth/verify-email", {
                  method: "POST",
                  body: JSON.stringify({ email, code }),
                });
                setMessage("Email verified. You can sign in.");
                router.push(`/sign-in?next=${encodeURIComponent(safeNext)}`);
                return;
              }
              const session = await api<{ home?: string }>("/auth/sign-in/password", {
                method: "POST",
                body: JSON.stringify({ email, password }),
              });
              const destination = safeNext === "/events" && session.home === "/admin" ? "/admin" : safeNext;
              if (destination.startsWith("/")) {
                router.push(destination);
              } else {
                window.location.assign(destination);
              }
            } catch (error) {
              const status = (error as { status?: number }).status;
              const text = error instanceof Error ? error.message : "request_failed";
              if (text === "email_not_verified" || status === 403) {
                setMessage("Verify your email before signing in.");
                router.push(`/verify-email?email=${encodeURIComponent(email)}`);
                return;
              }
              if (text === "email_taken") {
                setMessage("That email is already registered.");
                return;
              }
              if (text === "invalid_credentials") {
                setMessage("Email or password is wrong.");
                return;
              }
              setMessage(text);
            } finally {
              setBusy(false);
            }
          })();
        }}
      >
        {mode === "sign-up" ? (
          <>
            <label className="block text-sm">
              Given name
              <input
                className="mt-1 w-full rounded-md border border-[#e5e5e5] px-3 py-2"
                value={givenName}
                onChange={(change) => setGivenName(change.target.value)}
                required
                autoComplete="given-name"
              />
            </label>
            <label className="block text-sm">
              Family name
              <input
                className="mt-1 w-full rounded-md border border-[#e5e5e5] px-3 py-2"
                value={familyName}
                onChange={(change) => setFamilyName(change.target.value)}
                required
                autoComplete="family-name"
              />
            </label>
          </>
        ) : null}
        <label className="block text-sm">
          Email
          <input
            className="mt-1 w-full rounded-md border border-[#e5e5e5] px-3 py-2"
            type="email"
            value={email}
            onChange={(change) => setEmail(change.target.value)}
            required
            autoComplete="email"
          />
        </label>
        {mode === "verify" ? (
          <label className="block text-sm">
            Code
            <input
              className="mt-1 w-full rounded-md border border-[#e5e5e5] px-3 py-2"
              value={code}
              onChange={(change) => setCode(change.target.value)}
              required
              inputMode="numeric"
              autoComplete="one-time-code"
            />
          </label>
        ) : (
          <label className="block text-sm">
            Password
            <input
              className="mt-1 w-full rounded-md border border-[#e5e5e5] px-3 py-2"
              type="password"
              value={password}
              onChange={(change) => setPassword(change.target.value)}
              required
              minLength={8}
              maxLength={128}
              autoComplete={mode === "sign-up" ? "new-password" : "current-password"}
            />
          </label>
        )}
        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-md bg-[#ff4d6d] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
        >
          {busy
            ? "Working…"
            : mode === "sign-in"
              ? "Sign in"
              : mode === "sign-up"
                ? "Create account"
                : "Verify email"}
        </button>
      </form>
      <p className="mt-6 text-sm text-[#666666]">
        {mode === "sign-in" ? (
          <>
            New here? <Link href="/sign-up">Create an account</Link>
          </>
        ) : mode === "sign-up" ? (
          <>
            Already have an account? <Link href="/sign-in">Sign in</Link>
          </>
        ) : (
          <>
            <button
              type="button"
              className="underline"
              onClick={() => {
                setBusy(true);
                void api("/auth/verify-email/resend", {
                  method: "POST",
                  body: JSON.stringify({ email }),
                })
                  .then(() => setMessage("A new code is on its way."))
                  .catch(() => setMessage("Could not resend just now."))
                  .finally(() => setBusy(false));
              }}
            >
              Resend code
            </button>
            {" · "}
            <Link href="/sign-in">Back to sign in</Link>
          </>
        )}
      </p>
    </main>
  );
}

function authorizeReturn(nextPath: string): string | undefined {
  try {
    const target = new URL(nextPath);
    if (target.pathname !== "/oauth/authorize" || target.username || target.password) {
      return undefined;
    }
    const host = target.hostname;
    const local = target.protocol === "http:" && (host === "127.0.0.1" || host === "localhost");
    const loopd = target.protocol === "https:" && (host === "myloopd.com" || host.endsWith(".myloopd.com"));
    return local || loopd ? target.toString() : undefined;
  } catch {
    return undefined;
  }
}
