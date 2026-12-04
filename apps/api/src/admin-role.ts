import type { LoopdAuth } from "./auth/create-auth";
import type { Pool } from "./db";

export const staffAdminEmail = "admin@myloopd.com";

export type MemberRole = "user" | "admin" | "designer";

export function homeForRole(role: string | null | undefined): "/admin" | "/events" {
  return role === "admin" ? "/admin" : "/events";
}

/** After email verification, an open admin invite makes that member role `admin`. */
export async function grantAdminFromOpenInvite(pool: Pool, email: string): Promise<boolean> {
  const updated = await pool.query(
    `update account a
     set role = 'admin', updated_at = now()
     from auth_user u
     where u.id = a.id::text
       and lower(u.email) = lower($1)
       and lower(a.email) = lower($1)
       and u."emailVerified" = true
       and a.role = 'user'
       and exists (
         select 1 from admin_invite i
         where i.accepted_at is null and lower(i.email) = lower($1)
       )
     returning a.id`,
    [email],
  );
  if ((updated.rowCount ?? 0) !== 1) {
    return false;
  }
  await pool.query(
    `update admin_invite
     set accepted_at = now()
     where accepted_at is null and lower(email) = lower($1)`,
    [email],
  );
  return true;
}

/**
 * Ensures the starting staff account exists, is email-verified, and has role `admin`.
 * A password is used only when the auth user does not exist yet.
 */
export async function seedStaffAdmin(options: {
  pool: Pool;
  auth: LoopdAuth;
  password: string;
}): Promise<{ id: string; created: boolean }> {
  const existing = await options.pool.query<{ id: string }>(
    `select id from auth_user where lower(email) = lower($1)`,
    [staffAdminEmail],
  );
  let id = existing.rows[0]?.id;
  const created = !id;
  if (!id) {
    const signedUp = await options.auth.api.signUpEmail({
      body: {
        email: staffAdminEmail,
        password: options.password,
        name: "Loopd Admin",
      },
    });
    id = signedUp.user.id;
  }
  await options.pool.query(
    `update auth_user
     set "emailVerified" = true, name = 'Loopd Admin', "updatedAt" = now()
     where id = $1`,
    [id],
  );
  await options.pool.query(
    `insert into account (id, account_name, given_name, family_name, email, role)
     values ($1::uuid, 'Loopd Admin', 'Loopd', 'Admin', $2, 'admin')
     on conflict (id) do update set
       email = excluded.email,
       role = 'admin',
       account_name = excluded.account_name,
       given_name = excluded.given_name,
       family_name = excluded.family_name,
       updated_at = now()`,
    [id, staffAdminEmail],
  );
  return { id, created };
}
