import Stripe from "stripe";
import type { StripeBilling } from "./billing";

export function createStripeBillingFromEnv(
  env: NodeJS.ProcessEnv = process.env,
): StripeBilling | null {
  const secretKey = env.STRIPE_SECRET_KEY?.trim();
  const webhookSecret = env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!secretKey || !webhookSecret) {
    return null;
  }
  const stripe = new Stripe(secretKey);
  return {
    async createCheckoutSession(input) {
      const session = await stripe.checkout.sessions.create(
        {
          mode: "payment",
          success_url: input.successUrl,
          cancel_url: input.cancelUrl,
          client_reference_id: input.clientReferenceId,
          metadata: input.metadata,
          line_items: [
            {
              quantity: 1,
              price_data: {
                currency: "gbp",
                unit_amount: input.amountPence,
                tax_behavior: "inclusive",
                product_data: {
                  name: input.productLabel,
                  description: input.productDescription ?? "Includes 20% VAT",
                },
              },
            },
          ],
        },
        { idempotencyKey: input.idempotencyKey },
      );
      return { id: session.id, url: session.url };
    },
    constructWebhookEvent(rawBody, signature) {
      const event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
      return {
        id: event.id,
        type: event.type,
        data: { object: event.data.object as unknown as Record<string, unknown> },
      };
    },
  };
}
