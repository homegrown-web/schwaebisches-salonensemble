// SPDX-FileCopyrightText: 2026 Matthias Werner
// SPDX-License-Identifier: MIT

import { DesignSyncError } from "./error.ts";

/** An upload as the design system's index records it. */
export interface AssetRecord {
  readonly name: string;
  readonly blob: string;
  readonly size?: number;
  readonly type?: string;
}

function basename(path: string): string {
  return path.slice(path.lastIndexOf("/") + 1);
}

function withoutExtension(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(0, dot) : name;
}

/**
 * The name of the source image a built image comes from, without extension.
 * Astro names a processed image `<source stem>.<hash>[_<variant>].<ext>`
 * (`hero-3.D2jjDvbx_jAnfm.jpg` → `hero-3`); a file served as it is keeps its
 * own name (`/uploads/flyer.jpg` → `flyer`).
 */
export function sourceStem(src: string): string {
  const name = withoutExtension(basename(src.replace(/[?#].*$/, "")));
  const astro = /^(.+)\.[A-Za-z0-9_-]{8}(?:_[A-Za-z0-9_-]+)?$/.exec(name);
  return astro?.[1] ?? name;
}

/** Every upload in the index's asset groups. */
function records(index: unknown): { group: string; record: AssetRecord }[] {
  const groups = (index as { assetGroups?: Record<string, { files?: Record<string, unknown> }> })
    ?.assetGroups;
  const found: { group: string; record: AssetRecord }[] = [];
  for (const [group, entry] of Object.entries(groups ?? {})) {
    for (const record of Object.values(entry?.files ?? {})) {
      const r = record as Partial<AssetRecord>;
      if (typeof r.name === "string" && typeof r.blob === "string" && r.blob) {
        found.push({ group, record: r as AssetRecord });
      }
    }
  }
  return found;
}

/**
 * A resolver from an image URL in the build to the upload of its source image
 * (`/_blob/<id>`), matched by name without extension. Throws a
 * DesignSyncError naming the file when no upload, or more than one, matches.
 */
export function imageResolver(index: unknown): (src: string) => string {
  const byStem = new Map<string, { group: string; record: AssetRecord }[]>();
  for (const entry of records(index)) {
    const stem = withoutExtension(basename(entry.record.name)).toLowerCase();
    byStem.set(stem, [...(byStem.get(stem) ?? []), entry]);
  }
  return (src) => {
    const stem = sourceStem(src);
    const candidates = byStem.get(stem.toLowerCase()) ?? [];
    const [only, ...more] = candidates;
    if (!only) {
      throw new DesignSyncError(
        `Image "${basename(src)}" (source "${stem}") has no asset in the design system: upload the source image to an asset group first.`,
      );
    }
    if (more.length > 0) {
      const names = candidates.map((c) => `${c.group}/${c.record.name}`).join(", ");
      throw new DesignSyncError(
        `Image "${basename(src)}" matches several assets (${names}): keep one upload per source image.`,
      );
    }
    return `/_blob/${only.record.blob}`;
  };
}
