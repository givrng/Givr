import { CheckCircle2, Clock3, Loader2, X } from "lucide-react";

export type PublishNoticeState =
  /** Payment started, server hasn't confirmed yet */
  | { kind: "confirming"; title?: string }
  /** Still unconfirmed after a couple of minutes: probably abandoned, or Paystack is slow */
  | { kind: "delayed"; title?: string }
  | { kind: "published"; title?: string };

/**
 * Status banner for a paid publish. The Paystack redirect only means the creator left the checkout,
 * so the outcome shown here comes from the initiative's real status (see usePendingPublishPayments).
 */
export const PublishReturnNotice: React.FC<{ notice: PublishNoticeState; onDismiss?: () => void }> = ({ notice, onDismiss }) => {
  const name = notice.title ? `"${notice.title}"` : "Your initiative";
  const content = {
    confirming: {
      icon: <Loader2 size={18} className="animate-spin" aria-hidden />,
      tone: "border-blue-200 bg-blue-50 text-blue-900",
      text: `Confirming your payment for ${notice.title ? name : "your initiative"}. It goes live automatically as soon as Paystack confirms, usually within a minute. You don't need to pay again.`,
    },
    delayed: {
      icon: <Clock3 size={18} aria-hidden />,
      tone: "border-amber-200 bg-amber-50 text-amber-900",
      text: `We're still waiting for Paystack to confirm the payment for ${notice.title ? name : "your initiative"}. If you paid, it will go live automatically, so please don't pay again. If you closed the payment page before paying, use Resume payment.`,
    },
    published: {
      icon: <CheckCircle2 size={18} aria-hidden />,
      tone: "border-green-200 bg-green-50 text-green-900",
      text: `Payment confirmed. ${name} is live, and volunteers can now find it and apply.`,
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
