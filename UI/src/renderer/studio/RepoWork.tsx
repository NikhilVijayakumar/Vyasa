import React, { useEffect, useState } from 'react';
import { useLanguage } from '@nikhilvijayakumar/prati';
import {
  Alert, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, LinearProgress, MenuItem, Paper, Stack, TextField, Typography
} from '@mui/material';
import { RunPanel } from '../workflow-run';
import { backend, currentUser, hosted, studio, useLoad } from './api';
import { ASSESSMENT, STACKS, duration, productOwners, progress, spent, teamOf, type Employee, type Run, type Task, type Workflow } from './model';

export interface View { path: string; stacks: { stack: string; source: string; evidence: string[] }[]; removed: string[]; isFramework: string | null; studioProject: string; seconds: number }
const TICK = 15; // seconds

export async function loadRepository(id: string) {
  const user = await currentUser();
  const view = await backend<View>('vyasa:delivery-view', { id, user });
  const none = { user, view, workflows: [] as Workflow[], people: [] as Employee[], divisionId: '', tasks: [] as Task[], runs: [] as Run[] };
  if (!hosted()) return none;
  const [workflows, people, divisions] = await Promise.all([
    studio<{ items: Workflow[] }>('workflowList'), studio<{ items: Employee[] }>('employeeList'), studio<{ items: { id: string }[] }>('divisionList')]);
  const projectId = view.studioProject;
  const [tasks, runs] = projectId
    ? await Promise.all([studio<{ tasks: Task[] }>('taskList', { projectId, scope: 'all' }), studio<{ entries: Run[] }>('worklogList', { projectId })])
    : [{ tasks: [] }, { entries: [] }];
  return { ...none, workflows: workflows.items.filter((w) => w.status === 'active'), people: people.items, divisionId: divisions.items[0]?.id ?? '', tasks: tasks.tasks, runs: runs.entries };
}

/** Time counts while this page is open and the window has the focus. ponytail: add idle detection if the numbers look inflated. */
function useTimeSpent(id: string, user: string | undefined, start: number): number {
  const [seconds, setSeconds] = useState(start);
  useEffect(() => setSeconds(start), [start]);
  useEffect(() => {
    if (!user) return;
    const timer = setInterval(() => {
      if (document.hidden || !document.hasFocus()) return;
      backend<{ seconds: number }>('vyasa:delivery-time', { id, user, seconds: TICK }).then((r) => setSeconds(r.seconds), () => undefined);
    }, TICK * 1000);
    return () => clearInterval(timer);
  }, [id, user]);
  return seconds;
}

function Figure({ label, value }: { label: string; value: string }): React.JSX.Element {
  return <Box><Typography variant="h6">{value}</Typography><Typography variant="body2" color="text.secondary">{label}</Typography></Box>;
}

