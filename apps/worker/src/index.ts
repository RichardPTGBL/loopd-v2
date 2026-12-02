import { Queue } from "bullmq";
import { z } from "zod";

export const queuePrefix = "loopd";

const env = z
  .object({
    VALKEY_URL: z.string().default("redis://localhost:6379"),
  })
  .parse(process.env);

const queue = new Queue("worker", {
  connection: { url: env.VALKEY_URL },
  prefix: queuePrefix,
});

await queue.waitUntilReady();
console.log("worker ready");

async function close() {
  await queue.close();
  process.exit(0);
}

process.on("SIGINT", () => {
  void close();
});
process.on("SIGTERM", () => {
  void close();
});
