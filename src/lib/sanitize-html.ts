/**
 * Minimal allowlist sanitizer for the rich-text notes a practitioner types in the
 * prescription editor (contentEditable → HTML) and that is later rendered with
 * dangerouslySetInnerHTML on patient and practitioner pages.
 *
 * Works on server and client (no DOM needed). Only plain formatting tags are kept,
 * every attribute is dropped (so no on* handlers, href/src or style), dangerous
 * elements are removed with their content, and any other markup is escaped as text.
 */
const ALLOWED_TAGS = new Set([
  "b", "strong", "i", "em", "u", "s", "strike", "p", "br", "div", "span",
  "ul", "ol", "li", "h1", "h2", "h3", "h4", "h5", "h6", "blockquote", "hr", "sub", "sup",
]);

const VOID_TAGS = new Set(["br", "hr"]);

const DANGEROUS_BLOCKS =
  /<(script|style|iframe|frame|object|embed|template|noscript|textarea|title|xmp|svg|math|select|form)\b[\s\S]*?<\/\1\s*>/gi;

const ESCAPES: Record<string, string> = { "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

export function sanitizeRichText(html: string | null | undefined): string {
  if (!html) return "";
  const withoutBlocks = String(html).replace(DANGEROUS_BLOCKS, "");
  return withoutBlocks.replace(
    /<!--[\s\S]*?-->|<(\/?)([a-zA-Z][a-zA-Z0-9]*)\b[^>]*>|[<>"']/g,
    (match, slash: string | undefined, tag: string | undefined) => {
      if (match.startsWith("<!--")) return "";
      if (tag) {
        const name = tag.toLowerCase();
        if (!ALLOWED_TAGS.has(name)) return "";
        if (VOID_TAGS.has(name)) return slash ? "" : `<${name}>`;
        return `<${slash ? "/" : ""}${name}>`;
      }
      return ESCAPES[match] ?? "";
    },
  );
}
