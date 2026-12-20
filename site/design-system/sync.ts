/**
 * The Salonensemble's Design System for Claude Design, generated from the
 * built site (#146). `/design-sync` runs it through scripts/design-sync.ts
 * and publishes the result; see .claude/skills/design-sync/SKILL.md.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import {
  generateDesignSystem,
  type ComponentSpec,
  type DesignSystemFiles,
  type TypeGroup,
} from "@homegrown-web/core";
import { siteConfig } from "../src/site.config.ts";

export type { ComponentSpec } from "@homegrown-web/core";

const HERE = fileURLToPath(new URL(".", import.meta.url));
const TOKENS = fileURLToPath(new URL("../src/styles/tokens.css", import.meta.url));

/** Repository recorded as the system's source. */
export const repo = "homegrown-web/schwaebisches-salonensemble";

/**
 * Each component of the system: the built page that shows it and the
 * element that is its root there. Groups and heights place its card.
 */
export const components: ComponentSpec[] = [
  {
    name: "SiteHeader",
    page: "/",
    selector: "header.site-header",
    group: "Page frame",
    height: 120,
  },
  {
    name: "SiteFooter",
    page: "/",
    selector: "footer.site-footer",
    group: "Page frame",
    height: 360,
  },
  {
    name: "MobileEnquiryBar",
    page: "/",
    selector: "div[data-enquiry-bar]",
    group: "Page frame",
    height: 120,
    // Ships hidden; the page's script shows it once the visitor scrolls.
    removeAttributes: ["hidden"],
  },
  { name: "Hero", page: "/", selector: "section.hero", group: "Sections", height: 720 },
  { name: "FactBand", page: "/", selector: "section.fact-band", group: "Sections", height: 200 },
  { name: "Occasions", page: "/", selector: "section.occasions", group: "Sections", height: 720 },
  { name: "Quotes", page: "/", selector: "section.quotes", group: "Sections", height: 480 },
  { name: "Listen", page: "/", selector: "section.listen", group: "Sections", height: 720 },
  { name: "References", page: "/", selector: "section.references", group: "Sections", height: 720 },
  { name: "Frame", page: "/", selector: "section.frame", group: "Sections", height: 720 },
  { name: "Ensemble", page: "/", selector: "section.ensemble", group: "Sections", height: 720 },
  { name: "EnquiryForm", page: "/", selector: "section.enquiry", group: "Sections", height: 720 },
  {
    name: "ClickToLoadVideo",
    page: "/",
    selector: "div.click-to-load",
    group: "Parts",
    height: 360,
  },
  { name: "Programmes", page: "/", selector: "div.programmes", group: "Parts", height: 480 },
  {
    name: "EnquiryChoice",
    page: "/",
    selector: 'fieldset[data-field="occasion"]',
    group: "Parts",
    height: 240,
  },
  { name: "EnquiryField", page: "/", selector: "div.field", group: "Parts", height: 120 },
  {
    name: "EnquiryResult",
    page: "/anfrage/danke/",
    selector: "div.result",
    group: "Pages",
    height: 360,
  },
  {
    name: "LegalPage",
    page: "/impressum/",
    selector: "article.legal",
    group: "Pages",
    height: 720,
  },
];

/** Hand-written files of the system (brand book, guides, cover), by path under `project/`. */
function docs(): Record<string, string> {
  const root = join(HERE, "docs");
  const found: Record<string, string> = {};
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else found[relative(root, path).split(sep).join("/")] = readFileSync(path, "utf8");
    }
  };
  walk(root);
  return Object.fromEntries(Object.entries(found).sort(([a], [b]) => (a < b ? -1 : 1)));
}

export interface BuildOptions {
  /** The built site, e.g. "site/dist". */
  readonly dist: string;
  /** The design system's index (`project/design-system.json`), parsed. */
  readonly index: unknown;
  /** The commit the build comes from. */
  readonly ref: string;
  /** Replaces `components`, for tests. */
  readonly components?: readonly ComponentSpec[];
}

/** Every generated file of the Design System, by path under `project/`. */
export async function buildDesignSystem(options: BuildOptions): Promise<DesignSystemFiles> {
  const typeStyles = JSON.parse(readFileSync(join(HERE, "type-styles.json"), "utf8")) as {
    groups: TypeGroup[];
  };
  return generateDesignSystem({
    title: siteConfig.name,
    source: { repo, ref: options.ref, package: "site" },
    tokensCss: readFileSync(TOKENS, "utf8"),
    typeStyles: typeStyles.groups,
    components: options.components ?? components,
    index: options.index,
    docs: docs(),
    readBuild: (path) => new Uint8Array(readFileSync(join(options.dist, ...path.split("/")))),
  });
}
