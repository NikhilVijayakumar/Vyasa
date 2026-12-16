// Every workflow of Vyasa's studio with its team; start one on a repository and run it, whole or task by task.
import React, { useState } from 'react';
import { useLanguage } from '@nikhilvijayakumar/prati';
import { Alert, Button, Card, CardContent, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { backend, hosted, studio, useLoad } from './studio/api';
import { RunPanel } from './workflow-run';

interface Flow { id: string; name: string; status: string }
interface FlowStep { order: number; key: string; title: string; role: string; team: string; dependsOn: string[]; who: { name: string } | null }
interface Repository { project_id: string; display_name: string }

let kept = { repository: '', workflow: '' };

export function Workflows(): React.JSX.Element {
  const { literal: t } = useLanguage();
  const lists = useLoad(async () => {
    const [flows, found] = await Promise.all([studio<{ items: Flow[] }>('workflowList'), backend<{ data: { projects: Repository[] } }>('vyasa:search', {})]);
    return { flows: flows.items.filter((w) => w.status === 'active').sort((a, b) => a.name.localeCompare(b.name)), repositories: found.data.projects };
  }, []);
  const [repository, setRepository] = useState(kept.repository);
  const [workflow, setWorkflow] = useState(kept.workflow);
  kept = { repository, workflow };
  if (!hosted()) return <Alert severity="info">{t['guideline.review.hosted']}</Alert>;
  if (lists.error) return <Alert severity="error">{lists.error}</Alert>;
  return <Stack spacing={2} sx={{ maxWidth: 900 }}>
    <Stack direction="row" spacing={1}>
      <TextField select fullWidth size="small" label={t['flows.repository']} value={repository} onChange={(e) => setRepository(e.target.value)}>
        {(lists.data?.repositories ?? []).map((r) => <MenuItem key={r.project_id} value={r.project_id}>{r.display_name}</MenuItem>)}
      </TextField>
      <TextField select fullWidth size="small" label={t['flows.workflow']} value={workflow} onChange={(e) => setWorkflow(e.target.value)}>
        {(lists.data?.flows ?? []).map((w) => <MenuItem key={w.id} value={w.id}>{w.name}</MenuItem>)}
      </TextField>
    </Stack>
    {workflow && <Team key={workflow} workflowId={workflow} />}
    {repository && <Work key={repository} repository={lists.data!.repositories.find((r) => r.project_id === repository)!} workflow={lists.data?.flows.find((w) => w.id === workflow)} />}
  </Stack>;
}

function Team({ workflowId }: { workflowId: string }): React.JSX.Element {
  const { literal: t } = useLanguage();
  const { data, error } = useLoad(() => studio<{ steps: FlowStep[] }>('workflowShow', { workflowId }), [workflowId]);
  const name = (key: string): string => data?.steps.find((s) => s.key === key)?.title ?? key;
  return <Card><CardContent><Stack spacing={0.5}>
    <Typography variant="h6">{t['flows.team']}</Typography>
    {error && <Alert severity="error">{error}</Alert>}
    {data?.steps.map((s) => <Typography key={s.key} variant="body2">
      {`${s.order}. ${s.title} — ${s.who?.name ?? t['flows.unassigned']} (${s.role})${s.dependsOn.length ? ` · ${t['flows.after']} ${s.dependsOn.map(name).join(', ')}` : ''}`}
    </Typography>)}
  </Stack></CardContent></Card>;
}

function Work({ repository, workflow }: { repository: Repository; workflow: Flow | undefined }): React.JSX.Element {
  const { literal: t } = useLanguage();
  const view = useLoad(() => backend<{ path: string; studioProject: string }>('vyasa:delivery-view', { id: repository.project_id, user: 'workflows' }), []);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState<{ severity: 'error' | 'info'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const start = async (): Promise<void> => {
    setBusy(true); setMessage(null);
    try {
      const divisions = await studio<{ items: { id: string; name: string }[] }>('divisionList');
      const division = divisions.items.find((d) => d.name === 'Vyasa Engineering') ?? divisions.items[0];
      const made = await studio<{ projectId?: string }>('repoWork', { projectId: view.data?.studioProject || undefined, name: repository.display_name, divisionId: division?.id,
        workflowId: workflow?.id, title: title.trim(), description: `Repository: ${view.data?.path}\n${title.trim()}` });
      if (!made.projectId) setMessage({ severity: 'info', text: t['flows.approval'] });
      else if (made.projectId !== view.data?.studioProject) await backend('vyasa:delivery-link', { id: repository.project_id, studioProject: made.projectId });
      view.reload();
    } catch (e) { setMessage({ severity: 'error', text: (e as Error).message }); }
    setBusy(false);
  };
  return <Card><CardContent><Stack spacing={1.5}>
    {view.error && <Alert severity="error">{view.error}</Alert>}
    {message && <Alert severity={message.severity}>{message.text}</Alert>}
    <Stack direction="row" spacing={1}>
      <TextField fullWidth size="small" label={t['flows.title']} value={title} onChange={(e) => setTitle(e.target.value)} />
      <Button variant="outlined" disabled={busy || !workflow || !title.trim() || !view.data} onClick={() => void start()}>{t['flows.start']}</Button>
    </Stack>
    {view.data?.studioProject && <RunPanel key={view.data.studioProject} projectId={view.data.studioProject} />}
  </Stack></CardContent></Card>;
}
