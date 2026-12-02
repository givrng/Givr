import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { AxiosInstance } from "axios";
import type { IndividualInitiativeProps } from "../../interface/interfaces";
import { fetchInitiativePayment, type InitiativePayment } from "./initiativePublishing";

/**
 * Publishing-fee payments, read from the server (GET /individual/initiative/{id}/verify/transaction).
 * Works on every device: whatever the creator did elsewhere, the server knows the payment's status.
 *
 *  - PENDING     checkout created but not finished: offer "Continue payment" (the same checkout, no new charge)
 *  - ONGOING     Paystack is confirming: show "Payment processing" and keep checking
 *  - SUCCESSFUL  paid; the server publishes the initiative during the check
 *  - FAILED      offer "Try again" (publish creates a new checkout)
 *
 * Right after coming back from Paystack the status can still read PENDING for a few seconds, so for a short
 * window we keep checking and say "Confirming your payment" instead of offering to pay.
 */

/** "none": the initiative has no payment yet (404) */
export type PaymentState = InitiativePayment | "none";

const RETURN_KEY = "givr:publish-payment-return";
/** How long after returning from Paystack we treat PENDING as "still confirming" */
export const RETURN_CONFIRM_WINDOW_MS = 3 * 60 * 1000;
/** The backend asks for a check every 5-10 seconds */
const pollDelay = (startedAt: number) => (Date.now() - startedAt < 2 * 60 * 1000 ? 5000 : 10000);

type ReturnMark = { id: number; at: number };

function readReturnMark(): ReturnMark | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(RETURN_KEY) ?? "null") as Partial<ReturnMark> | null;
    if (value && Number.isSafeInteger(value.id) && typeof value.at === "number" && Date.now() - value.at < RETURN_CONFIRM_WINDOW_MS) {
      return { id: value.id as number, at: value.at };
    }
  } catch {
    // Storage blocked or bad data: behave as if there was no return
  }
  return null;
}

function writeReturnMark(mark: ReturnMark | null) {
  try {
    if (mark) sessionStorage.setItem(RETURN_KEY, JSON.stringify(mark));
    else sessionStorage.removeItem(RETURN_KEY);
  } catch {
    // The confirming message then just won't survive a refresh
  }
}

// The old browser-only record (before the server tracked payments) is no longer used
try { localStorage.removeItem("givr:pending-publish-payments"); } catch { /* ignore */ }

/** Approved drafts are the only initiatives that can have a publishing payment */
const canHavePayment = (initiative: IndividualInitiativeProps) => initiative.status === "DRAFT" && initiative.reviewStatus === "Approved";

export function useInitiativePayments(
  api: AxiosInstance,
  enabled: boolean,
  initiatives: IndividualInitiativeProps[],
  onPublished: (initiativeId: number) => void,
) {
  const [payments, setPayments] = useState<Record<number, PaymentState>>({});
  const [returnMark, setReturnMark] = useState<ReturnMark | null>(() => readReturnMark());
  // Initiatives we were told are being processed (e.g. publish answered 409), even before the first check
  const [watching, setWatching] = useState<Record<number, number>>({});
  const [clock, setClock] = useState(() => Date.now());
  const onPublishedRef = useRef(onPublished);
  useEffect(() => { onPublishedRef.current = onPublished; });

  const check = useCallback(async (initiativeId: number) => {
    try {
      const payment = await fetchInitiativePayment(api, initiativeId);
      setPayments((current) => ({ ...current, [initiativeId]: payment ?? "none" }));
      if (payment?.status === "SUCCESSFUL") onPublishedRef.current(initiativeId);
      return payment;
    } catch {
      // Network or server error: keep what we had and try again on the next tick
      return undefined;
    }
  }, [api]);

  /** Called with the id from the Paystack return URL */
  const markReturned = useCallback((initiativeId: number) => {
    const mark = { id: initiativeId, at: Date.now() };
    writeReturnMark(mark);
    setReturnMark(mark);
  }, []);

  /** Start watching an initiative the server says is being processed */
  const watch = useCallback((initiativeId: number) => {
    setWatching((current) => ({ ...current, [initiativeId]: Date.now() }));
    setPayments((current) => ({ ...current, [initiativeId]: { ...(typeof current[initiativeId] === "object" ? current[initiativeId] as InitiativePayment : {}), status: "ONGOING" } }));
  }, []);

  // First look: one status check per approved draft (others can't have a publishing payment)
  const candidateKey = initiatives.filter(canHavePayment).map((initiative) => initiative.id).join(",");
  useEffect(() => {
    if (!enabled || !candidateKey) return;
    for (const id of candidateKey.split(",").map(Number)) void check(id);
  }, [enabled, candidateKey, check]);

  const returnActive = returnMark != null && clock - returnMark.at < RETURN_CONFIRM_WINDOW_MS;

  // What still needs watching: anything processing, plus the one we just came back from Paystack for
  const watchKey = useMemo(() => {
    const ids = new Set<number>();
    for (const [id, payment] of Object.entries(payments)) if (payment !== "none" && payment.status === "ONGOING") ids.add(Number(id));
    for (const id of Object.keys(watching)) {
      const payment = payments[Number(id)];
      if (!(payment !== "none" && payment && (payment.status === "SUCCESSFUL" || payment.status === "FAILED"))) ids.add(Number(id));
    }
    if (returnActive && returnMark) {
      const payment = payments[returnMark.id];
      if (!(payment !== "none" && payment && (payment.status === "SUCCESSFUL" || payment.status === "FAILED"))) ids.add(returnMark.id);
    }
    return [...ids].sort((a, b) => a - b).join(",");
  }, [payments, watching, returnActive, returnMark]);

  useEffect(() => {
    if (!enabled || !watchKey) return;
    const ids = watchKey.split(",").map(Number);
    const startedAt = Date.now();
    let cancelled = false;
    let running = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = async () => {
      if (cancelled || running) return;
      running = true;
      if (timer) clearTimeout(timer);
      await Promise.all(ids.map((id) => check(id)));
      running = false;
      if (cancelled) return;
      setClock(Date.now());
      timer = setTimeout(() => void tick(), pollDelay(startedAt));
    };
    // Coming back to this tab (e.g. from the Paystack tab) checks straight away
    const onVisible = () => { if (document.visibilityState === "visible") void tick(); };
    document.addEventListener("visibilitychange", onVisible);
    timer = setTimeout(() => void tick(), 1500);
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [enabled, watchKey, check]);

  // Let the "confirming" window run out even when nothing else re-renders the page
  useEffect(() => {
    if (!returnMark) return;
    const remaining = returnMark.at + RETURN_CONFIRM_WINDOW_MS - Date.now();
    if (remaining <= 0) { writeReturnMark(null); return; }
    const timer = setTimeout(() => { setClock(Date.now()); writeReturnMark(null); }, remaining + 50);
    return () => clearTimeout(timer);
  }, [returnMark]);

  /** True while we're waiting for Paystack's answer after the creator came back from checkout */
  const isConfirming = useCallback((initiativeId: number) => {
    const payment = payments[initiativeId];
    if (payment !== "none" && payment?.status === "ONGOING") return true;
    const justReturned = returnActive && returnMark?.id === initiativeId;
    return justReturned && !(payment !== "none" && payment && (payment.status === "SUCCESSFUL" || payment.status === "FAILED"));
  }, [payments, returnActive, returnMark]);

  return { payments, check, markReturned, watch, isConfirming, returnedId: returnActive ? returnMark?.id ?? null : null };
}
