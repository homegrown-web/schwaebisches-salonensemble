import { test } from "../../support/test";

// Cases for viewport-guard.spec.ts (issue #97): no preset is declared, so
// the guard must fail both tests before their bodies run.

test("uses page without a preset", ({ page }) => {
  void page;
  throw new Error("BODY RAN");
});

test("uses context without a preset", ({ context }) => {
  void context;
  throw new Error("BODY RAN");
});
