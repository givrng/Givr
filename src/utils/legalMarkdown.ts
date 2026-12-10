/**
 * A deliberately small Markdown reader for Givr's legal pages, so a policy update is a text
 * change in src/content/legal and never a code change. It builds React elements (no HTML
 * strings), so nothing in the text can inject markup.
 *
 * Understands: "#" title, "##"/"###" headings, the "**Last updated: …**" line, paragraphs
 * (a line break inside one is kept), "- " lists, "|" tables, **bold**, [text](url), and bare
 * emails, www. addresses and the Givr phone number, which become links.
 */

export type Heading = { id: string; text: string; level: 2 | 3 };

export type Block =
  | { kind: "h2" | "h3"; id: string; text: string }
  | { kind: "p"; lines: string[] }
  | { kind: "ul"; items: string[] }
  | { kind: "table"; head: string[]; rows: string[][] };

export type LegalDocument = { title: string; updated: string; blocks: Block[]; headings: Heading[] };

const slug = (text: string) =>
  text.toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const cells = (row: string) => row.trim().replace(/^\||\|$/g, "").split("|").map((cell) => cell.trim());

export function parseLegalMarkdown(source: string): LegalDocument {
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  const blocks: Block[] = [];
  let title = "";
  let updated = "";

  for (let i = 0; i < lines.length; ) {
    const line = lines[i].trimEnd();
    if (!line.trim()) { i++; continue; }

    if (line.startsWith("# ")) { title = line.slice(2).trim(); i++; continue; }
    const lastUpdated = line.match(/^\*\*(Last updated:[^*]+)\*\*$/);
    if (lastUpdated) { updated = lastUpdated[1].trim(); i++; continue; }

    const heading = line.match(/^(#{2,3}) (.+)$/);
    if (heading) {
      const text = heading[2].trim();
      blocks.push({ kind: heading[1].length === 2 ? "h2" : "h3", id: slug(text), text });
      i++;
      continue;
    }

    if (line.startsWith("- ")) {
      const items: string[] = [];
      while (i < lines.length && lines[i].startsWith("- ")) items.push(lines[i++].slice(2).trim());
      blocks.push({ kind: "ul", items });
      continue;
    }

    if (line.startsWith("|")) {
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        const row = cells(lines[i++]);
        if (!row.every((cell) => /^:?-{3,}:?$/.test(cell))) rows.push(row); // skip the |---| line
      }
      blocks.push({ kind: "table", head: rows[0] ?? [], rows: rows.slice(1) });
      continue;
    }

    const paragraph: string[] = [];
    while (i < lines.length && lines[i].trim() && !/^(#{1,3} |- |\|)/.test(lines[i])) paragraph.push(lines[i++].trim());
    blocks.push({ kind: "p", lines: paragraph });
  }

  const headings = blocks.flatMap((block) =>
    block.kind === "h2" || block.kind === "h3" ? [{ id: block.id, text: block.text, level: block.kind === "h2" ? 2 : 3 } as Heading] : [],
  );
  return { title, updated, blocks, headings };
}
