// One workflow on one project: its tasks by stage, "Run all" or one task at a time, on the agent harness and model you choose, with a
// second one for reviews if wanted. Chakra's studio runs them.
import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { useLanguage } from '@nikhilvijayakumar/prati';
import { Alert, Box, Button, Chip, CircularProgress, LinearProgress, MenuItem, Paper, Stack, TextField, Typography } from '@mui/material';
import { studio, useLoad } from './studio/api';
import { GROUPS, groupOf, progress, runnable } from './studio/model';

export interface FlowTask { id: string; title: string; status: string; kind?: string; runtime?: string; model?: string; assignee_id?: string; depends_on?: string; inputs?: string; output_ref?: string; item_id?: string; blocker_reason?: string }
interface Harness { harness: string; models: string[]; default: string }
interface Step { ran: { taskId: string; status: string }[]; waiting: string[]; failed: string[]; failedIds: string[]; stoppedBy: string }
export interface Choice { harness: string; model: string }
type Choices = Choice & { reviewHarness: string; reviewModel: string };

export const tasksOf = async (projectId: string): Promise<FlowTask[]> => (await studio<{ tasks: FlowTask[] }>('taskList', { projectId, scope: 'all' })).tasks;

// "Run all" lives here, not in a screen, so moving around the app does not stop it. ponytail: it stops when the app closes.
const running = new Map<string, { stopping: boolean; steps: number; message: string }>();
const listeners = new Set<() => void>();
let turn = 0;
const changed = (): void => { turn += 1; listeners.forEach((f) => f()); };
const useRuns = (): number => useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f); }; }, () => turn);

