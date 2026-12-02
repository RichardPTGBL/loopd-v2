import { Resend } from "resend";
import twilio from "twilio";

export type AuthEmailMessage = {
  to: string;
  subject: string;
  html: string;
  text: string;
};

export type AuthSmsMessage = {
  to: string;
  body: string;
};

export type AuthMessaging = {
  sendEmail: (message: AuthEmailMessage) => Promise<void>;
  sendSms: (message: AuthSmsMessage) => Promise<void>;
};

export function createAuthMessagingFromEnv(
  env: NodeJS.ProcessEnv = process.env,
): AuthMessaging {
  return {
    sendEmail: createEmailSender(env),
    sendSms: createSmsSender(env),
  };
}

export function createMemoryAuthMessaging(log: AuthEmailMessage[] = [], sms: AuthSmsMessage[] = []): AuthMessaging & {
  emails: AuthEmailMessage[];
  smsMessages: AuthSmsMessage[];
} {
  return {
    emails: log,
    smsMessages: sms,
    async sendEmail(message) {
      log.push(message);
    },
    async sendSms(message) {
      sms.push(message);
    },
  };
}

function createEmailSender(env: NodeJS.ProcessEnv): AuthMessaging["sendEmail"] {
  const apiKey = env.RESEND_API_KEY?.trim();
  const from = env.RESEND_FROM_EMAIL?.trim();
  if (!apiKey || !from) {
    return async () => {
      /* not configured */
    };
  }
  const resend = new Resend(apiKey);
  return async (message) => {
    const { error } = await resend.emails.send({
      from,
      to: [message.to],
      subject: message.subject,
      html: message.html,
      text: message.text,
    });
    if (error) {
      throw new Error(error.message);
    }
  };
}

function createSmsSender(env: NodeJS.ProcessEnv): AuthMessaging["sendSms"] {
  const accountSid = env.TWILIO_ACCOUNT_SID?.trim();
  const authToken = env.TWILIO_AUTH_TOKEN?.trim();
  const from = env.TWILIO_FROM_NUMBER?.trim();
  if (!accountSid || !authToken || !from) {
    return async () => {
      /* not configured */
    };
  }
  const client = twilio(accountSid, authToken);
  return async (message) => {
    await client.messages.create({
      from,
      to: message.to,
      body: message.body,
    });
  };
}

export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
