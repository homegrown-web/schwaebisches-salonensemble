// SPDX-FileCopyrightText: 2026 Matthias Werner
// SPDX-License-Identifier: MIT

/**
 * A design-system sync that cannot produce a faithful result. The message
 * names what is missing (a token, a selector, an image) so it can be fixed.
 */
export class DesignSyncError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DesignSyncError";
  }
}
