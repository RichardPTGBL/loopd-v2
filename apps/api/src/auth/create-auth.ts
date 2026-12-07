import { betterAuth } from "better-auth";
import { emailOTP, magicLink, phoneNumber } from "better-auth/plugins";
import type { Pool } from "../db";
import { sharedCookieDomain } from "./cookie-domain";
import { resolveAuthEnv, type AuthEnv } from "./env";
import { newId } from "./id";
import { escapeHtml, type AuthMessaging } from "./messaging";

export type LoopdAuth = ReturnType<typeof createAuth>;

export type CreateAuthOptions = {
  pool: Pool;
  messaging: AuthMessaging;
  env?: Partial<{
    betterAuthSecret: string;
    betterAuthUrl: string;
    webUrl: string;
  }>;
};

export function createAuth(options: CreateAuthOptions) {
  const env = resolveAuthEnv(process.env, options.env ?? {});
  const secure = env.betterAuthUrl.startsWith("https://");
  const cookieDomain = sharedCookieDomain(env.webUrl, env.betterAuthUrl);

  return betterAuth({
    database: options.pool,
    secret: env.betterAuthSecret,
    baseURL: env.betterAuthUrl,
    trustedOrigins: env.trustedOrigins,
    advanced: {
      database: {
        generateId: () => newId(),
      },
      crossSubDomainCookies: cookieDomain ? { enabled: true, domain: cookieDomain } : undefined,
      cookies: {
        session_token: {
          name: "loopd.session",
          attributes: {
            httpOnly: true,
            sameSite: "lax",
            path: "/",
            secure,
          },
        },
      },
    },
    user: {
      modelName: "auth_user",
    },
    session: {
      modelName: "auth_session",
      additionalFields: {
        activeAccountId: {
          type: "string",
          required: false,
        },
      },
    },
    account: {
      modelName: "auth_account",
    },
    verification: {
      modelName: "auth_verification",
    },
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      sendResetPassword: async ({ user, url }) => {
        await options.messaging.sendEmail({
          to: user.email,
          subject: "Reset your Loopd password",
          html: [
            `<p>Hi${user.name ? ` ${escapeHtml(user.name)}` : ""},</p>`,
            `<p><a href="${escapeHtml(url)}">Reset your password</a></p>`,
            `<p>This link expires in one hour.</p>`,
          ].join(""),
          text: `Reset your Loopd password: ${url}`,
        });
      },
    },
    emailVerification: {
      // Link email on sign-up; emailOTP also sends a code when sendVerificationOnSignUp is true.
      sendOnSignUp: true,
      sendVerificationEmail: async ({ user, url }) => {
        await options.messaging.sendEmail({
          to: user.email,
          subject: "Verify your Loopd email",
          html: [
            `<p>Hi${user.name ? ` ${escapeHtml(user.name)}` : ""},</p>`,
            `<p><a href="${escapeHtml(url)}">Verify your email</a></p>`,
            `<p>This link expires in one hour.</p>`,
          ].join(""),
          text: `Verify your Loopd email: ${url}`,
        });
      },
    },
    plugins: [
      magicLink({
        disableSignUp: true,
        sendMagicLink: async ({ email, url }) => {
          await options.messaging.sendEmail({
            to: email,
            subject: "Your Loopd sign-in link",
            html: `<p><a href="${escapeHtml(url)}">Sign in to Loopd</a></p><p>This link expires in five minutes.</p>`,
            text: `Sign in to Loopd: ${url}`,
          });
        },
      }),
      emailOTP({
        otpLength: 6,
        sendVerificationOnSignUp: true,
        sendVerificationOTP: async ({ email, otp, type }) => {
          if (type === "email-verification") {
            const verifyUrl = `${env.webUrl}/verify-email?email=${encodeURIComponent(email)}&code=${encodeURIComponent(otp)}`;
            await options.messaging.sendEmail({
              to: email,
              subject: "Your Loopd verification code",
              html: [
                `<p>Your verification code is <strong>${escapeHtml(otp)}</strong>.</p>`,
                `<p>Or <a href="${escapeHtml(verifyUrl)}">verify with this link</a>.</p>`,
              ].join(""),
              text: `Your Loopd verification code is ${otp}. Or open: ${verifyUrl}`,
            });
            return;
          }
          if (type === "forget-password") {
            const resetUrl = `${env.webUrl}/reset-password?email=${encodeURIComponent(email)}&code=${encodeURIComponent(otp)}`;
            await options.messaging.sendEmail({
              to: email,
              subject: "Reset your Loopd password",
              html: [
                `<p>Your reset code is <strong>${escapeHtml(otp)}</strong>.</p>`,
                `<p>Or <a href="${escapeHtml(resetUrl)}">continue with this link</a>.</p>`,
              ].join(""),
              text: `Your Loopd reset code is ${otp}. Or open: ${resetUrl}`,
            });
          }
        },
      }),
      phoneNumber({
        otpLength: 6,
        phoneNumberValidator: async (phone) => /^\+[1-9]\d{6,14}$/.test(phone),
        sendOTP: async ({ phoneNumber: phone, code }) => {
          await options.messaging.sendSms({
            to: phone,
            body: `Your Loopd verification code is ${code}`,
          });
        },
      }),
    ],
  });
}

export type { AuthEnv };
