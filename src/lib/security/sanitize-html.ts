import DOMPurify from "isomorphic-dompurify"

const ALLOWED_TAGS = [
  "h2",
  "h3",
  "h4",
  "p",
  "br",
  "strong",
  "em",
  "code",
  "pre",
  "ul",
  "ol",
  "li",
  "blockquote",
  "a",
  "img",
  "figure",
  "figcaption",
  "hr",
  "sub",
  "sup",
]

const ALLOWED_ATTR = ["href", "target", "rel", "src", "alt", "title"]

const SAFE_URI_REGEX = /^(?:https?:\/\/|\/assets\/|\/labs\/|\/blog\/)/i

/**
 * Sanitizes blog HTML & comment content with strict OWASP allowlist parity (BR40, NFR16, AT22).
 * Strips <script>, inline event handlers (onerror/onload), javascript:, data:text/html, and unsafe schemes.
 */
export function sanitizeBlogHtml(dirtyHtml: string): string {
  const cleaned = DOMPurify.sanitize(dirtyHtml, {
    ALLOWED_TAGS,
    ALLOWED_ATTR,
    ALLOW_DATA_ATTR: false,
    ALLOW_UNKNOWN_PROTOCOLS: false,
    ALLOWED_URI_REGEXP: SAFE_URI_REGEX,
    FORBID_TAGS: ["script", "style", "iframe", "object", "embed", "svg", "math", "form", "input"],
    FORBID_ATTR: ["onerror", "onload", "onclick", "onmouseover", "style"],
  })

  // Guarantee external links carry noopener noreferrer and target="_blank" without duplicating attrs
  return cleaned.replace(
    /<a\b([^>]*?)\bhref="(https?:\/\/[^"]+)"([^>]*)>/gi,
    (_match, before: string, url: string, after: string) => {
      const cleanedAttrs = `${before} ${after}`
        .replace(/\s*\brel=(?:"[^"]*"|'[^']*')/gi, "")
        .replace(/\s*\btarget=(?:"[^"]*"|'[^']*')/gi, "")
        .trim()
      const extra = cleanedAttrs ? ` ${cleanedAttrs}` : ""
      return `<a href="${url}" rel="noopener noreferrer" target="_blank"${extra}>`
    },
  )
}

/**
 * Plain-text comment sanitizer (UC48): strips ALL HTML tags so pre-moderated comments cannot inject markup.
 */
export function sanitizePlainComment(dirtyText: string): string {
  return DOMPurify.sanitize(dirtyText, { ALLOWED_TAGS: [], ALLOWED_ATTR: [] }).trim()
}
