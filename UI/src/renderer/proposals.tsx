// Write a proposal and follow it. Sending only saves it into Dhi; Dhi takes it in when it is opened, and a director decides there.
import React, { useState } from 'react';
import { useLanguage } from '@nikhilvijayakumar/prati';
import { Alert, Box, Button, Card, CardContent, Chip, Paper, Stack, TextField, Typography } from '@mui/material';
import { hosted, studio, useLoad } from './studio/api';
import { proposalState, type Proposal } from './studio/model';

const load = async (): Promise<Proposal[]> => (await studio<{ items: Proposal[] }>('proposalList')).items;

export function Proposals({ about }: { about: { id: string; name: string } }): React.JSX.Element {
  const { literal: t } = useLanguage();
  if (!hosted()) return <Alert severity="info">{t['guideline.review.hosted']}</Alert>;
  return <Board about={about} />;
}

function Board({ about }: { about: { id: string; name: string } }): React.JSX.Element {
  const { literal: t } = useLanguage();
  const { data, error, loading, reload } = useLoad(load, []);
  const [title, setTitle] = useState('');
  const [detail, setDetail] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState('');

  const items = (data ?? []).filter((p) => p.ref === about.id || p.product.toLowerCase() === about.name.toLowerCase());
  const raise = async (): Promise<void> => {
    setBusy(true); setFailed('');
    try {
      await studio('proposalSend', { product: about.name, ref: about.id, title: title.trim(), description: detail.trim() });
      setTitle(''); setDetail(''); reload();
    } catch (e) { setFailed((e as Error).message); }
    setBusy(false);
  };

  return <Stack spacing={2} sx={{ maxWidth: 900 }}>
    {(error || failed) && <Alert severity="error">{error || failed}</Alert>}
    <Card><CardContent><Stack spacing={1.5}>
      <Typography variant="h6">{t['proposals.new']}</Typography>
      <TextField size="small" label={t['proposals.name']} value={title} onChange={(e) => setTitle(e.target.value)} inputProps={{ maxLength: 200 }} />
      <TextField multiline minRows={6} size="small" label={t['proposals.detail']} value={detail} onChange={(e) => setDetail(e.target.value)} inputProps={{ maxLength: 2000 }} helperText={t['proposals.noPeople']} />
      <Button variant="contained" sx={{ alignSelf: 'flex-start' }} disabled={busy || !title.trim() || !detail.trim()} onClick={() => void raise()}>{t['proposals.raise']}</Button>
    </Stack></CardContent></Card>
    <Stack direction="row" spacing={1} alignItems="center">
      <Typography variant="h6" sx={{ flex: 1 }}>{t['proposals.all']}</Typography>
      <Button onClick={reload} disabled={loading}>{t['common.refresh']}</Button>
    </Stack>
    {data && !items.length && <Alert severity="info">{t['proposals.none']}</Alert>}
    {items.map((item) => {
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
