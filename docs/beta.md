# Signal private beta

A candidate opens Sam on a LeetCode problem, talks through a solution, and leaves with one concrete thing to practice. Written practice stays available offline.

## Release sequence

1. Package the widget, side panel, snapshot destination and bridge for the same trusted site. Test the downloaded ZIP with localhost stopped. Reload an existing installation and check a second problem, mute, reconnect and close.
2. Add Google sign-in to the site and companion. Keep authentication on Signal. Limit paid requests per account, enforce beta membership server-side and cap voice duration at the provider. Verify denied, expired and over-budget sessions before inviting testers.
3. Give the compact window an end-of-round review with evidence from the candidate's own words and a next exercise. Keep saved reports optional, scoped to the account and removable. Avoid invented scores. Check empty, interrupted and completed sessions.
4. Test with five candidates, then expand to 25 if people can start without help. Record starts, completions, return visits within seven days, interruptions and cost per completed session. Ask what felt unrealistic. Compare voice providers on the same recordings only with consent, after identifying a repeatable issue.

## Interface constraints

Keep the paper and pine palette, clear type hierarchy, visible focus and a single primary action per state. At 390 × 500 the problem, mic state and end action come first. Keep setup, session and review separate. Use scoped CSS modules and shared design tokens for new controls. Avoid adding another global cascade or rebuilding the editor. Verify keyboard navigation, zoom, narrow widths, permission denial and error recovery.

## Release boundaries

Local development, a hosted private beta and public distribution are separate releases. Confirm the stable production origin, auth callback, provider budgets, data disclosure, deletion flow and real microphone behavior before store submission. Delay subscriptions, company personas, and model replacement until repeat usage and costs are measured.
