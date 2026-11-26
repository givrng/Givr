import type { AxiosInstance } from "axios";
import type { IndividualInitiativeProps } from "../../interface/interfaces";
import { isTrustedCheckoutUrl } from "../../utils/verification";

/**
 * Initiative review and publishing (PATCH /individual/initiative/publish).
 * New initiatives are drafts waiting for admin review; only approved drafts can be published.
 * Publishing is free while the creator has a free publish left, otherwise it needs a fee paid on Paystack.
 */

export type DraftReviewState = "in_review" | "approved" | "rejected";

/** Drafts made before reviews existed have no reviewStatus; the backend treats them as unreviewed */
export function draftReviewState(initiative: Pick<IndividualInitiativeProps, "reviewStatus">): DraftReviewState {
  if (initiative.reviewStatus === "Approved") return "approved";
  if (initiative.reviewStatus === "Rejected") return "rejected";
  return "in_review";
}

/** Query parameter on the return URL that names the initiative being published */
export const PUBLISHED_PARAM = "published";

/** Where Paystack sends the creator back after paying the publishing fee */
export function publishCallbackUrl(initiativeId: number): string {
  const url = new URL("/individual", window.location.origin);
  url.searchParams.set(PUBLISHED_PARAM, String(initiativeId));
  return url.toString();
}

export type PublishResult =
  | { kind: "published" }
  | { kind: "payment_required"; checkoutUrl: string }
  /** A fee is due but the checkout link couldn't be read (e.g. the Location header isn't exposed to the browser) */
  | { kind: "payment_link_missing" };

export async function publishInitiative(api: AxiosInstance, initiativeId: number): Promise<PublishResult> {
  const response = await api.patch("/initiative/publish", { initiativeId, callbackUrl: publishCallbackUrl(initiativeId) });
  if (response.status !== 201) return { kind: "published" };
  // The API puts the checkout link in the Location header; accept a body too, in case that changes
  const fromHeader = response.headers?.location;
  const fromBody = (response.data as { checkoutUrl?: unknown } | undefined)?.checkoutUrl;
  const checkoutUrl = typeof fromHeader === "string" && fromHeader ? fromHeader : fromBody;
  // Only ever leave the site for the payment provider
  return isTrustedCheckoutUrl(checkoutUrl) ? { kind: "payment_required", checkoutUrl } : { kind: "payment_link_missing" };
}

/** Reads a valid initiative id from the return URL, or null */
export function readPublishedParam(search: string): number | null {
  const raw = new URLSearchParams(search).get(PUBLISHED_PARAM);
  if (!raw || !/^\d{1,12}$/.test(raw)) return null;
  const id = Number(raw);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}
