# Devpost submission: Tether (Codegeist 2026)

**Project name:** Tether
**Tagline (≤200 chars):** Requirements traceability for Jira. When a requirement's text changes, every linked test turns "suspect" until someone reviews it, and Tether says exactly what changed (500 ms → 200 ms).
**Category:** Apps for Specialized Industries
**Bonus prize:** Best app with Atlassian MCP
**Built with:** forge, ui-kit, rovo, mcp, jira, javascript, react, node.js
**Try it out:** https://github.com/currymatician/tether
**Install link (own field):** https://developer.atlassian.com/console/install/74593019-7741-4016-9774-018c94970a1a?signature=AYABeHW33XQ%2BKE1XVmiHXPsrYVAAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucB4YScHWunevFvjD4SqKlfwQAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDBtV9472RSuYuXFg6gIBEIA7XcPQruhFl7%2BRCGzCYKsqBRxrjxghQM8EROaLpNinyqY8rgNICKvqhycgrUO2CYGOQoSlnV5xuUaczzwAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgFBQUej7v3bAgpWhqpVzM53AAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMnDSP6G6gwB8oYiFNAgEQgDvybb2cLOvvzYa3o0LHrpFf%2FXclkeKjemEkXGKFnJa5KKr7jVyShbOnbGaniF58%2BX%2BlpUHi2%2B2pvIy47QAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAV1j8%2BwKQ6BWy4lSy5rUDcwAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAzjSKP%2BgwiyL7xYCkgCARCAO7e2kGecYBTi1V%2FgCxf0I%2B%2Br5X%2BWnYscovUWIJjjr%2FU5NgDlieKNWmcmstq4nJXp0psYBZf8vadaBH0wAgAAAAAMAAAQAAAAAAAAAAAAAAAAABw%2FFR3pn8gCFswCS9gXjnb%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADLuOsltKzpJXsJ1mljxTJha3U8KTPmUl4%2FGelMc2TESpYxi4k8Wn9j93of7Q8I75UCJB77HK%2F6wSWFS9muaXcCAV1I%3D&product=jira
**Video:** VIDEO LINK (upload `video/out/tether.mp4` to YouTube, public)
**App ID:** ari:cloud:ecosystem::app/74593019-7741-4016-9774-018c94970a1a
**Thumbnail:** marketplace/devpost-thumbnail-3x2.png
**Marketplace listing:** https://marketplace.atlassian.com/apps/1094035967 (free; submitted 2026-12-16, pending Atlassian approval)

**Form answers (paste as-is):**
- *Project start date:* 2026-12-11 (new app, built entirely during the submission period)
- *Why this category:* Tether is for regulated, safety-critical engineering (automotive ISO 26262, medical IEC 62304, avionics DO-178C), where every requirement must trace to current tests.
- *Why this bonus:* five Forge actions are exposed through a `rovo:mcp` module, so Claude, Cursor or VS Code can read the trace and mark links reviewed through the Atlassian Remote MCP Server; an agent skill in the repo tells coding agents when to call them.
- *AI tools used:* Claude Code (code, tests, docs and video tooling). The app itself uses no AI model at runtime.
- *Forge feedback:* UI Kit and KVS made a no-egress app easy, and Runs on Atlassian eligibility came for free. Rough edges: `forge register` needs `-s <developer space id> -y` in CI because the space prompt fails without a TTY, and Jira's changelog stores descriptions as wiki markup, so formatting-only edits look like text changes until you strip the markup.

---

## Inspiration
Safety-critical industries live on traceability. ISO 26262 for cars, IEC 62304 for medical device software, DO-178C for avionics: every requirement must trace to the design that implements it and the test that verifies it, and auditors check that the trace is *current*. Teams already link requirements and tests in Jira. What Jira can't tell them is that someone changed "brake within 500 ms" to "200 ms" last Tuesday, and the bench test that "verifies" it still checks 500. Dedicated requirements tools call this a *suspect link*. Tether brings it to Jira.

