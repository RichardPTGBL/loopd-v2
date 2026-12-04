/**
 * Seeds the starting staff admin: admin@myloopd.com, verified, role admin.
 * Password comes from LOOPD_ADMIN_PASSWORD and is used only when the user does not exist yet.
 */
import { seedStaffAdmin } from "./admin-role";
import { createAuth } from "./auth/create-auth";
import { createMemoryAuthMessaging } from "./auth/messaging";
import { createPool, migrate } from "./db";

const password = process.env.LOOPD_ADMIN_PASSWORD;
if (!password) {
  console.error("LOOPD_ADMIN_PASSWORD is required");
  process.exit(1);
}

const pool = createPool(process.env.DATABASE_URL ?? "postgres://loopd:loopd@localhost:5432/loopd");
const publicApiUrl = (process.env.PUBLIC_API_URL ?? "http://127.0.0.1:3001").replace(/\/$/, "");
const webUrl = (process.env.WEB_URL ?? "http://127.0.0.1:3000").replace(/\/$/, "");

await migrate(pool);
const auth = createAuth({
  pool,
  messaging: createMemoryAuthMessaging(),
  env: {
    betterAuthUrl: process.env.BETTER_AUTH_URL ?? publicApiUrl,
    webUrl,
  },
});

const result = await seedStaffAdmin({ pool, auth, password });
console.log(result.created ? "created" : "updated", result.id);
await pool.end();
