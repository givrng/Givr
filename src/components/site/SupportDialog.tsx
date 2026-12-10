import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Check, Copy, ExternalLink, Mail, MessageCircle, Phone } from "lucide-react";
import { Dialog, DialogBody } from "../Dialog";
import {
  SUPPORT_EMAIL,
  SUPPORT_PHONE_DISPLAY,
  SUPPORT_PHONE_TEL,
  SUPPORT_WHATSAPP_URL,
  supportGmailUrl,
  supportMailto,
} from "../../utils/contact";

export type SupportView = "contact" | "help";

/** What people most often write about. The choice fills in the email's subject and shows one tip. */
const TOPICS = [
  { label: "General question", tip: "" },
  { label: "Account or sign-in", tip: "Write from the email address on your Givr account, so we can find it." },
  { label: "Verification or payment", tip: "Include your payment's transaction reference if you have one." },
  { label: "Report a concern", tip: "Include a link to the project, initiative or profile involved." },
  { label: "Privacy or data request", tip: "Write from the email address on your Givr account. We may need to confirm it's you before acting." },
  { label: "Partnership or press", tip: "" },
] as const;

/** Copies text, and says so for two seconds. Returns false if the browser refused. */
function useCopy() {
  const [copied, setCopied] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(text);
      setFailed(false);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(null), 2000);
    } catch {
      setFailed(true);
    }
  };
  return { copied, failed, copy };
}

