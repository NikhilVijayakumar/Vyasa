// Write a proposal and follow it. Sending only saves it into Dhi; Dhi takes it in when it is opened, and a director decides there.
import React, { useState } from 'react';
import { useLanguage } from '@nikhilvijayakumar/prati';
import { Alert, Box, Button, Card, CardContent, Chip, MenuItem, Paper, Stack, TextField, Typography } from '@mui/material';
import { backend, hosted, studio, useLoad } from './studio/api';
import { proposalState, type Proposal } from './studio/model';

interface Repository { project_id: string; display_name: string }

const load = async (): Promise<{ repositories: Repository[]; items: Proposal[] }> => {
  const [found, sent] = await Promise.all([backend<{ data: { projects: Repository[] } }>('vyasa:search', {}), studio<{ items: Proposal[] }>('proposalList')]);
  return { repositories: found.data.projects, items: sent.items };
};

export function Proposals(): React.JSX.Element {
  const { literal: t } = useLanguage();
  if (!hosted()) return <Alert severity="info">{t['guideline.review.hosted']}</Alert>;
  return <Board />;
}

function Board(): React.JSX.Element {
  const { literal: t } = useLanguage();
  const { data, error, loading, reload } = useLoad(load, []);
  const [repository, setRepository] = useState('');
  const [title, setTitle] = useState('');
  const [detail, setDetail] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState('');

  const raise = async (): Promise<void> => {
    const chosen = data?.repositories.find((r) => r.project_id === repository);
    if (!chosen) return;
    setBusy(true); setFailed('');
    try {
      await studio('proposalSend', { product: chosen.display_name, ref: chosen.project_id, title: title.trim(), description: detail.trim() });
      setTitle(''); setDetail(''); reload();
    } catch (e) { setFailed((e as Error).message); }
    setBusy(false);
  };

  return <Stack spacing={2} sx={{ maxWidth: 900 }}>
    {(error || failed) && <Alert severity="error">{error || failed}</Alert>}
    <Card><CardContent><Stack spacing={1.5}>
      <Typography variant="h6">{t['proposals.new']}</Typography>
      <TextField select size="small" label={t['flows.repository']} value={repository} onChange={(e) => setRepository(e.target.value)}>
        {(data?.repositories ?? []).map((r) => <MenuItem key={r.project_id} value={r.project_id}>{r.display_name}</MenuItem>)}
      </TextField>
      <TextField size="small" label={t['proposals.name']} value={title} onChange={(e) => setTitle(e.target.value)} inputProps={{ maxLength: 200 }} />
      <TextField multiline minRows={6} size="small" label={t['proposals.detail']} value={detail} onChange={(e) => setDetail(e.target.value)} inputProps={{ maxLength: 2000 }} helperText={t['proposals.noPeople']} />
      <Button variant="contained" sx={{ alignSelf: 'flex-start' }} disabled={busy || !repository || !title.trim() || !detail.trim()} onClick={() => void raise()}>{t['proposals.raise']}</Button>
    </Stack></CardContent></Card>
    <Stack direction="row" spacing={1} alignItems="center">
      <Typography variant="h6" sx={{ flex: 1 }}>{t['proposals.all']}</Typography>
      <Button onClick={reload} disabled={loading}>{t['common.refresh']}</Button>
    </Stack>
    {data && !data.items.length && <Alert severity="info">{t['proposals.none']}</Alert>}
    {data?.items.map((item) => {
      const state = proposalState(item);
      return <Paper key={item.id} variant="outlined" sx={{ p: 2 }}>
        <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
          <Typography variant="subtitle1" sx={{ flex: 1 }}>{`${item.product}: ${item.title}`}</Typography>
          <Chip size="small" color={state === 'awaiting' ? 'warning' : state === 'approved' ? 'success' : 'default'} label={t['proposal.' + state]} />
        </Stack>
        <Box sx={{ whiteSpace: 'pre-wrap' }}><Typography variant="body2">{item.description}</Typography></Box>
      </Paper>;
    })}
  </Stack>;
}
