import ResolverPkg from '@forge/resolver';
import { asUser, asApp, route } from '@forge/api';
import { kvs } from '@forge/kvs';
import {
  config, materialItems, bump, traceLinks, linkState, reviewRecord, describeChanges, coverage, impact, suspectCommentAdf,
} from './trace.js';

const FIELDS = 'summary,status,issuetype,issuelinks,assignee,project';
const ISSUE_KEY = /^[A-Z][A-Z0-9_]+-\d+$/;
const PROJECT_KEY = /^[A-Z][A-Z0-9_]+$/;
const JSON_HEADERS = { Accept: 'application/json', 'Content-Type': 'application/json' };

async function jira(as, path, init) {
  let res = await as().requestJira(path, init);
  if (res.status === 429 || res.status === 503) { // ponytail: one retry; add backoff if Jira throttles harder
    await new Promise((r) => setTimeout(r, 1000));
    res = await as().requestJira(path, init);
  }
  if (!res.ok) throw new Error(`Jira answered ${res.status} for ${String(path.value ?? path).split('?')[0]}`);
  return res.status === 204 ? null : res.json();
}

const me = () => jira(asUser, route`/rest/api/3/myself`);
const cfgFor = async (projectId) => config(await kvs.get(`cfg:${projectId}`));

/** Reading as the user is the authorization check: no access, no trace data. */
async function loadIssue(key, as = asUser) {
  const k = String(key || '').trim().toUpperCase();
  if (!ISSUE_KEY.test(k)) throw new Error(`"${key}" is not a Jira issue key`);
  return jira(as, route`/rest/api/3/issue/${k}?fields=${FIELDS}`);
}

async function can(permission, { issueKey, projectKey }) {
  const r = issueKey
    ? await jira(asUser, route`/rest/api/3/mypermissions?issueKey=${issueKey}&permissions=${permission}`)
    : await jira(asUser, route`/rest/api/3/mypermissions?projectKey=${projectKey}&permissions=${permission}`);
  return !!r.permissions?.[permission]?.havePermission;
}

async function names(ids) {
  const out = {};
  await Promise.all([...new Set(ids.filter(Boolean))].map(async (id) => {
    out[id] = (await jira(asUser, route`/rest/api/3/user?accountId=${id}`).catch(() => null))?.displayName || 'someone';
  }));
  return out;
}

/** Trace links of an issue with suspect state and "what changed" lines. */
async function linksWithState(issue, cfg) {
  const links = traceLinks(issue, cfg);
  const ids = [...new Set(links.flatMap((l) => [l.a, l.b]))];
  const vers = Object.fromEntries(await Promise.all(ids.map(async (id) => [id, await kvs.get(`v:${id}`)])));
  const rows = await Promise.all(links.map(async (l) => {
    const review = await kvs.get(`r:${l.id}`);
    const s = linkState(l, vers[l.a], vers[l.b], review);
    return {
      ...l,
      suspect: s.suspect,
      reviewedBy: s.reviewedBy,
      reviewedAt: s.reviewedAt,
      changed: s.changed.map((c) => ({ key: c.issueId === l.a ? issue.key : l.other.key, lines: describeChanges(c.changes) })),
    };
  }));
  return { rows, vers };
}

async function issueView(key) {
  const issue = await loadIssue(key);
  const cfg = await cfgFor(issue.fields.project.id);
  const { rows } = await linksWithState(issue, cfg);
  const who = await names(rows.map((r) => r.reviewedBy));
  const v = await kvs.get(`v:${issue.id}`);
  return {
    key: issue.key,
    summary: issue.fields.summary,
    type: issue.fields.issuetype?.name,
    version: v?.n || 0,
    links: rows.map((r) => ({ ...r, reviewedByName: r.reviewedBy ? who[r.reviewedBy] : null })),
    suspect: rows.filter((r) => r.suspect).length,
  };
}

/** Mark the link between two issues reviewed. The user must see both and be able to edit one of them. */
async function review(key, linkedKey) {
  const issue = await loadIssue(key);
  const cfg = await cfgFor(issue.fields.project.id);
  const link = traceLinks(issue, cfg).find((l) => l.other.key === String(linkedKey || '').trim().toUpperCase() || l.id === String(linkedKey));
  if (!link) throw new Error(`${issue.key} has no trace link to ${linkedKey}`);
  await loadIssue(link.other.key); // can the user see the other end?
  if (!(await can('EDIT_ISSUES', { issueKey: issue.key })) && !(await can('EDIT_ISSUES', { issueKey: link.other.key })))
    throw new Error('You need edit permission on one of the two issues to review their link');
  const [user, va, vb] = await Promise.all([me(), kvs.get(`v:${link.a}`), kvs.get(`v:${link.b}`)]);
  await kvs.set(`r:${link.id}`, reviewRecord(link, va, vb, { by: user.accountId, at: new Date().toISOString() }));
  return { link: `${issue.key} ${link.relation} ${link.other.key}`, reviewedBy: user.displayName };
}

