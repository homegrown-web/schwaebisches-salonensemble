// SPDX-FileCopyrightText: 2026 Matthias Werner
// SPDX-License-Identifier: MIT

import { DesignSyncError } from "./error.ts";

/** `lastChange` of a design system's index. */
export interface Change {
  /** The person the sync runs for (their name, else "Claude"). */
  readonly by: string;
  /** ISO-8601 time of the change. */
  readonly at: string;
  /** Where it comes from, e.g. "Claude Code · owner/repo@1a2b3c4". */
  readonly via: string;
  readonly note?: string;
}

/** An upload made during the sync, to be recorded in its asset group. */
export interface Upload {
  readonly group: string;
  /** Its path below the group folder, e.g. "hero-3.jpeg". */
  readonly name: string;
  readonly blob: string;
  readonly size: number;
  readonly type: string;
}

type Index = Record<string, unknown>;
interface AssetGroup {
  name?: string;
  tile?: string;
  order?: string[];
  files?: Record<string, unknown>;
  [key: string]: unknown;
}

/** The record key of an asset name: bytes outside `[A-Za-z0-9_./-]` as `~` + two hex digits. */
export function assetKey(name: string): string {
  let key = "";
  for (const byte of new TextEncoder().encode(name)) {
    const ch = String.fromCharCode(byte);
    key += /[A-Za-z0-9_./-]/.test(ch) ? ch : `~${byte.toString(16).padStart(2, "0")}`;
  }
  return key;
}

/**
 * The index of a design system, marked as synced from code (`"editing":
 * "code"`: read-only in Claude Design) with `lastChange` set and the given
 * uploads recorded. Every other key is kept as it was.
 */
export function markSyncedFromCode(
  index: unknown,
  change: Change,
  uploads: readonly Upload[] = [],
): Index {
  if (typeof index !== "object" || index === null || Array.isArray(index)) {
    throw new DesignSyncError("The design system's index is not a JSON object.");
  }
  const source = index as Index;
  if (!("createdOnFiles" in source) && !("convertedFrom" in source)) {
    throw new DesignSyncError(
      "The design system's index has no createdOnFiles or convertedFrom marker: it is not a design system kept in files.",
    );
  }
  const next: Index = structuredClone(source);
  const groups = (next.groups as string[] | undefined) ?? [];
  const assetGroups = (next.assetGroups as Record<string, AssetGroup> | undefined) ?? {};
  for (const upload of uploads) {
    const group = (assetGroups[upload.group] ??= {
      name: upload.group,
      tile: "l",
      order: [],
      files: {},
    });
    const key = assetKey(upload.name);
    (group.files ??= {})[key] = {
      name: upload.name,
      blob: upload.blob,
      size: upload.size,
      type: upload.type,
    };
    const order = (group.order ??= []);
    if (!order.includes(upload.name)) order.push(upload.name);
    if (!groups.includes(upload.group)) groups.push(upload.group);
  }
  if (uploads.length > 0) {
    next.groups = groups;
    next.assetGroups = assetGroups;
  }
  next.editing = "code";
  next.lastChange = {
    by: change.by,
    at: change.at,
    via: change.via,
    ...(change.note ? { note: change.note } : {}),
  };
  return next;
}
