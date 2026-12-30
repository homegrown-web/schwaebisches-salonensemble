# Security policy

Please report security problems privately through GitHub's
**Security → Report a vulnerability** on this repository, not in a public
issue. You will get an answer within a week.

Supported: the current state of the `main` branch (the live site) and the
latest release of `packages/core`.

This repository holds no secrets. Cloudflare credentials live only in GitHub
Environments and Worker secrets; CI scans the full history with gitleaks.
