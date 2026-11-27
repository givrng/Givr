import axios, { type AxiosInstance } from "axios";

/** Fees set by the backend (GET /public/payments/fees), in naira. Public: no sign-in needed. */
export type PaymentFees = {
  organizationVerificationFee?: number;
  individualVerificationFee?: number;
  initiativeCreationFee?: number;
};

// Fees rarely change, so one lookup per few minutes is enough
const CACHE_MS = 5 * 60_000;
let cached: { at: number; promise: Promise<PaymentFees | null> } | null = null;

/** The current fees, or null when they can't be read. Never throws: callers fall back to wording without an amount. */
export function fetchPaymentFees(): Promise<PaymentFees | null> {
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.promise;
  // Plain axios, not the signed-in client: a public endpoint has no session to refresh
  const promise = axios
    .get<PaymentFees>(`${import.meta.env.VITE_API_BASE_URL}/public/payments/fees`)
    .then((response) => (response.data && typeof response.data === "object" ? response.data : null))
    .catch(() => null);
  cached = { at: Date.now(), promise };
  // Don't remember a failure; try again next time
  void promise.then((fees) => { if (!fees && cached?.promise === promise) cached = null; });
  return promise;
}

/**
 * How many free publishes the signed-in creator has left (GET /individual/initiative/free/initiative/count),
 * or null when it can't be read. Not cached: it drops as soon as a free publish is used.
 */
export function fetchFreePublishCount(individualApi: AxiosInstance): Promise<number | null> {
  return individualApi
    .get<{ availableCount?: unknown }>("/initiative/free/initiative/count")
    .then(({ data }) => (typeof data?.availableCount === "number" && data.availableCount >= 0 ? data.availableCount : null))
    .catch(() => null);
}

const naira = new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", minimumFractionDigits: 0, maximumFractionDigits: 2 });

/** "₦3,000", or null for a missing, negative or non-numeric amount */
export function formatNaira(amount: unknown): string | null {
  return typeof amount === "number" && Number.isFinite(amount) && amount >= 0 ? naira.format(amount) : null;
}
