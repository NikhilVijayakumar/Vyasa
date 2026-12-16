// The monthly guideline review: a warning when it is due, never run by itself. It is an ordinary workflow run (all of it or task by task);
// each lead is given only their own guidelines, and only the publish step's named changes reach them, once.
import React, { useState } from 'react';
import { useLanguage } from '@nikhilvijayakumar/prati';
import { Alert, Button, Card, CardContent, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { backend, hosted, studio, useLoad } from './studio/api';
import { RunPanel, tasksOf, type FlowTask } from './workflow-run';

const PROJECT = 'Vyasa Guidelines';
const WORKFLOWS = ['Guideline authoring', 'Guideline review'];
const PUBLISH = 'Guidelines: publish new versions';
const MARK = '\n\nYour guidelines (scope/aspect@version: principles):\n';

interface Status { reviewed: string; task: string; due: boolean; digests: Record<string, string>; facts: string }

const projectOf = async (): Promise<string> => (await studio<{ projects: { id: string; name: string }[] }>('projectList')).projects.find((p) => p.name === PROJECT)?.id ?? '';
const number = (id: string): number => Number(id.replace(/\D/g, '')) || 0;

export function GuidelineReview(): React.JSX.Element {
  const { literal: t } = useLanguage();
  const status = useLoad(() => backend<Status>('vyasa:principle-review', {}), []);
  const project = useLoad(async () => (hosted() ? projectOf() : ''), []);
  const [notes, setNotes] = useState('');
  const [WORKFLOW, setWorkflow] = useState(WORKFLOWS[0]!);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ severity: 'error' | 'info' | 'success'; text: string } | null>(null);
  const s = status.data;

  /** Give every lead's unfinished task only the guidelines that lead owns. */
  const brief = async (projectId: string): Promise<void> => {
    for (const task of await tasksOf(projectId)) {
      const mine = s?.digests[task.title.replace(/^Guidelines: /, '')];
      if (mine && task.status !== 'done' && !task.inputs?.includes(MARK)) {
        await studio('taskUpdate', { projectId, taskId: task.id, record: { inputs: `${task.inputs ?? ''}${MARK}${mine}`.slice(0, 19000) } });
      }
    }
  };

  const start = async (): Promise<void> => {
    setBusy(true); setMessage(null);
    try {
      const divisions = await studio<{ items: { id: string; name: string }[] }>('divisionList');
      const workflows = await studio<{ items: { id: string; name: string; status: string }[] }>('workflowList');
      const division = divisions.items.find((d) => d.name === 'Vyasa Engineering') ?? divisions.items[0];
      const workflow = workflows.items.find((w) => w.name === WORKFLOW && w.status === 'active');
      if (!division || !workflow) throw new Error(`${WORKFLOW}: not found`);
      const advisories = (await backend<{ text: string }>('vyasa:principle-advisories', {})).text;
      const made = await studio<{ projectId?: string }>('repoWork', { projectId: project.data || undefined, name: PROJECT, divisionId: division.id, workflowId: workflow.id,
        title: `${WORKFLOW} ${new Date().toISOString().slice(0, 10)}`, description: `${notes.trim().slice(0, 1500)}\n\n${advisories.slice(0, 6000)}\n\n${s?.facts ?? ''}`.slice(0, 17000) });
      if (!made.projectId) setMessage({ severity: 'info', text: t['flows.approval'] });
      else { await brief(made.projectId); project.reload(); }
    } catch (e) { setMessage({ severity: 'error', text: (e as Error).message }); }
    setBusy(false);
  };

  /** After any task: publish once the publish step of the latest review has finished. */
  const changed = async (tasks: FlowTask[]): Promise<void> => {
    const publish = tasks.filter((x) => x.title === PUBLISH).sort((a, b) => number(b.id) - number(a.id))[0];
    if (!publish || publish.status !== 'done' || !publish.output_ref) return;
    const latest = await backend<Status>('vyasa:principle-review', {});
    if (latest.task === publish.id) return;
    const { content } = await studio<{ content: string }>('artifactRead', { projectId: project.data, path: publish.output_ref });
    let found: unknown;
    try { found = (JSON.parse(content.slice(content.indexOf('{'), content.lastIndexOf('}') + 1)) as { guidelines?: unknown }).guidelines; } catch { found = undefined; }
    if (!Array.isArray(found)) { setMessage({ severity: 'error', text: t['guideline.review.unreadable'] }); return; }
    const result = await backend<{ applied: string[]; refused: string[] }>('vyasa:principle-amend', { changes: found });
    await backend('vyasa:principle-review', { done: publish.id }); // what was applied must not be applied again
    setMessage(result.refused.length ? { severity: 'error', text: `${t['guideline.review.refused']} ${result.refused.join('; ')}` }
      : { severity: 'success', text: result.applied.length ? `${t['guideline.review.done']} ${result.applied.join(', ')}` : t['guideline.review.none'] });
    status.reload();
  };

  return <Card><CardContent><Stack spacing={1.5}>
    <Typography variant="h6">{t['guideline.review.title']}</Typography>
    {(status.error || project.error) && <Alert severity="error">{status.error || project.error}</Alert>}
    {s && <Alert severity={s.due ? 'warning' : 'success'}>{!s.reviewed ? t['guideline.review.never'] : `${s.due ? t['guideline.review.due'] : t['guideline.review.ok']} ${s.reviewed}`}</Alert>}
    {message && <Alert severity={message.severity}>{message.text}</Alert>}
    {!hosted() ? <Alert severity="info">{t['guideline.review.hosted']}</Alert> : <>
      <TextField select size="small" label={t['flows.workflow']} value={WORKFLOW} onChange={(e) => setWorkflow(e.target.value)} sx={{ maxWidth: 360 }}>
        {WORKFLOWS.map((name) => <MenuItem key={name} value={name}>{name}</MenuItem>)}
      </TextField>
      <TextField multiline minRows={2} size="small" label={t['guideline.review.notes']} value={notes} onChange={(e) => setNotes(e.target.value)} />
      <Button variant={s?.due ? 'contained' : 'outlined'} disabled={busy || !s} onClick={() => void start()} sx={{ alignSelf: 'flex-start' }}>{t['flows.start']}</Button>
      {project.data && <RunPanel key={project.data} projectId={project.data} onChange={async (tasks) => { await brief(project.data!); await changed(tasks); }} />}
    </>}
  </Stack></CardContent></Card>;
}
