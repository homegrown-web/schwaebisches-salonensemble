---
name: flag-test
description: Use when a locked test seems wrong or contradicts the acceptance criteria. Records the dispute on the issue and stops, instead of changing the test or bending the implementation to it.
allowed-tools: Bash(gh issue comment *) Read
---
A test is the agreed specification. If it looks wrong, do not edit it, do not
special-case the implementation to satisfy it, and do not keep trying.

1. Name the test (file and test name) and the acceptance criterion it claims
   to cover.
2. Explain in two or three sentences why test and criterion contradict each
   other, or why the test cannot pass with correct behaviour.
3. Post that as a comment: `gh issue comment <n> --body "<text>"`, starting
   with "Test dispute:".
4. Stop and tell me. I decide whether the test or the criterion changes.
