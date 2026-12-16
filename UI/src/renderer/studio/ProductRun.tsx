// A product's work, run the same way as every other workflow: all of it or task by task, on the chosen agent and model.
import React from 'react';
import { useLanguage } from '@nikhilvijayakumar/prati';
import { Alert, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle } from '@mui/material';
import { RunPanel } from '../workflow-run';
import { backend, useLoad } from './api';

export function ProductRun({ name, repositoryId, onClose }: { name: string; repositoryId: string; onClose: () => void }): React.JSX.Element {
  const { literal: t } = useLanguage();
  const { data, error, loading } = useLoad(() => backend<{ studioProject: string }>('vyasa:delivery-view', { id: repositoryId, user: 'products' }), [repositoryId]);
  return <Dialog open onClose={onClose} maxWidth="md" fullWidth>
    <DialogTitle>{t['product.work'].replace('{name}', name)}</DialogTitle>
    <DialogContent>
      {loading && !data && <CircularProgress size={24} aria-label={t['common.loading']} />}
      {error && <Alert severity="error">{error}</Alert>}
      {data && !data.studioProject && <Alert severity="info">{t['flows.none']}</Alert>}
      {data?.studioProject && <RunPanel key={data.studioProject} projectId={data.studioProject} />}
    </DialogContent>
    <DialogActions><Button onClick={onClose}>{t['common.close']}</Button></DialogActions>
  </Dialog>;
}