/** Issues of a project with their links, as the user. ponytail: first 300 issues; page further for big projects. */
async function projectIssues(projectKey) {
  const k = String(projectKey || '').trim().toUpperCase();
  if (!PROJECT_KEY.test(k)) throw new Error(`"${projectKey}" is not a Jira project key`);
  const issues = [];
  let nextPageToken;
  do {
    const res = await jira(asUser, route`/rest/api/3/search/jql`, {
      method: 'POST',
      headers: JSON_HEADERS,
      body: JSON.stringify({ jql: `project = "${k}" ORDER BY key ASC`, maxResults: 100, fields: FIELDS.split(','), nextPageToken }),
    });
    issues.push(...(res.issues || []));
    nextPageToken = res.nextPageToken;
  } while (nextPageToken && issues.length < 300);
  return { key: k, issues };
}

async function projectView(projectKey) {
  const { key, issues } = await projectIssues(projectKey);
  if (!issues.length) return { projectKey: key, coverage: coverage([], config()), suspect: [], settings: config() };
  const cfg = await cfgFor(issues[0].fields.project.id);
  const seen = new Set();
  const suspect = [];
  for (const issue of issues) {
    const { rows } = await linksWithState(issue, cfg);
    for (const r of rows) {
      if (seen.has(r.id) || !r.suspect) continue;
      seen.add(r.id);
      suspect.push({ linkId: r.id, key: issue.key, summary: issue.fields.summary, relation: r.relation, other: r.other, changed: r.changed });
    }
  }
  return { projectKey: key, coverage: coverage(issues, cfg), suspect, settings: cfg };
}

// ---------- UI resolvers ----------
const Resolver = ResolverPkg.default ?? ResolverPkg; // ESM + CJS default import, see Baton
const resolver = new Resolver();
const issueKeyOf = (req) => req.context.extension.issue.key; // from Jira's context, never the payload
const projectKeyOf = (req) => req.context.extension.project.key;

resolver.define('issue', (req) => issueView(issueKeyOf(req)));
resolver.define('review', async (req) => {
  await review(issueKeyOf(req), req.payload?.linkId);
  return issueView(issueKeyOf(req));
});
resolver.define('project', async (req) => ({
  ...(await projectView(projectKeyOf(req))),
  canAdmin: await can('ADMINISTER_PROJECTS', { projectKey: projectKeyOf(req) }),
}));
resolver.define('reviewInProject', async (req) => {
  const { key, linkId } = req.payload || {};
  const { issues } = await projectIssues(projectKeyOf(req));
  if (!issues.some((i) => i.key === key)) throw new Error(`${key} is not in this project`);
  await review(key, linkId);
  return { ...(await projectView(projectKeyOf(req))), canAdmin: await can('ADMINISTER_PROJECTS', { projectKey: projectKeyOf(req) }) };
});
resolver.define('saveSettings', async (req) => {
  const projectKey = projectKeyOf(req);
  if (!(await can('ADMINISTER_PROJECTS', { projectKey }))) throw new Error('Only project admins can change Tether settings');
  const project = await jira(asUser, route`/rest/api/3/project/${projectKey}`);
  await kvs.set(`cfg:${project.id}`, config(req.payload || {}));
  return { ...(await projectView(projectKey)), canAdmin: true };
});

export const handler = resolver.getDefinitions();

// ---------- Triggers ----------

/**
 * Issue updated: if summary/description/acceptance criteria changed, bump its version (links turn suspect)
 * and comment once, mentioning the owners of the linked issues. Changes come from the issue's own changelog,
 * deduplicated by history id, so repeated or out-of-order events don't double count.
 */
export async function onIssueUpdated(event) {
  const key = event.issue?.key;
  if (!key) return;
  const issue = await loadIssue(key, asApp);
  const cfg = await cfgFor(issue.fields.project.id);
  const rec = await kvs.get(`v:${issue.id}`);
  // The changelog endpoint is oldest-first and paged: read its last page.
  const { total = 0 } = await jira(asApp, route`/rest/api/3/issue/${issue.key}/changelog?maxResults=1`);
  const page = await jira(asApp, route`/rest/api/3/issue/${issue.key}/changelog?startAt=${Math.max(0, total - 50)}&maxResults=50`);
  const histories = (page.values || []).filter((h) =>
    rec?.h ? Number(h.id) > rec.h : Date.now() - Date.parse(h.created) < 15 * 60000);
  if (!histories.length) return;
  const items = histories.flatMap((h) => materialItems(h, cfg));
  const h = Math.max(...histories.map((x) => Number(x.id)));
  if (!items.length) {
    if (rec) await kvs.set(`v:${issue.id}`, { ...rec, h });
    return;
  }
  const last = histories.reduce((a, b) => (Number(b.id) > Number(a.id) ? b : a));
  // ponytail: read-modify-write; two edits in the same second can merge into one bump, which is still correct for "suspect"
  const next = { ...bump(rec, items, { by: last.author?.accountId || event.atlassianId, at: last.created }), h };
  await kvs.set(`v:${issue.id}`, next);

  const links = traceLinks(issue, cfg);
  if (!links.length) return;
  const others = await jira(asApp, route`/rest/api/3/search/jql`, {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify({ jql: `id in (${links.map((l) => Number(l.other.id)).join(',')})`, maxResults: 50, fields: ['assignee'] }),
  });
  const owner = Object.fromEntries((others.issues || []).map((i) => [String(i.id), i.fields?.assignee?.accountId]));
  const lines = describeChanges(next.log.filter((e) => e.n === next.n));
  await jira(asApp, route`/rest/api/3/issue/${issue.key}/comment`, {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify({
      body: suspectCommentAdf(lines, links.map((l) => ({ ...l.other, relation: l.relation, assigneeId: owner[l.other.id] }))),
    }),
  });
}

