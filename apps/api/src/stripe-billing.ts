import Stripe from "stripe";
import type { StripeBilling } from "./billing";

export function createStripeBillingFromEnv(
  env: NodeJS.ProcessEnv = process.env,
): StripeBilling | null {
  const secretKey = env.STRIPE_SECRET_KEY?.trim();
  const webhookSecret = env.STRIPE_WEBHOOK_SECRET?.trim();
  // Worker cancel-only needs the secret key; API webhooks also need STRIPE_WEBHOOK_SECRET.
  if (!secretKey) {
    return null;
  }
  const stripe = new Stripe(secretKey);
  return {
    async ensureCustomer(input) {
      if (input.existingCustomerId) {
        return { id: input.existingCustomerId };
      }
      const customer = await stripe.customers.create(
        {
          email: input.email ?? undefined,
          name: input.name ?? undefined,
          metadata: { account_id: input.accountId },
        },
        { idempotencyKey: `agency-customer/${input.accountId}` },
      );
      return { id: customer.id };
    },

    async createCheckoutSession(input) {
      const mode = input.mode ?? "payment";
      const recurring =
        mode === "subscription"
          ? {
              interval: (input.recurringInterval ?? "month") as "month" | "year",
            }
          : undefined;

      const session = await stripe.checkout.sessions.create(
        {
          mode,
          success_url: input.successUrl,
          cancel_url: input.cancelUrl,
          client_reference_id: input.clientReferenceId,
          customer: input.customerId,
          customer_email: input.customerId ? undefined : input.customerEmail,
          metadata: input.metadata,
          subscription_data:
            mode === "subscription"
              ? {
                  metadata: input.metadata,
                }
              : undefined,
          line_items: [
            {
              quantity: 1,
              price_data: {
                currency: "gbp",
                unit_amount: input.amountPence,
                tax_behavior: "inclusive",
                recurring,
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
      return {
        id: session.id,
        url: session.url,
        customerId:
          typeof session.customer === "string"
            ? session.customer
            : session.customer && typeof session.customer === "object" && "id" in session.customer
              ? String((session.customer as { id: string }).id)
              : null,
        subscriptionId:
          typeof session.subscription === "string"
            ? session.subscription
            : session.subscription &&
                typeof session.subscription === "object" &&
                "id" in session.subscription
              ? String((session.subscription as { id: string }).id)
              : null,
      };
    },

    async createBillingPortalSession(input) {
      const session = await stripe.billingPortal.sessions.create({
        customer: input.customerId,
        return_url: input.returnUrl,
      });
      return { url: session.url };
    },

    async updateSubscriptionPrice(input) {
      const subscription = await stripe.subscriptions.retrieve(input.subscriptionId);
      const item = subscription.items.data[0];
      if (!item) {
        throw new Error("subscription_item_missing");
      }
      const price = await stripe.prices.create({
        currency: "gbp",
        unit_amount: input.amountPence,
        tax_behavior: "inclusive",
        recurring: {
          interval: input.recurringInterval,
        },
        product_data: {
          name: input.productLabel,
        },
      });
      const updated = await stripe.subscriptions.update(input.subscriptionId, {
        items: [{ id: item.id, price: price.id }],
        proration_behavior: "none",
        metadata: input.metadata,
      });
      return {
        subscriptionId: updated.id,
        priceId: price.id,
      };
    },

    async cancelSubscription(subscriptionId) {
      await stripe.subscriptions.cancel(subscriptionId);
    },

    async cancelSubscriptionAtPeriodEnd(subscriptionId) {
      await stripe.subscriptions.update(subscriptionId, { cancel_at_period_end: true });
    },

    async refundSubscriptionCredit(input) {
      const invoices = await stripe.invoices.list({
        subscription: input.subscriptionId,
        status: "paid",
        limit: 10,
      });
      for (const invoice of invoices.data) {
        const refundable = invoice.amount_paid ?? 0;
        if (refundable < input.amountPence) {
          continue;
        }
        const payments = await stripe.invoicePayments.list({
          invoice: invoice.id,
          status: "paid",
          limit: 5,
        });
        let paymentIntentId: string | null = null;
        let chargeId: string | null = null;
        for (const payment of payments.data) {
          if (payment.payment.type === "payment_intent") {
            const pi = payment.payment.payment_intent;
            paymentIntentId = typeof pi === "string" ? pi : pi?.id ?? null;
          } else if (payment.payment.type === "charge") {
            const ch = payment.payment.charge;
            chargeId = typeof ch === "string" ? ch : ch?.id ?? null;
          }
          if (paymentIntentId || chargeId) {
            break;
          }
        }
        if (!paymentIntentId && !chargeId) {
          continue;
        }
        const refund = await stripe.refunds.create(
          {
            amount: input.amountPence,
            ...(paymentIntentId
              ? { payment_intent: paymentIntentId }
              : { charge: chargeId ?? undefined }),
            reason: "requested_by_customer",
            metadata: {
              subscription_id: input.subscriptionId,
              kind: "agency_downgrade",
            },
          },
          { idempotencyKey: input.idempotencyKey },
        );
        return { refundId: refund.id };
      }
      throw new Error("refundable_invoice_missing");
    },

    constructWebhookEvent(rawBody, signature) {
      if (!webhookSecret) {
        throw new Error("STRIPE_WEBHOOK_SECRET is required for webhook verification");
      }
      const event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
      return {
        id: event.id,
        type: event.type,
        data: { object: event.data.object as unknown as Record<string, unknown> },
      };
    },
  };
}
