import { Resend } from "resend";

export type AgencyBillingMail = {
  send(input: {
    to: string;
    subject: string;
    html: string;
    text: string;
    idempotencyKey: string;
  }): Promise<"sent" | "failed" | "not_configured">;
};

export function createAgencyBillingMailFromEnv(
  env: NodeJS.ProcessEnv = process.env,
): AgencyBillingMail {
  const apiKey = env.RESEND_API_KEY?.trim();
  const from = env.RESEND_FROM_EMAIL?.trim();
  if (!apiKey || !from) {
    return {
      async send() {
        return "not_configured";
      },
    };
  }
  const resend = new Resend(apiKey);
  return {
    async send(input) {
      const { error } = await resend.emails.send(
        {
          from,
          to: [input.to],
          subject: input.subject,
          html: input.html,
          text: input.text,
        },
        { idempotencyKey: input.idempotencyKey },
      );
      return error ? "failed" : "sent";
    },
  };
}

export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
