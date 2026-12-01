import { useCallback, useEffect, useRef, useState } from "react";
import axios, { type AxiosInstance } from "axios";
import type { IndividualInitiativeProps } from "../../interface/interfaces";

/**
 * Publishing fees that have been started on Paystack but not yet confirmed by the server.
 *
 * Paystack confirms payments asynchronously (webhook), and the server then publishes the initiative itself.
 * Until that happens the initiative is still a DRAFT, so without this record the page would offer "Publish"
 * again and ask for a second payment. While a payment is pending we show "Payment processing" instead,
 * and poll the initiative until it goes live.
 *
 * Kept in localStorage so it survives the Paystack redirect, a refresh and other tabs. It's a UI hint only:
 * the server stays the source of truth (status != DRAFT means published).
 */

const STORAGE_KEY = "givr:pending-publish-payments";
/** How long we treat a started payment as "in progress". After that the creator can try again */
export const PAYMENT_CONFIRMATION_WINDOW_MS = 30 * 60 * 1000;
/** After this long without confirmation the payment was probably abandoned, so we offer to resume it */
export const PAYMENT_RESUME_AFTER_MS = 2 * 60 * 1000;

/** initiative id -> when the creator was sent to Paystack (epoch ms) */
export type PendingPayments = Record<number, number>;

function readStore(now = Date.now()): PendingPayments {
  let parsed: unknown = null;
  try {
    parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
  } catch {
    parsed = null;
  }
  const pending: PendingPayments = {};
  if (parsed && typeof parsed === "object") {
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      const id = Number(key);
      if (Number.isSafeInteger(id) && id > 0 && typeof value === "number" && now - value >= 0 && now - value < PAYMENT_CONFIRMATION_WINDOW_MS) {
        pending[id] = value;
      }
    }
  }
  return pending;
}

function writeStore(pending: PendingPayments) {
  try {
    if (Object.keys(pending).length === 0) localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, JSON.stringify(pending));
  } catch {
    // Private mode or storage blocked: the page still works, it just can't remember the payment across a reload
  }
}

export function markPublishPaymentStarted(initiativeId: number, now = Date.now()) {
  writeStore({ ...readStore(now), [initiativeId]: now });
}

export function clearPublishPayment(initiativeId: number) {
  const pending = readStore();
  if (!(initiativeId in pending)) return;
  delete pending[initiativeId];
  writeStore(pending);
}

/** Polling schedule: quick at first (webhooks usually land within seconds), then backing off */
const pollDelay = (attempt: number) => (attempt < 6 ? 3000 : attempt < 15 ? 8000 : 20000);

/**
 * Tracks pending publishing payments and watches them until the server publishes the initiative.
 * onPublished runs once per initiative that goes live.
 */
export function usePendingPublishPayments(
  api: AxiosInstance,
  enabled: boolean,
  onPublished: (initiative: IndividualInitiativeProps) => void,
) {
  const [pending, setPending] = useState<PendingPayments>(() => readStore());
  // When the record was last read, so the page can tell how long a payment has been waiting
  const [now, setNow] = useState(() => Date.now());
  const sync = useCallback(() => { setPending(readStore()); setNow(Date.now()); }, []);
  const mark = useCallback((initiativeId: number) => { markPublishPaymentStarted(initiativeId); sync(); }, [sync]);
  const clear = useCallback((initiativeId: number) => { clearPublishPayment(initiativeId); sync(); }, [sync]);

  // Another tab (e.g. the one Paystack returned to) can change the record; expired entries drop off on the tick
  useEffect(() => {
    const onStorage = (event: StorageEvent) => { if (event.key === STORAGE_KEY || event.key === null) sync(); };
    window.addEventListener("storage", onStorage);
    const tick = setInterval(sync, 30_000);
    return () => { window.removeEventListener("storage", onStorage); clearInterval(tick); };
  }, [sync]);

  const onPublishedRef = useRef(onPublished);
  useEffect(() => { onPublishedRef.current = onPublished; });

  // A stable key, so the poll restarts only when the set of pending initiatives changes
  const ids = Object.keys(pending).map(Number).sort((a, b) => a - b).join(",");

  useEffect(() => {
    if (!enabled || !ids) return;
    const watched = ids.split(",").map(Number);
    let cancelled = false;
    let running = false;
    let attempt = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const check = async () => {
      if (running || cancelled) return;
      running = true;
      if (timer) clearTimeout(timer);
      await Promise.all(watched.map(async (id) => {
        try {
          const { data } = await api.get<IndividualInitiativeProps>(`/initiative/${id}`);
          if (cancelled) return;
          if (data && data.status && data.status !== "DRAFT") {
            clearPublishPayment(id);
            onPublishedRef.current(data);
          }
        } catch (error) {
          // Deleted or not ours any more: nothing left to wait for. Network errors just retry on the next tick
          const status = axios.isAxiosError(error) ? error.response?.status : undefined;
          if (!cancelled && (status === 404 || status === 400)) clearPublishPayment(id);
        }
      }));
      running = false;
      if (cancelled) return;
      sync();
      timer = setTimeout(() => void check(), pollDelay(attempt++));
    };

    // Coming back to the tab (e.g. from the Paystack tab) checks straight away
    const onVisible = () => { if (document.visibilityState === "visible") void check(); };
    document.addEventListener("visibilitychange", onVisible);
    void check();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [api, enabled, ids, sync]);

  return { pending, now, mark, clear };
}
