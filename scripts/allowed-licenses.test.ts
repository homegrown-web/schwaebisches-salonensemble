import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

type Entry =
  | { id: string; basis: "blue-oak"; rating: string }
  | { id: string; basis: "reason"; reason: string };

type Tier = { name: string; licenses: { id: string }[] };

const readJson = (url: string): unknown =>
  JSON.parse(readFileSync(new URL(url, import.meta.url), "utf8"));

function load() {
  const file = readJson("./allowed-licenses.json") as {
    blueOakListVersion: string;
    licenses: Entry[];
  };
  const tiers = readJson("../node_modules/@blueoak/list/index.json") as Tier[];
  const version = (
    readJson("../node_modules/@blueoak/list/package.json") as {
      version: string;
    }
  ).version;
  const tierOf = new Map<string, string>();
  for (const tier of tiers) {
    for (const l of tier.licenses) tierOf.set(l.id, tier.name);
  }
  return { file, version, tierOf };
}

describe("allowed licence list against the Blue Oak list", () => {
  it("names the installed list version (AC1)", () => {
    const { file, version } = load();
    expect(file.blueOakListVersion).toBe(version);
  });

  it("rates every blue-oak entry as the list does (AC1)", () => {
    const { file, tierOf } = load();
    const entries = file.licenses.filter((e) => e.basis === "blue-oak");
    const actual = entries.map((e) => [e.id, tierOf.get(e.id)]);
    const claimed = entries.map((e) => [e.id, (e as { rating: string }).rating]);
    expect(actual).toEqual(claimed);
  });

  it("gives every reason entry a reason and no Blue Oak rating (AC1)", () => {
    const { file, tierOf } = load();
    const entries = file.licenses.filter((e) => e.basis === "reason");
    for (const e of entries) {
      expect((e as { reason: string }).reason.trim()).not.toBe("");
    }
    expect(entries.filter((e) => tierOf.has(e.id)).map((e) => e.id)).toEqual([]);
  });
});
