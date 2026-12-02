import { Resend } from "resend";
import twilio from "twilio";

export type DeliveryStatus = "sent" | "failed" | "not_configured";

export type ChannelDelivery = {
  status: DeliveryStatus;
  error?: string;
};

export type InviteDeliveryResult = {
  email: ChannelDelivery;
  sms: ChannelDelivery;
};

export type InviteMessage = {
  inviteId: string;
  email: string;
  phone: string;
  eventName: string;
  eventId: string;
  inviteUrl: string;
  attemptKey: string;
};

export type InviteMailer = {
  sendInviteEmail: (message: InviteMessage) => Promise<ChannelDelivery>;
};

export type InviteSmsSender = {
  sendInviteSms: (message: InviteMessage) => Promise<ChannelDelivery>;
};

export function createInviteMailerFromEnv(env: NodeJS.ProcessEnv = process.env): InviteMailer {
  const apiKey = env.RESEND_API_KEY?.trim();
  const from = env.RESEND_FROM_EMAIL?.trim();
  if (!apiKey || !from) {
    return {
      async sendInviteEmail() {
        return { status: "not_configured" };
      },
    };
  }
  const resend = new Resend(apiKey);
  return {
    async sendInviteEmail(message) {
      const { error } = await resend.emails.send(
        {
          from,
          to: [message.email],
          subject: `You're invited to edit ${message.eventName} on Loopd`,
          html: [
            `<p>You've been invited to edit <strong>${escapeHtml(message.eventName)}</strong> on Loopd.</p>`,
            `<p><a href="${escapeHtml(message.inviteUrl)}">Open the invite</a></p>`,
            `<p>Sign in with <strong>${escapeHtml(message.email)}</strong> (or create that account), then open the invite and accept.</p>`,
          ].join(""),
          text: `You've been invited to edit ${message.eventName} on Loopd.\nOpen the invite: ${message.inviteUrl}\nSign in as ${message.email}, then accept.`,
        },
        { idempotencyKey: `invite-email/${message.attemptKey}` },
      );
      if (error) {
        return { status: "failed", error: error.message };
      }
      return { status: "sent" };
    },
  };
}

export function createInviteSmsFromEnv(env: NodeJS.ProcessEnv = process.env): InviteSmsSender {
  const accountSid = env.TWILIO_ACCOUNT_SID?.trim();
  const authToken = env.TWILIO_AUTH_TOKEN?.trim();
  const from = env.TWILIO_FROM_NUMBER?.trim();
  if (!accountSid || !authToken || !from) {
    return {
      async sendInviteSms() {
        return { status: "not_configured" };
      },
    };
  }
  const client = twilio(accountSid, authToken);
  return {
    async sendInviteSms(message) {
      try {
        await client.messages.create({
          from,
          to: message.phone,
          body: `You're invited to edit ${message.eventName} on Loopd: ${message.inviteUrl}`,
        });
        return { status: "sent" };
      } catch (error) {
        return {
          status: "failed",
          error: error instanceof Error ? error.message : "sms_failed",
        };
      }
    },
  };
}

export async function deliverInvite(
  message: InviteMessage,
  mailer: InviteMailer,
  sms: InviteSmsSender,
): Promise<InviteDeliveryResult> {
  const [email, smsResult] = await Promise.all([mailer.sendInviteEmail(message), sms.sendInviteSms(message)]);
  return { email, sms: smsResult };
}

export function inviteUrlFor(webUrl: string, inviteId: string): string {
  return `${webUrl.replace(/\/$/, "")}/invites/${inviteId}`;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
