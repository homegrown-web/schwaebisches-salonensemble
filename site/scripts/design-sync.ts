/**
 * Command line of /design-sync (#146). Run from site/ after `pnpm build`:
 *
 *   node scripts/design-sync.ts generate --index <design-system.json> [--out <dir>] [--ref <sha>]
 *     Writes every generated file of the Design System to <dir>/project/
 *     (default: design-system-out) and prints "<sha256>  project/<path>" per file.
 *
 *   node scripts/design-sync.ts mark --index <design-system.json> --by <name>
 *       [--note <text>] [--ref <sha>] [--upload <Group>/<name>=<blob>:<size>:<type>] …
 *     Prints the index marked as synced from code, with the uploads recorded.
 *
 * The index is the artifact's `project/design-system.json`, read into a local
 * file by the skill; this script never talks to the artifact itself.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { parseArgs } from "node:util";
import { markSyncedFromCode, type Upload } from "@homegrown-web/core";
import { buildDesignSystem, repo } from "../design-system/sync.ts";

const SITE = join(import.meta.dirname, "..");

function headRef(): string {
  return execFileSync("git", ["rev-parse", "--short", "HEAD"], {
    cwd: SITE,
    encoding: "utf8",
  }).trim();
}

function upload(spec: string): Upload {
  const m = /^([^/=]+)\/([^=]+)=([^:]+):(\d+):(.+)$/.exec(spec);
  if (!m) throw new Error(`--upload "${spec}" is not <Group>/<name>=<blob>:<size>:<type>.`);
  const [, group = "", name = "", blob = "", size = "0", type = ""] = m;
  return { group, name, blob, size: Number(size), type };
}

const [command, ...rest] = process.argv.slice(2);
const { values } = parseArgs({
  args: rest,
  options: {
    index: { type: "string" },
    out: { type: "string", default: join(SITE, "design-system-out") },
    ref: { type: "string" },
    by: { type: "string" },
    note: { type: "string" },
    upload: { type: "string", multiple: true, default: [] },
  },
});
if (!values.index) throw new Error("--index <design-system.json> is required.");
const index: unknown = JSON.parse(readFileSync(values.index, "utf8"));
const ref = values.ref ?? headRef();

if (command === "generate") {
  const files = await buildDesignSystem({ dist: join(SITE, "dist"), index, ref });
  const root = join(values.out, "project");
  rmSync(root, { recursive: true, force: true });
  for (const [path, content] of files) {
    const target = join(root, ...path.split("/"));
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, content);
    const sha = createHash("sha256").update(content).digest("hex");
    process.stdout.write(`${sha}  project/${path}\n`);
  }
} else if (command === "mark") {
  if (!values.by) throw new Error("--by <name> is required.");
  const marked = markSyncedFromCode(
    index,
    {
      by: values.by,
      at: new Date().toISOString().replace(/\.\d+Z$/, "Z"),
      via: `Claude Code · ${repo}@${ref}`,
      ...(values.note ? { note: values.note } : {}),
    },
    values.upload.map(upload),
  );
  process.stdout.write(`${JSON.stringify(marked, null, 2)}\n`);
} else {
  throw new Error("Usage: design-sync.ts generate|mark --index <file> … (see the file header).");
}
