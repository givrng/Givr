/**
 * Return-to paths carried through sign-in as ?next=/some/path.
 *
 * Anything taken from the URL is attacker-controlled, so only same-origin, absolute paths
 * under the given prefixes are followed. This blocks open redirects such as
 * ?next=//evil.com, ?next=https://evil.com or ?next=/\evil.com.
 */
export const NEXT_PARAM = "next";

export function getSafeNextPath(raw: string | null | undefined, allowedPrefixes: string[]): string | null {
  if (!raw || raw.length > 512) return null;
  // Must be a path, not a scheme-relative or backslash-smuggled URL
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\")) return null;
  try {
    const url = new URL(raw, window.location.origin);
    if (url.origin !== window.location.origin) return null;
    const allowed = allowedPrefixes.some((prefix) => url.pathname === prefix || url.pathname.startsWith(`${prefix}/`));
    return allowed ? `${url.pathname}${url.search}${url.hash}` : null;
  } catch {
    return null;
  }
}

/** Sign-in URL for a role that brings the user back to where they were */
export function signInPathFor(role: "volunteer" | "organization", returnTo: string): string {
  return `/signin/${role}?${NEXT_PARAM}=${encodeURIComponent(returnTo)}`;
}

/** Where each role may be sent back to after signing in */
export const NEXT_PREFIXES: Record<"volunteer" | "organization", string[]> = {
  volunteer: ["/volunteer", "/individual"],
  organization: ["/organization"],
};
