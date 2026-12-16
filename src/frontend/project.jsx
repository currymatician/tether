import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Box, Button, DynamicTable, Heading, Inline, Label, Lozenge, ProgressBar, SectionMessage, Spinner, Stack, Text, Textfield, xcss,
} from '@forge/react';
import { invoke } from '@forge/bridge';

const card = xcss({ borderRadius: 'border.radius' });

function Settings({ s, busy, onSave }) {
  const [v, setV] = useState({
    requirementTypes: s.requirementTypes.join(', '),
    testTypes: s.testTypes.join(', '),
    ignoredLinkTypes: s.ignoredLinkTypes.join(', '),
    materialFields: s.materialFields.join(', '),
  });
  const field = (k, label) => (
    <Stack space="space.050">
      <Label labelFor={k}>{label}</Label>
      <Textfield id={k} name={k} value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} />
    </Stack>
  );
  return (
    <Stack space="space.150">
      {field('requirementTypes', 'Requirement issue types')}
      {field('testTypes', 'Test issue types')}
      {field('ignoredLinkTypes', 'Link types that are not trace links')}
      {field('materialFields', 'Fields whose changes make links suspect')}
      <Inline space="space.100"><Button appearance="primary" isDisabled={busy} onClick={() => onSave(v)}>Save settings</Button></Inline>
      <Text size="small" color="color.text.subtlest">Comma-separated names, as they appear on your site (localized names work).</Text>
    </Stack>
  );
}

function App() {
  const [v, setV] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState('all');
  const [editing, setEditing] = useState(false);
  const run = async (name, payload) => {
    setBusy(true);
    setError(null);
    try { setV(await invoke(name, payload)); setEditing(false); } catch (e) { setError(e.message); } finally { setBusy(false); }
  };
  useEffect(() => { run('project'); }, []);

  if (!v) return error ? <SectionMessage appearance="error"><Text>{error}</Text></SectionMessage> : <Spinner label="Building the trace matrix" />;
  const c = v.coverage;
  const suspectKeys = new Set(v.suspect.flatMap((s) => [s.key, s.other.key]));
  const suspectWith = (key) => v.suspect.flatMap((s) => (s.key === key ? [s.other.key] : s.other.key === key ? [s.key] : []));
  const rows = c.rows.filter((r) => (filter === 'gaps' ? !r.tests.length : filter === 'suspect' ? suspectKeys.has(r.key) : true));

  return (
    <Stack space="space.300">
      {error && <SectionMessage appearance="error"><Text>{error}</Text></SectionMessage>}
      <Stack space="space.100">
        <Heading size="medium">{c.covered} of {c.total} requirements have a test</Heading>
        <ProgressBar value={c.total ? c.covered / c.total : 0} appearance={c.covered === c.total ? 'success' : 'default'} ariaLabel="Test coverage" />
        <Inline space="space.100" shouldWrap>
          <Lozenge appearance={v.suspect.length ? 'moved' : 'success'} isBold>{v.suspect.length} suspect link{v.suspect.length === 1 ? '' : 's'}</Lozenge>
          <Lozenge appearance={c.untested.length ? 'removed' : 'success'}>{c.untested.length} untested requirement{c.untested.length === 1 ? '' : 's'}</Lozenge>
          <Lozenge appearance={c.orphanTests.length ? 'removed' : 'success'}>{c.orphanTests.length} test{c.orphanTests.length === 1 ? '' : 's'} without a requirement</Lozenge>
        </Inline>
      </Stack>

      {v.suspect.length > 0 && (
        <Stack space="space.100">
          <Heading size="small">Suspect links: review before release</Heading>
          {v.suspect.map((s) => (
            <Box key={s.linkId} padding="space.100" backgroundColor="color.background.warning" xcss={card}>
              <Stack space="space.075">
                <Inline space="space.100" alignBlock="center" shouldWrap>
                  <Text weight="medium">{s.key}</Text><Text>{s.summary}</Text>
                  <Text size="small" color="color.text.subtlest">{s.relation}</Text>
                  <Text weight="medium">{s.other.key}</Text><Text>{s.other.summary}</Text>
                </Inline>
                {s.changed.map((ch) => (
                  <Stack key={ch.key} space="space.025">
                    <Text size="small" weight="medium">{ch.key} changed:</Text>
                    {ch.lines.map((line, i) => <Text key={i} size="small">• {line}</Text>)}
                  </Stack>
                ))}
                <Inline><Button spacing="compact" appearance="primary" isDisabled={busy} onClick={() => run('reviewInProject', { key: s.key, linkId: s.linkId })}>Reviewed, still valid</Button></Inline>
              </Stack>
            </Box>
          ))}
        </Stack>
      )}

      <Stack space="space.100">
        <Inline space="space.100" alignBlock="center" spread="space-between">
          <Heading size="small">Trace matrix</Heading>
          <Inline space="space.050">
            {[['all', 'All'], ['gaps', 'No test'], ['suspect', 'Suspect']].map(([k, label]) => (
              <Button key={k} spacing="compact" appearance={filter === k ? 'primary' : 'subtle'} onClick={() => setFilter(k)}>{label}</Button>
            ))}
          </Inline>
        </Inline>
        <DynamicTable
          head={{ cells: [{ key: 'req', content: 'Requirement' }, { key: 'status', content: 'Status' }, { key: 'tests', content: 'Tests' }, { key: 'flag', content: '' }] }}
          rows={rows.map((r) => ({
            key: r.key,
            cells: [
              { key: 'req', content: <Text><Text weight="medium">{r.key}</Text> {r.summary}</Text> },
              { key: 'status', content: <Lozenge>{r.status}</Lozenge> },
              { key: 'tests', content: r.tests.length ? <Text>{r.tests.join(', ')}</Text> : <Lozenge appearance="removed">No test</Lozenge> },
              { key: 'flag', content: suspectKeys.has(r.key) ? <Lozenge appearance="moved">{`Suspect: ${suspectWith(r.key).join(', ')}`}</Lozenge> : <Text> </Text> },
            ],
          }))}
          emptyView={<Text>{c.total ? 'Nothing matches this filter.' : `No issues of type ${v.settings.requirementTypes.join(' or ')} in this project yet. Change the types in the settings below.`}</Text>}
          rowsPerPage={25}
        />
        {c.orphanTests.length > 0 && <Text size="small">Tests without a requirement: {c.orphanTests.map((t) => t.key).join(', ')}</Text>}
      </Stack>

      <Stack space="space.100">
        <Heading size="small">Settings</Heading>
        {editing ? <Settings s={v.settings} busy={busy} onSave={(s) => run('saveSettings', s)} /> : (
          <Stack space="space.050">
            <Text size="small">Requirements: {v.settings.requirementTypes.join(', ')} · Tests: {v.settings.testTypes.join(', ')} · Not trace links: {v.settings.ignoredLinkTypes.join(', ')}</Text>
            {v.canAdmin && <Inline><Button spacing="compact" onClick={() => setEditing(true)}>Edit settings</Button></Inline>}
          </Stack>
        )}
      </Stack>
    </Stack>
  );
}

ForgeReconciler.render(<React.StrictMode><App /></React.StrictMode>);
