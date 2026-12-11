---
name: tether-traceability
description: Use when changing code, tests or specs that implement Jira requirements in a project that uses the Tether Forge app - checks which requirements a change touches, what must be re-verified, and which trace links are suspect, through Tether's tools on the Atlassian Remote MCP server.
---

# Requirements traceability with Tether

Tether keeps Jira requirements, designs and tests linked. When the text of a linked issue changes, the link turns **suspect** until a person reviews it. Its tools are exposed through the Atlassian Remote MCP Server once the Tether app is installed on the Jira site; connect your agent to that server with the site's account and Tether's tools appear next to Atlassian's.

## Tools

| Tool | Use it to |
|---|---|
| `get-trace` (issueKey) | See what an issue is linked to, which links are suspect and exactly what changed |
| `impact-of-change` (issueKey, depth) | List everything that must be re-verified if this issue changes |
| `list-suspect-links` (projectKey) | Release readiness: every suspect link in the project |
| `find-coverage-gaps` (projectKey) | Requirements without tests, tests without requirements |
| `mark-link-reviewed` (issueKey, linkedIssueKey) | Clear a suspect link after a human checked it |

## When working on code

1. Find the Jira keys the work belongs to (branch name, commit messages, PR title, or ask).
2. Before changing behaviour, call `get-trace` on the requirement. If any of its links are suspect, read `whatChanged`: the requirement may have changed after the tests were written. Implement the **current** text.
3. If your change alters what a requirement promises (a limit, a timing, a unit), say so and call `impact-of-change` so the user sees which tests and designs need updating.
4. When you update a test to match a changed requirement, tell the user which link can now be reviewed. Do **not** call `mark-link-reviewed` yourself unless the user explicitly asks; a review is a human sign-off.
5. Before a release or merge to main, call `list-suspect-links` and `find-coverage-gaps` for the project and report anything open, suspect links first.

## Reporting

- Quote changed values exactly as returned, for example `"500" → "200" in "The system shall begin braking within 200 ms…"`.
- List issue keys so the user can click through.
- Never claim a requirement is verified just because a test exists; a suspect link means the test may be out of date.
