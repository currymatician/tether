# Tether: requirements traceability with suspect links for Jira

In automotive (ISO 26262, ASPICE), medical devices (IEC 62304), aerospace (DO-178C) and rail (EN 50128), every requirement must trace to the design and tests that implement and verify it. The hard part isn't drawing the links. It's noticing when one side changes: someone tightens "brake within 500 ms" to "200 ms", and the bench test that verified the old number still shows green.

Tether is a Forge app that turns Jira issue links into a living trace:

- **Suspect links.** When the summary, description or acceptance criteria of a linked issue changes, every trace link on it turns *suspect* until someone checks the other side and clicks **Reviewed, still valid**. Status, assignee and formatting changes don't count.
- **Exactly what changed.** The panel and the comment quote the change, numbers first: `Description: "500" → "200" in "The system shall begin braking within 200 ms after an obstacle is detected."`
- **The owners are told.** One comment on the changed issue lists the now-suspect issues and @mentions their assignees.
- **Coverage matrix.** A project page shows which requirements have tests, which don't, and which tests verify nothing, with all suspect links at the top.
- **Impact of change.** Before editing a requirement, see everything reachable over trace links (up to 4 hops).
- **Rovo agent + MCP server.** The Tether agent and five MCP tools (`get-trace`, `impact-of-change`, `list-suspect-links`, `find-coverage-gaps`, `mark-link-reviewed`) for Rovo, Claude, Cursor or VS Code.
- **Agent skill.** [`skills/tether/SKILL.md`](skills/tether/SKILL.md) teaches third-party coding agents to check the trace before changing code that implements a requirement.

## How it works

- Each issue has a *text version* that goes up when a material field changes. Changes are read from the issue's own changelog (deduplicated by history id), so repeated or out-of-order events don't double count.
- Each link remembers the versions of both ends at its last review. Suspect = either end moved since. New links start reviewed, so only later changes count.
- Everything is computed from Jira data you can already see: the app reads issues **as you**, only people who can edit one side of a link can review it, and only project admins change settings.
- Settings per project: requirement and test issue types, link types that aren't trace links (default: Blocks, Cloners, Duplicate), and which fields are material. Localized names work.
- No external calls, no LLM in the loop: the change summary is deterministic, so it can't invent or soften a changed value.

## Develop

```sh
npm install
npm test            # node --test, pure logic in src/trace.js
npx forge register  # once, gives the app its id
npx forge deploy && npx forge install --product jira
```

MIT licensed.
