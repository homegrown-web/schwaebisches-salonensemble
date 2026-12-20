/** A run of plain text, or an address to render as a link. */
export type TextPart =
  { readonly text: string } | { readonly email: string } | { readonly url: string };

// A web address runs to the next space; an e-mail address never ends in a dot.
const LINK = /(https?:\/\/[^\s<>"]+)|([\w.+-]+@[\w-]+(?:\.[\w-]+)+)/g;
// Punctuation that ends the sentence or clause, not the web address.
const TRAILING = /[.,;:!?)]+$/;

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
    const url = rawUrl?.replace(TRAILING, "");
    if (url === "https://" || url === "http://") continue;
    if (start > last) parts.push({ text: text.slice(last, start) });
    parts.push(url ? { url } : { email: email as string });
    last = start + (url ?? (email as string)).length;
  }
  if (last < text.length) parts.push({ text: text.slice(last) });
  return parts;
}
