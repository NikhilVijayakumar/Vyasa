// The landing page: the products of the company (the apps Dhi lists), each with its own product owner and its repository.
import React, { useState } from 'react';
import { useLanguage } from '@nikhilvijayakumar/prati';
import { Alert, Box, Button, Card, CardContent, Chip, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { backend, hosted, useLoad } from './studio/api';
import { ProductProposals } from './studio/ProductProposals';
import { ProductReport } from './studio/ProductReport';
import { ProductRun } from './studio/ProductRun';
import { ProductStart, type Approval } from './studio/ProductStart';

interface Owner { id: string; name: string }
interface Repository { id: string; name: string }
interface Product { key: string; name: string; owner: Owner | null; repository: Repository | null; approval: Approval | null }
interface Listing { company: { id: string; name: string } | null; products: Product[]; generalOwner: Owner | null }
interface Found { schema_version: string; data: { projects: { project_id: string; display_name: string }[] } }

export function Products(): React.JSX.Element {
  const { literal: t } = useLanguage();
  const { data, error, reload } = useLoad(async () => {
    const [list, found] = await Promise.all([backend<Listing>('vyasa:product-list', {}), backend<Found>('vyasa:search', {})]);
    return { list, repositories: found.data.projects };
  }, []);
  const [failed, setFailed] = useState('');
  const [starting, setStarting] = useState<Product | null>(null);
  const [proposing, setProposing] = useState<Product | null>(null);
  const [reporting, setReporting] = useState<Product | null>(null);
  const [running, setRunning] = useState<Product | null>(null);
  const link = async (product: string, id: string): Promise<void> => {
    const repo = data?.repositories.find((r) => r.project_id === id);
    if (!repo) return;
    setFailed('');
    try { await backend('vyasa:product-link', { product, id, name: repo.display_name }); reload(); } catch (e) { setFailed((e as Error).message); }
  };
  if (error) return <Alert severity="warning">{error}</Alert>;
  const list = data?.list;
  if (!list?.company) return <Alert severity="info">{t['products.none']}</Alert>;
  return <Box>
    <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 2 }}>
      <Chip label={list.company.name} color="primary" />
      <Typography variant="body2" color="text.secondary">{t['products.general']}: {list.generalOwner?.name ?? t['products.noOwner']}</Typography>
    </Stack>
    {failed && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setFailed('')}>{failed}</Alert>}
    <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 2 }}>
      {list.products.map((p) => <Card key={p.key} elevation={2}><CardContent>
        <Typography variant="h6" sx={{ textTransform: 'none' }}>{p.name}</Typography>
        <Typography variant="body2" color={p.owner ? 'text.primary' : 'warning.main'} sx={{ mb: 2 }}>{t['products.owner']}: {p.owner?.name ?? t['products.noOwner']}</Typography>
        <TextField select fullWidth size="small" label={t['products.repository']} value={p.repository?.id ?? ''} onChange={(e) => { void link(p.key, e.target.value); }}
          helperText={p.repository ? undefined : t['products.repositoryHelp']}>
          {p.repository && !data?.repositories.some((r) => r.project_id === p.repository!.id) && <MenuItem value={p.repository.id}>{p.repository.name}</MenuItem>}
          {data?.repositories.map((r) => <MenuItem key={r.project_id} value={r.project_id}>{r.display_name}</MenuItem>)}
        </TextField>
        <Button variant="contained" sx={{ mt: 2 }} disabled={!hosted() || !p.repository || !p.owner} onClick={() => setStarting(p)}>{t['product.startButton']}</Button>
        <Button sx={{ mt: 2, ml: 1 }} disabled={!hosted() || !p.repository} onClick={() => setRunning(p)}>{t['product.runButton']}</Button>
        <Button sx={{ mt: 2, ml: 1 }} disabled={!hosted() || !p.repository} onClick={() => setReporting(p)}>{t['report.button']}</Button>
        <Button sx={{ mt: 2, ml: 1 }} disabled={!hosted() || !p.repository} onClick={() => setProposing(p)}>{t['proposal.button']}</Button>
      </CardContent></Card>)}
    </Box>
    {starting?.repository && starting.owner && <ProductStart product={starting.key} name={starting.name} ownerId={starting.owner.id} ownerName={starting.owner.name} repository={starting.repository} approval={starting.approval}
      onClose={() => setStarting(null)} onDone={() => { setRunning(starting); setStarting(null); reload(); }} />}
    {running?.repository && <ProductRun name={running.name} repositoryId={running.repository.id} onClose={() => setRunning(null)} />}
    {proposing?.repository && <ProductProposals name={proposing.name} repositoryId={proposing.repository.id} onClose={() => setProposing(null)} />}
    {reporting?.repository && <ProductReport name={reporting.name} repositoryId={reporting.repository.id} onClose={() => setReporting(null)} />}
  </Box>;
}