## What it does
- **Suspect links.** When the summary, description or acceptance criteria of a linked issue changes, every trace link on it turns suspect until someone checks the other side and clicks **Reviewed, still valid**. Status, assignee and formatting edits don't count.
- **Exactly what changed**, numbers first: `Description: "500" → "200" in "The system shall begin braking within 200 ms after an obstacle is detected."`
- **The owners are told**: one comment on the changed requirement lists the now-suspect tests and designs and @mentions their assignees.
- **Coverage matrix** on a project page: which requirements have tests, which don't, which tests verify nothing, suspect links on top.
- **Impact of change**: everything reachable over trace links, up to 4 hops, before you edit a requirement.
- **Rovo agent** ("Which links are suspect before the release?", "If I change BRK-12, what must be re-verified?").
- **MCP server** with five tools, plus an open-source **agent skill** (`skills/tether/SKILL.md`) that teaches coding agents like Claude Code or Cursor to check the trace before touching code that implements a requirement, and to say which links a change makes suspect.

## How we built it
- **Forge** end to end: a UI Kit `jira:issuePanel` and `jira:projectPage`, triggers on `avi:jira:updated:issue` and `avi:jira:created:issuelink`, five `action` modules shared by a `rovo:agent` and a `rovo:mcp` server, and Forge KVS.
- **The model** is two numbers: each issue has a text version that goes up on material changes, and each link stores the versions of both ends at its last review. Suspect = either end moved since. New links start reviewed.
- **Changes come from the issue's own changelog**, deduplicated by history id, so duplicate or out-of-order events never double count. A sentence-level diff over the old and new text pairs rewritten sentences and trims them to the changed words.
- Issues are read **as the current user**; only people who can edit one end may review a link; only project admins change settings. No external calls: eligible for **Runs on Atlassian**. No LLM in the loop, so a changed limit is quoted, never paraphrased.

## Challenges we ran into
- **What is a change?** Jira's changelog stores descriptions as wiki markup, so bolding "500 ms" looks like an edit. Markup is stripped before comparing.
- **Not every link is a trace link.** "Blocks" and "Duplicate" links would drown the signal, so link types are configurable per project (localized names too).
- **Links created after a change** must not inherit old changes: a trigger on link creation records both ends' current versions.

## Testing instructions
1. Install Tether with the installation link on a Jira Cloud site (company-managed or team-managed projects).
2. Issue types: by default "Requirement" and "Story" are requirements, "Test" and "Test Case" are tests. If your project has no Test type, open the project page **Traceability** (project sidebar, Apps), click **Edit settings** (project admins) and add e.g. "Task" as a test type.
3. Create a Story with the description "The system shall begin braking within 500 ms after an obstacle is detected." and a test issue "Bench test: braking latency". Link them with any link type except Blocks, Cloners or Duplicate (for example "relates to").
4. On the test, open the **Traceability** panel (apps button next to the issue title): the link is up to date.
5. Edit the Story's description and change 500 to 200. Within about a minute the link turns suspect on both issues, the panel shows `Description: "500" → "200" in "…"`, and Tether comments on the Story with an @mention of the test's assignee. Changing status or assignee, or only making text bold, does not do this.
6. On the test, click **Reviewed, still valid**. The link is up to date again.
7. The project page **Traceability** shows coverage, requirements without tests, tests that verify nothing, and suspect links at the top.
8. With Rovo enabled: open Rovo Chat, pick the **Tether** agent and ask "Which links are suspect in <project key>?" or "If I change <issue key>, what must be re-verified?".
9. MCP: connect an MCP client to the Atlassian Remote MCP Server for the site. Tether's tools (get-trace, impact-of-change, list-suspect-links, find-coverage-gaps, mark-link-reviewed) appear alongside Atlassian's.

## Accomplishments that we're proud of
A trace that tells you when it's wrong, in the words of the requirement itself, and an MCP + skill combo that lets a coding agent notice that the spec moved before it writes the code.

## What we learned
Traceability isn't a matrix you fill in once; it's a set of promises that break silently. Two version numbers per link are enough to make them break loudly.

## What's next for Tether
- Baselines: freeze the trace at a release and diff against it.
- Export of the matrix for audits (CSV / PDF).
- Confluence specs as trace sources.
- Marketplace approval (listing submitted 2026-12-16).

*Built with AI assistance (Claude Code); all code is in the linked repository.*
