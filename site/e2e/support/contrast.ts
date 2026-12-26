import type { Locator } from "@playwright/test";

export interface LowContrast {
  text: string;
  ratio: number;
}

/**
 * Runs in the page (serialized by Playwright, so it must not use anything
 * from this module's scope). Colours are resolved through a canvas, so any
 * CSS colour format works (`rgb()`, `color(srgb …)` from `color-mix`, …).
 * The background of an element is every ancestor's background composited,
 * with page white as the last layer.
 *
 * With `self`, it measures `root`'s own text colour over its background,
 * whether or not it is visible or holds text. Otherwise it measures every
 * visible non-blank text node inside `root`. Returns the measurements below
 * `min`.
 */
function measureContrast(
  root: Element,
  { min, self }: { min: number; self: boolean },
): { text: string; ratio: number }[] {
  type Rgba = [number, number, number, number];
  const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("no canvas");
  const rgba = (css: string): Rgba => {
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = "#000";
    ctx.fillStyle = css;
    ctx.fillRect(0, 0, 1, 1);
    const d = ctx.getImageData(0, 0, 1, 1).data;
    return [d[0] ?? 0, d[1] ?? 0, d[2] ?? 0, (d[3] ?? 0) / 255];
  };
  const over = (f: Rgba, b: Rgba): Rgba => [
    f[0] * f[3] + b[0] * (1 - f[3]),
    f[1] * f[3] + b[1] * (1 - f[3]),
    f[2] * f[3] + b[2] * (1 - f[3]),
    1,
  ];
  const lum = (c: number[]) => {
    const f = (v: number) => {
      const x = v / 255;
      return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * f(c[0] ?? 0) + 0.7152 * f(c[1] ?? 0) + 0.0722 * f(c[2] ?? 0);
  };
  const background = (el: Element): Rgba => {
    const layers: Rgba[] = [];
    for (let e: Element | null = el; e; e = e.parentElement) {
      layers.push(rgba(getComputedStyle(e).backgroundColor));
    }
    let acc: Rgba = [255, 255, 255, 1];
    for (const l of layers.reverse()) acc = over(l, acc);
    return acc;
  };
  const ratioOf = (el: Element) => {
    const bg = background(el);
    const fg = over(rgba(getComputedStyle(el).color), bg);
    const [hi, lo] = [lum(fg), lum(bg)].sort((a, b) => b - a) as [number, number];
    return (hi + 0.05) / (lo + 0.05);
  };
  const out: { text: string; ratio: number }[] = [];
  if (self) {
    const ratio = ratioOf(root);
    if (ratio < min) out.push({ text: (root.textContent ?? "").trim().slice(0, 40), ratio });
    return out;
  }
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const content = (n.textContent ?? "").trim();
    const el = n.parentElement;
    if (!content || !el || !el.checkVisibility()) continue;
    const ratio = ratioOf(el);
    if (ratio < min) out.push({ text: content.slice(0, 40), ratio });
  }
  return out;
}

/**
 * Every non-blank text node inside `scope` whose contrast against its
 * rendered background (ancestors composited, page white as the last layer)
 * is below `min` (default 4.5).
 */
export async function lowContrastText(scope: Locator, min = 4.5): Promise<LowContrast[]> {
  return scope.evaluate(measureContrast, { min, self: false });
}

/**
 * WCAG 2.x contrast ratio (1 to 21) of the element's text colour, composited
 * over its rendered background (ancestors composited, page white as the last
 * layer), against that background. Accepts any CSS colour format.
 */
export async function contrastOf(element: Locator): Promise<number> {
  const [m] = await element.evaluate(measureContrast, { min: Infinity, self: true });
  if (!m) throw new Error("no contrast measured");
  return m.ratio;
}
