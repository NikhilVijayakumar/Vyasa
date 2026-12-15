import React from 'react';
import { DataTable, useLanguage } from '@nikhilvijayakumar/prati';
import { Alert, Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Stack, Typography } from '@mui/material';
import { backend, studio, useLoad } from './api';
import { duration, spent, standing, type Run, type Task } from './model';

interface Group { runtime: string; model: string; runs: number; durationS: number; tokens: number; retries: number; outcomes: Record<string, number> }

/** The product's report as the Yojana in Riddhi has it: what is completed, pending and tested, and per model the runs, tokens and time. */
export async function loadReport(repositoryId: string) {
  const { studioProject } = await backend<{ studioProject: string }>('vyasa:delivery-view', { id: repositoryId, user: 'report' });
  if (!studioProject) return null;
  const [tasks, runs, groups] = await Promise.all([
    studio<{ tasks: Task[] }>('taskList', { projectId: studioProject, scope: 'all' }), studio<{ entries: Run[] }>('worklogList', { projectId: studioProject }),
    studio<{ groups: Group[] }>('worklogReport', { projectId: studioProject })]);
  return { standing: standing(tasks.tasks), total: tasks.tasks.length, spent: spent(runs.entries), groups: groups.groups };
}

export function ProductReport({ name, repositoryId, onClose }: { name: string; repositoryId: string; onClose: () => void }): React.JSX.Element {
  const { literal: t } = useLanguage();
  const { data, error, loading } = useLoad(() => loadReport(repositoryId), [repositoryId]);
  return <Dialog open onClose={onClose} maxWidth="md" fullWidth>
    <DialogTitle>{t['report.title'].replace('{name}', name)}</DialogTitle>
    <DialogContent>
      <Stack spacing={2} sx={{ pt: 1 }}>
        {loading && <CircularProgress size={24} aria-label={t['common.loading']} />}
        {error && <Alert severity="error">{error}</Alert>}
        {!loading && !error && !data && <Alert severity="info">{t['report.noWork']}</Alert>}
        {data && <>
          <Stack direction="row" spacing={4} useFlexGap flexWrap="wrap">
            {([['report.completed', data.standing.completed], ['report.pending', data.standing.pending], ['report.tested', data.standing.tested], ['report.blocked', data.standing.blocked]] as const)
              .map(([key, value]) => <Box key={key}><Typography variant="h6">{value} / {data.total}</Typography><Typography variant="body2" color="text.secondary">{t[key]}</Typography></Box>)}
            <Box><Typography variant="h6">{data.spent.tokens.toLocaleString()}</Typography><Typography variant="body2" color="text.secondary">{t['repo.aiTokens']}</Typography></Box>
            <Box><Typography variant="h6">{duration(data.spent.seconds)}</Typography><Typography variant="body2" color="text.secondary">{t['repo.aiTime']}</Typography></Box>
          </Stack>
          {data.groups.length > 0 && <DataTable keyField="key" aria-label={t['report.byModel']}
            data={data.groups.map((g) => ({ key: `${g.runtime}/${g.model}`, runtime: g.runtime, model: g.model || '-', runs: g.runs, tokens: g.tokens.toLocaleString(), time: duration(Math.round(g.durationS)), retries: g.retries }))}
            columns={[{ id: 'runtime', label: t['report.runtime'] }, { id: 'model', label: t['report.model'] }, { id: 'runs', label: t['report.runs'] }, { id: 'tokens', label: t['repo.aiTokens'] }, { id: 'time', label: t['repo.aiTime'] }, { id: 'retries', label: t['report.retries'] }]} />}
        </>}
      </Stack>
    </DialogContent>
    <DialogActions><Button onClick={onClose}>{t['common.close']}</Button></DialogActions>
  </Dialog>;
}
