// SPDX-FileCopyrightText: 2026 Matthias Werner
// SPDX-License-Identifier: MIT

import { rootProperties } from "./css.ts";
import { DesignSyncError } from "./error.ts";

/** A design token as the Design System page lists it. */
export interface Token {
  /** The custom property's name without the leading `--`. */
  readonly name: string;
  /** The value exactly as written in the stylesheet. */
  readonly value: string;
  /** The usage note: the comment written directly above the property. */
  readonly usage: string;
}

/** A colour token; the same shape as every other token. */
export type ColourToken = Token;

const HEX = /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const COLOUR_FUNCTION = /^(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(/i;

/** Whether a custom property's value is a literal colour. */
export function isColour(value: string): boolean {
  return HEX.test(value) || COLOUR_FUNCTION.test(value);
}

function toTokens(css: string, keep: (value: string) => boolean): Token[] {
  const tokens: Token[] = [];
  for (const [property, { value, note }] of rootProperties(css)) {
    if (!keep(value)) continue;
    const name = property.slice(2);
    if (!note) {
      throw new DesignSyncError(
        `Token "${name}" has no usage note: write a comment directly above --${name} in the token stylesheet.`,
      );
    }
    tokens.push({ name, value, usage: note });
  }
  return tokens;
}

/**
 * Every colour custom property of `:root` in a token stylesheet, once, in
 * source order. Throws a DesignSyncError naming a colour without a usage note.
 */
export function colourTokens(css: string): ColourToken[] {
  return toTokens(css, isColour);
}

/**
 * Every other custom property of `:root` (weights, lengths …), once, in
 * source order, with the same rule for usage notes.
 */
export function otherTokens(css: string): Token[] {
  return toTokens(css, (value) => !isColour(value));
}
