import { describe, expect, it } from "vitest";
import { decide, splitCommands } from "./guard-command.mjs";

const R = "repos/homegrown-web/schwaebisches-salonensemble";

describe("splitCommands", () => {
  it("splits chains and keeps quoted words together", () => {
    expect(splitCommands(`cd site && git commit -m "a; b" || echo 'x y'`)).toEqual([
      ["cd", "site"],
      ["git", "commit", "-m", "a; b"],
      ["echo", "x y"],
    ]);
  });
});

describe("decide: git", () => {
  it.each([
    "git push -u origin feat/12-hero",
    "git push -u origin feat/12-hero 2>&1 | tail -3",
    "git push origin HEAD 2>/dev/null",
    "git push",
    "git push origin fix/3-typo:fix/3-typo",
    "git -C /tmp/x push origin docs/readme",
    "git branch -d feat/merged",
  ])("allows %s", (command) => {
    expect(decide(command).decision).toBe("allow");
  });

  it.each([
    "git push origin +feat/12-hero",
    "git push --force origin feat/12-hero",
    "git push -f origin feat/12-hero",
    "git push -uf origin feat/12-hero",
    "git push --force-with-lease origin feat/12-hero",
    "git push origin :feat/old",
    "git push --delete origin feat/old",
    "git push --mirror origin",
    "git push --all origin",
    "git status && git push --force origin HEAD",
  ])("denies %s", (command) => {
    expect(decide(command).decision).toBe("deny");
  });

  it.each([
    "git push --tags origin",
    "git branch -D feat/old",
    "git push origin $(git branch --show-current) -f",
  ])("asks for %s", (command) => {
    expect(decide(command).decision).toBe("ask");
  });
});

describe("decide: gh", () => {
  it.each([
    `gh api ${R}/issues/12`,
    `gh api ${R}/pulls --jq '.[].number'`,
    `gh api --method POST ${R}/issues -f title=Hero -F body=@/tmp/issue.md`,
    `gh api ${R}/issues -f title=Hero`,
    `gh api -X PATCH ${R}/issues/12 -F body=@/tmp/plan.md`,
    `gh api --method POST ${R}/issues/12/comments -F body=@/tmp/c.md`,
    `gh api --method POST ${R}/issues/12/labels -f "labels[]=small"`,
    `gh api --method POST ${R}/pulls -f base=dev -f head=feat/12-hero -f title=x -F body=@/tmp/pr.md`,
    `gh api --method POST /${R}/pulls/7/comments -f body=x`,
    `gh api --method POST ${R}/pulls/7/comments/9/replies -f body=x`,
    `gh api -X PATCH ${R}/pulls/7 -f title=x -F body=@/tmp/pr.md`,
    // As written in the ship, release and po skills.
    "gh api --method POST repos/{owner}/{repo}/pulls -f base=dev -f head=feat/12-hero -f title='feat: x' -F body=@/tmp/pr.md --jq .html_url",
  ])("allows %s", (command) => {
    expect(decide(command).decision).toBe("allow");
  });

  it.each([
    `gh api -X PUT ${R}/pulls/7/merge`,
    `gh api -X PUT ${R}/pulls/7/ccr/auto_merge -f merge_method=squash`,
    `gh api ${R}/merges -fbase=dev -fhead=feat/x`,
    `gh api --method POST ${R}/merges -f base=dev -f head=feat/x`,
    `gh api -X PUT ${R}/contents/README.md -f message=x -f content=eA== -f branch=dev`,
    `gh api --method PATCH ${R}/git/refs/heads/dev -f sha=abc`,
    `gh api --method POST ${R}/pulls/7/reviews -f event=APPROVE`,
    `gh api -X PATCH ${R} -f visibility=public`,
    `gh api -X DELETE ${R}/rulesets/1`,
    `gh api --method PUT ${R}/actions/variables/DEPLOYS_ENABLED -f value=true`,
    `gh api --method POST ${R}/environments/production/secrets`,
    "gh pr merge 7",
    "gh repo edit --visibility public",
  ])("denies %s", (command) => {
    expect(decide(command).decision).toBe("deny");
  });

  it.each([
    `gh api -X PATCH ${R}/pulls/7 -f base=main`,
    `gh api -X PATCH ${R}/pulls/7 -f title=x --field=state=closed`,
    `gh api -X DELETE ${R}/issues/comments/5`,
    "gh api --method POST repos/someone/else/issues -f title=x",
    "gh api graphql -f query=x",
  ])("asks for %s", (command) => {
    expect(decide(command).decision).toBe("ask");
  });
});

describe("decide: gh with variables in the path", () => {
  it.each([
    "gh api -X PATCH $R/issues/162 -F body=@/tmp/i.md",
    'gh api --method POST "${R}/issues/$N/comments" -f body=x',
    "gh api --method POST repos/$O/$N/pulls -f base=dev -f head=feat/x -f title=x",
    `gh api -X PATCH ${R}/issues/$N -f body=x`,
  ])("allows %s", (command) => {
    expect(decide(command).decision).toBe("allow");
  });

  it.each([
    "gh api -X PUT $R/pulls/7/merge",
    "gh api -X PUT $R/pulls/$N/merge",
    "gh api -X PATCH $R -f visibility=public",
    "gh api -X DELETE $R/rulesets/1",
  ])("denies %s", (command) => {
    expect(decide(command).decision).toBe("deny");
  });

  it.each([
    "gh api -X DELETE $R/issues/comments/$N",
    "gh api -X PATCH $R/pulls/$N -f base=main",
    "gh api -X PATCH repos/someone/else/issues/$N -f body=x",
  ])("asks for %s", (command) => {
    expect(decide(command).decision).toBe("ask");
  });
});

describe("decide: other commands", () => {
  it("has no objection to ordinary commands", () => {
    expect(decide("pnpm verify && git add -A && git commit -m 'feat: x'").decision).toBe("allow");
  });

  it("asks for a named package, not for a lockfile install", () => {
    expect(decide("pnpm install left-pad").decision).toBe("ask");
    expect(decide("pnpm install --frozen-lockfile 2>&1").decision).toBe("allow");
  });

  it("asks for indirect pushes", () => {
    expect(decide(`bash -c "git push origin dev"`).decision).not.toBe("allow");
  });
});
