import { useEffect, useState } from "react";
import type { AxiosInstance } from "axios";
import { CheckCircle2, Clock3, Loader2, X } from "lucide-react";
import type { IndividualInitiativeProps, PagedResponse } from "../../interface/interfaces";

// Paystack confirms payments asynchronously and the server then publishes the initiative itself
const POLL_DELAYS_MS = [1500, 3000, 5000, 8000, 13000, 20000];

type State = "checking" | "published" | "waiting" | "error";

/**
 * Shown when the creator comes back from Paystack after paying a publishing fee.
 * The redirect only means they left the checkout, so the real outcome is read from the initiative's status.
 */
export const PublishReturnNotice: React.FC<{ api: AxiosInstance; initiativeId: number; onPublished: () => void; onDismiss: () => void }> = ({ api, initiativeId, onPublished, onDismiss }) => {
  const [state, setState] = useState<State>("checking");
  const [title, setTitle] = useState("");

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const check = async (attempt: number) => {
      try {
        const response = await api.get<PagedResponse<IndividualInitiativeProps>>("/initiative", { params: { status: "ALL", pageNum: 0, pageSize: 200 } });
        if (cancelled) return;
        const initiative = response.data?.content?.find((item) => item.id === initiativeId);
        if (initiative?.title) setTitle(initiative.title);
        if (initiative && initiative.status !== "DRAFT") {
          setState("published");
          onPublished();
          return;
        }
      } catch {
        if (cancelled) return;
        if (attempt >= POLL_DELAYS_MS.length) { setState("error"); return; }
      }
      if (attempt >= POLL_DELAYS_MS.length) { setState("waiting"); return; }
      timer = setTimeout(() => void check(attempt + 1), POLL_DELAYS_MS[attempt]);
    };
    void check(0);
    return () => { cancelled = true; if (timer) clearTimeout(timer); };
    // onPublished only refreshes the list; re-running the poll when it changes would restart it
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, initiativeId]);

  const name = title ? `"${title}"` : "Your initiative";
  const content = {
    checking: { icon: <Loader2 size={18} className="animate-spin" aria-hidden />, tone: "border-blue-200 bg-blue-50 text-blue-900", text: "Checking your payment and publishing your initiative…" },
    published: { icon: <CheckCircle2 size={18} aria-hidden />, tone: "border-green-200 bg-green-50 text-green-900", text: `${name} is live. Volunteers can now find it and apply.` },
    waiting: { icon: <Clock3 size={18} aria-hidden />, tone: "border-amber-200 bg-amber-50 text-amber-900", text: `We haven't received payment confirmation for ${title ? name : "your initiative"} yet. If you paid, it will go live automatically within a few minutes. If you left the payment page, use Publish to try again.` },
    error: { icon: <Clock3 size={18} aria-hidden />, tone: "border-amber-200 bg-amber-50 text-amber-900", text: "We couldn't check your initiative's status. Refresh the page in a moment to see whether it's live." },
  }[state];

  return (
    <div role="status" className={`mb-4 flex items-start gap-3 rounded-md border px-4 py-3 text-sm ${content.tone}`}>
      <span className="mt-0.5 shrink-0">{content.icon}</span>
      <p className="flex-1 leading-6">{content.text}</p>
      {state !== "checking" && (
        <button type="button" onClick={onDismiss} aria-label="Dismiss" className="shrink-0 rounded p-1 hover:bg-black/5"><X size={16} /></button>
      )}
    </div>
  );
};
