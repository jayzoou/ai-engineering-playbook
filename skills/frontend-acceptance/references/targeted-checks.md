# Targeted checks

Select only checks that apply to the user contract.

## State and concurrency
- Verify initial, loading, success, empty, error and retry states that users can actually reach. A failed request must not look successful; preserve user input when specified.
- For rapid navigation/filter/selection, see whether an older response can overwrite the latest view. Test deterministic out-of-order completion (A1 → B → A2 requests, A2 completes before A1). Verify that cancelled/outdated streams cannot commit to the active view. Separate aborting work from ignoring stale results.
- For streaming responses, exercise split chunks, completion, disconnect/cancel, duplicate or partial events, scroll behavior and error recovery as applicable. Do not claim upstream billing stops because a client disconnects.

## Routing and deployment
- Check direct navigation and hard refresh of a valid deep route, back/forward, unknown routes, and base paths if in scope.
- For SPA fallback, check a genuine static page and a representative asset's response type/body (HTML returned for JS or SVG is a failure even with HTTP 200). A successful deployment alone is not route acceptance.

## UI and accessibility
- Use meaningful viewport widths supplied by the project; look for clipping, unintended horizontal scroll, unreadable layout, and actions hidden behind overlays. Separate expected internal scrolling from page overflow.
- Test keyboard navigation, visible focus and disabled states for touched controls. Screenshots help establish visual regressions; inspect geometry or semantic state for objective assertions. Report only accessibility scope actually checked.

## Performance
- Only treat a metric as failed against an explicit budget or controlled baseline. Record URL, browser/device, throttling/cache, sample count and relevant metric. Compare equivalent environments; note variance. Use Lighthouse lab data for controlled checks; field metrics represent actual visits over time and may be absent.
- Flag an improvement as attributed to a change only when a controlled comparison supports it; avoid mixing global score and individual metric changes.

## Evidence and safety
- Use test credentials and data, avoid production mutations; do not log tokens, cookies, or personal records.
- If the user provided only source and the actual app cannot be run, record what was observed in source as static evidence and mark behavioral assertions blocked.
