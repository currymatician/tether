// Pure traceability logic: no Forge imports, so it runs under `node --test`.
//
// Model: every issue has a material version `n` (summary/description/acceptance criteria changes bump it).
// Every trace link remembers, per end, the version it was last reviewed at. A link is *suspect* when
// either end has moved past that version. Reviewing the link stores both ends' current versions.

export const DEFAULTS = {
  requirementTypes: ['Requirement', 'Story'],
  testTypes: ['Test', 'Test Case'],
  ignoredLinkTypes: ['Blocks', 'Cloners', 'Duplicate'], // ponytail: matched by name; localized sites set their own list
  materialFields: ['summary', 'description', 'Acceptance Criteria'],
};

const norm = (s) => String(s ?? '').trim().toLowerCase();
const inList = (list, v) => (list || []).some((x) => norm(x) === norm(v));
const cap = (s, n = 4000) => (s == null ? '' : String(s).slice(0, n));
const cut = (s, n) => (s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s);

/** Stored settings over defaults; lists may arrive as "a, b, c". */
export function config(stored) {
  const out = { ...DEFAULTS };
  for (const k of Object.keys(DEFAULTS)) {
    const v = stored?.[k];
    if (Array.isArray(v)) out[k] = v.map((x) => String(x).trim()).filter(Boolean).slice(0, 30);
    else if (typeof v === 'string') out[k] = v.split(',').map((x) => x.trim()).filter(Boolean).slice(0, 30);
  }
  return out;
}

