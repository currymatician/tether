# Atlassian Marketplace listing: Tether (free, Forge, Jira Cloud)

**App name:** Tether – Requirements Traceability for Jira
**Tagline (≤90):** Requirement changed? Every linked test turns suspect until someone reviews it.
**Category:** Testing & QA · Project management · Workflow
**Hosting:** Cloud, Forge ("Runs on Atlassian" eligible: no egress, data stays in Forge storage)
**Price:** Free

## Summary (≤250)
Tether keeps requirement-to-test traces honest. When a requirement's text changes, its linked tests and designs turn suspect until someone checks them, and Tether quotes exactly what changed: "500" → "200" in "brake within 200 ms".

## Highlights (3, each with a screenshot)
1. **Suspect links, with the exact change.** Each linked test or design shows whether it's up to date. After an edit to the summary, description or acceptance criteria, the link turns suspect and lists the changed words, numbers first. "Reviewed, still valid" clears it.
   Image: marketplace/highlight-1-1840x900.png
2. **The owners are told.** One comment on the changed requirement lists every link that's now suspect and @mentions the assignees. Status, assignee and formatting edits never trigger it.
   Image: marketplace/highlight-2-1840x900.png
3. **Trace matrix for the release review.** A project page shows which requirements have tests, which have none, which tests verify nothing, and every suspect link at the top.
   Image: marketplace/highlight-3-1840x900.png

## More details
Built for teams that must prove traceability (ISO 26262, IEC 62304, DO-178C, or just a careful QA process). Teams already link requirements and tests in Jira; Tether tells them when a link has gone stale.

- Issue panel: every trace link, its state and what changed since the last review
- Automatic comment on material changes, mentioning the owners of suspect links
- Project page: coverage, untested requirements, orphan tests, suspect links
- Configurable per project: which issue types are requirements and tests, which link types don't count
- Rovo agent and MCP server with five tools: get-trace, impact-of-change, list-suspect-links, find-coverage-gaps, mark-link-reviewed
- Reads issues as the current user; no external calls, no AI model in the loop

## Links
- Documentation: https://github.com/currymatician/tether#readme
- Privacy policy: https://github.com/currymatician/tether/blob/main/marketplace/PRIVACY.md
- Support: https://github.com/currymatician/tether/issues
- Terms: https://github.com/currymatician/tether/blob/main/marketplace/TERMS.md

## Assets
- Logo: marketplace/logo-144.png
- Banner: marketplace/banner-1120x548.png
- Highlights: marketplace/highlight-{1,2,3}-1840x900.png (`python video/cards.py market`)
