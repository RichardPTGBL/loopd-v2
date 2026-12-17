"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@loopd/ui/components/button";
import { Field } from "@loopd/ui/components/field";
import { Input } from "@loopd/ui/components/input";
import { api } from "../lib/api";
import { errorText } from "../lib/error-text";
import { LanguageSwitcher, LocaleProvider, useLocale } from "../lib/locale";

type Mode = "sign-in" | "sign-up" | "verify";

export function MemberAuth(props: Parameters<typeof MemberAuthBody>[0]) {
  return (
    <LocaleProvider mode="visitor">
      <MemberAuthBody {...props} />
    </LocaleProvider>
  );
}

function MemberAuthBody({
  mode,
  initialEmail = "",
  nextPath = "/events",
}: {
  mode: Mode;
  initialEmail?: string;
  nextPath?: string;
}) {
  const router = useRouter();
  const { translate } = useLocale();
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
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-4 px-5 py-12">
      <p className="font-display text-3xl font-extrabold tracking-tight">Loopd</p>
      <div className="glass flex flex-col gap-4 rounded-2xl p-6">
        <h1 className="text-2xl font-bold">
          {mode === "sign-in" ? translate("common.signIn") : mode === "sign-up" ? translate("common.createAccount") : translate("auth.verifyTitle")}
        </h1>
        <p className="text-sm text-muted-foreground">
          {mode === "sign-in"
            ? translate("auth.signInHint")
            : mode === "sign-up"
              ? translate("auth.signUpHint")
              : translate("auth.verifyHint")}
        </p>
        {message ? <p role="status" className="text-sm font-semibold">{errorText(translate, message)}</p> : null}
        <form
          className="flex flex-col gap-4"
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
                  setMessage(translate("auth.checkEmail"));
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
                  setMessage(translate("auth.emailVerified"));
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
                  setMessage("email_not_verified");
                  router.push(`/verify-email?email=${encodeURIComponent(email)}`);
                  return;
                }
                if (text === "email_taken") {
                  setMessage("email_taken");
                  return;
                }
                if (text === "invalid_credentials") {
                  setMessage("invalid_credentials");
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
              <Field label={translate("profile.givenName")}>
                <Input
                  value={givenName}
                  onChange={(change) => setGivenName(change.target.value)}
                  required
                  autoComplete="given-name"
                />
              </Field>
              <Field label={translate("profile.familyName")}>
                <Input
                  value={familyName}
                  onChange={(change) => setFamilyName(change.target.value)}
                  required
                  autoComplete="family-name"
                />
              </Field>
            </>
          ) : null}
          <Field label={translate("common.email")}>
            <Input
              type="email"
              value={email}
              onChange={(change) => setEmail(change.target.value)}
              required
              autoComplete="email"
            />
          </Field>
          {mode === "verify" ? (
            <Field label={translate("auth.code")}>
              <Input
                value={code}
                onChange={(change) => setCode(change.target.value)}
                required
                inputMode="numeric"
                autoComplete="one-time-code"
              />
            </Field>
          ) : (
            <Field label={translate("common.password")}>
              <Input
                type="password"
                value={password}
                onChange={(change) => setPassword(change.target.value)}
                required
                minLength={8}
                maxLength={128}
                autoComplete={mode === "sign-up" ? "new-password" : "current-password"}
              />
            </Field>
          )}
          <Button type="submit" size="lg" disabled={busy} className="w-full">
            {busy
              ? translate("common.working") : mode === "sign-in" ? translate("common.signIn") : mode === "sign-up" ? translate("common.createAccount") : translate("auth.verifyTitle")}
          </Button>
        </form>
        <p className="flex flex-wrap items-center gap-x-1 text-sm text-muted-foreground">
          {mode === "sign-in" ? (
            <>
              {translate("auth.newHere")} <Link href="/sign-up" className={linkClass}>{translate("auth.createAnAccount")}</Link>
            </>
          ) : mode === "sign-up" ? (
            <>
              {translate("auth.haveAccount")} <Link href="/sign-in" className={linkClass}>{translate("common.signIn")}</Link>
            </>
          ) : (
            <>
              <Button
                type="button"
                variant="link"
                className="h-auto p-0"
                onClick={() => {
                  setBusy(true);
                  void api("/auth/verify-email/resend", {
                    method: "POST",
                    body: JSON.stringify({ email }),
                  })
                    .then(() => setMessage(translate("auth.codeSent")))
                    .catch(() => setMessage(translate("auth.resendFailed")))
                    .finally(() => setBusy(false));
                }}
              > {translate("auth.resend")} </Button>
              {" · "}
              <Link href="/sign-in" className={linkClass}>{translate("auth.backToSignIn")}</Link>
            </>
          )}
        </p>
        <LanguageSwitcher />
      </div>
    </main>
  );
}

const linkClass = "font-semibold text-primary underline underline-offset-4";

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