const CopyButton: React.FC<{ text: string; label: string; copyState: ReturnType<typeof useCopy> }> = ({ text, label, copyState }) => {
  const done = copyState.copied === text;
  return (
    <button
      type="button"
      onClick={() => copyState.copy(text)}
      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-gray-300 bg-white px-4 text-sm font-semibold text-gray-700 transition hover:bg-gray-100"
    >
      {done ? <Check size={16} className="text-green-600" aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
      {done ? "Copied" : label}
    </button>
  );
};

function ContactView({ onSwitch }: { onSwitch: () => void }) {
  const [topic, setTopic] = useState<(typeof TOPICS)[number]>(TOPICS[0]);
  const copyState = useCopy();

  return (
    <>
      <fieldset>
        <legend className="text-sm font-semibold text-gray-900">What's it about?</legend>
        <div className="mt-3 flex flex-wrap gap-2">
          {TOPICS.map((item) => {
            const active = item.label === topic.label;
            return (
              <label
                key={item.label}
                className={`cursor-pointer rounded-full border px-3.5 py-2 text-sm transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[#1877F2]/40 ${
                  active ? "border-[#1877F2] bg-[#EAF3FF] font-semibold text-[#1360c4]" : "border-gray-300 text-gray-700 hover:bg-gray-50"
                }`}
              >
                <input type="radio" name="support-topic" className="sr-only" checked={active} onChange={() => setTopic(item)} />
                {item.label}
              </label>
            );
          })}
        </div>
      </fieldset>

      <div className="mt-6 rounded-2xl border border-gray-200 bg-slate-50 p-5">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#DAF0FF] text-[#1877F2]">
            <Mail size={20} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-medium uppercase tracking-wide text-gray-500">Email us at</p>
            <p className="select-all break-all text-lg font-bold text-gray-900">{SUPPORT_EMAIL}</p>
          </div>
        </div>
        {topic.tip && <p className="mt-4 text-sm text-gray-600">{topic.tip}</p>}
        <div className="mt-5 space-y-3">
          <a
            href={supportMailto(`Givr: ${topic.label}`)}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#1877F2] px-4 text-sm font-semibold text-white shadow-md transition hover:bg-[#156cd4]"
          >
            <Mail size={16} aria-hidden="true" />
            Open email app
          </a>
          <div className="grid gap-3 sm:grid-cols-2">
            <a
              href={supportGmailUrl(`Givr: ${topic.label}`)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-gray-300 bg-white px-4 text-sm font-semibold text-gray-700 transition hover:bg-gray-100"
            >
              <ExternalLink size={16} aria-hidden="true" />
              Open in Gmail
            </a>
            <CopyButton text={SUPPORT_EMAIL} label="Copy email address" copyState={copyState} />
          </div>
        </div>
        <p className="mt-3 text-xs text-gray-500" aria-live="polite">
          {copyState.failed
            ? "Your browser didn't allow copying. Select the address above and copy it."
            : "No email app on this device? Open in Gmail, or copy the address and write from any email service."}
        </p>
      </div>

      <p className="mt-6 text-sm text-gray-600">
        Prefer to talk?{" "}
        <button type="button" onClick={onSwitch} className="font-semibold text-[#1877F2] hover:underline">
          Call or WhatsApp us
        </button>
      </p>
    </>
  );
}

function HelpView({ onSwitch, onClose }: { onSwitch: () => void; onClose: () => void }) {
  const copyState = useCopy();
  const channel =
    "flex min-h-16 items-center gap-4 rounded-2xl border border-gray-200 bg-white p-4 text-left transition hover:border-[#1877F2] hover:shadow-md";

  return (
    <>
      <p className="text-sm text-gray-600">Talk to the Givr team about your account, verification, payments, projects or initiatives.</p>

      <div className="mt-5 grid gap-3">
        <a href={SUPPORT_WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className={channel}>
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-green-50 text-[#25D366]">
            <MessageCircle size={22} aria-hidden="true" />
          </span>
          <span className="min-w-0">
            <span className="block font-semibold text-gray-900">Chat on WhatsApp</span>
            <span className="block text-sm text-gray-500">Send us a message on {SUPPORT_PHONE_DISPLAY}</span>
          </span>
        </a>
        <a href={SUPPORT_PHONE_TEL} className={channel}>
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#DAF0FF] text-[#1877F2]">
            <Phone size={20} aria-hidden="true" />
          </span>
          <span className="min-w-0">
            <span className="block font-semibold text-gray-900">Call {SUPPORT_PHONE_DISPLAY}</span>
            <span className="block text-sm text-gray-500">Speak to someone on the Givr team</span>
          </span>
        </a>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <CopyButton text="+2349127722440" label="Copy phone number" copyState={copyState} />
        <span className="text-xs text-gray-500" aria-live="polite">
          {copyState.failed ? "Your browser didn't allow copying. The number is shown above." : ""}
        </span>
      </div>

      <p className="mt-6 text-sm text-gray-600">
        Prefer email?{" "}
        <button type="button" onClick={onSwitch} className="font-semibold text-[#1877F2] hover:underline">
          Write to {SUPPORT_EMAIL}
        </button>
      </p>

      <div className="mt-6 border-t border-gray-100 pt-5">
        <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Helpful pages</p>
        <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm">
          <li><Link to="/about" onClick={onClose} className="font-medium text-[#1877F2] hover:underline">About Givr</Link></li>
          <li><Link to="/terms" onClick={onClose} className="font-medium text-[#1877F2] hover:underline">Terms and Conditions</Link></li>
          <li><Link to="/privacy" onClick={onClose} className="font-medium text-[#1877F2] hover:underline">Privacy Policy</Link></li>
        </ul>
      </div>
    </>
  );
}

/** "Contact us" (email first) and "Help Center" (WhatsApp and phone first) in one popup; each links to the other */
export function SupportDialog({ view, onClose }: { view: SupportView; onClose: () => void }) {
  const [current, setCurrent] = useState<SupportView>(view);
  return (
    <Dialog
      size="md"
      closeOnBackdrop
      onClose={onClose}
      title={current === "contact" ? "Contact us" : "Help Center"}
      description={current === "contact" ? "Send the Givr team an email." : "Reach the Givr team by WhatsApp or phone."}
    >
      <DialogBody>
        {current === "contact" ? (
          <ContactView onSwitch={() => setCurrent("help")} />
        ) : (
          <HelpView onSwitch={() => setCurrent("contact")} onClose={onClose} />
        )}
      </DialogBody>
    </Dialog>
  );
}
