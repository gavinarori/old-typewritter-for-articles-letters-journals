import { displayTitle, TYPE_LABEL, type DocMeta } from "./types";
import { longDate } from "./stats";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Typists mark emphasis by hand: _underscored_, *starred*, **doubled**. */
function inline(s: string): string {
  return esc(s)
    .replace(/\*\*(?=\S)([^*]+?)(?<=\S)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[\s(“"'])_(?=\S)([^_]+?)(?<=\S)_(?=$|[\s).,;:!?”"'])/g, "$1<em>$2</em>")
    .replace(/(^|[\s(“"'])\*(?=\S)([^*]+?)(?<=\S)\*(?=$|[\s).,;:!?”"'])/g, "$1<em>$2</em>");
}

const blocks = (text: string) => text.replace(/\r/g, "").split(/\n[ \t]*\n+/).map((b) => b.replace(/\s+$/, "")).filter((b) => b.trim());

export function toPlain(doc: DocMeta, text: string): string {
  return `${displayTitle(doc)}\n${longDate(doc.createdAt)}\n\n${text.trimEnd()}\n`;
}

export function toMarkdown(doc: DocMeta, text: string, opts: { heading?: boolean } = { heading: true }): string {
  const body = blocks(text)
    .map((b) => b.split("\n").map((l) => l.trimEnd().replace(/^(\d+)\)/, "$1\\)")).join("  \n"))
    .join("\n\n");
  if (!opts.heading) return body + "\n";
  const tags = doc.tags.length ? `\n\n${doc.tags.map((t) => `#${t.replace(/\s+/g, "-")}`).join(" ")}` : "";
  return `# ${displayTitle(doc)}\n\n*${longDate(doc.createdAt)}*\n\n${body}${tags}\n`;
}

export function toHtml(doc: DocMeta, text: string, opts: { heading?: boolean } = { heading: true }): string {
  const body = blocks(text)
    .map((b) => {
      const h = /^(#{1,3})\s+(.+)$/.exec(b);
      if (h) return `<h${h[1].length + 1}>${inline(h[2])}</h${h[1].length + 1}>`;
      const lines = b.split("\n");
      if (lines.every((l) => /^\s*[-•]\s+/.test(l))) return `<ul>${lines.map((l) => `<li>${inline(l.replace(/^\s*[-•]\s+/, ""))}</li>`).join("")}</ul>`;
      if (lines.every((l) => /^\s*>\s?/.test(l))) return `<blockquote><p>${lines.map((l) => inline(l.replace(/^\s*>\s?/, ""))).join("<br>")}</p></blockquote>`;
      return `<p>${lines.map((l) => inline(l.trim())).join("<br>")}</p>`;
    })
    .join("\n");
  return opts.heading ? `<h1>${esc(displayTitle(doc))}</h1>\n<p><em>${longDate(doc.createdAt)}</em></p>\n${body}` : body;
}

export function fileStem(doc: DocMeta): string {
  const s = displayTitle(doc).normalize("NFKD").replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "").toLowerCase().slice(0, 60);
  return s || TYPE_LABEL[doc.type].one.toLowerCase();
}

export function download(name: string, mime: string, body: string) {
  const url = URL.createObjectURL(new Blob([body], { type: `${mime};charset=utf-8` }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function legacyCopy(text: string): boolean {
  const back = document.activeElement as HTMLElement | null;
  const t = document.createElement("textarea");
  t.value = text;
  t.style.cssText = "position:fixed;inset:0 auto auto 0;opacity:0";
  document.body.append(t);
  t.select();
  let ok = false;
  try { ok = document.execCommand("copy"); } catch { ok = false; }
  t.remove();
  back?.focus?.();
  return ok;
}

export async function copyPlain(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return legacyCopy(text);
  }
}

/** Resolves to what actually landed on the clipboard. */
export async function copyFormatted(html: string, plain: string): Promise<"formatted" | "plain" | false> {
  try {
    if (typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
      await navigator.clipboard.write([
        new ClipboardItem({ "text/html": new Blob([html], { type: "text/html" }), "text/plain": new Blob([plain], { type: "text/plain" }) }),
      ]);
      return "formatted";
    }
  } catch { /* try the older way */ }
  const node = document.createElement("div");
  node.innerHTML = html;
  node.style.cssText = "position:fixed;left:-9999px;top:0;white-space:normal;background:#fff;color:#000";
  document.body.append(node);
  const sel = getSelection();
  const r = document.createRange();
  r.selectNodeContents(node);
  sel?.removeAllRanges();
  sel?.addRange(r);
  let ok = false;
  try { ok = document.execCommand("copy"); } catch { ok = false; }
  sel?.removeAllRanges();
  node.remove();
  if (ok) return "formatted";
  return (await copyPlain(plain)) ? "plain" : false;
}

export type Destination = "medium" | "devto" | "hashnode" | "linkedin" | "wordpress" | "substack";

export interface DestinationSpec {
  id: Destination;
  name: string;
  /** What the editor there accepts best. */
  format: "formatted" | "markdown";
  /** True when the editor has its own title field, so the title is left out of the paste. */
  site?: { label: string; placeholder: string };
  url: (site?: string) => string;
  then: string;
}

const host = (s: string) => s.trim().replace(/^https?:\/\//, "").replace(/\/.*$/, "");

export const DESTINATIONS: DestinationSpec[] = [
  { id: "medium", name: "Medium", format: "formatted", url: () => "https://medium.com/new-story", then: "Paste into the new story." },
  { id: "devto", name: "Dev.to", format: "markdown", url: () => "https://dev.to/new", then: "Paste into the post body. It reads Markdown." },
  { id: "hashnode", name: "Hashnode", format: "markdown", url: () => "https://hn.new", then: "Paste into the draft. It reads Markdown." },
  { id: "linkedin", name: "LinkedIn", format: "formatted", url: () => "https://www.linkedin.com/article/new/", then: "Paste into the article body." },
  {
    id: "wordpress", name: "WordPress", format: "formatted", site: { label: "Your site, if you host it yourself", placeholder: "example.com" },
    url: (s) => (s && host(s) ? `https://${host(s)}/wp-admin/post-new.php` : "https://wordpress.com/post"), then: "Paste into the first block.",
  },
  {
    id: "substack", name: "Substack", format: "formatted", site: { label: "Your publication", placeholder: "yourname.substack.com" },
    url: (s) => {
      const h = s ? host(s) : "";
      return h ? `https://${h.includes(".") ? h : `${h}.substack.com`}/publish/post?type=newsletter` : "https://substack.com/home";
    },
    then: "Paste into the post.",
  },
];
