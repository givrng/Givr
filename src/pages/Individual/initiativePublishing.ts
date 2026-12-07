import axios, { type AxiosInstance } from "axios";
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

/** Where Paystack sends the creator back after paying the Initiative Activation Fee */
export function publishCallbackUrl(initiativeId: number): string {
  const url = new URL("/individual", window.location.origin);
  url.searchParams.set(PUBLISHED_PARAM, String(initiativeId));
  return url.toString();
}

export type PublishResult =
  | { kind: "published" }
  | { kind: "payment_required"; checkoutUrl: string }
  /** A payment for this initiative is already being confirmed (409): don't start another, check its status */
  | { kind: "processing"; message?: string }
  /** A fee is due but the checkout link couldn't be read */
  | { kind: "payment_link_missing" };

/**
 * PATCH /individual/initiative/publish. Repeat calls depend on the last payment:
 * unfinished (PENDING) -> 201 with the same checkout; FAILED -> 201 with a new one;
 * being confirmed (ONGOING) -> 409; paid (SUCCESSFUL) or free -> 2xx, published.
 */
export async function publishInitiative(api: AxiosInstance, initiativeId: number): Promise<PublishResult> {
  let response;
  try {
    response = await api.patch("/initiative/publish", { initiativeId, callbackUrl: publishCallbackUrl(initiativeId) });
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 409) {
      const message = (error.response.data as { message?: unknown } | undefined)?.message;
      return { kind: "processing", message: typeof message === "string" && message.trim() ? message : undefined };
    }
    throw error;
  }
  // The checkout link comes in the body (CheckoutResponse); older builds used the Location header
  const fromBody = (response.data as { checkoutUrl?: unknown } | undefined)?.checkoutUrl;
  const fromHeader = response.headers?.location;
  const checkoutUrl = typeof fromBody === "string" && fromBody ? fromBody : fromHeader;
  // Only ever leave the site for the payment provider
  if (isTrustedCheckoutUrl(checkoutUrl)) return { kind: "payment_required", checkoutUrl };
  return response.status === 201 ? { kind: "payment_link_missing" } : { kind: "published" };
}

export type PaymentStatus = "PENDING" | "ONGOING" | "SUCCESSFUL" | "FAILED";

/** VerificationPaymentDto. amount is in naira */
export interface InitiativePayment {
  status: PaymentStatus;
  amount?: number;
  transactionRef?: string;
  description?: string;
  createdAt?: string;
  updatedAt?: string;
}

const PAYMENT_STATUSES = new Set<string>(["PENDING", "ONGOING", "SUCCESSFUL", "FAILED"]);

/**
 * GET /individual/initiative/{id}/verify/transaction: the initiative's latest publishing payment, or null when it
 * has none (404). A successful payment is published by the server during this call. Other errors are thrown.
 */
export async function fetchInitiativePayment(api: AxiosInstance, initiativeId: number): Promise<InitiativePayment | null> {
  try {
    const { data } = await api.get<InitiativePayment>(`/initiative/${initiativeId}/verify/transaction`);
    return data && PAYMENT_STATUSES.has(data.status) ? data : null;
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 404) return null;
    throw error;
  }
}

/** Reads a valid initiative id from the return URL, or null */
export function readPublishedParam(search: string): number | null {
  const raw = new URLSearchParams(search).get(PUBLISHED_PARAM);
  if (!raw || !/^\d{1,12}$/.test(raw)) return null;
  const id = Number(raw);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}
