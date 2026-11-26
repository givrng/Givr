import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlertTriangle, BadgeCheck, Clock3, Loader2, RefreshCw } from "lucide-react";
import useAuthFetch from "../components/hooks/useAuthFetch";
import { getVerificationState, VERIFY_IDENTITY_PATH, type VerificationState } from "../utils/verification";

type Role = "volunteer" | "organization";

/**
 * Where Paystack sends people after paying the verification fee.
 *
 * Paystack appends ?trxref=&reference=, but those prove nothing: anyone can type them.
 * The source of truth is our own API, which only moves the status once Paystack's webhook
 * confirms the payment and the ID check runs. So this page polls the profile, with backoff,
 * until the status settles or we stop waiting.
 */
const POLL_DELAYS_MS = [1500, 2500, 4000, 6000, 8000, 10000, 15000, 15000, 20000, 20000];

type Phase = "checking" | VerificationState | "error";

const readStatus = async (role: Role, get: (url: string) => Promise<{ data: unknown }>): Promise<VerificationState> => {
  const { data } = await get("/profile");
  if (role === "volunteer") {
    return getVerificationState((data as { verificationStatus?: string | null })?.verificationStatus);
  }
  const org = (data as { organization?: { status?: string | null; reviewStatus?: string | null } })?.organization;
  if (org?.reviewStatus === "Rejected") return "failed";
  return getVerificationState(org?.status);
};

const COPY: Record<Role, { dashboard: string; retry: string; verifiedCta: { label: string; to: string } }> = {
  volunteer: {
    dashboard: "/volunteer",
    retry: VERIFY_IDENTITY_PATH,
    verifiedCta: { label: "Create your first initiative", to: "/individual/create-initiative" },
  },
  organization: {
    dashboard: "/organization",
    retry: "/organization",
    verifiedCta: { label: "Go to your dashboard", to: "/organization" },
  },
};

export const VerificationCompletePage = ({ role }: { role: Role }) => {
  const { API } = useAuthFetch(role);
  const navigate = useNavigate();
  const [phase, setPhase] = useState<Phase>("checking");
  const [gaveUp, setGaveUp] = useState(false);
  const runId = useRef(0);

  const poll = useCallback(async () => {
    const id = ++runId.current;
    setGaveUp(false);
    setPhase("checking");
    for (let attempt = 0; attempt <= POLL_DELAYS_MS.length; attempt++) {
      if (id !== runId.current) return; // unmounted or restarted
      try {
        const state = await readStatus(role, (url) => API().get(url));
        if (id !== runId.current) return;
        // Verified and failed are final; anything else may still change once the webhook lands
        if (state === "verified" || state === "failed") { setPhase(state); return; }
        setPhase(state);
      } catch {
        if (id !== runId.current) return;
        setPhase("error");
      }
      if (attempt === POLL_DELAYS_MS.length) break;
      await new Promise((resolve) => setTimeout(resolve, POLL_DELAYS_MS[attempt]));
    }
    if (id === runId.current) setGaveUp(true);
  }, [API, role]);

  useEffect(() => {
    // The payment reference isn't needed here; keep it out of the address bar, history and referrers
    if (window.location.search) window.history.replaceState(null, "", window.location.pathname);
    void poll();
    return () => { runId.current++; };
  }, [poll]);

  const copy = COPY[role];
  const accent = role === "volunteer" ? "bg-[#1A73E8] hover:bg-[#155FC0]" : "bg-[#34A853] hover:bg-[#2C8E46]";
  const stillWorking = !gaveUp && phase !== "verified" && phase !== "failed";

  let icon = <Loader2 size={40} className="animate-spin text-[#1A73E8]" aria-hidden />;
  let title = "Confirming your payment…";
  let body = "This usually takes less than a minute. Please keep this page open.";

  if (phase === "verified") {
    icon = <BadgeCheck size={44} className="text-[#34A853]" aria-hidden />;
    title = role === "volunteer" ? "You're verified" : "Your organization is verified";
    body = role === "volunteer"
      ? "Your identity has been confirmed. You can now create and publish initiatives."
      : "Your organization has been confirmed. You can now publish projects.";
  } else if (phase === "failed") {
    icon = <AlertTriangle size={44} className="text-red-600" aria-hidden />;
    title = "We couldn't verify your details";
    body = role === "volunteer"
      ? "The details didn't match your ID. Check that your name is entered exactly as it appears on your ID, then try again."
      : "Your verification was not approved. Check your organization and contact details, then try again.";
  } else if (phase === "in_review") {
    icon = stillWorking ? icon : <Clock3 size={44} className="text-amber-600" aria-hidden />;
    title = stillWorking ? "Payment received. Checking your details…" : "Payment received. Your verification is in review";
    body = stillWorking
      ? "We're checking your ID now. This usually takes a minute or two."
      : "This is taking longer than usual. You can leave this page; your profile will show the result once it's done.";
  } else if (gaveUp && phase === "unverified") {
    icon = <Clock3 size={44} className="text-amber-600" aria-hidden />;
    title = "We haven't received your payment confirmation yet";
    body = "If you completed the payment, it can take a few minutes to reach us, so check again shortly. If you closed the payment page before paying, start verification again.";
  } else if (phase === "error" && gaveUp) {
    icon = <AlertTriangle size={44} className="text-red-600" aria-hidden />;
    title = "We couldn't check your verification status";
    body = "Check your connection and try again. If you've paid, your payment is safe; the status will update on your profile.";
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F6F8FA] px-4 py-12">
      <section className="w-full max-w-md rounded-2xl border border-[#DDE3E8] bg-white p-8 text-center shadow-sm" aria-live="polite" aria-busy={stillWorking}>
        <div className="flex justify-center">{icon}</div>
        <h1 className="mt-5 text-xl font-semibold text-[#323338]">{title}</h1>
        <p className="mt-2 text-sm leading-6 text-[#676879]">{body}</p>

        <div className="mt-7 flex flex-col gap-2">
          {phase === "verified" && (
            <button type="button" onClick={() => navigate(copy.verifiedCta.to, { replace: true })} className={`rounded-lg px-5 py-3 text-sm font-semibold text-white ${accent}`}>
              {copy.verifiedCta.label}
            </button>
          )}
          {phase === "failed" && (
            <button type="button" onClick={() => navigate(copy.retry, { replace: true })} className={`rounded-lg px-5 py-3 text-sm font-semibold text-white ${accent}`}>
              Try again
            </button>
          )}
          {gaveUp && phase !== "verified" && phase !== "failed" && (
            <button type="button" onClick={() => void poll()} className={`inline-flex items-center justify-center gap-2 rounded-lg px-5 py-3 text-sm font-semibold text-white ${accent}`}>
              <RefreshCw size={16} aria-hidden /> Check again
            </button>
          )}
          {gaveUp && phase === "unverified" && (
            <button type="button" onClick={() => navigate(copy.retry, { replace: true })} className="rounded-lg border border-[#DDE3E8] px-5 py-3 text-sm font-semibold text-[#323338] hover:bg-gray-50">
              Start verification again
            </button>
          )}
          <button type="button" onClick={() => navigate(copy.dashboard, { replace: true })} className="rounded-lg px-5 py-3 text-sm font-semibold text-[#676879] hover:bg-gray-50">
            Go to dashboard
          </button>
        </div>
      </section>
    </main>
  );
};

export default VerificationCompletePage;
