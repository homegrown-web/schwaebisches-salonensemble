import type { Locator } from "@playwright/test";

export interface LowContrast {
  text: string;
  ratio: number;
}

/**
 * Every non-blank text node inside `scope` whose contrast against its
 * rendered background (ancestors composited, page white as the last layer)
 * is below `min` (default 4.5).
 */
export async function lowContrastText(scope: Locator, min = 4.5): Promise<LowContrast[]> {
  return scope.evaluate((root, threshold) => {
    const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    if (!ctx) throw new Error("no canvas");
    const rgba = (css: string): [number, number, number, number] => {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = "#000";
      ctx.fillStyle = css;
      ctx.fillRect(0, 0, 1, 1);
      const d = ctx.getImageData(0, 0, 1, 1).data;
      return [d[0] ?? 0, d[1] ?? 0, d[2] ?? 0, (d[3] ?? 0) / 255];
    };
    const over = (
      f: [number, number, number, number],
      b: [number, number, number, number],
    ): [number, number, number, number] => [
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
    const background = (el: Element): [number, number, number, number] => {
      const layers: [number, number, number, number][] = [];
      for (let e: Element | null = el; e; e = e.parentElement) {
        layers.push(rgba(getComputedStyle(e).backgroundColor));
      }
      let acc: [number, number, number, number] = [255, 255, 255, 1];
      for (const l of layers.reverse()) acc = over(l, acc);
      return acc;
    };
    const out: { text: string; ratio: number }[] = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const content = (n.textContent ?? "").trim();
      const el = n.parentElement;
      if (!content || !el || !el.checkVisibility()) continue;
      const bg = background(el);
      const fg = over(rgba(getComputedStyle(el).color), bg);
      const [hi, lo] = [lum(fg), lum(bg)].sort((a, b) => b - a) as [number, number];
      const ratio = (hi + 0.05) / (lo + 0.05);
      if (ratio < threshold) out.push({ text: content.slice(0, 40), ratio });
    }
    return out;
  }, min);
}
