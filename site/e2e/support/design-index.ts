import { readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";

// Fixture for the design sync (#146): a stand-in for the artifact's parsed
// `design-system.json`, built from the site's source photos with fake blob
// ids. One asset group per folder of `site/src/assets`.

export const assetsDir = join(import.meta.dirname, "..", "..", "src", "assets");

export interface FixtureIndex {
  /** The parsed `design-system.json` to pass as `index`. */
  index: { assetGroups: Record<string, { files: { name: string; blob: string }[] }> };
  /** Blob id → absolute path of the source photo it stands for. */
  blobs: Map<string, string>;
}

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true })
    .flatMap((entry) => {
      const full = join(dir, entry.name);
      return entry.isDirectory() ? files(full) : [full];
    })
    .sort();
}

/** Builds the fixture index; `omit` leaves out the records with these file names. */
export function fixtureIndex(omit: readonly string[] = []): FixtureIndex {
  const assetGroups: FixtureIndex["index"]["assetGroups"] = {};
  const blobs = new Map<string, string>();
  files(assetsDir).forEach((file, i) => {
    const [group = "assets", ...rest] = relative(assetsDir, file).split(sep);
    const name = rest.at(-1) ?? group;
    if (omit.includes(name)) return;
    const blob = `fakeblob${String(i).padStart(4, "0")}`;
    (assetGroups[group] ??= { files: [] }).files.push({ name, blob });
    blobs.set(blob, file);
  });
  return { index: { assetGroups }, blobs };
}

/** Name of a built image without hash and extension: `hero-3.D2jj_x.jpg` → `hero-3`. */
export const stem = (file: string): string => (file.split("/").pop() ?? file).split(".")[0] ?? "";
