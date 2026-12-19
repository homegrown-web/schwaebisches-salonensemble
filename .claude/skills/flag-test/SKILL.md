---
name: flag-test
description: Use when a locked test seems wrong or contradicts the acceptance criteria. Records the dispute on the issue and stops, instead of changing the test or bending the implementation to it.
allowed-tools: Bash(gh api *) Read
---
A test is the agreed specification. If it looks wrong, do not edit it, do not
special-case the implementation to satisfy it, and do not keep trying.

Not needed for an older test file that the issue names for a refactor or for
a removal I decided (ADR 0010, rule 3): approve with the issue link
(`node scripts/test-change-approval.mjs approve <issue link>`), change it,
commit with `Test-Change-Approved: <issue link>`, then `release`. Change
only the files the issue names: until #125 the tools do not enforce this,
the reviewer does. Tests the tester wrote for the current change always
need a dispute.

1. Name the test (file and test name) and the acceptance criterion it claims
   to cover.
2. Explain in two or three sentences why test and criterion contradict each
   other, or why the test cannot pass with correct behaviour.
3. Post that as a comment, starting with "Test dispute:":
   `gh api --method POST repos/{owner}/{repo}/issues/<n>/comments -F body=@/tmp/dispute.md`.
4. Stop and tell me. I decide whether the test or the criterion changes.
5. Only after my approval, lift the lock for this one change:
   `node scripts/test-change-approval.mjs approve <link to the dispute comment>`
   (the local hook then lets test edits through; no other way around it).
   The `tester` changes the test in its own commit whose message ends with
   the trailer `Test-Change-Approved: <link to the dispute comment>`. CI
   (`test-lock`) fails any later change to a locked test file without it.
   Right after that commit, restore the lock:
   `node scripts/test-change-approval.mjs release`.
