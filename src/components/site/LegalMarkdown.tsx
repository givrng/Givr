import { Fragment, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { SUPPORT_PHONE_TEL } from "../../utils/contact";
import type { Block } from "../../utils/legalMarkdown";

const linkClass = "font-medium text-[#1877F2] underline decoration-[#1877F2]/30 underline-offset-2 hover:decoration-[#1877F2]";
const INLINE = /\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)\s]+)\)|([\w.+-]+@[\w-]+(?:\.[\w-]+)+)|((?:https?:\/\/)?www\.[\w-]+(?:\.[\w-]+)+)|(\+234 ?9127722440)/g;

/** Bold, links, and auto-linked email / website / phone inside one line of text */
function Inline({ text }: { text: string }) {
  const parts: ReactNode[] = [];
  let last = 0;
  for (const match of text.matchAll(INLINE)) {
    const at = match.index ?? 0;
    if (at > last) parts.push(text.slice(last, at));
    const [whole, bold, label, href, email, site, phone] = match;
    const key = `${at}-${whole}`;
    if (bold !== undefined) parts.push(<strong key={key} className="font-semibold text-gray-900"><Inline text={bold} /></strong>);
    else if (label !== undefined && href) {
      parts.push(href.startsWith("/")
        ? <Link key={key} to={href} className={linkClass}>{label}</Link>
        : <a key={key} href={href} className={linkClass} target="_blank" rel="noopener noreferrer">{label}</a>);
    } else if (email) parts.push(<a key={key} href={`mailto:${email}`} className={linkClass}>{email}</a>);
    else if (site) parts.push(<a key={key} href={site.startsWith("http") ? site : `https://${site}`} className={linkClass} target="_blank" rel="noopener noreferrer">{site}</a>);
    else if (phone) parts.push(<a key={key} href={SUPPORT_PHONE_TEL} className={linkClass}>{phone}</a>);
    last = at + whole.length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return <>{parts}</>;
}

/** The document body. Headings get ids so the table of contents and shared links (#5-third-party-services) land on them */
export function LegalBody({ blocks }: { blocks: Block[] }) {
  return (
    <>
      {blocks.map((block, index) => {
        switch (block.kind) {
          case "h2":
            return (
              <h2 key={index} id={block.id} className="mt-12 scroll-mt-24 border-t border-gray-100 pt-8 text-xl font-bold text-gray-900 first:mt-0 first:border-0 first:pt-0 sm:text-2xl">
                {block.text}
              </h2>
            );
          case "h3":
            return <h3 key={index} id={block.id} className="mt-8 scroll-mt-24 text-base font-semibold text-gray-900 sm:text-lg">{block.text}</h3>;
          case "ul":
            return (
              <ul key={index} className="mt-3 space-y-2 pl-1">
                {block.items.map((item, itemIndex) => (
                  <li key={itemIndex} className="flex gap-3">
                    <span aria-hidden="true" className="mt-[0.6rem] h-1.5 w-1.5 shrink-0 rounded-full bg-[#1877F2]" />
                    <span><Inline text={item} /></span>
                  </li>
                ))}
              </ul>
            );
          case "table":
            return (
              <div key={index} className="mt-4 overflow-x-auto rounded-xl border border-gray-200">
                <table className="w-full min-w-[28rem] border-collapse text-left text-sm">
                  <thead className="bg-slate-50 text-gray-900">
                    <tr>{block.head.map((cell) => <th key={cell} scope="col" className="px-4 py-3 font-semibold">{cell}</th>)}</tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {block.rows.map((row, rowIndex) => (
                      <tr key={rowIndex}>{row.map((cell, cellIndex) => <td key={cellIndex} className="px-4 py-3 align-top"><Inline text={cell} /></td>)}</tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          default:
            return (
              <p key={index} className="mt-4">
                {block.lines.map((line, lineIndex) => (
                  <Fragment key={lineIndex}>
                    {lineIndex > 0 && <br />}
                    <Inline text={line} />
                  </Fragment>
                ))}
              </p>
            );
        }
      })}
    </>
  );
}
