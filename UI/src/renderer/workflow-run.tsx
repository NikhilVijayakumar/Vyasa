// One workflow on one project: its tasks, "Run all" or one task at a time, on the agent harness and model you choose. Chakra's studio runs them.
import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { useLanguage } from '@nikhilvijayakumar/prati';
import { Alert, Box, Button, Chip, CircularProgress, MenuItem, Paper, Stack, TextField, Typography } from '@mui/material';
import { studio, useLoad } from './studio/api';

export interface FlowTask { id: string; title: string; status: string; assignee_id?: string; depends_on?: string; inputs?: string; output_ref?: string; item_id?: string; blocker_reason?: string }
interface Harness { harness: string; models: string[]; default: string }
interface Step { ran: { taskId: string; status: string }[]; waiting: string[]; failed: string[]; failedIds: string[]; stoppedBy: string }
export interface Choice { harness: string; model: string }

export const tasksOf = async (projectId: string): Promise<FlowTask[]> => (await studio<{ tasks: FlowTask[] }>('taskList', { projectId, scope: 'all' })).tasks;

// "Run all" lives here, not in a screen, so moving around the app does not stop it. ponytail: it stops when the app closes.
const running = new Map<string, { stopping: boolean; steps: number; message: string }>();
const listeners = new Set<() => void>();
let turn = 0;
const changed = (): void => { turn += 1; listeners.forEach((f) => f()); };
const useRuns = (): number => useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f); }; }, () => turn);

async function runAll(projectId: string, choice: Choice, finished: () => Promise<void>): Promise<void> {
  if (running.has(projectId) && !running.get(projectId)!.message) return;
  const state = { stopping: false, steps: 0, message: '' };
  running.set(projectId, state); changed();
  const skip: string[] = [];
  const problems: string[] = [];
  try {
    await finished(); // whatever the screen prepares for the tasks, before they run
    while (!state.stopping && problems.length < 3) { // three in a row or in all: the harness is likely down
      const r = await studio<Step>('sprintRun', { projectId, max: 1, skip, ...choice });
      problems.push(...r.failed);
      skip.push(...r.failedIds);
      if (!r.ran.length) { problems.push(...r.waiting, ...(r.stoppedBy ? [r.stoppedBy] : [])); break; }
      for (const x of r.ran) if (x.status !== 'done') { skip.push(x.taskId); problems.push(`${x.taskId}: ${x.status}`); }
      state.steps += r.ran.length; changed();
    }
    await finished();
  } catch (e) { problems.push((e as Error).message); }
  if (problems.length) { state.message = problems.join('\n'); } else running.delete(projectId);
  changed();
}

/** The agent harness and model to work with. "lmstudio" is the local server. */
export function usePicker(): { choice: Choice; ready: boolean; error: string; picker: React.JSX.Element } {
  const { literal: t } = useLanguage();
  const models = useLoad(async () => (await studio<{ harnesses: Harness[] }>('harnessModels')).harnesses, []);
  const [harness, setHarness] = useState('');
  const [model, setModel] = useState('');
  const chosen = models.data?.find((m) => m.harness === harness) ?? models.data?.[0];
  const choice: Choice = { harness: chosen?.harness ?? '', model: model || chosen?.default || '' };
  const picker = <>
    <TextField select size="small" label={t['guideline.review.harness']} value={chosen?.harness ?? ''} onChange={(e) => { setHarness(e.target.value); setModel(''); }} sx={{ minWidth: 160 }}>
      {(models.data ?? []).map((m) => <MenuItem key={m.harness} value={m.harness}>{m.harness === 'lmstudio' ? t['flows.local'] : m.harness}</MenuItem>)}
    </TextField>
    <TextField select size="small" label={t['guideline.review.model']} value={choice.model} onChange={(e) => setModel(e.target.value)} sx={{ minWidth: 240 }} SelectProps={{ displayEmpty: true }} InputLabelProps={{ shrink: true }}>
      <MenuItem value="">{t['flows.cliDefault']}</MenuItem>
      {(chosen?.models ?? []).map((m) => <MenuItem key={m} value={m}>{m}</MenuItem>)}
    </TextField>
  </>;
  return { choice, ready: Boolean(chosen), error: models.error, picker };
}

