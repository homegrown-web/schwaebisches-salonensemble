import { describe, expect, it } from "vitest";
import { decide, splitCommands } from "./guard-command.mjs";

const R = "repos/homegrown-web/schwaebisches-salonensemble";
const onFeature = { currentBranch: "feat/12-hero" };
const onDev = { currentBranch: "dev" };

describe("splitCommands", () => {
  it("splits chains and keeps quoted words together", () => {
    expect(splitCommands(`cd site && git commit -m "a; b" || echo 'x y'`)).toEqual([
      ["cd", "site"],
      ["git", "commit", "-m", "a; b"],
      ["echo", "x y"],
    ]);
  });
});

describe("decide: redirections", () => {
  it.each([
    "git push -u origin feat/12-hero 2>&1 | tail -3",
    "git push origin HEAD 2>/dev/null",
    "git push > /tmp/push.log 2>&1",
    "git push origin feat/12-hero &> /tmp/push.log",
  ])("does not read the redirection as a branch: %s", (command) => {
    expect(decide(command, onFeature).decision).toBe("allow");
  });

  it.each([
    "git push origin main 2>&1",
    "git push origin 2>&1 dev",
    "git push origin &>/tmp/l main",
    "git push origin feat/x &>> /tmp/l dev",
    "git push origin >/tmp/x dev",
    "echo x > $(git push origin dev)",
  ])("still denies %s", (command) => {
    expect(decide(command, onFeature).decision).toBe("deny");
  });
});

describe("decide: substitutions in redirections", () => {
  it.each([
    "git push origin feat/x 2> >(tee l) HEAD:dev --no-verify",
    "git push 2> >(tee l) origin main --quiet",
    "git push origin feat/x > $(mktemp) dev",
    "git push origin feat/x >& $(mktemp) HEAD:dev --quiet",
    'git push origin feat/x > "a b"$(mktemp) HEAD:dev --quiet',
    "git push origin feat/x <(true) HEAD:dev --quiet",
  ])("does not allow %s", (command) => {
    expect(decide(command, onFeature).decision).not.toBe("allow");
  });

  it("allows a commit message from a substitution, then a push", () => {
    const command = `git commit -m "$(cat /tmp/msg)" && git push origin feat/12-hero 2>&1`;
    expect(decide(command, onFeature).decision).toBe("allow");
  });
});

describe("decide: git push", () => {
  it.each([
    ["git push -u origin feat/12-hero", onFeature],
    ["git push origin HEAD", onFeature],
    ["git push", onFeature],
    ["git push origin fix/3-typo:fix/3-typo", onDev],
    ["git -C /tmp/x push origin docs/readme", onDev],
  ])("allows %s", (command, context) => {
    expect(decide(command, context).decision).toBe("allow");
  });

  it.each([
    "git push origin dev",
    "git push origin main",
    "git push origin HEAD:dev",
    "git push origin feat/x:refs/heads/main",
    "git push origin +feat/12-hero",
    "git push --force origin feat/12-hero",
    "git push -f origin feat/12-hero",
    "git push --force-with-lease origin feat/12-hero",
    "git push -uf origin feat/12-hero",
    "git push -fu origin feat/12-hero",
    "git push --force-with-leas origin feat/12-hero",
    "git push --branches origin",
    "git push origin :feat/old",
    "git push --delete origin feat/old",
    "git push --mirror origin",
    "git push --all origin",
    "git status && git push origin HEAD:main",
  ])("denies %s", (command) => {
    expect(decide(command, onFeature).decision).toBe("deny");
  });

  it("denies a bare push from dev", () => {
    expect(decide("git push origin HEAD", onDev).decision).toBe("deny");
  });

  it.each([
    ["git push", onDev],
    ["git push origin release-candidate", onFeature],
    ["git push --tags origin", onFeature],
    ["git branch -D feat/old", onFeature],
    ["git branch -d --force feat/old", onFeature],
    ["git branch -df feat/old", onFeature],
  ])("asks for %s", (command, context) => {
    expect(decide(command, context).decision).toBe("ask");
  });
});

