import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { loadPolicy } from "./check-licenses.mjs";

const scriptsDir = dirname(fileURLToPath(import.meta.url));

const policyWith = (reviewed: unknown[]) => ({
  blueOakListVersion: "1.0.0",
  adr: "0000",
  licenses: [{ id: "MIT", basis: "blue-oak", rating: "Silver" }],
  reviewed,
});

const complete = { package: "some-package", reason: "Checked by hand", date: "2026-01-15" };

describe("reviewed exceptions need package, reason and date (AC1)", () => {
  it("accepts a complete entry (AC1)", () => {
    expect(() => loadPolicy(policyWith([complete]))).not.toThrow();
  });

  it("rejects an empty reason (AC1)", () => {
    expect(() => loadPolicy(policyWith([{ ...complete, reason: "" }]))).toThrow();
  });

  it("rejects a missing reason (AC1)", () => {
    const { reason: _reason, ...entry } = complete;
    expect(() => loadPolicy(policyWith([entry]))).toThrow();
  });

  it("rejects a missing date (AC1)", () => {
    const { date: _date, ...entry } = complete;
    expect(() => loadPolicy(policyWith([entry]))).toThrow();
  });

  it("rejects a missing package (AC1)", () => {
    const { package: _package, ...entry } = complete;
    expect(() => loadPolicy(policyWith([entry]))).toThrow();
  });
});

describe("the CLI still checks when run through a symlink (AC2)", () => {
  it("exits 1 for a licence outside the allow-list (AC2)", () => {
    const policy = JSON.parse(readFileSync(join(scriptsDir, "allowed-licenses.json"), "utf8")) as {
      licenses: { id: string }[];
    };
    const ids = policy.licenses.map((l) => l.id);
    const outside = ["GPL-3.0-only", "AGPL-3.0-only", "SSPL-1.0"].find((id) => !ids.includes(id));
    expect(outside).toBeDefined();

    const dir = mkdtempSync(join(tmpdir(), "licence-link-"));
    const link = join(dir, "scripts");
    try {
      symlinkSync(scriptsDir, link, "dir");
      const result = spawnSync("node", [join(link, "check-licenses.mjs")], {
        input: JSON.stringify({
          [outside as string]: [{ name: "bad-package", versions: ["1.0.0"] }],
        }),
        encoding: "utf8",
      });
      expect(result.status).toBe(1);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