/** Jira wiki markup -> plain words, so bolding a number isn't a change. */
export function clean(s) {
  // ponytail: covers the common wiki marks; exotic macros fall through as text
  return String(s ?? '')
    .replace(/\{(color|panel|code|noformat|quote)(:[^}]*)?\}/g, ' ')
    .replace(/^\s*(h[1-6]\.|bq\.|[*#-]+)\s+/gm, '')
    .replace(/(^|[\s(])[*_+~^]+(?=\S)|(?<=\S)[*_+~^]+(?=[\s.,;:!?)]|$)/g, '$1')
    .replace(/\[([^|\]]+)\|[^\]]+\]/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Changelog items that change what an issue *says*, not its status, assignee or labels. */
export function materialItems(changelog, cfg) {
  return (changelog?.items || []).filter(
    (i) => (inList(cfg.materialFields, i.field) || inList(cfg.materialFields, i.fieldId)) && clean(i.fromString) !== clean(i.toString),
  );
}

/** New version record after a material change. Keeps the last 20 field changes for "what changed". */
export function bump(rec, items, { by, at }) {
  const n = (rec?.n || 0) + 1;
  const log = [...(rec?.log || []), ...items.map((i) => ({ n, at, by, field: i.field, from: cap(i.fromString), to: cap(i.toString) }))];
  return { n, at, by, log: log.slice(-20) };
}

export const since = (rec, n) => (rec?.log || []).filter((e) => e.n > n);

/** Trace links of an issue, as seen from that issue. Ignored link types (Blocks, Duplicate...) drop out. */
export function traceLinks(issue, cfg) {
  return (issue?.fields?.issuelinks || [])
    .filter((l) => !inList(cfg.ignoredLinkTypes, l.type?.name) && (l.outwardIssue || l.inwardIssue))
    .map((l) => {
      const o = l.outwardIssue || l.inwardIssue;
      return {
        id: String(l.id),
        a: String(issue.id),
        b: String(o.id),
        type: l.type?.name,
        relation: l.outwardIssue ? l.type?.outward : l.type?.inward,
        other: {
          id: String(o.id),
          key: o.key,
          summary: o.fields?.summary || '',
          status: o.fields?.status?.name || '',
          done: o.fields?.status?.statusCategory?.key === 'done',
          type: o.fields?.issuetype?.name || '',
        },
      };
    });
}

/** Suspect if either end changed since the link was last reviewed. Unreviewed links count from version 0. */
export function linkState(link, verA, verB, review) {
  const changed = [];
  for (const [id, ver] of [[link.a, verA], [link.b, verB]]) {
    const seen = review?.[id] ?? 0;
    if ((ver?.n || 0) > seen) changed.push({ issueId: id, changes: since(ver, seen) });
  }
  return { suspect: changed.length > 0, changed, reviewedBy: review?.by || null, reviewedAt: review?.at || null };
}

export const reviewRecord = (link, verA, verB, { by, at }) => ({ [link.a]: verA?.n || 0, [link.b]: verB?.n || 0, by, at });

// ---------- "What changed", sentence by sentence ----------

const sentences = (s) => String(s ?? '').split(/\n+/).flatMap((line) => clean(line).split(/(?<=[.!?;])\s+/)).filter(Boolean);
const words = (s) => s.split(' ');

function similarity(x, y) {
  const a = new Set(words(x.toLowerCase())), b = new Set(words(y.toLowerCase()));
  return [...a].filter((w) => b.has(w)).length / Math.max(a.size, b.size);
}

/** The differing middle: "respond within 500 ms" vs "... 200 ms" -> { from: '500', to: '200' }. */
export function delta(before, after) {
  const a = words(before), b = words(after);
  const same = (x, y) => x.replace(/[.,;:!?]+$/, '') === y.replace(/[.,;:!?]+$/, ''); // "acoustically." matches "acoustically"
  let p = 0;
  while (p < a.length && p < b.length && same(a[p], b[p])) p++;
  let s = 0;
  while (s < a.length - p && s < b.length - p && a[a.length - 1 - s] === b[b.length - 1 - s]) s++;
  return { from: a.slice(p, a.length - s).join(' '), to: b.slice(p, b.length - s).join(' ') };
}

/** Word-level edits of one sentence, grouped into runs: [{ from, to }]. */
function hunks(before, after) {
  const out = [];
  let cur = null;
  for (const o of editScript(words(before), words(after))) {
    if (o.op === '=') { cur = null; continue; }
    if (!cur) out.push(cur = { from: [], to: [] });
    (o.op === '-' ? cur.from : cur.to).push(o.t);
  }
  return out.map((h) => ({ from: h.from.join(' '), to: h.to.join(' ') }));
}

function editScript(a, b) {
  // ponytail: O(n*m) LCS; requirement texts are short, switch to Myers if descriptions grow to thousands of sentences
  const n = a.length, m = b.length;
  const L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const ops = [];
  let i = 0, j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && a[i] === b[j]) { i++; j++; ops.push({ op: '=' }); }
    else if (j < m && (i === n || L[i][j + 1] >= L[i + 1][j])) ops.push({ op: '+', t: b[j++] });
    else ops.push({ op: '-', t: a[i++] });
  }
  return ops;
}

/** One field change -> human lines, changed values first: `"500 ms" → "200 ms"`. */
export function describeChange(e) {
  const field = norm(e.field) === 'summary' ? 'Summary' : norm(e.field) === 'description' ? 'Description' : e.field;
  const before = sentences(e.from), after = sentences(e.to);
  if (!before.length) return [`${field} added: "${cut(after.join(' '), 140)}"`];
  if (!after.length) return [`${field} cleared`];
  const out = [];
  let removed = [], added = [];
  const flush = () => {
    while (removed.length || added.length) {
      const r = removed[0], a = added[0];
      const oneForOne = removed.length === 1 && added.length === 1; // a sentence swapped for another reads as a change
      if (r && a && (oneForOne || similarity(r, a) >= 0.3)) {
        const small = (d) => d.from.length <= 40 && d.to.length <= 40;
        let parts = [delta(r, a)];
        if (!small(parts[0])) parts = hunks(r, a); // "500 → 200" and "added 'and visual'" in one sentence
        if (parts.length > 3 || !parts.every(small)) out.push({ num: /\d/.test(r + a), text: `${field} reworded: "${cut(a, 120)}"` });
        else for (const d of parts) out.push({
          num: /\d/.test(d.from + d.to),
          text: !d.from ? `${field}: added "${d.to}" in "${cut(a, 100)}"`
            : !d.to ? `${field}: dropped "${d.from}" from "${cut(a, 100)}"`
            : `${field}: "${d.from}" → "${d.to}" in "${cut(a, 100)}"`,
        });
        removed.shift(); added.shift();
      } else if (r && (!a || removed.length >= added.length)) {
        out.push({ num: /\d/.test(r), text: `${field}: removed "${cut(r, 120)}"` }); removed.shift();
      } else {
        out.push({ num: /\d/.test(a), text: `${field}: new "${cut(a, 120)}"` }); added.shift();
      }
    }
  };
  for (const o of editScript(before, after)) {
    if (o.op === '-') removed.push(o.t);
    else if (o.op === '+') added.push(o.t);
    else flush();
  }
  flush();
  return out.sort((x, y) => Number(y.num) - Number(x.num)).map((x) => x.text);
}

