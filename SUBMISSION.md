# Devpost submission: Tether (Codegeist 2026)

**Project name:** Tether
**Tagline (≤200 chars):** Requirements traceability for Jira. When a requirement's text changes, every linked test turns "suspect" until someone reviews it, and Tether says exactly what changed (500 ms → 200 ms).
**Category:** Apps for Specialized Industries
**Bonus prize:** Best app with Atlassian MCP
**Built with:** forge, ui-kit, rovo, mcp, jira, javascript, react, node.js
**Try it out:** REPO LINK
**Install link (own field):** INSTALL LINK
**Video:** VIDEO LINK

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

## Accomplishments that we're proud of
A trace that tells you when it's wrong, in the words of the requirement itself, and an MCP + skill combo that lets a coding agent notice that the spec moved before it writes the code.

## What we learned
Traceability isn't a matrix you fill in once; it's a set of promises that break silently. Two version numbers per link are enough to make them break loudly.

## What's next for Tether
- Baselines: freeze the trace at a release and diff against it.
- Export of the matrix for audits (CSV / PDF).
- Confluence specs as trace sources.
- Marketplace listing.

*Built with AI assistance (Claude Code); all code is in the linked repository.*
