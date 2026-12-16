import React, { useState } from 'react';
import { useLanguage } from '@nikhilvijayakumar/prati';
import { Alert, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { backend, studio, useLoad } from './api';
import { ASSESSMENT, STACKS, teamOf } from './model';
import { loadRepository } from './RepoWork';

export interface Approval { id: string; stacks: string[]; employees: string[]; by: string }
interface Props { product: string; name: string; ownerId: string; ownerName: string; repository: { id: string; name: string }; approval: Approval | null; onClose: () => void; onDone: () => void }

/** Start a product. The first time (or when the repository's stacks change) the person approves the repository, framework and employees. */
export function ProductStart({ product, name, ownerId, ownerName, repository, approval, onClose, onDone }: Props): React.JSX.Element {
  const { literal: t } = useLanguage();
  const { data, error, loading, reload } = useLoad(() => loadRepository(repository.id), [repository.id]);
  const [workflowId, setWorkflowId] = useState('');
  const [title, setTitle] = useState('');
  const [detail, setDetail] = useState('');
  const [approved, setApproved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState('');

  const view = data?.view;
  const stacks = (view?.stacks ?? []).map((s) => s.stack).sort();
  const crews = (data ? stacks.map((s) => ({ stack: s, team: teamOf(data.workflows.find((w) => w.name === s), data.people) })) : []);
  const employees = [...new Set([ownerName, ...crews.flatMap((c) => c.team.map((m) => m.name))])].slice(0, 8);
  const known = approval !== null && approval.id === repository.id && approval.stacks.join('|') === stacks.join('|');
  const asking = !known && !approved;
  const suggested = data?.workflows.find((w) => w.name === view?.stacks[0]?.stack) ?? data?.workflows.find((w) => w.name === ASSESSMENT) ?? data?.workflows[0];
  const chosen = workflowId || suggested?.id || '';

  const correct = async (change: { add?: string[]; remove?: string[] }): Promise<void> => {
    if (!data) return;
    setFailed('');
    try { await backend('vyasa:delivery-view', { id: repository.id, user: data.user, ...change }); reload(); } catch (e) { setFailed((e as Error).message); }
  };
  const approve = async (): Promise<void> => {
    if (!data || !view) return;
    setBusy(true); setFailed('');
    try { await backend('vyasa:product-approve', { product, id: repository.id, stacks, employees, user: data.user }); setApproved(true); } catch (e) { setFailed((e as Error).message); }
    setBusy(false);
  };
  const [waiting, setWaiting] = useState(false);
  const start = async (): Promise<void> => {
    if (!data || !view) return;
    setBusy(true); setFailed('');
    try {
      const made = await studio<{ projectId?: string }>('repoWork', {
        projectId: view.studioProject || undefined, name, divisionId: data.divisionId, workflowId: chosen, productOwnerId: ownerId, title: title.trim(), description: `Repository: ${view.path}\n${detail.trim()}` });
      if (!made.projectId) setWaiting(true); // the start waits for a director in Dhi
      else {
        if (made.projectId !== view.studioProject) await backend('vyasa:delivery-link', { id: repository.id, studioProject: made.projectId });
        onDone();
      }
    } catch (e) { setFailed((e as Error).message); }
    setBusy(false);
  };

  return <Dialog open onClose={busy ? undefined : onClose} maxWidth="sm" fullWidth>
    <DialogTitle>{t['product.start'].replace('{name}', name)}</DialogTitle>
    <DialogContent>
      <Stack spacing={2} sx={{ pt: 1 }}>
        {loading && <CircularProgress size={24} aria-label={t['common.loading']} />}
        {(error || failed) && <Alert severity="error">{error || failed}</Alert>}
        {waiting && <Alert severity="info">{t['flows.approval']}</Alert>}
        {data && view && asking && <>
          <Typography variant="body2" color="text.secondary">{t['product.approveHelp']}</Typography>
          <Box><Typography variant="body2" fontWeight={600}>{t['product.repository']}</Typography><Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>{repository.name} · {view.path}</Typography></Box>
          <Box><Typography variant="body2" fontWeight={600}>{t['product.framework']}</Typography>
            {view.isFramework && <Typography variant="body2">{t['repo.framework'].replace('{name}', view.isFramework)}</Typography>}
            <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" alignItems="center">
              {stacks.map((s) => <Chip key={s} label={s} onDelete={view.isFramework ? undefined : () => void correct({ remove: [s] })} />)}
              {!stacks.length && <Typography variant="body2" color="warning.main">{t['repo.noStack']}</Typography>}
              {!view.isFramework && <TextField select size="small" label={t['repo.addStack']} value="" sx={{ minWidth: 200 }} onChange={(e) => void correct({ add: [e.target.value] })}>
                {STACKS.filter((s) => !stacks.includes(s)).map((s) => <MenuItem key={s} value={s}>{s}</MenuItem>)}
              </TextField>}
            </Stack></Box>
          <Box><Typography variant="body2" fontWeight={600}>{t['product.employees']}</Typography>
            <Typography variant="body2">{t['products.owner']}: {ownerName}</Typography>
            {crews.map((c) => <Typography key={c.stack} variant="body2" color="text.secondary">{c.stack}: {c.team.map((m) => `${m.name} (${m.role})`).join(' · ') || t['product.noTeam']}</Typography>)}</Box>
        </>}
        {data && view && !asking && <>
          <Alert severity="success">{t['product.approved']}</Alert>
          <TextField select label={t['repo.workflow']} value={chosen} onChange={(e) => setWorkflowId(e.target.value)}>
            {data.workflows.map((w) => <MenuItem key={w.id} value={w.id}>{w.name}</MenuItem>)}
          </TextField>
          <TextField label={t['repo.workTitle']} value={title} onChange={(e) => setTitle(e.target.value)} inputProps={{ maxLength: 200 }} autoFocus />
          <TextField label={t['repo.workDetail']} value={detail} onChange={(e) => setDetail(e.target.value)} multiline minRows={4} />
          <Typography variant="body2" color="text.secondary">{t['repo.startHelp']}</Typography>
        </>}
      </Stack>
    </DialogContent>
    <DialogActions>
      <Button onClick={onClose} disabled={busy}>{t['dash.cancel']}</Button>
      {asking
        ? <Button variant="contained" onClick={() => void approve()} disabled={busy || !data || !stacks.length}>{t['product.approve']}</Button>
        : <Button variant="contained" onClick={() => void start()} disabled={busy || !chosen || !title.trim() || !detail.trim()}>{t['common.create']}</Button>}
    </DialogActions>
  </Dialog>;
}