async function runAll(projectId: string, choices: Choices, finished: () => Promise<void>): Promise<void> {
  if (running.has(projectId) && !running.get(projectId)!.message) return;
  const state = { stopping: false, steps: 0, message: '' };
  running.set(projectId, state); changed();
  const skip: string[] = [];
  const problems: string[] = [];
  try {
    await finished(); // whatever the screen prepares for the tasks, before they run
    await studio('sprintLimits', { projectId, ...choices }); // the project keeps who works and who reviews
    while (!state.stopping && problems.length < 3) { // three in a row or in all: the harness is likely down
      const r = await studio<Step>('sprintRun', { projectId, max: 1, skip });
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

/** The agent harness and model to work with. "lmstudio" is the local server. With `none`, choosing no harness is offered. */
export function usePicker(labels?: { harness: string; model: string; none: string }): { choice: Choice; ready: boolean; error: string; picker: React.JSX.Element } {
  const { literal: t } = useLanguage();
  const models = useLoad(async () => (await studio<{ harnesses: Harness[] }>('harnessModels')).harnesses, []);
  const [harness, setHarness] = useState('');
  const [model, setModel] = useState('');
  const chosen = models.data?.find((m) => m.harness === harness) ?? (labels ? undefined : models.data?.[0]);
  const choice: Choice = { harness: chosen?.harness ?? '', model: chosen ? model || chosen.default : '' };
  const picker = <>
    <TextField select size="small" label={labels?.harness ?? t['guideline.review.harness']} value={chosen?.harness ?? ''} onChange={(e) => { setHarness(e.target.value); setModel(''); }} sx={{ minWidth: 180 }}
      SelectProps={{ displayEmpty: Boolean(labels) }} InputLabelProps={labels ? { shrink: true } : undefined}>
      {labels && <MenuItem value="">{labels.none}</MenuItem>}
      {(models.data ?? []).map((m) => <MenuItem key={m.harness} value={m.harness}>{m.harness === 'lmstudio' ? t['flows.local'] : m.harness}</MenuItem>)}
    </TextField>
    {chosen && <TextField select size="small" label={labels?.model ?? t['guideline.review.model']} value={choice.model} onChange={(e) => setModel(e.target.value)} sx={{ minWidth: 240 }} SelectProps={{ displayEmpty: true }} InputLabelProps={{ shrink: true }}>
      <MenuItem value="">{t['flows.cliDefault']}</MenuItem>
      {chosen.models.map((m) => <MenuItem key={m} value={m}>{m}</MenuItem>)}
    </TextField>}
  </>;
  return { choice, ready: Boolean(chosen), error: models.error, picker };
}

export function RunPanel({ projectId, onChange }: { projectId: string; onChange?: (tasks: FlowTask[]) => Promise<void> }): React.JSX.Element {
  const { literal: t } = useLanguage();
  const tasks = useLoad(() => tasksOf(projectId), [projectId]);
  const people = useLoad(async () => (await studio<{ items: { id: string; name: string }[] }>('employeeList')).items, []);
  const work = usePicker();
  const review = usePicker({ harness: t['stage.reviewHarness'], model: t['stage.reviewModel'], none: t['stage.sameAsWork'] });
  const [one, setOne] = useState('');
  const [history, setHistory] = useState<{ at: string; task_id: string; summary: string; runtime: string }[] | null>(null);
  const [note, setNote] = useState<{ id: string; text: string } | null>(null);
  const [error, setError] = useState('');
  const [output, setOutput] = useState<{ id: string; text: string } | null>(null);
  const version = useRuns();
  const state = running.get(projectId);
  const busy = Boolean(one) || Boolean(state && !state.message);
  useEffect(() => { tasks.reload(); }, [version]); // eslint-disable-line react-hooks/exhaustive-deps -- a step of "Run all" finished

  const all = tasks.data ?? [];
  const done = progress(all);
  const name = (id?: string): string => people.data?.find((p) => p.id === id)?.name ?? '';
  const after = async (): Promise<void> => { await onChange?.(await tasksOf(projectId)); };
  const runOne = async (task: FlowTask): Promise<void> => {
    const stage = groupOf(task.kind);
    const use = review.ready && (stage === 'qa' || stage === 'audit') ? review.choice : work.choice;
    setOne(task.id); setError('');
    try { await after(); await studio('taskRun', { projectId, taskId: task.id, ...use }); await after(); } catch (e) { setError((e as Error).message); }
    setOne(''); tasks.reload();
  };
  const showHistory = async (): Promise<void> => {
    if (history) { setHistory(null); return; }
    try { setHistory((await studio<{ entries: { at: string; task_id: string; summary: string; runtime: string }[] }>('worklogList', { projectId })).entries); } catch (e) { setError((e as Error).message); }
  };
  /** A note to the employee who has the task; it is put in front of them the next time they work. */
  const sendNote = async (task: FlowTask): Promise<void> => {
    try { await studio('feedbackAdd', { employeeId: task.assignee_id, projectId, taskId: task.id, source: 'user', text: note!.text.trim() }); setNote(null); } catch (e) { setError((e as Error).message); }
  };
  const show = async (task: FlowTask): Promise<void> => {
    if (output?.id === task.id) { setOutput(null); return; }
    try { setOutput({ id: task.id, text: (await studio<{ content: string }>('artifactRead', { projectId, path: task.output_ref })).content }); } catch (e) { setError((e as Error).message); }
  };
  const choices: Choices = { ...work.choice, reviewHarness: review.choice.harness, reviewModel: review.choice.model };

  return <Stack spacing={1.5}>
    {(error || tasks.error || work.error) && <Alert severity="error">{error || tasks.error || work.error}</Alert>}
    {state?.message && <Alert severity="warning" sx={{ whiteSpace: 'pre-wrap' }}>{`${t['flows.failed']}\n${state.message}`}</Alert>}
    <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
      {work.picker}
      {review.picker}
      <Button variant="contained" disabled={busy || !work.ready || done.done === done.total} onClick={() => void runAll(projectId, choices, after)}>{t['flows.runAll']}</Button>
      {state && !state.message && <><Button onClick={() => { state.stopping = true; }}>{t['flows.stop']}</Button><CircularProgress size={20} aria-label={t['common.loading']} /></>}
      <Button onClick={tasks.reload}>{t['flows.reload']}</Button>
      <Button aria-expanded={Boolean(history)} onClick={() => void showHistory()}>{t['flows.history']}</Button>
    </Stack>
    {history && <Paper variant="outlined" sx={{ p: 1 }}>
      {!history.length && <Typography variant="body2">{t['flows.none']}</Typography>}
      {history.map((entry, i) => <Typography key={i} variant="caption" display="block">{`${entry.at} · ${entry.task_id} · ${entry.summary || entry.runtime}`}</Typography>)}
    </Paper>}
    {done.total > 0 && <Box>
      <Typography variant="body2" fontWeight={600}>{t['stage.complete'].replace('{percent}', String(done.percent)).replace('{done}', String(done.done)).replace('{total}', String(done.total))}{state && !state.message ? ` · ${t['stage.running'].replace('{n}', String(state.steps))}` : ''}</Typography>
      <LinearProgress variant="determinate" value={done.percent} aria-label={t['repo.progressLabel']} />
    </Box>}
    {tasks.data && !tasks.data.length && <Typography variant="body2" color="text.secondary">{t['flows.none']}</Typography>}
    {GROUPS.map((group) => {
      const mine = all.filter((task) => groupOf(task.kind) === group);
      if (!mine.length) return null;
      return <Box key={group}>
        <Typography variant="overline">{`${t[`stage.${group}`]} · ${mine.filter((task) => task.status === 'done').length}/${mine.length}`}</Typography>
        <Stack spacing={0.5}>
          {mine.map((task) => <Paper key={task.id} variant="outlined" sx={{ p: 1 }}>
            <Stack direction="row" spacing={1} alignItems="center">
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography variant="body2">{`${task.id} · ${task.title}`}</Typography>
                <Typography variant="caption" color="text.secondary">{[name(task.assignee_id), task.status === 'done' && task.runtime ? `${t['stage.ranOn']} ${task.runtime}${task.model ? ` · ${task.model}` : ''}` : ''].filter(Boolean).join(' · ')}</Typography>
              </Box>
              <Chip size="small" color={task.status === 'done' ? 'success' : task.status === 'blocked' ? 'error' : 'default'} label={t[`stage.status.${task.status}`] ?? task.status} />
              {task.assignee_id && <Button size="small" aria-expanded={note?.id === task.id} onClick={() => setNote(note?.id === task.id ? null : { id: task.id, text: '' })}>{t['flows.feedback']}</Button>}
              {task.output_ref && <Button size="small" aria-expanded={output?.id === task.id} onClick={() => void show(task)}>{t['flows.output']}</Button>}
              {(runnable(task, all) || task.status === 'blocked') && <Button size="small" variant="outlined" disabled={busy || !work.ready} onClick={() => void runOne(task)}>{t['flows.run']}</Button>}
              {one === task.id && <CircularProgress size={18} aria-label={t['common.loading']} />}
            </Stack>
            {note?.id === task.id && <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
              <TextField fullWidth size="small" label={t['flows.feedback']} value={note.text} onChange={(e) => setNote({ id: task.id, text: e.target.value })} inputProps={{ maxLength: 2000 }} />
              <Button variant="outlined" disabled={!note.text.trim()} onClick={() => void sendNote(task)}>{t['flows.send']}</Button>
            </Stack>}
            {task.blocker_reason && task.status === 'blocked' && <Typography variant="caption" color="error">{task.blocker_reason}</Typography>}
            {output?.id === task.id && <Box component="pre" sx={{ whiteSpace: 'pre-wrap', fontSize: 13, m: 0, mt: 1 }}>{output.text}</Box>}
          </Paper>)}
        </Stack>
      </Box>;
    })}
  </Stack>;
}
