import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  config, clean, materialItems, bump, traceLinks, linkState, reviewRecord, describeChange, describeChanges,
  coverage, impact, suspectCommentAdf,
} from '../src/trace.js';

const cfg = config();
const st = (name, done = false) => ({ name, statusCategory: { key: done ? 'done' : 'indeterminate' } });
const ref = (id, key, type, summary = key) => ({ id, key, fields: { summary, status: st('Open'), issuetype: { name: type } } });
const tests = { id: 1, name: 'Tests', inward: 'is tested by', outward: 'tests' };
const blocks = { id: 2, name: 'Blocks', inward: 'is blocked by', outward: 'blocks' };

const REQ = {
  id: '100', key: 'BRK-1',
  fields: {
    summary: 'Emergency braking response time', issuetype: { name: 'Requirement' }, status: st('Approved'),
    issuelinks: [
      { id: '9001', type: tests, inwardIssue: ref('200', 'BRK-7', 'Test', 'Brake latency bench test') },
      { id: '9002', type: blocks, outwardIssue: ref('300', 'BRK-9', 'Task') },
    ],
  },
};

const OLD = 'h2. Behaviour\nThe system shall begin braking within *500 ms* after an obstacle is detected. The driver shall be warned acoustically.';
const NEW = 'h2. Behaviour\nThe system shall begin braking within *200 ms* after an obstacle is detected. The driver shall be warned acoustically and visually.';

test('wiki formatting is not a change', () => {
  assert.equal(clean('within *500 ms* after'), 'within 500 ms after');
  assert.equal(clean('h2. Behaviour'), 'Behaviour');
  assert.equal(clean('see [the spec|https://x.y/spec]'), 'see the spec');
  const items = materialItems({ items: [
    { field: 'description', fromString: 'within 500 ms', toString: 'within *500 ms*' },
    { field: 'status', fromString: 'Open', toString: 'Done' },
  ] }, cfg);
  assert.equal(items.length, 0);
});

test('summary, description and acceptance criteria are material; status and assignee are not', () => {
  const items = materialItems({ items: [
    { field: 'description', fromString: OLD, toString: NEW },
    { field: 'Acceptance Criteria', fromString: 'a', toString: 'b' },
    { field: 'assignee', fromString: 'Ana', toString: 'Bo' },
  ] }, cfg);
  assert.deepEqual(items.map((i) => i.field), ['description', 'Acceptance Criteria']);
});

test('trace links skip ignored link types and read the relation from this side', () => {
  const links = traceLinks(REQ, cfg);
  assert.equal(links.length, 1);
  assert.equal(links[0].relation, 'is tested by');
  assert.equal(links[0].other.key, 'BRK-7');
  assert.equal(links[0].a, '100');
});

test('a link turns suspect when either end changes and clears once reviewed', () => {
  const [link] = traceLinks(REQ, cfg);
  const at = '2026-12-11T10:00:00Z';
  assert.equal(linkState(link, null, null, null).suspect, false);

  const reviewed = reviewRecord(link, null, null, { by: 'u1', at });
  const v1 = bump(null, [{ field: 'description', fromString: OLD, toString: NEW }], { by: 'u2', at });
  const s = linkState(link, v1, null, reviewed);
  assert.equal(s.suspect, true);
  assert.equal(s.changed[0].issueId, '100');
  assert.equal(s.changed[0].changes[0].to, NEW);

  assert.equal(linkState(link, v1, null, reviewRecord(link, v1, null, { by: 'u1', at })).suspect, false);
  // the test changing makes the link suspect too
  const t1 = bump(null, [{ field: 'summary', fromString: 'a', toString: 'b' }], { by: 'u3', at });
  assert.equal(linkState(link, v1, t1, reviewRecord(link, v1, null, { by: 'u1', at })).suspect, true);
});

test('version log keeps the last 20 changes', () => {
  let v = null;
  for (let i = 0; i < 25; i++) v = bump(v, [{ field: 'summary', fromString: `${i}`, toString: `${i + 1}` }], { by: 'u', at: 't' });
  assert.equal(v.n, 25);
  assert.equal(v.log.length, 20);
  assert.equal(v.log[0].n, 6);
});

test('what changed: values first, quoted exactly', () => {
  const lines = describeChange({ field: 'description', from: OLD, to: NEW });
  assert.equal(lines[0], 'Description: "500" → "200" in "The system shall begin braking within 200 ms after an obstacle is detected."');
  assert.match(lines[1], /Description: added "and visually\."/);
  const one = describeChange({ field: 'description', from: 'Brake within 500 ms after an obstacle is detected and warn with an audible alert.', to: 'Brake within 200 ms after an obstacle is detected and warn with an audible and visual alert.' });
  assert.deepEqual(one.map((l) => l.split(' in ')[0]), ['Description: "500" → "200"', 'Description: added "and visual"']);
  assert.deepEqual(describeChange({ field: 'summary', from: '', to: 'Brake' }), ['Summary added: "Brake"']);
  assert.equal(describeChanges(Array.from({ length: 9 }, (_, i) => ({ field: 'summary', from: `v${i}`, to: `v${i + 1}` })), 6).at(-1), '…and 3 more');
});

test('coverage finds untested requirements and orphan tests', () => {
  const lone = { id: '101', key: 'BRK-2', fields: { summary: 'Hill hold', issuetype: { name: 'Requirement' }, status: st('Draft'), issuelinks: [] } };
  const orphan = { id: '201', key: 'BRK-8', fields: { summary: 'Old test', issuetype: { name: 'Test' }, status: st('Open'), issuelinks: [] } };
  const c = coverage([REQ, lone, orphan], cfg);
  assert.equal(c.total, 2);
  assert.equal(c.covered, 1);
  assert.deepEqual(c.untested.map((r) => r.key), ['BRK-2']);
  assert.deepEqual(c.orphanTests.map((t) => t.key), ['BRK-8']);
  assert.deepEqual(c.rows[0].tests, ['BRK-7']);
});

test('custom settings: comma lists and localized type names', () => {
  const de = config({ requirementTypes: 'Anforderung, Story', testTypes: ['Testfall'] });
  assert.deepEqual(de.requirementTypes, ['Anforderung', 'Story']);
  assert.deepEqual(de.testTypes, ['Testfall']);
  assert.deepEqual(de.ignoredLinkTypes, ['Blocks', 'Cloners', 'Duplicate']);
});

test('impact walks trace links breadth-first without loops', async () => {
  const graph = { A: ['B', 'C'], B: ['A', 'D'], C: ['D'], D: ['E'], E: [] };
  const linksOf = async (k) => graph[k].map((o) => ({ relation: 'relates to', other: { key: o } }));
  const out = await impact('A', linksOf, 3);
  assert.deepEqual(out.map((i) => `${i.key}@${i.depth}`), ['B@1', 'C@1', 'D@2', 'E@3']);
  assert.equal((await impact('A', linksOf, 1)).length, 2);
});

test('comment mentions the owners of suspect issues', () => {
  const doc = suspectCommentAdf(['Description: "500" → "200"'], [{ key: 'BRK-7', summary: 'Bench test', relation: 'is tested by', assigneeId: 'acc-1' }]);
  const s = JSON.stringify(doc);
  assert.match(s, /makes 1 linked issue suspect until someone reviews it/);
  assert.match(s, /"type":"mention","attrs":\{"id":"acc-1"\}/);
});
