import { useState, type ReactNode } from "react";
import { initialsOf, usableImageUrl } from "../utils/avatar";

type AvatarProps = {
  src?: string | null;
  /** Used for the initials fallback and, when `alt` isn't given, the image's alt text */
  name?: string | null;
  alt?: string;
  /** Classes for the image; the default initials fallback reuses them so it takes the same size and shape */
  className?: string;
  /** What to show when there's no usable image. Defaults to initials; pass null to show nothing. */
  fallback?: ReactNode;
};

/**
 * A person's photo or an organization's logo that never shows a broken image:
 * a missing, blocked or failing image falls back to initials (or the given fallback), drawn locally.
 */
export const Avatar = ({ src, name, alt, className = "", fallback }: AvatarProps) => {
  const url = usableImageUrl(src);
  // Remember which URL failed, so a new URL (e.g. after an upload) gets a fresh attempt
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  if (url && url !== failedUrl) {
    return <img src={url} alt={alt ?? name ?? ""} className={className} onError={() => setFailedUrl(url)} />;
  }
  if (fallback !== undefined) return <>{fallback}</>;
  return (
    <span aria-hidden="true" className={`${className} inline-flex shrink-0 select-none items-center justify-center bg-[#EAF2FE] font-semibold text-[#1A73E8]`}>
      {initialsOf(name)}
    </span>
  );
};
