import React from 'react';
import { DataTable, useLanguage } from '@nikhilvijayakumar/prati';
import { Alert, Box, Typography } from '@mui/material';
import { hosted, studio, useLoad } from './api';
import { progress, type Task } from './model';

/** Progress of the work on all repositories. Nothing is shown until there is some. */
async function loadOverall() {
  if (!hosted()) return [];
  const { projects } = await studio<{ projects: { id: string; name: string }[] }>('projectList');
  return Promise.all(projects.map(async (p) => {
    const sum = progress((await studio<{ tasks: Task[] }>('taskList', { projectId: p.id, scope: 'all' })).tasks);
    return { id: p.id, name: p.name, done: `${sum.done} / ${sum.total}`, percent: `${sum.percent}%`, blocked: sum.blocked };
  }));
}

export function Overall(): React.JSX.Element | null {
  const { literal: t } = useLanguage();
  const { data, error } = useLoad(loadOverall, []);
  if (error) return <Alert severity="warning" sx={{ mb: 2 }}>{error}</Alert>;
  if (!data?.length) return null;
  return <Box sx={{ mb: 3 }}>
    <Typography variant="h6" component="h2" sx={{ mb: 1 }}>{t['repo.overall']}</Typography>
    <DataTable keyField="id" aria-label={t['repo.overall']} data={data}
      columns={[{ id: 'name', label: t['dash.repository'] }, { id: 'done', label: t['repo.tasksDone'] }, { id: 'percent', label: t['repo.progressLabel'] }, { id: 'blocked', label: t['repo.blocked'] }]} />
  </Box>;
}
