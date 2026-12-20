/** A run of plain text, or an e-mail address to render as a `mailto:` link. */
export type TextPart = { readonly text: string } | { readonly email: string };

const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;

/**
 * Splits `text` into plain runs and e-mail addresses, in order, so a page can
 * link each address without HTML in the content (#158). A trailing dot after
 * an address stays text.
 */
export function splitEmails(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let last = 0;
  for (const match of text.matchAll(EMAIL)) {
    const email = match[0].replace(/\.+$/, "");
    const start = match.index;
    if (start > last) parts.push({ text: text.slice(last, start) });
    parts.push({ email });
    last = start + email.length;
  }
  if (last < text.length) parts.push({ text: text.slice(last) });
  return parts;
}
