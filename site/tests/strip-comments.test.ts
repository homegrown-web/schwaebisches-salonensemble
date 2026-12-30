import { describe, expect, it } from "vitest";
import { hardCodedLabels, stripComments } from "./strip-comments";

const label = "Anfragen";

describe("hardCodedLabels (#35 AC2)", () => {
  it("ignores a label mentioned only in comments", () => {
    const source = [
      "---",
      `// The ${label} link comes last.`,
      `const t = ui[lang].header; /* ${label} is styled apart */`,
      "---",
      `<!-- ${label} button -->`,
      `{/* ${label} */}`,
      "<a href={href}>{t.enquiry}</a>",
      "<style>",
      `  /* ${label}: outlined */`,
      "</style>",
    ].join("\n");
    expect(hardCodedLabels(source, [label])).toEqual([]);
  });

  it("finds a label rendered from a literal", () => {
    const source = `---\n// UI strings come from ui.ts\n---\n<a href="/#anfrage">${label}</a>`;
    expect(hardCodedLabels(source, [label])).toEqual([label]);
  });

  it("keeps code after a URL's ://", () => {
    const source = `<a href="https://example.org/">${label}</a>`;
    expect(stripComments(source)).toContain(label);
    expect(hardCodedLabels(source, [label])).toEqual([label]);
  });
});