export const describeChanges = (log, max = 6) => {
  const lines = log.flatMap(describeChange);
  return lines.length > max ? [...lines.slice(0, max), `…and ${lines.length - max} more`] : lines;
};

// ---------- Project views ----------

/** Requirements with their tests, plus the gaps an auditor asks about first. */
export function coverage(issues, cfg) {
  const isReq = (t) => inList(cfg.requirementTypes, t);
  const isTest = (t) => inList(cfg.testTypes, t);
  const typeOf = (i) => i.fields?.issuetype?.name;
  const rows = issues.filter((i) => isReq(typeOf(i))).map((i) => {
    const links = traceLinks(i, cfg);
    return {
      id: String(i.id),
      key: i.key,
      summary: i.fields?.summary || '',
      status: i.fields?.status?.name || '',
      tests: links.filter((l) => isTest(l.other.type)).map((l) => l.other.key),
      linked: links.length,
    };
  });
  const orphanTests = issues
    .filter((i) => isTest(typeOf(i)) && !traceLinks(i, cfg).some((l) => isReq(l.other.type)))
    .map((i) => ({ key: i.key, summary: i.fields?.summary || '' }));
  const untested = rows.filter((r) => !r.tests.length);
  return {
    rows,
    untested,
    orphanTests,
    covered: rows.length - untested.length,
    total: rows.length,
  };
}

/** Everything reachable from an issue over trace links, nearest first. `linksOf(key)` returns traceLinks(). */
export async function impact(startKey, linksOf, maxDepth = 3, maxIssues = 60) {
  const seen = new Set([startKey]);
  const out = [];
  let frontier = [startKey];
  for (let depth = 1; depth <= maxDepth && frontier.length && out.length < maxIssues; depth++) {
    const next = [];
    for (const key of frontier) {
      for (const l of await linksOf(key)) {
        if (seen.has(l.other.key) || out.length >= maxIssues) continue;
        seen.add(l.other.key);
        out.push({ ...l.other, depth, via: key, relation: l.relation });
        next.push(l.other.key);
      }
    }
    frontier = next;
  }
  return out;
}

// ---------- Comment ----------

const text = (t, marks) => ({ type: 'text', text: t, ...(marks ? { marks } : {}) });
const para = (...content) => ({ type: 'paragraph', content });
const bullets = (items) => ({ type: 'bulletList', content: items.map((c) => ({ type: 'listItem', content: [para(...c)] })) });

/** ADF comment posted on the issue that changed: what changed, which linked issues are now suspect, whose they are. */
export function suspectCommentAdf(changeLines, linked) {
  const n = linked.length;
  return {
    type: 'doc',
    version: 1,
    content: [
      para(text(`Tether: this change makes ${n} linked issue${n === 1 ? '' : 's'} suspect until someone reviews ${n === 1 ? 'it' : 'them'}.`, [{ type: 'strong' }])),
      bullets(changeLines.map((l) => [text(l)])),
      para(text('Now suspect:')),
      bullets(
        linked.map((l) => [
          text(`${l.key} ${cut(l.summary, 80)}`),
          text(` (${l.relation})`),
          ...(l.assigneeId ? [text(' – '), { type: 'mention', attrs: { id: l.assigneeId } }] : []),
        ]),
      ),
      para(text('Check them and click "Reviewed" in the Tether traceability panel.')),
    ],
  };
}
