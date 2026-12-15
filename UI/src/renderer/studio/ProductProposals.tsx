import React, { useState } from 'react';
import { useLanguage } from '@nikhilvijayakumar/prati';
import { Alert, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Paper, Stack, Typography } from '@mui/material';
import { backend, studio, useLoad } from './api';
import { DECISION, proposalState, proposals, type Task } from './model';

async function load(repositoryId: string) {
  const { studioProject } = await backend<{ studioProject: string }>('vyasa:delivery-view', { id: repositoryId, user: 'proposals' });
  if (!studioProject) return { projectId: '', items: [] as Task[] };
  const { tasks } = await studio<{ tasks: Task[] }>('taskList', { projectId: studioProject, scope: 'all' });
  return { projectId: studioProject, items: proposals(tasks) };
}

/** Feature proposals of a product. They reach you only after the product owner, the Operations team and the AI director have passed them on. */
export function ProductProposals({ name, repositoryId, onClose }: { name: string; repositoryId: string; onClose: () => void }): React.JSX.Element {
  const { literal: t } = useLanguage();
  const { data, error, loading, reload } = useLoad(() => load(repositoryId), [repositoryId]);
  const [failed, setFailed] = useState('');
  const [busy, setBusy] = useState('');
  const decide = async (task: Task, decision: string): Promise<void> => {
    setBusy(task.id); setFailed('');
    try { await studio('taskUpdate', { projectId: data!.projectId, taskId: task.id, record: { status: 'done', output_ref: decision } }); reload(); } catch (e) { setFailed((e as Error).message); }
    setBusy('');
  };
  return <Dialog open onClose={onClose} maxWidth="md" fullWidth>
    <DialogTitle>{t['proposal.title'].replace('{name}', name)}</DialogTitle>
    <DialogContent>
      <Stack spacing={2} sx={{ pt: 1 }}>
        {loading && !data && <CircularProgress size={24} aria-label={t['common.loading']} />}
        {(error || failed) && <Alert severity="error">{error || failed}</Alert>}
        {data && !data.items.length && <Alert severity="info">{t['proposal.none']}</Alert>}
        {data?.items.map((task) => {
          const state = proposalState(task);
          return <Paper key={task.id} variant="outlined" sx={{ p: 2 }}>
            <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
              <Typography variant="subtitle1" fontWeight={600} sx={{ flex: 1 }}>{task.title}</Typography>
              <Chip size="small" color={state === 'awaiting' ? 'warning' : state === 'approved' ? 'success' : 'default'} label={t['proposal.' + state]} />
            </Stack>
            <Box sx={{ whiteSpace: 'pre-wrap' }}><Typography variant="body2">{task.description}</Typography></Box>
            {state === 'held' && task.blocker_reason && <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>{task.blocker_reason}</Typography>}
            {state === 'awaiting' && <Stack direction="row" spacing={1} sx={{ mt: 2 }}>
              <Button variant="contained" disabled={busy === task.id} onClick={() => void decide(task, DECISION.approved)}>{t['proposal.approve']}</Button>
              <Button disabled={busy === task.id} onClick={() => void decide(task, DECISION.declined)}>{t['proposal.decline']}</Button>
            </Stack>}
          </Paper>;
        })}
      </Stack>
    </DialogContent>
    <DialogActions><Button onClick={reload}>{t['common.refresh']}</Button><Button onClick={onClose}>{t['common.close']}</Button></DialogActions>
  </Dialog>;
}
