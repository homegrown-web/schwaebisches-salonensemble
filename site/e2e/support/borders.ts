import type { Locator } from "@playwright/test";

export interface BorderContrast {
  /** Short description of the control. */
  control: string;
  /** Contrast of the border against what lies behind the control; 0 if it has no border. */
  ratio: number;
}

/**
 * For every element matched by `controls`, the contrast of its border against
 * the background around it (ancestors composited, page white as the last
 * layer). A control may be drawn by another element than the matched one (a
 * radio input is often hidden and its label is the chip): then pass the
 * input and the helper measures the first visible label with a border.
 */
export async function borderContrasts(controls: Locator): Promise<BorderContrast[]> {
  return controls.evaluateAll((elements) => {
    const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    if (!ctx) throw new Error("no canvas");
    type C = [number, number, number, number];
    const rgba = (css: string): C => {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = "#000";
      ctx.fillStyle = css;
      ctx.fillRect(0, 0, 1, 1);
      const d = ctx.getImageData(0, 0, 1, 1).data;
      return [d[0] ?? 0, d[1] ?? 0, d[2] ?? 0, (d[3] ?? 0) / 255];
    };
    const over = (f: C, b: C): C => [
      f[0] * f[3] + b[0] * (1 - f[3]),
      f[1] * f[3] + b[1] * (1 - f[3]),
      f[2] * f[3] + b[2] * (1 - f[3]),
      1,
    ];
    const lum = (c: C) => {
      const f = (v: number) => {
        const x = v / 255;
        return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
    };
    const backdrop = (el: Element | null): C => {
      const layers: C[] = [];
      for (let e = el; e; e = e.parentElement)
        layers.push(rgba(getComputedStyle(e).backgroundColor));
      let acc: C = [255, 255, 255, 1];
      for (const l of layers.reverse()) acc = over(l, acc);
      return acc;
    };
    const describe = (el: Element) =>
      `${el.tagName.toLowerCase()}${el.getAttribute("name") ? `[name=${el.getAttribute("name")}]` : ""}`;
    const hasBorder = (el: Element) => {
      const s = getComputedStyle(el);
      return ["Top", "Right", "Bottom", "Left"].some(
        (side) =>
          parseFloat(s.getPropertyValue(`border-${side.toLowerCase()}-width`)) > 0 &&
          s.getPropertyValue(`border-${side.toLowerCase()}-style`) !== "none" &&
          rgba(s.getPropertyValue(`border-${side.toLowerCase()}-color`))[3] > 0,
      );
    };

    return elements.map((control) => {
      const candidates: Element[] = [control];
      if (control instanceof HTMLInputElement && control.labels) candidates.push(...control.labels);
      const drawn = candidates.find((c) => c.checkVisibility() && hasBorder(c));
      if (!drawn) return { control: describe(control), ratio: 0 };
      const s = getComputedStyle(drawn);
      const around = backdrop(drawn.parentElement);
      const inside = over(rgba(s.backgroundColor), around);
      const side =
        ["top", "right", "bottom", "left"].find(
          (x) => parseFloat(s.getPropertyValue(`border-${x}-width`)) > 0,
        ) ?? "top";
      const border = over(rgba(s.getPropertyValue(`border-${side}-color`)), inside);
      const [hi, lo] = [lum(border), lum(around)].sort((a, b) => b - a) as [number, number];
      return { control: describe(control), ratio: (hi + 0.05) / (lo + 0.05) };
    });
  });
}