describe("decide: gh", () => {
  it.each([
    `gh api ${R}/issues/12`,
    `gh api ${R}/pulls --jq '.[].number'`,
    `gh api -i --paginate ${R}/pulls`,
    `gh api --method POST ${R}/issues -f title=Hero -F body=@/tmp/issue.md`,
    `gh api ${R}/issues -f title=Hero`,
    `gh api -X PATCH ${R}/issues/12 -F body=@/tmp/plan.md`,
    `gh api --method POST ${R}/issues/12/comments -F body=@/tmp/c.md`,
    `gh api --method POST ${R}/issues/12/labels -f "labels[]=small"`,
    `gh api --method POST ${R}/pulls -f base=dev -f head=feat/12-hero -f title=x -F body=@/tmp/pr.md`,
    `gh api --method POST /${R}/pulls/7/comments -f body=x`,
    `gh api --method POST ${R}/pulls/7/comments/9/replies -f body=x`,
    `gh api -X PATCH ${R}/pulls/7 -f title=x -F body=@/tmp/pr.md`,
    `gh api -X PATCH ${R}/pulls/7 -ftitle=x --field=body=y --jq .html_url`,
    // As written in the ship, release and po skills.
    "gh api --method POST repos/{owner}/{repo}/pulls -f base=dev -f head=feat/12-hero -f title='feat: x' -F body=@/tmp/pr.md --jq .html_url",
    "gh api --method POST repos/{owner}/{repo}/issues -f title='x' -F body=@/tmp/issue.md -f 'labels[]=small'",
  ])("allows %s", (command) => {
    expect(decide(command).decision).toBe("allow");
  });

  it.each([
    `gh api -X PUT ${R}/pulls/7/merge`,
    `gh api -X PUT ${R}/pulls/7/ccr/auto_merge -f merge_method=squash`,
    `gh api --method POST ${R}/merges -f base=dev -f head=feat/x`,
    `gh api -X PUT ${R}/contents/README.md -f message=x -f content=eA== -f branch=dev`,
    `gh api --method PATCH ${R}/git/refs/heads/dev -f sha=abc`,
    `gh api --method POST ${R}/pulls/7/reviews -f event=APPROVE`,
    `gh api -X PATCH ${R} -f visibility=public`,
    `gh api -X DELETE ${R}/rulesets/1`,
    `gh api --method PUT ${R}/actions/variables/DEPLOYS_ENABLED -f value=true`,
    `gh api --method POST ${R}/environments/production/secrets`,
    "gh api -X PUT repos/{owner}/{repo}/pulls/7/merge",
    "gh api graphql -f query='mutation{enablePullRequestAutoMerge(input:{}){clientMutationId}}'",
    "gh pr merge 7",
    "gh repo edit --visibility public",
  ])("denies %s", (command) => {
    expect(decide(command).decision).toBe("deny");
  });

  it.each([
    `gh api -X PATCH ${R}/pulls/7 -f base=main`,
    `gh api -X PATCH ${R}/pulls/7 -f title=x -f state=closed`,
    `gh api -X PATCH ${R}/pulls/7 --input /tmp/pr.json`,
    `gh api -X PATCH ${R}/pulls/7 -f title=x --input=/tmp/pr.json`,
    `gh api -X PATCH ${R}/pulls/7 -f title=x -fstate=closed`,
    `gh api -X PATCH ${R}/pulls/7 -f title=x -Fbase=main`,
    `gh api -X PATCH ${R}/pulls/7 -f title=x --field=state=closed`,
    `gh api -X PATCH ${R}/pulls/7 -f title=x --raw-field=base=main`,
    `gh api -X PATCH "${R}/pulls/7?state=closed" -f title=x`,
    "GH_REPO=someone/else gh api --method POST repos/{owner}/{repo}/issues -f title=x",
    `gh api -X DELETE ${R}/issues/comments/5`,
    "gh api --method POST repos/someone/else/issues -f title=x",
    "gh api graphql -f query=x",
    `gh api -iXPUT ${R}/pulls/7/merge`,
  ])("asks for %s", (command) => {
    expect(decide(command).decision).toBe("ask");
  });
});

describe("decide: other commands", () => {
  it.each(["pnpm install --frozen-lockfile", "git branch -d feat/merged"])(
    "allows %s",
    (command) => {
      expect(decide(command, onFeature).decision).toBe("allow");
    },
  );

  it.each([
    "pnpm install",
    "pnpm install left-pad",
    "pnpm i --frozen-lockfile left-pad",
    "pnpm -w install left-pad",
    "pnpm --filter site i left-pad",
  ])("asks for %s", (command) => {
    expect(decide(command, onFeature).decision).toBe("ask");
  });

  it("has no objection to ordinary commands", () => {
    expect(decide("pnpm verify && git add -A && git commit -m 'feat: x'", onFeature).decision).toBe(
      "allow",
    );
  });

  it("asks for indirect pushes", () => {
    expect(decide(`bash -c "git push origin dev"`, onFeature).decision).not.toBe("allow");
  });
});
