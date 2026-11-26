import type { AxiosInstance } from "axios";

/**
 * Fees set by the backend (GET /individual/payments/fees), in naira.
 * Only verified individuals can read this endpoint today; anyone else gets 403.
 */
export type PaymentFees = {
  organizationVerificationFee?: number;
  individualVerificationFee?: number;
  initiativeCreationFee?: number;
};

// Fees rarely change, so one lookup per few minutes is enough
const CACHE_MS = 5 * 60_000;
let cached: { at: number; promise: Promise<PaymentFees | null> } | null = null;

/** The current fees, or null when they can't be read. Never throws: callers fall back to wording without an amount. */
export function fetchPaymentFees(individualApi: AxiosInstance): Promise<PaymentFees | null> {
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.promise;
  const promise = individualApi
    .get<PaymentFees>("/payments/fees")
    .then((response) => (response.data && typeof response.data === "object" ? response.data : null))
    .catch(() => null);
  cached = { at: Date.now(), promise };
  // Don't remember a failure; try again next time
  void promise.then((fees) => { if (!fees && cached?.promise === promise) cached = null; });
  return promise;
}

const naira = new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", minimumFractionDigits: 0, maximumFractionDigits: 2 });

/** "₦3,000", or null for a missing, negative or non-numeric amount */
export function formatNaira(amount: unknown): string | null {
  return typeof amount === "number" && Number.isFinite(amount) && amount >= 0 ? naira.format(amount) : null;
}