export function RunPanel({ projectId, onChange }: { projectId: string; onChange?: (tasks: FlowTask[]) => Promise<void> }): React.JSX.Element {
  const { literal: t } = useLanguage();
  const tasks = useLoad(() => tasksOf(projectId), [projectId]);
  const { choice, ready: canRun, error: modelError, picker } = usePicker();
  const [one, setOne] = useState('');
  const [error, setError] = useState('');
  const [output, setOutput] = useState<{ id: string; text: string } | null>(null);
  const version = useRuns();
  const state = running.get(projectId);
  const busy = Boolean(one) || Boolean(state && !state.message);
  useEffect(() => { tasks.reload(); }, [version]); // eslint-disable-line react-hooks/exhaustive-deps -- a step of "Run all" finished

  const after = async (): Promise<void> => { await onChange?.(await tasksOf(projectId)); };
  const runOne = async (taskId: string): Promise<void> => {
    setOne(taskId); setError('');
    try { await after(); await studio('taskRun', { projectId, taskId, ...choice }); await after(); } catch (e) { setError((e as Error).message); }
    setOne(''); tasks.reload();
  };
  const show = async (task: FlowTask): Promise<void> => {
    if (output?.id === task.id) { setOutput(null); return; }
    try { setOutput({ id: task.id, text: (await studio<{ content: string }>('artifactRead', { projectId, path: task.output_ref })).content }); } catch (e) { setError((e as Error).message); }
  };
  const done = new Set((tasks.data ?? []).filter((x) => x.status === 'done').map((x) => x.id));
  const ready = (task: FlowTask): boolean => task.status !== 'done' && (task.depends_on ?? '').split(';').filter(Boolean).every((d) => done.has(d));

  return <Stack spacing={1.5}>
    {(error || tasks.error || modelError) && <Alert severity="error">{error || tasks.error || modelError}</Alert>}
    {state?.message && <Alert severity="warning" sx={{ whiteSpace: 'pre-wrap' }}>{`${t['flows.failed']}\n${state.message}`}</Alert>}
    <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
      {picker}
      <Button variant="contained" disabled={busy || !canRun} onClick={() => void runAll(projectId, choice, after)}>{t['flows.runAll']}</Button>
      {state && !state.message && <><Button onClick={() => { state.stopping = true; }}>{t['flows.stop']}</Button><CircularProgress size={20} aria-label={t['common.loading']} /></>}
      <Button onClick={tasks.reload}>{t['flows.reload']}</Button>
    </Stack>
    <Typography variant="subtitle2">{t['flows.tasks']}</Typography>
    {tasks.data && !tasks.data.length && <Typography variant="body2" color="text.secondary">{t['flows.none']}</Typography>}
    {tasks.data?.map((task) => <Paper key={task.id} variant="outlined" sx={{ p: 1 }}>
      <Stack direction="row" spacing={1} alignItems="center">
        <Chip size="small" color={task.status === 'done' ? 'success' : task.status === 'blocked' ? 'error' : 'default'} label={task.status} />
        <Typography variant="body2" sx={{ flex: 1 }}>{`${task.id} · ${task.title}`}</Typography>
        {task.output_ref && <Button size="small" aria-expanded={output?.id === task.id} onClick={() => void show(task)}>{t['flows.output']}</Button>}
        {ready(task) && <Button size="small" variant="outlined" disabled={busy || !canRun} onClick={() => void runOne(task.id)}>{t['flows.run']}</Button>}
        {one === task.id && <CircularProgress size={18} aria-label={t['common.loading']} />}
      </Stack>
      {task.blocker_reason && task.status === 'blocked' && <Typography variant="caption" color="error">{task.blocker_reason}</Typography>}
      {output?.id === task.id && <Box component="pre" sx={{ whiteSpace: 'pre-wrap', fontSize: 13, m: 0, mt: 1 }}>{output.text}</Box>}
    </Paper>)}
  </Stack>;
}
