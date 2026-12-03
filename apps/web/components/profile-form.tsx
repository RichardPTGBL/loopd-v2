"use client";

import { useEffect, useState } from "react";
import { languageLabels, localeCodes, normalizeLocale } from "@loopd/i18n";
import { api, mediaUrl } from "../lib/api";
import { useLocale } from "../lib/locale";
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
  const [profile, setProfile] = useState<AccountProfile | null>(null);
  const [givenName, setGivenName] = useState("");
  const [familyName, setFamilyName] = useState("");
  const [locale, setLocale] = useState("en");
  const [avatarPath, setAvatarPath] = useState<string | null>(null);
  const [message, setMessage] = useState("");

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
    <main className="px-5 py-8 md:ps-[45px]">
      <h1 className="text-[28px] font-extrabold">{translate("profile.title")}</h1>
      {message ? <div className="mt-6"><Status message={message} /></div> : null}
      {profile ? (
        <form
          className="mt-8 max-w-lg"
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
                setMessage("Saved");
              })
              .catch((error: unknown) => setMessage(sessionMessage(error)));
          }}
        >
          <label className="mt-4 block text-sm font-semibold">
            {translate("profile.givenName")}
            <input
              required
              value={givenName}
              onChange={(input) => setGivenName(input.target.value)}
              className="mt-1 h-11 w-full rounded-md border border-[#e5e5e5] px-3"
            />
          </label>
          <label className="mt-4 block text-sm font-semibold">
            {translate("profile.familyName")}
            <input
              required
              value={familyName}
              onChange={(input) => setFamilyName(input.target.value)}
              className="mt-1 h-11 w-full rounded-md border border-[#e5e5e5] px-3"
            />
          </label>
          <label className="mt-4 block text-sm font-semibold">
            {translate("language.label")}
            <select
              value={locale}
              onChange={(input) => setLocale(input.target.value)}
              className="mt-1 h-11 w-full rounded-md border border-[#e5e5e5] px-3"
            >
              {localeCodes.map((code) => (
                <option key={code} value={code}>
                  {languageLabels[code]}
                </option>
              ))}
            </select>
          </label>
          <label className="mt-4 block text-sm font-semibold">
            {translate("profile.avatar")}
            <div className="mt-1">
              {avatarPath ? (
                <img
                  src={mediaUrl(avatarPath)}
                  alt="Avatar"
                  className="mb-2 h-20 w-20 rounded-full object-cover"
                />
              ) : (
                <p className="mb-2 text-sm font-normal text-[#666666]">{translate("profile.noAvatar")}</p>
              )}
              <input
                type="file"
                accept="image/*"
                className="block w-full text-sm font-normal"
                onChange={(input) => {
                  const file = input.target.files?.[0];
                  if (!file) {
                    return;
                  }
                  const body = new FormData();
                  body.set("file", file);
                  void api<{ avatar_path: string }>("/account/avatar", { method: "POST", body })
                    .then((saved) => {
                      setAvatarPath(saved.avatar_path);
                      setMessage("Avatar uploaded");
                    })
                    .catch((error: unknown) => setMessage(sessionMessage(error)));
                }}
              />
            </div>
          </label>
          <button type="submit" className="mt-6 rounded-md bg-[#3D38F5] px-4 py-2 text-sm font-semibold text-white">
            {translate("common.save")}
          </button>
        </form>
      ) : null}
      <div className="mt-8 flex flex-wrap gap-3">
        <button
          type="button"
          className="rounded-md border border-[#e5e5e5] px-4 py-2 text-sm font-semibold"
          onClick={() => {
            void api("/session/sign-out", { method: "POST" })
              .then(() => {
                window.location.href = "/events";
              })
              .catch((error: unknown) => setMessage(sessionMessage(error)));
          }}
        >
          {translate("common.signOut")}
        </button>
        <button
          type="button"
          className="rounded-md border border-[#c0392b] px-4 py-2 text-sm font-semibold text-[#c0392b]"
          onClick={() => {
            if (!window.confirm(translate("profile.deleteConfirm"))) {
              return;
            }
            void api("/users", { method: "DELETE" })
              .then(() => {
                window.location.href = "/events";
              })
              .catch((error: unknown) => setMessage(sessionMessage(error)));
          }}
        >
          {translate("profile.deleteAccount")}
        </button>
      </div>
    </main>
  );
}
