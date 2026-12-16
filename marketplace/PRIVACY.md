# Tether privacy policy

*Last updated: 16 December 2026*

Tether is an Atlassian Forge app for Jira Cloud. It runs entirely on Atlassian's Forge platform.

**What Tether reads.** When you open the Traceability panel or project page, ask the Tether Rovo agent, or call Tether's MCP tools, Tether reads the relevant Jira issues (summary, status, type, links, assignee) as you, using your existing Jira permissions. When an issue is updated or a link is created, Tether reads that issue's changelog as the app to detect changes to the summary, description and acceptance criteria.

**What Tether stores.** Inside your site's Forge storage only: per issue, a text version number and the last 20 material changes (field name, old and new text, up to 4,000 characters each, account ID of the editor, time); per trace link, the versions last reviewed and who reviewed it (account ID, time); per project, the trace settings. Tether stores no other issue content.

**What leaves Atlassian.** Nothing. Tether makes no requests outside Atlassian's infrastructure, uses no analytics or trackers and no external AI models, and doesn't sell or share data.

**Retention and deletion.** Stored data stays until the app is uninstalled, at which point Forge deletes the app's storage for that site.

**Contact.** Open an issue on the project's repository: https://github.com/currymatician/tether/issues.
