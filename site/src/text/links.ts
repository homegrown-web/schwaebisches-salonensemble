/** A run of plain text, or an address to render as a link. */
export type TextPart =
  { readonly text: string } | { readonly email: string } | { readonly url: string };

// A web address runs to the next space or typographic quote; an e-mail
// address never ends in a dot.
const LINK = /(https?:\/\/[^\s<>"“”„«»‘’‚…]+)|([\w.+-]+@[\w-]+(?:\.[\w-]+)+)/g;

/**
 * Drops punctuation that ends the sentence or clause, not the address. A
 * closing bracket stays when the address opened it, as in `…/X_(Y)`.
 */
function trimUrl(url: string): string {
  let end = url.length;
  for (;;) {
    const char = url[end - 1];
    const body = url.slice(0, end);
    const unbalanced = body.split(")").length > body.split("(").length;
    if (char && (".,;:!?".includes(char) || (char === ")" && unbalanced))) end -= 1;
    else return body;
  }
}

/**
 * Splits `text` into plain runs, web addresses and e-mail addresses, in order,
 * so a page can link each address without HTML in the content (#158, #173).
 * Punctuation right after an address stays text.
 */
export function splitLinks(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let last = 0;
  for (const match of text.matchAll(LINK)) {
    const [, rawUrl, email] = match;
    const start = match.index;
    const url = rawUrl && trimUrl(rawUrl);
    if (url === "https://" || url === "http://") continue;
    if (start > last) parts.push({ text: text.slice(last, start) });
    parts.push(url ? { url } : { email: email as string });
    last = start + (url ?? (email as string)).length;
  }
  if (last < text.length) parts.push({ text: text.slice(last) });
  return parts;
}
