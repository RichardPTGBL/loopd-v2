"use client";

import { useEffect, useState } from "react";
import { languageLabels, localeCodes, normalizeLocale } from "@loopd/i18n";
import { Avatar, AvatarFallback, AvatarImage } from "@loopd/ui/components/avatar";
import { Button } from "@loopd/ui/components/button";
import { ConfirmDialog } from "@loopd/ui/components/confirm-dialog";
import { Field } from "@loopd/ui/components/field";
import { FileInput } from "@loopd/ui/components/file-input";
import { Input } from "@loopd/ui/components/input";
import { NativeSelect } from "@loopd/ui/components/native-select";
import { Switch } from "@loopd/ui/components/switch";
import { api, mediaUrl } from "../lib/api";
import { useLocale } from "../lib/locale";
import { notify } from "../lib/notify";
import { applyTheme, useTheme } from "../lib/theme";
import { sessionMessage, Shell, Status } from "./shell";

type AccountProfile = {
  id: string;
  account_name: string;
  given_name: string;
  family_name: string;
  locale: string;
  kind: "owner" | "agency";
  avatar_path: string | null;
};

export function ProfileForm() {
  return (
    <Shell>
      <ProfileBody />
    </Shell>
  );
}

function ProfileBody() {
  const { translate, applyLocale } = useLocale();
  const { theme } = useTheme();
  const [profile, setProfile] = useState<AccountProfile | null>(null);
  const [givenName, setGivenName] = useState("");
  const [familyName, setFamilyName] = useState("");
  const [locale, setLocale] = useState("en");
  const [avatarPath, setAvatarPath] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  /** Results appear as toasts. The signed-out notice stays inline because it carries a recovery button. */
  function say(value: string) {
    if (value === "signed_out") {
      setMessage(value);
    } else {
      notify(translate, value);
    }
  }

  useEffect(() => {
    void api<AccountProfile>("/account")
      .then((account) => {
        setProfile(account);
        setGivenName(account.given_name);
        setFamilyName(account.family_name);
        setLocale(account.locale);
        setAvatarPath(account.avatar_path);
        setMessage("");
      })
      .catch((error: unknown) => setMessage(sessionMessage(error)));
  }, []);

  return (
    <main className="px-5 py-8 ps-6 md:ps-12">
      <h1 className="text-3xl font-extrabold">{translate("profile.title")}</h1>
      {message ? <div className="mt-6"><Status message={message} /></div> : null}
      {profile ? (
        <form
          className="glass mt-8 flex max-w-lg flex-col gap-4 rounded-2xl p-6"
          onSubmit={(submit) => {
            submit.preventDefault();
            void api<AccountProfile>("/users/profile", {
              method: "PUT",
              body: JSON.stringify({
                given_name: givenName,
                family_name: familyName,
                locale,
              }),
            })
              .then((saved) => {
                setProfile(saved);
                applyLocale(normalizeLocale(saved.locale));
                say(translate("common.saved"));
              })
              .catch((error: unknown) => say(sessionMessage(error)));
          }}
        >
          <Field label={translate("profile.givenName")}>
            <Input required value={givenName} onChange={(input) => setGivenName(input.target.value)} />
          </Field>
          <Field label={translate("profile.familyName")}>
            <Input required value={familyName} onChange={(input) => setFamilyName(input.target.value)} />
          </Field>
          <Field label={translate("language.label")}>
            <NativeSelect value={locale} onChange={(input) => setLocale(input.target.value)}>
              {localeCodes.map((code) => (
                <option key={code} value={code}>
                  {languageLabels[code]}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <div className="flex flex-col gap-2">
            <p className="text-sm font-bold">{translate("theme.label")}</p>
            <div className="flex items-center gap-3 text-sm font-semibold">
              <span>{translate("theme.light")}</span>
              <Switch
                aria-label={translate("theme.darkSwitch")}
                checked={theme === "dark"}
                onCheckedChange={(dark) => {
                  const next = dark ? "dark" : "light";
                  applyTheme(next);
                  api("/users/theme", { method: "PUT", body: JSON.stringify({ theme: next }) }).catch((error: unknown) =>
                    say(sessionMessage(error)),
                  );
                }}
              />
              <span>{translate("theme.dark")}</span>
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <p className="text-sm font-bold">{translate("profile.avatar")}</p>
            <div className="flex items-center gap-4">
              <Avatar className="size-20">
                {avatarPath ? <AvatarImage src={mediaUrl(avatarPath)} alt={translate("profile.avatar")} /> : null}
                <AvatarFallback aria-hidden="true" className="text-xl font-bold">
                  {initials(givenName, familyName)}
                </AvatarFallback>
              </Avatar>
              {avatarPath ? null : <p className="text-sm text-muted-foreground">{translate("profile.noAvatar")}</p>}
            </div>
            <FileInput
              label={translate("profile.avatar")}
              accept="image/*"
              chooseLabel={translate("file.choose")}
              emptyLabel={translate("file.none")}
              onFile={(file) => {
                const body = new FormData();
                body.set("file", file);
                void api<{ avatar_path: string }>("/account/avatar", { method: "POST", body })
                  .then((saved) => {
                    setAvatarPath(saved.avatar_path);
                    say(translate("profile.avatarUploaded"));
                  })
                  .catch((error: unknown) => say(sessionMessage(error)));
              }}
            />
          </div>
          <Button type="submit" className="self-start">
            {translate("common.save")}
          </Button>
        </form>
      ) : null}
      <div className="mt-8 flex flex-wrap gap-3">
        <Button
          type="button"
          variant="secondary"
          onClick={() => {
            void api("/session/sign-out", { method: "POST" })
              .then(() => {
                // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- full page load clears the session state
                window.location.href = "/events";
              })
              .catch((error: unknown) => say(sessionMessage(error)));
          }}
        >
          {translate("common.signOut")}
        </Button>
        <Button type="button" variant="destructive" onClick={() => setConfirmingDelete(true)}>
          {translate("profile.deleteAccount")}
        </Button>
      </div>
      <ConfirmDialog
        open={confirmingDelete}
        onOpenChange={setConfirmingDelete}
        title={translate("profile.deleteAccount")}
        description={translate("profile.deleteConfirm")}
        confirmLabel={translate("profile.deleteAccount")}
        cancelLabel={translate("common.cancel")}
        onConfirm={() => {
          void api("/users", { method: "DELETE" })
            .then(() => {
              // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- full page load clears the session state
              window.location.href = "/events";
            })
            .catch((error: unknown) => say(sessionMessage(error)));
        }}
      />
    </main>
  );
}

/** First character of a name, upper-cased. Works on whole characters, so emoji stay intact and ß stays one letter. */
function initial(name: string): string {
  const first = [...name.trim()][0] ?? "";
  const upper = first.toUpperCase();
  return [...upper].length === 1 ? upper : first;
}

function initials(givenName: string, familyName: string) {
  return `${initial(givenName)}${initial(familyName)}`;
}
