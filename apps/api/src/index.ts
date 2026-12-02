import { z } from "zod";
import { createServer } from "./server";

const env = z
  .object({
    PORT: z.coerce.number().int().positive().default(3001),
  })
  .parse(process.env);

const app = await createServer();

await app.listen({ port: env.PORT, host: "0.0.0.0" });
