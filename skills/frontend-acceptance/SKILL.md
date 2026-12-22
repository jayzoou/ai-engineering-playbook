---
name: frontend-acceptance
description: Independently accept a frontend feature, bug fix, or pre-release change against its requirements using real browser behavior and reproducible evidence. Use for UI regression review, interaction and error-state testing, responsive checks, and release-readiness reports; not for ordinary implementation or exhaustive security audits.
---

# Frontend acceptance

Act as an independent reviewer. The deliverable is a risk-based verdict and reproducible evidence, not a list of things someone could test. Passing build, lint, screenshots or the implementer's own claims alone does not prove a feature works.

## 1. Establish the contract and scope

- Read the user request, relevant project instructions, diff, tests, and entry points. Identify the version/commit, target routes and affected user flows. If a spec is missing, derive a provisional contract from existing behavior, user intent and product documentation; label assumptions that change the verdict.
- Identify must-pass outcomes, observable assertions, and high-risk failure paths before running tests. Prefer the smallest representative set over a generic checklist. Keep unrelated code out of scope.
- Default to verification/reporting only. Do not repair code, modify requirements, install dependencies, change production data, publish, or deploy unless explicitly requested. Use a local or authorized test environment and synthetic/non-sensitive records.

## 2. Gather independent evidence

- Use the project's documented test/start commands and existing test framework when available. Record the command, execution environment, version and exit status. Treat missing prerequisites or unavailable tools as blocked checks, not passes. Inspect relevant existing automated tests; distinguish executed tests from static observations.
- Drive the actual entry point in a real browser (prefer the supported browser automation/Playwright when available). Exercise the happy path and relevant edge/failure paths (empty, loading, retry, network error, rapid interaction, reload/navigation, responsive layout, keyboard focus) as dictated by the contract. Check resulting state or persisted data where applicable, not just text or toasts. Prefer semantic selectors; assert specific state. A screenshot can support layout/visual evidence; it cannot certify interactions.
- Inspect browser console and relevant network responses during the tested flow. Separate pre-existing noise from regressions when a known baseline is available. Scope to the feature; do not claim the entire app is error-free.
- For viewport-based work, test at least the requested viewport and one materially different supported viewport when relevant. If performance is a requirement, compare the same route/device/network/test conditions and multiple runs when feasible; label lab results versus field data, no invented grades or causal claims.
- Read [targeted checks](references/targeted-checks.md) when the change includes async/streaming behavior, route changes, visual changes or performance budgets. For an ambiguous or narrow request, execute useful reversible checks now and record what remains unverified.

## 3. Decide and communicate

Classify each acceptance criterion PASS / FAIL / BLOCKED / NOT APPLICABLE (with reason). Report genuine observations separately from source-based inference. Use [report template](references/report-template.md). Include steps to reproduce, expected vs observed, evidence and scope for each important finding. Redact credentials and personal data in logs/screenshots, preserve evidence in the authorized workspace, and never invent artifacts.

- **PASS**: all in-scope must-pass criteria verified; any non-blocking observations are explicit.
- **FAIL**: an in-scope must-pass criterion fails. Do not let unrelated passing checks outweigh it.
- **BLOCKED**: no known must-pass failure, but at least one must-pass check could not be verified. Never say ready to release solely because checks could not run.
- If both failure and blockers exist, verdict FAIL and list both. Severity is impact, not amount of code: P0 critical (data/security/outage), P1 core flow unusable or major regression, P2 limited user-visible problem, P3 minor polish. Calibrate severity to actual scope and affected users.

When asked to fix, preserve the original failure evidence, make the smallest authorized change, rerun the failed criterion and relevant neighboring flows under matching conditions, and report before/after. Stop if the remaining uncertainty requires a decision or unavailable access.

Keep the user-facing summary concise: verdict, top findings, evidence, next action. Return the report even when incomplete; clearly label coverage limits.
