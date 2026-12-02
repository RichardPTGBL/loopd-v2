import Fastify from "fastify";
import { z } from "zod";

const healthCheck = z.object({
  status: z.literal("ok"),
});

export async function createServer() {
  const app = Fastify({ logger: true });

  app.get("/health-check", async () => {
    return healthCheck.parse({ status: "ok" });
  });

  return app;
}
