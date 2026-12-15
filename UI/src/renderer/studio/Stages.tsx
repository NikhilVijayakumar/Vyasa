import React, { useEffect, useState } from 'react';
import { useLanguage } from '@nikhilvijayakumar/prati';
import { Alert, Box, Button, Chip, LinearProgress, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { studio } from './api';
import { GROUPS, HARNESSES, groupOf, progress, runnable, type Employee, type Task } from './model';
import { runAll, runTask, stopRun, useRun } from './runner';

interface Models { harness: string; models: string[]; default: string }
let asked: Promise<Models[]> | null = null; // asked once: listing the models of every CLI takes a few seconds
const load = (): Promise<Models[]> => (asked ??= studio<{ harnesses: Models[] }>('harnessModels').then((r) => r.harnesses, () => { asked = null; return []; }));

function ModelSelect({ harness, label, value, onChange }: { harness: string; label: string; value: string; onChange: (m: string) => void }): React.JSX.Element {
  const { literal: t } = useLanguage();
  const [all, setAll] = useState<Models[] | null>(null);
  useEffect(() => { void load().then(setAll); }, []);
  const mine = all?.find((m) => m.harness === harness);
  const models = mine?.models ?? [];
  useEffect(() => { if (!value && mine?.default) onChange(mine.default); }, [harness, mine]); // eslint-disable-line react-hooks/exhaustive-deps -- only when the harness or its list changes
  if (harness === 'lmstudio') // the local server holds one model: nothing to choose
    return <TextField size="small" label={label} disabled sx={{ minWidth: 200 }} value={!all ? t['stage.loadingModels'] : models[0] ?? t['stage.localOff']} InputLabelProps={{ shrink: true }} />;
  return <TextField select size="small" label={label} sx={{ minWidth: 200 }} value={models.includes(value) ? value : ''} onChange={(e) => onChange(e.target.value)} SelectProps={{ displayEmpty: true }} InputLabelProps={{ shrink: true }}>
    <MenuItem value="">{all ? t['stage.cliDefault'] : t['stage.loadingModels']}</MenuItem>
    {models.map((m) => <MenuItem key={m} value={m}>{m}</MenuItem>)}
  </TextField>;
}

const COLOR: Record<string, 'success' | 'warning' | 'error' | 'default' | 'info'> = { done: 'success', doing: 'info', blocked: 'error', todo: 'default' };

/** The tasks of a project by kind, with the harness and model to run them on. "Run all" works through every ready task on its own. */
export function Stages({ projectId, tasks, people, reload }: { projectId: string; tasks: Task[]; people: Employee[]; reload: () => void }): React.JSX.Element {
  const { literal: t } = useLanguage();
  const [harness, setHarness] = useState('lmstudio');
  const [model, setModel] = useState('');
  const [reviewHarness, setReviewHarness] = useState('');
  const [reviewModel, setReviewModel] = useState('');
  const run = useRun(projectId);
  const done = progress(tasks);
  const name = (id?: string): string => people.find((p) => p.id === id)?.name ?? '';
  const choice = { harness, model, reviewHarness, reviewModel };
  const useFor = (k: Task): { harness: string; model: string } => (reviewHarness && groupOf(k.kind) !== 'work' && groupOf(k.kind) !== 'plan' ? { harness: reviewHarness, model: reviewModel } : { harness, model });

  return <Stack spacing={2}>
    <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" alignItems="center">
      <TextField select size="small" label={t['stage.harness']} value={harness} sx={{ minWidth: 180 }} disabled={run.running} onChange={(e) => { setHarness(e.target.value); setModel(''); }}>
        {HARNESSES.map(([id, label]) => <MenuItem key={id} value={id}>{label}</MenuItem>)}
      </TextField>
      <ModelSelect harness={harness} label={t['stage.model']} value={model} onChange={setModel} />
      <TextField select size="small" label={t['stage.reviewHarness']} value={reviewHarness} sx={{ minWidth: 180 }} disabled={run.running} onChange={(e) => { setReviewHarness(e.target.value); setReviewModel(''); }}>
        <MenuItem value="">{t['stage.sameAsWork']}</MenuItem>
        {HARNESSES.map(([id, label]) => <MenuItem key={id} value={id}>{label}</MenuItem>)}
      </TextField>
      {reviewHarness && <ModelSelect harness={reviewHarness} label={t['stage.reviewModel']} value={reviewModel} onChange={setReviewModel} />}
      {run.running
        ? <Button variant="outlined" color="warning" onClick={() => stopRun(projectId)} disabled={run.stopping}>{t['stage.stop']}</Button>
        : <Button variant="contained" onClick={() => void runAll(projectId, choice, reload)} disabled={!done.total || done.done === done.total}>{t['stage.runAll']}</Button>}
    </Stack>
    <Box>
      <Typography variant="body2" fontWeight={600}>{t['stage.complete'].replace('{percent}', String(done.percent)).replace('{done}', String(done.done)).replace('{total}', String(done.total))}{run.running ? ` · ${t['stage.running'].replace('{n}', String(run.steps))}` : ''}</Typography>
      <LinearProgress variant="determinate" value={done.percent} aria-label={t['repo.progressLabel']} />
    </Box>
    {run.message && <Alert severity="warning" sx={{ whiteSpace: 'pre-line' }}>{run.message}</Alert>}
    {GROUPS.map((g) => {
      const mine = tasks.filter((k) => groupOf(k.kind) === g);
      if (!mine.length) return null;
      return <Box key={g}>
        <Typography variant="overline">{t[`stage.${g}`]} · {mine.filter((k) => k.status === 'done').length}/{mine.length}</Typography>
        <Stack spacing={0.5}>
          {mine.map((k) => <Stack key={k.id} direction="row" spacing={1} alignItems="center" sx={{ p: 1, border: 1, borderColor: 'divider', borderRadius: 1 }}>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography variant="body2">{k.title ?? k.id}</Typography>
              <Typography variant="caption" color="text.secondary">{[name(k.assignee_id), k.status === 'done' && k.runtime ? `${t['stage.ranOn']} ${k.runtime}${k.model ? ` · ${k.model}` : ''}` : ''].filter(Boolean).join(' · ')}</Typography>
            </Box>
            <Chip size="small" color={COLOR[k.status] ?? 'default'} label={t[`stage.status.${k.status}`] ?? k.status} />
            <Button size="small" disabled={run.running || !runnable(k, tasks)} onClick={() => void runTask(projectId, k.id, useFor(k), reload)}>{t['stage.run']}</Button>
          </Stack>)}
        </Stack>
      </Box>;
    })}
  </Stack>;
}
