import { AlertTriangle, CheckCircle2, Loader2, X } from "lucide-react";

export type PublishNoticeState =
  /** Back from Paystack, or the server says the payment is being confirmed */
  | { kind: "confirming"; title?: string }
  /** Paystack reported the payment as failed */
  | { kind: "failed"; title?: string }
  | { kind: "published"; title?: string; paid: boolean };

/**
 * Status banner for publishing. The Paystack redirect only means the creator left the checkout,
 * so what's shown here comes from the server's payment status (see useInitiativePayments).
 */
export const PublishReturnNotice: React.FC<{ notice: PublishNoticeState; onDismiss?: () => void }> = ({ notice, onDismiss }) => {
  const name = notice.title ? `"${notice.title}"` : "Your initiative";
  const target = notice.title ? `"${notice.title}"` : "your initiative";
  const content = {
    confirming: {
      icon: <Loader2 size={18} className="animate-spin" aria-hidden />,
      tone: "border-blue-200 bg-blue-50 text-blue-900",
      text: `Confirming your payment for ${target}. It goes live automatically as soon as it's confirmed, usually within a minute. You don't need to pay again.`,
    },
    failed: {
      icon: <AlertTriangle size={18} aria-hidden />,
      tone: "border-red-200 bg-red-50 text-red-900",
      text: `The payment for ${target} didn't go through, so it hasn't been published. You haven't been charged for it. Use Try again to pay.`,
    },
    published: {
      icon: <CheckCircle2 size={18} aria-hidden />,
      tone: "border-green-200 bg-green-50 text-green-900",
      text: `${notice.kind === "published" && notice.paid ? "Payment confirmed. " : ""}${name} is live, and volunteers can now find it and apply.`,
    },
  }[notice.kind];

  return (
    <div role="status" aria-live="polite" className={`flex items-start gap-3 rounded-md border px-4 py-3 text-sm ${content.tone}`}>
      <span className="mt-0.5 shrink-0">{content.icon}</span>
      <p className="flex-1 leading-6">{content.text}</p>
      {onDismiss && (
        <button type="button" onClick={onDismiss} aria-label="Dismiss" className="shrink-0 rounded p-1 hover:bg-black/5"><X size={16} /></button>
      )}
    </div>
  );
};
