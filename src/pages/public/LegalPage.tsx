import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Printer } from "lucide-react";
import { PublicLayout } from "../../components/site/PublicLayout";
import { LegalBody } from "../../components/site/LegalMarkdown";
import { parseLegalMarkdown } from "../../utils/legalMarkdown";
import privacyPolicy from "../../content/legal/privacy-policy.md?raw";
import termsAndConditions from "../../content/legal/terms-and-conditions.md?raw";

const DOCUMENTS = {
  privacy: { source: privacyPolicy, tab: "Privacy Policy", other: { to: "/terms", label: "Terms and Conditions" } },
  terms: { source: termsAndConditions, tab: "Terms and Conditions", other: { to: "/privacy", label: "Privacy Policy" } },
} as const;

/** The section nearest the top of the screen, for highlighting it in the contents */
function useActiveSection(ids: string[]) {
  const [active, setActive] = useState(ids[0] ?? "");
  useEffect(() => {
    if (!ids.length || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((entry) => entry.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-80px 0px -70% 0px" },
    );
    ids.forEach((id) => { const el = document.getElementById(id); if (el) observer.observe(el); });
    return () => observer.disconnect();
  }, [ids]);
  return active;
}

export default function LegalPage({ document: which }: { document: keyof typeof DOCUMENTS }) {
  const doc = DOCUMENTS[which];
  const parsed = useMemo(() => parseLegalMarkdown(doc.source), [doc.source]);
  const sections = useMemo(() => parsed.headings.filter((h) => h.level === 2), [parsed]);
  const active = useActiveSection(useMemo(() => sections.map((s) => s.id), [sections]));

  const contents = (
    <ol className="space-y-1 text-sm">
      {sections.map((section) => (
        <li key={section.id}>
          <a
            href={`#${section.id}`}
            aria-current={active === section.id ? "location" : undefined}
            className={`block rounded-md border-l-2 px-3 py-1.5 leading-snug transition ${
              active === section.id
                ? "border-[#1877F2] bg-[#EAF3FF] font-semibold text-[#1360c4]"
                : "border-transparent text-gray-600 hover:bg-gray-50 hover:text-gray-900"
            }`}
          >
            {section.text}
          </a>
        </li>
      ))}
    </ol>
  );

  return (
    <PublicLayout title={doc.tab}>
      <section className="border-b border-gray-100 bg-[#F7FAFC]">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
          <p className="text-sm font-semibold uppercase tracking-wider text-[#1877F2]">Legal</p>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-gray-900 sm:text-5xl">{parsed.title}</h1>
          <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm text-gray-600">
            {parsed.updated && <span>{parsed.updated}</span>}
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 font-medium text-[#1877F2] hover:underline print:hidden"
            >
              <Printer size={16} aria-hidden="true" />
              Print or save as PDF
            </button>
            <Link to={doc.other.to} className="font-medium text-[#1877F2] hover:underline print:hidden">
              Read our {doc.other.label}
            </Link>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:grid lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-12 lg:px-8 lg:py-14">
        <aside className="print:hidden">
          <details className="mb-8 rounded-xl border border-gray-200 bg-white lg:hidden">
            <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-gray-900">On this page</summary>
            <div className="border-t border-gray-100 p-2">{contents}</div>
          </details>
          <nav aria-label="On this page" className="sticky top-24 hidden max-h-[calc(100vh-8rem)] overflow-y-auto pr-2 lg:block">
            <p className="mb-3 px-3 text-xs font-semibold uppercase tracking-wider text-gray-500">On this page</p>
            {contents}
          </nav>
        </aside>

        <article className="min-w-0 max-w-3xl text-[0.95rem] leading-7 text-gray-700 sm:text-base">
          <LegalBody blocks={parsed.blocks} />

          <div className="mt-14 rounded-2xl border border-[#1877F2]/20 bg-[#F4F9FF] p-6 print:hidden">
            <h2 className="text-lg font-bold text-gray-900">Questions about this page?</h2>
            <p className="mt-1 text-sm text-gray-600">Our team can explain anything here or help with a request about your data.</p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Link to="#contact" className="inline-flex min-h-11 items-center rounded-lg bg-[#1877F2] px-5 text-sm font-semibold text-white shadow-md hover:bg-[#156cd4]">
                Contact us
              </Link>
              <Link to="#help" className="inline-flex min-h-11 items-center rounded-lg border border-gray-300 bg-white px-5 text-sm font-semibold text-gray-700 hover:bg-gray-100">
                Call or WhatsApp
              </Link>
            </div>
          </div>
        </article>
      </div>
    </PublicLayout>
  );
}
