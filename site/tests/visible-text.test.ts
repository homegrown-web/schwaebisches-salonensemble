import { describe, expect, it } from "vitest";
import { removeAll, visibleTemplateText } from "./visible-text";

describe("removeAll", () => {
  it("also removes a match that only the first removal creates", () => {
    expect(removeAll("a<!<!-- x -->-- y -->b", /<!--[\s\S]*?-->/g)).toBe("ab");
  });
});

describe("visibleTemplateText", () => {
  const words = (source: string) => visibleTemplateText(source).match(/\p{L}+/gu) ?? [];

  it("ignores frontmatter, comments, expressions, attributes, styles and scripts", () => {
    const source = [
      "---",
      'const hidden = "frontmatter";',
      "---",
      "<!-- comment -->",
      '<p class="intro">{items.map((item) => `${item.name}`)}</p>',
      "<style>p { color: red; }</style>",
      "<script>run();</script>",
    ].join("\n");
    expect(words(source)).toEqual([]);
  });

  it("finds literal text next to everything it ignores", () => {
    const source =
      "---\n---\n<!-- a --><p>Eins {b}</p><style>c {}</style>Zwei<script>d()</script><b>Drei</b>";
    expect(words(source)).toEqual(["Eins", "Zwei", "Drei"]);
  });
});
