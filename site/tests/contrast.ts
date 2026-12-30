/**
 * WCAG 2.x contrast check for a site's colour tokens (docs/reference.md,
 * Accessibility). Test helper only; it moves to packages/core with the core
 * extraction (phase 5).
 */

/** How a pair is used: text 4.5:1, large text and UI borders 3:1. */
export type PairKind = "text" | "large" | "ui" | "decorative";

/** Foreground and background token names, without the `--color-` prefix. */
export interface TokenPair {
  readonly foreground: string;
  readonly background: string;
  readonly kind: PairKind;
}

export interface ContrastFailure extends TokenPair {
  readonly ratio: number;
  readonly threshold: number;
}

const THRESHOLDS: Record<Exclude<PairKind, "decorative">, number> = {
  text: 4.5,
  large: 3,
  ui: 3,
};

function channel(hexPair: string): number {
  const value = parseInt(hexPair, 16) / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function relativeLuminance(hex: string): number {
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!match) throw new Error(`Not a #rrggbb colour: ${hex}`);
  const [, r = "", g = "", b = ""] = match;
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/** WCAG 2.x contrast ratio of two #rrggbb colours, from 1 to 21. */
export function contrastRatio(foreground: string, background: string): number {
  const [lighter, darker] = [relativeLuminance(foreground), relativeLuminance(background)].sort(
    (a, b) => b - a,
  ) as [number, number];
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Pairs whose contrast is below the threshold of their kind. Decorative pairs
 * are listed for completeness and never fail. An unknown token name throws.
 */
export function contrastFailures(
  tokens: Readonly<Record<string, string>>,
  pairs: readonly TokenPair[],
): ContrastFailure[] {
  const failures: ContrastFailure[] = [];
  for (const pair of pairs) {
    if (pair.kind === "decorative") continue;
    const foreground = tokens[pair.foreground];
    const background = tokens[pair.background];
    if (foreground === undefined || background === undefined) {
      throw new Error(`Unknown token in pair ${pair.foreground} on ${pair.background}`);
    }
    const ratio = contrastRatio(foreground, background);
    const threshold = THRESHOLDS[pair.kind];
    if (ratio < threshold) failures.push({ ...pair, ratio, threshold });
  }
  return failures;
}
