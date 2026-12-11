// End to end against a fake Jira and an in-memory KVS: link → requirement edited → test suspect → reviewed.
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';

const store = new Map();
const comments = [];
const st = (name) => ({ name, statusCategory: { key: 'indeterminate' } });
const tests = { id: 1, name: 'Tests', inward: 'is tested by', outward: 'tests' };
const project = { id: '10000', key: 'BRK' };
const OLD = 'The system shall begin braking within *500 ms* after an obstacle is detected.';
const NEW = 'The system shall begin braking within *200 ms* after an obstacle is detected.';
const ISSUES = {
  'BRK-1': { id: '100', key: 'BRK-1', fields: { summary: 'Emergency braking response time', issuetype: { name: 'Requirement' }, status: st('Approved'), project, assignee: null,
    issuelinks: [{ id: '9001', type: tests, inwardIssue: { id: '200', key: 'BRK-7', fields: { summary: 'Brake latency bench test', status: st('Open'), issuetype: { name: 'Test' } } } }] } },
  'BRK-7': { id: '200', key: 'BRK-7', fields: { summary: 'Brake latency bench test', issuetype: { name: 'Test' }, status: st('Open'), project, assignee: { accountId: 'u7' },
    issuelinks: [{ id: '9001', type: tests, outwardIssue: { id: '100', key: 'BRK-1', fields: { summary: 'Emergency braking response time', status: st('Approved'), issuetype: { name: 'Requirement' } } } }] } },
};
const changelog = { 'BRK-1': [], 'BRK-7': [] };
const byId = (id) => Object.values(ISSUES).find((i) => i.id === String(id));

function fakeJira(path, init = {}) {
  const url = new URL(path, 'https://x');
  const p = url.pathname;
  const q = Object.fromEntries(url.searchParams);
  const body = init.body ? JSON.parse(init.body) : null;
  let m;
  const out = (() => {
    if (p === '/rest/api/3/myself') return { accountId: 'u7', displayName: 'Tess Tester' };
    if (p === '/rest/api/3/mypermissions') return { permissions: { [q.permissions]: { havePermission: true } } };
    if (p === '/rest/api/3/user') return { displayName: 'Tess Tester' };
    if (p === '/rest/api/3/project/BRK') return project;
    if ((m = p.match(/^\/rest\/api\/3\/issue\/([A-Z]+-\d+)\/changelog$/))) {
      const all = changelog[m[1]];
      const start = Number(q.startAt || 0);
      return { total: all.length, values: all.slice(start, start + Number(q.maxResults)) };
    }
    if ((m = p.match(/^\/rest\/api\/3\/issue\/([A-Z]+-\d+)\/comment$/))) { comments.push({ key: m[1], body: body.body }); return {}; }
    if ((m = p.match(/^\/rest\/api\/3\/issue\/([A-Z]+-\d+)$/))) return ISSUES[m[1]] ?? null;
    if (p === '/rest/api/3/search/jql') {
      const ids = body.jql.match(/^id in \(([\d,]+)\)$/);
      return { issues: ids ? ids[1].split(',').map(byId) : Object.values(ISSUES) };
    }
    throw new Error(`fake Jira has no ${p}`);
  })();
  return { ok: out !== null, status: out === null ? 404 : 200, json: async () => out };
}

const route = (s, ...v) => s.reduce((a, part, i) => a + part + (i < v.length ? encodeURIComponent(v[i]) : ''), '');
const client = () => ({ requestJira: async (path, init) => fakeJira(path, init) });
mock.module('@forge/api', { namedExports: { asUser: client, asApp: client, route } });
mock.module('@forge/kvs', { namedExports: { kvs: { get: async (k) => store.get(k), set: async (k, v) => { store.set(k, structuredClone(v)); } } } });
mock.module('@forge/resolver', { defaultExport: class { d = {}; define(n, f) { this.d[n] = f; } getDefinitions() { return this.d; } } });

const app = await import('../src/index.js');
const edit = (key, id, items) => changelog[key].push({ id: String(id), created: new Date().toISOString(), author: { accountId: 'u1' }, items });

test('requirement edit makes the linked test suspect until it is reviewed', async () => {
  await app.onLinkCreated({ id: 9001, sourceIssueId: 200, destinationIssueId: 100, atlassianId: 'u1' });
  assert.equal((await app.getTrace({ issueKey: 'BRK-7' })).suspectLinks, 0);

  edit('BRK-1', 5001, [{ field: 'description', fromString: OLD, toString: NEW }]);
  await app.onIssueUpdated({ issue: { key: 'BRK-1' }, atlassianId: 'u1' });
  await app.onIssueUpdated({ issue: { key: 'BRK-1' }, atlassianId: 'u1' }); // duplicate event
  assert.equal(store.get('v:100').n, 1, 'one bump despite the duplicate event');
  assert.equal(comments.length, 1, 'one comment');
  const adf = JSON.stringify(comments[0].body);
  assert.match(adf, /"mention".*"u7"/, 'mentions the test owner');
  assert.match(adf, /BRK-7/);

  const t = await app.getTrace({ issueKey: 'BRK-7' });
  assert.equal(t.suspectLinks, 1);
  assert.match(JSON.stringify(t.links[0].whatChanged), /\\"500\\" → \\"200\\"/);

  const s = await app.listSuspectLinks({ projectKey: 'BRK' });
  assert.equal(s.count, 1);
  assert.equal((await app.findCoverageGaps({ projectKey: 'BRK' })).requirementsCovered, '1 of 1');
  const view = await app.handler.project({ context: { extension: { project: { key: 'BRK' } } } });
  assert.equal(view.suspect.length, 1);
  assert.equal(view.canAdmin, true);

  assert.match(await app.markLinkReviewed({ issueKey: 'BRK-7', linkedIssueKey: 'BRK-1' }), /reviewed by Tess Tester/);
  assert.equal((await app.getTrace({ issueKey: 'BRK-7' })).suspectLinks, 0);

  edit('BRK-1', 5002, [{ field: 'status', fromString: 'Approved', toString: 'Done' }]);
  await app.onIssueUpdated({ issue: { key: 'BRK-1' }, atlassianId: 'u1' });
  assert.equal(store.get('v:100').n, 1, 'status change is not material');
  assert.equal(store.get('v:100').h, 5002);
  assert.equal((await app.getTrace({ issueKey: 'BRK-1' })).suspectLinks, 0);

  const impact = await app.impactOfChange({ issueKey: 'BRK-1' });
  assert.deepEqual(impact.affected.map((a) => a.issue), ['BRK-7 Brake latency bench test']);

  const panel = await app.handler.review({ context: { extension: { issue: { key: 'BRK-1' } } }, payload: { linkId: '9001' } });
  assert.equal(panel.suspect, 0);
});
