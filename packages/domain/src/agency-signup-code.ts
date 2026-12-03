/**
 * Invite gate for the agency signup page.
 *
 * Ops sets AGENCY_SIGNUP_CODE to a plaintext secret, then sends agencies a link:
 *   {WEB_URL}/agency/signup?code={encodeAgencySignupCode(secret)}
 *
 * Empty / missing env rejects every code (invite-required page).
 */

export function encodeAgencySignupCode(secret: string): string {
  const bytes = new TextEncoder().encode(secret);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function timingSafeEqualString(left: string, right: string): boolean {
  if (left.length !== right.length) {
    return false;
  }
  let mismatch = 0;
  for (let index = 0; index < left.length; index += 1) {
    mismatch |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return mismatch === 0;
}

/** True when the URL `code` is the base64url (or standard base64) form of `secret`. False → invite-required UI. */
export function isValidAgencySignupCode(
  code: string | null | undefined,
  secret: string | null | undefined,
): boolean {
  if (!code || !secret) {
    return false;
  }
  const expectedUrl = encodeAgencySignupCode(secret);
  if (timingSafeEqualString(code, expectedUrl)) {
    return true;
  }
  const bytes = new TextEncoder().encode(secret);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  const expectedStd = btoa(binary);
  return timingSafeEqualString(code, expectedStd);
}
