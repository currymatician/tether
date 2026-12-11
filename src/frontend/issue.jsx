import React, { useEffect, useState } from 'react';
import ForgeReconciler, { Box, Button, Heading, Inline, Lozenge, SectionMessage, Spinner, Stack, Text, xcss } from '@forge/react';
import { invoke } from '@forge/bridge';

const card = xcss({ borderRadius: 'border.radius' });

const day = (iso) => (iso ? new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '');

function LinkRow({ l, busy, onReview }) {
  return (
    <Box padding="space.100" backgroundColor={l.suspect ? 'color.background.warning' : 'color.background.neutral.subtle'} xcss={card}>
      <Stack space="space.075">
        <Inline space="space.100" alignBlock="center" shouldWrap>
          <Text size="small" color="color.text.subtlest">{l.relation}</Text>
          <Text weight="medium">{l.other.key}</Text>
          <Text>{l.other.summary}</Text>
          <Lozenge>{l.other.type}</Lozenge>
          <Lozenge appearance={l.other.done ? 'success' : 'default'}>{l.other.status}</Lozenge>
          {l.suspect && <Lozenge appearance="moved" isBold>Suspect</Lozenge>}
        </Inline>
        {l.changed.map((c) => (
          <Stack key={c.key} space="space.025">
            <Text size="small" weight="medium">{c.key} changed since the last review:</Text>
            {c.lines.map((line, i) => <Text key={i} size="small">• {line}</Text>)}
          </Stack>
        ))}
        <Inline space="space.100" alignBlock="center">
          {l.suspect && (
            <Button appearance="primary" spacing="compact" isDisabled={busy} onClick={() => onReview(l.id)}>
              Reviewed, still valid
            </Button>
          )}
          <Text size="small" color="color.text.subtlest">
            {l.reviewedAt ? `Last reviewed ${day(l.reviewedAt)} by ${l.reviewedByName}` : 'Not reviewed yet'}
          </Text>
        </Inline>
      </Stack>
    </Box>
  );
}

function App() {
  const [v, setV] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const run = async (name, payload) => {
    setBusy(true);
    setError(null);
    try { setV(await invoke(name, payload)); } catch (e) { setError(e.message); } finally { setBusy(false); }
  };
  useEffect(() => { run('issue'); }, []);

  if (!v) return error ? <SectionMessage appearance="error"><Text>{error}</Text></SectionMessage> : <Spinner label="Loading trace" />;
  const suspect = v.links.filter((l) => l.suspect);
  const clean = v.links.filter((l) => !l.suspect);
  return (
    <Stack space="space.150">
      {error && <SectionMessage appearance="error"><Text>{error}</Text></SectionMessage>}
      {!v.links.length && (
        <SectionMessage appearance="information" title="No trace links yet">
          <Text>Link this issue to the requirements, designs or tests it relates to (for example "is tested by"). When the wording of either side changes, Tether marks the link suspect until someone reviews it.</Text>
        </SectionMessage>
      )}
      {suspect.length > 0 && (
        <SectionMessage appearance="warning" title={`${suspect.length} suspect link${suspect.length === 1 ? '' : 's'}`}>
          <Text>The text on one side changed after the link was last reviewed. Check that the linked work still matches, then mark it reviewed.</Text>
        </SectionMessage>
      )}
      {suspect.length > 0 && <Stack space="space.100">{suspect.map((l) => <LinkRow key={l.id} l={l} busy={busy} onReview={(linkId) => run('review', { linkId })} />)}</Stack>}
      {clean.length > 0 && (
        <Stack space="space.100">
          <Heading size="xsmall">{suspect.length ? 'Up to date' : `Traced to ${clean.length} issue${clean.length === 1 ? '' : 's'}, all up to date`}</Heading>
          {clean.map((l) => <LinkRow key={l.id} l={l} busy={busy} />)}
        </Stack>
      )}
      <Text size="small" color="color.text.subtlest">Text version {v.version}. Summary, description and acceptance-criteria edits count; status, assignee and formatting don't.</Text>
    </Stack>
  );
}

ForgeReconciler.render(<React.StrictMode><App /></React.StrictMode>);
