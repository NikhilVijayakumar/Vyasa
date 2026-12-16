import React from 'react';
import { useLanguage } from '@nikhilvijayakumar/prati';
import { Alert, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Paper, Stack, Typography } from '@mui/material';
import { studio, useLoad } from './api';
import { proposalState, type Proposal } from './model';

async function load(repositoryId: string, name: string) {
  const { items } = await studio<{ items: Proposal[] }>('proposalList');
  return items.filter((p) => p.ref === repositoryId || p.product.toLowerCase() === name.toLowerCase());
}

/** Feature proposals of a product, read only: Dhi discusses them and a director decides there. Vyasa holds nothing about a person. */
export function ProductProposals({ name, repositoryId, onClose }: { name: string; repositoryId: string; onClose: () => void }): React.JSX.Element {
  const { literal: t } = useLanguage();
  const { data, error, loading, reload } = useLoad(() => load(repositoryId, name), [repositoryId, name]);
  return <Dialog open onClose={onClose} maxWidth="md" fullWidth>
    <DialogTitle>{t['proposal.title'].replace('{name}', name)}</DialogTitle>
    <DialogContent>
      <Stack spacing={2} sx={{ pt: 1 }}>
        {loading && !data && <CircularProgress size={24} aria-label={t['common.loading']} />}
        {error && <Alert severity="error">{error}</Alert>}
        {data && !data.length && <Alert severity="info">{t['proposal.none']}</Alert>}
        {data?.map((task) => {
          const state = proposalState(task);
          return <Paper key={task.id} variant="outlined" sx={{ p: 2 }}>
            <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
              <Typography variant="subtitle1" fontWeight={600} sx={{ flex: 1 }}>{task.title}</Typography>
              <Chip size="small" color={state === 'awaiting' ? 'warning' : state === 'approved' ? 'success' : 'default'} label={t['proposal.' + state]} />
            </Stack>
            <Box sx={{ whiteSpace: 'pre-wrap' }}><Typography variant="body2">{task.description}</Typography></Box>
          </Paper>;
        })}
      </Stack>
    </DialogContent>
    <DialogActions><Button onClick={reload}>{t['common.refresh']}</Button><Button onClick={onClose}>{t['common.close']}</Button></DialogActions>
  </Dialog>;
}
