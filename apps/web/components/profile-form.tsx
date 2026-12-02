"use client";

import { useEffect, useState } from "react";
import { api, mediaUrl } from "../lib/api";
import { sessionMessage, Shell, Status } from "./shell";

const languages = [
  ["en", "English"],
  ["fr", "French"],
  ["es", "Spanish"],
  ["de", "German"],
  ["ru", "Russian"],
  ["vi", "Vietnamese"],
  ["it", "Italian"],
  ["hi", "Hindi"],
  ["ar", "Arabic"],
  ["pl", "Polish"],
  ["tr", "Turkish"],
] as const;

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
  const [profile, setProfile] = useState<AccountProfile | null>(null);
  const [givenName, setGivenName] = useState("");
  const [familyName, setFamilyName] = useState("");
  const [locale, setLocale] = useState("en");
  const [avatarPath, setAvatarPath] = useState<string | null>(null);
  const [message, setMessage] = useState("Loading profile");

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
    <Shell>
      <main className="px-5 py-8 md:pl-[45px]">
        <h1 className="text-[28px] font-extrabold">Profile</h1>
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
                  setMessage("Saved");
                })
                .catch((error: unknown) => setMessage(sessionMessage(error)));
            }}
          >
            <label className="mt-4 block text-sm font-semibold">
              Given name
              <input
                required
                value={givenName}
                onChange={(input) => setGivenName(input.target.value)}
                className="mt-1 h-11 w-full rounded-md border border-[#e5e5e5] px-3"
              />
            </label>
            <label className="mt-4 block text-sm font-semibold">
              Family name
              <input
                required
                value={familyName}
                onChange={(input) => setFamilyName(input.target.value)}
                className="mt-1 h-11 w-full rounded-md border border-[#e5e5e5] px-3"
              />
            </label>
            <label className="mt-4 block text-sm font-semibold">
              Language
              <select
                value={locale}
                onChange={(input) => setLocale(input.target.value)}
                className="mt-1 h-11 w-full rounded-md border border-[#e5e5e5] px-3"
              >
                {languages.map(([code, label]) => (
                  <option key={code} value={code}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="mt-4 block text-sm font-semibold">
              Avatar
              <div className="mt-1">
                {avatarPath ? (
                  <img
                    src={mediaUrl(avatarPath)}
                    alt="Avatar"
                    className="mb-2 h-20 w-20 rounded-full object-cover"
                  />
                ) : (
                  <p className="mb-2 text-sm font-normal text-[#666666]">No avatar yet</p>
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
              Save
            </button>
          </form>
        ) : null}
        <button
          type="button"
          className="mt-8 rounded-md border border-[#e5e5e5] px-4 py-2 text-sm font-semibold"
          onClick={() => {
            void api("/session/sign-out", { method: "POST" })
              .then(() => {
                window.location.href = "/events";
              })
              .catch((error: unknown) => setMessage(sessionMessage(error)));
          }}
        >
          Sign out
        </button>
      </main>
    </Shell>
  );
}