/** New link: start it reviewed at both ends' current versions, so only later changes make it suspect. */
export async function onLinkCreated(event) {
  const id = event.id ?? event.issueLink?.id;
  const a = event.sourceIssueId ?? event.issueLink?.sourceIssueId;
  const b = event.destinationIssueId ?? event.issueLink?.destinationIssueId;
  if (!id || !a || !b || (await kvs.get(`r:${id}`))) return;
  const link = { id: String(id), a: String(a), b: String(b) };
  const [va, vb] = await Promise.all([kvs.get(`v:${link.a}`), kvs.get(`v:${link.b}`)]);
  await kvs.set(`r:${link.id}`, reviewRecord(link, va, vb, { by: event.atlassianId || null, at: new Date().toISOString() }));
}

// ---------- Rovo actions, also exposed as MCP tools ----------
const keyOf = (p) => String(p?.issueKey || p?.context?.jira?.issueKey || '').trim().toUpperCase();
const projectOf = (p) => String(p?.projectKey || p?.context?.jira?.projectKey || keyOf(p).split('-')[0] || '').trim().toUpperCase();

export async function getTrace(payload) {
  const v = await issueView(keyOf(payload));
  return {
    issue: `${v.key} ${v.summary} (${v.type})`,
    suspectLinks: v.suspect,
    links: v.links.map((l) => ({
      relation: l.relation,
      issue: `${l.other.key} ${l.other.summary}`,
      type: l.other.type,
      status: l.other.status,
      suspect: l.suspect,
      whatChanged: l.changed,
      lastReviewed: l.reviewedAt ? `${l.reviewedAt.slice(0, 10)} by ${l.reviewedByName}` : 'never',
    })),
  };
}

export async function impactOfChange(payload) {
  const start = await loadIssue(keyOf(payload));
  const cfg = await cfgFor(start.fields.project.id);
  const depth = Math.min(Math.max(Number(payload?.depth) || 3, 1), 4);
  const cache = { [start.key]: start };
  const linksOf = async (k) => traceLinks(cache[k] || (cache[k] = await loadIssue(k).catch(() => null)), cfg);
  const affected = await impact(start.key, linksOf, depth);
  return {
    changed: `${start.key} ${start.fields.summary}`,
    affected: affected.map((i) => ({ issue: `${i.key} ${i.summary}`, type: i.type, status: i.status, hops: i.depth, via: `${i.via} ${i.relation} ${i.key}` })),
    note: affected.length ? 'Re-verify these before release; direct links (hops = 1) turn suspect automatically when the text changes.' : 'Nothing is linked to this issue.',
  };
}

export async function listSuspectLinks(payload) {
  const p = await projectView(projectOf(payload));
  return {
    project: p.projectKey,
    count: p.suspect.length,
    suspect: p.suspect.slice(0, 40).map((s) => ({
      link: `${s.key} ${s.relation} ${s.other.key}`,
      issues: [`${s.key} ${s.summary}`, `${s.other.key} ${s.other.summary}`],
      whatChanged: s.changed,
    })),
  };
}

export async function findCoverageGaps(payload) {
  const p = await projectView(projectOf(payload));
  const c = p.coverage;
  return {
    project: p.projectKey,
    requirementsCovered: `${c.covered} of ${c.total}`,
    untestedRequirements: c.untested.map((r) => `${r.key} ${r.summary}`),
    testsWithoutRequirement: c.orphanTests.map((t) => `${t.key} ${t.summary}`),
    suspectLinks: p.suspect.length,
    settings: { requirementTypes: p.settings.requirementTypes, testTypes: p.settings.testTypes },
  };
}

export async function markLinkReviewed(payload) {
  const r = await review(keyOf(payload), payload?.linkedIssueKey);
  return `Marked "${r.link}" as reviewed by ${r.reviewedBy}. It stays clear until either issue's text changes again.`;
}
