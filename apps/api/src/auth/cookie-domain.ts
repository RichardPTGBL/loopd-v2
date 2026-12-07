/** Parent domain when the web and API hosts must share `loopd.session`. */
export function sharedCookieDomain(webUrl: string, apiUrl: string): string | undefined {
  let web: URL;
  let api: URL;
  try {
    web = new URL(webUrl);
    api = new URL(apiUrl);
  } catch {
    return undefined;
  }
  if (web.hostname === api.hostname) {
    return undefined;
  }
  const parent = parentDomain(web.hostname);
  if (!parent || parent !== parentDomain(api.hostname)) {
    return undefined;
  }
  if (parent === "localhost" || isAddress(parent)) {
    return undefined;
  }
  return `.${parent}`;
}

function parentDomain(hostname: string): string | undefined {
  const labels = hostname.split(".").filter(Boolean);
  if (labels.length < 2) {
    return undefined;
  }
  return labels.slice(-2).join(".");
}

function isAddress(hostname: string): boolean {
  return /^\d{1,3}(\.\d{1,3}){3}$/.test(hostname) || hostname.includes(":");
}
