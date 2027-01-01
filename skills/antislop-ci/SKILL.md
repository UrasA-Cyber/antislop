---
name: antislop-ci
description: Use source baselines and reports for reliable pull requests.
---

# CI and regression review

1. Run tests and capture a full baseline from the approved source tree.
2. Run a new scan using the baseline and a warning budget.
3. Save SARIF/HTML artifacts and review actual new findings and skipped checks.
4. Audit local trusted pages separately.
5. Only update a baseline after review. Explain intentional exceptions and never use a fabricated score.