export function RepoWork({ id, name, finished }: { id: string; name: string; finished?: React.ReactNode }): React.JSX.Element {
  const { literal: t } = useLanguage();
  const { data, error, loading, reload } = useLoad(() => loadRepository(id), [id]);
  const mine = useTimeSpent(id, data?.user, data?.view.seconds ?? 0);
  const [starting, setStarting] = useState(false);
  const [workflowId, setWorkflowId] = useState('');
  const [ownerId, setOwnerId] = useState('');
  const [title, setTitle] = useState('');
  const [detail, setDetail] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState('');
  const [waiting, setWaiting] = useState(false);

  if (loading && !data) return <CircularProgress size={24} aria-label={t['common.loading']} />;
  if (error || !data) return <Alert severity="error" action={<Button onClick={reload}>{t['common.retry']}</Button>}>{error}</Alert>;
  const { view, workflows, people, divisionId } = data;
  const done = progress(data.tasks);
  const ai = spent(data.runs);
  const suggested = workflows.find((w) => w.name === view.stacks[0]?.stack) ?? workflows.find((w) => w.name === ASSESSMENT) ?? workflows[0];

  const correct = async (change: { add?: string[]; remove?: string[] }): Promise<void> => {
    setFailed('');
    try { await backend('vyasa:delivery-view', { id, user: data.user, ...change }); reload(); } catch (e) { setFailed((e as Error).message); }
  };
  const owners = productOwners(people, name);
  const open = (): void => { setOwnerId(owners[0]?.id ?? ''); setWorkflowId(suggested?.id ?? ''); setTitle(''); setDetail(''); setFailed(''); setStarting(true); };
  const start = async (): Promise<void> => {
    setBusy(true);
    setFailed('');
    try {
      const made = await studio<{ projectId?: string }>('repoWork', {
        projectId: view.studioProject || undefined, name, divisionId, workflowId, productOwnerId: ownerId || undefined, title: title.trim(), description: `Repository: ${view.path}\n${detail.trim()}` });
      setWaiting(!made.projectId); // no project yet: the start waits for a director in Dhi
      if (made.projectId && made.projectId !== view.studioProject) await backend('vyasa:delivery-link', { id, studioProject: made.projectId });
      setStarting(false);
      reload();
    } catch (e) { setFailed((e as Error).message); }
    setBusy(false);
  };

  return <Paper variant="outlined" sx={{ p: 2 }}>
    <Stack spacing={2}>
      <Stack direction="row" spacing={1} alignItems="center">
        <Typography variant="subtitle1" fontWeight={600} sx={{ flex: 1 }}>{t['repo.title']}</Typography>
        <Button onClick={reload}>{t['common.refresh']}</Button>
        <Button variant="contained" onClick={open} disabled={!hosted() || !view.path || !divisionId}>{t['repo.start']}</Button>
      </Stack>
      {failed && !starting && <Alert severity="error">{failed}</Alert>}
      {!hosted() && <Alert severity="info">{t['repo.needsChakra']}</Alert>}
      {waiting && <Alert severity="info">{t['flows.approval']}</Alert>}
      {view.isFramework && <Alert severity="info">{t['repo.framework'].replace('{name}', view.isFramework)}</Alert>}

      <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" alignItems="center">
        {view.stacks.map((s) => <Chip key={s.stack} label={s.stack} title={s.evidence.join('; ') || t['repo.addedByYou']}
          onDelete={view.isFramework ? undefined : () => void correct({ remove: [s.stack] })} />)}
        {!view.stacks.length && <Typography variant="body2" color="text.secondary">{t['repo.noStack']}</Typography>}
        {!view.isFramework && <TextField select size="small" label={t['repo.addStack']} value="" sx={{ minWidth: 200 }} onChange={(e) => void correct({ add: [e.target.value] })}>
          {STACKS.filter((s) => !view.stacks.some((x) => x.stack === s)).map((s) => <MenuItem key={s} value={s}>{s}</MenuItem>)}
        </TextField>}
      </Stack>

      {view.stacks.map((s) => {
        const team = teamOf(workflows.find((w) => w.name === s.stack), people);
        return team.length ? <Box key={s.stack}>
          <Typography variant="body2" fontWeight={600}>{t['repo.team'].replace('{stack}', s.stack)}</Typography>
          <Typography variant="body2" color="text.secondary">{team.map((m) => `${m.name} (${m.role})`).join(' · ')}</Typography>
        </Box> : null;
      })}

      <Box>
        <Typography variant="body2" color="text.secondary">{done.total ? t['repo.progress'].replace('{done}', String(done.done)).replace('{total}', String(done.total)).replace('{blocked}', String(done.blocked)) : t['repo.noWork']}</Typography>
        {done.total > 0 && <LinearProgress variant="determinate" value={done.percent} aria-label={t['repo.progressLabel']} />}
      </Box>
      <Stack direction="row" spacing={4} useFlexGap flexWrap="wrap">
        <Figure label={t['repo.aiTime']} value={duration(ai.seconds)} />
        <Figure label={t['repo.aiTokens']} value={ai.tokens.toLocaleString()} />
        <Figure label={t['repo.yourTime']} value={duration(mine)} />
        <Figure label={t['repo.reviewTime']} value={t['repo.notTracked']} />
      </Stack>
      {hosted() && view.studioProject && <RunPanel key={view.studioProject} projectId={view.studioProject} onChange={async () => reload()} />}
      {hosted() && finished}
    </Stack>

    <Dialog open={starting} onClose={busy ? undefined : () => setStarting(false)} maxWidth="sm" fullWidth>
      <DialogTitle>{t['repo.start']}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {failed && <Alert severity="error">{failed}</Alert>}
          {!view.studioProject && owners.length > 0 && <TextField select label={t['repo.owner']} value={ownerId} onChange={(e) => setOwnerId(e.target.value)} helperText={t['repo.ownerHelp']}>
            {owners.map((o) => <MenuItem key={o.id} value={o.id}>{`${o.name} (${o.product})`}</MenuItem>)}
          </TextField>}
          <TextField select label={t['repo.workflow']} value={workflowId} onChange={(e) => setWorkflowId(e.target.value)}>
            {workflows.map((w) => <MenuItem key={w.id} value={w.id}>{w.name}</MenuItem>)}
          </TextField>
          <TextField label={t['repo.workTitle']} value={title} onChange={(e) => setTitle(e.target.value)} inputProps={{ maxLength: 200 }} autoFocus />
          <TextField label={t['repo.workDetail']} value={detail} onChange={(e) => setDetail(e.target.value)} multiline minRows={4} />
          <Typography variant="body2" color="text.secondary">{t['repo.startHelp']}</Typography>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={() => setStarting(false)} disabled={busy}>{t['dash.cancel']}</Button>
        <Button variant="contained" onClick={() => void start()} disabled={busy || !workflowId || !title.trim() || !detail.trim()}>{t['common.create']}</Button>
      </DialogActions>
    </Dialog>
  </Paper>;
}
