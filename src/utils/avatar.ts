/**
 * Hosts whose images we never load. avatar.iran.liara.run was used for default avatars at signup and is
 * unreliable (502s); accounts created before this change still have its URLs saved as their profileUrl.
 */
const BLOCKED_IMAGE_HOSTS = new Set(["avatar.iran.liara.run"]);

/** The URL if it's a loadable http(s) image we trust, otherwise null */
export function usableImageUrl(url?: string | null): string | null {
  if (!url || typeof url !== "string") return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    return BLOCKED_IMAGE_HOSTS.has(parsed.hostname) ? null : url;
  } catch {
    return null;
  }
}

/** "Ada Obi" -> "AO"; "?" when there's no name */
export function initialsOf(name?: string | null): string {
  const letters = (name ?? "").trim().split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]);
  return letters.join("").toUpperCase() || "?";
}
