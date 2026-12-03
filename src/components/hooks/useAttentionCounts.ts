import { useCallback, useEffect, useRef, useState } from "react";

/**
 * "Needs your attention" counts for dashboard tabs (like unread counts in a messaging app):
 * the number is what's still waiting for the user to act on, and drops as they act.
 *
 * Counts are re-read:
 *  - when the dashboard opens,
 *  - right after the user acts anywhere in the app (call notifyAttentionChanged()),
 *  - when the tab or window comes back into focus,
 *  - every minute while the page is visible, to pick up new applications and pledges.
 * The API has no push events for these yet, so new items can take up to a minute to appear.
 */

const ATTENTION_EVENT = "givr:attention-changed";
const REFRESH_EVERY_MS = 60_000;

/** Call after any action that can change a count (accepting an application, publishing, ...) */
export const notifyAttentionChanged = () => window.dispatchEvent(new Event(ATTENTION_EVENT));

export function useAttentionCounts<T>(load: () => Promise<T>, enabled = true) {
  const [data, setData] = useState<T | null>(null);
  const loadRef = useRef(load);
  useEffect(() => { loadRef.current = load; });
  // Only the newest request may update the counts, so a slow older one can't overwrite fresher numbers
  const latest = useRef(0);

  const refresh = useCallback(async () => {
    const request = ++latest.current;
    try {
      const next = await loadRef.current();
      if (request === latest.current) setData(next);
    } catch {
      // Keep the last known counts; the next refresh tries again
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;
    void refresh();
    const onChange = () => void refresh();
    const onVisible = () => { if (document.visibilityState === "visible") void refresh(); };
    window.addEventListener(ATTENTION_EVENT, onChange);
    window.addEventListener("focus", onChange);
    document.addEventListener("visibilitychange", onVisible);
    const timer = setInterval(() => { if (document.visibilityState === "visible") void refresh(); }, REFRESH_EVERY_MS);
    return () => {
      window.removeEventListener(ATTENTION_EVENT, onChange);
      window.removeEventListener("focus", onChange);
      document.removeEventListener("visibilitychange", onVisible);
      clearInterval(timer);
    };
  }, [enabled, refresh]);

  return { data, refresh };
}
