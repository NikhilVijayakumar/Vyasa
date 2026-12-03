import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Autocomplete, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, MenuItem, Paper, Stack, TextField, Tooltip, Typography } from '@mui/material';
import { IpcService } from '@nikhilvijayakumar/astra';
import { useLanguage } from '@nikhilvijayakumar/prati';
import { WorkflowView } from './WorkflowView';
import { LANGUAGE_CHOICES, LIMITS, blankAgent, blankRule, roleOf, ruleProblem, slug, type Skill, type WorkspaceRule } from './model';

const ipc = new IpcService();
type Env<T> = { data: T };
const unsaved = (a: WorkspaceRule | null, b: WorkspaceRule | null): boolean => {
  const core = (r: WorkspaceRule | null): string => JSON.stringify(r && { id: r.id, title: r.title, severity: r.severity, applies_to: r.applies_to, agents: r.agents, tasks: r.tasks });
  return core(a) !== core(b);
};

/** The detail screen of one rule: what it applies to, its agent personas (role, goal, backstory) and its ordered tasks, each given to a persona, beside the workflow they make. */
export function RuleDetail({ root, ruleId, onBack, onChanged }: { root: string; ruleId: string | null; onBack: () => void; onChanged: () => void }): React.JSX.Element {
  const { literal: t } = useLanguage();
  const isNew = ruleId === null;
  const [rule, setRule] = useState<WorkspaceRule>(blankRule());
  const [loaded, setLoaded] = useState<WorkspaceRule | null>(null);
  const [technologies, setTechnologies] = useState<string[]>([]);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [removeOpen, setRemoveOpen] = useState(false);

  const load = useCallback(async (id: string): Promise<void> => {
    const r = await ipc.invoke<Env<WorkspaceRule>>('vyasa:rule-get', { root, id });
    if (r.isSuccess && r.data?.data) { setRule(structuredClone(r.data.data)); setLoaded(r.data.data); } else setError(r.statusMessage || t['common.error']);
  }, [root]);
  useEffect(() => { if (ruleId) void load(ruleId); }, [ruleId, load]);
  useEffect(() => { void ipc.invoke<Env<{ skills: Skill[] }>>('vyasa:skill-list', { root }).then((r) => setSkills((r.data?.data?.skills ?? []).filter((s) => s.status !== 'invalid'))); }, [root]);
  useEffect(() => { void ipc.invoke<Env<{ technologies: { key: string }[] }>>('vyasa:technologies').then((r) => setTechnologies((r.data?.data?.technologies ?? []).map((x) => x.key))); }, []);

  const skillTitles = new Map(skills.map((s) => [s.id, s.title]));
  const problem = ruleProblem(rule);
  const dirty = isNew || unsaved(rule, loaded);
  const status = loaded?.status;
  const canApprove = !isNew && !dirty && status === 'draft' && !problem && Boolean(loaded?.hash);
  const patch = (p: Partial<WorkspaceRule>): void => setRule((r) => ({ ...r, ...p }));
  const setAgent = (i: number, p: Partial<WorkspaceRule['agents'][number]>): void => setRule((r) => ({ ...r, agents: r.agents.map((a, j) => (j === i ? { ...a, ...p } : a)) }));
  const setTask = (i: number, p: Partial<WorkspaceRule['tasks'][number]>): void => setRule((r) => ({ ...r, tasks: r.tasks.map((x, j) => (j === i ? { ...x, ...p } : x)) }));
  const moveTask = (i: number, by: number): void => setRule((r) => {
    const tasks = [...r.tasks]; const j = i + by;
    if (j < 0 || j >= tasks.length) return r;
    [tasks[i], tasks[j]] = [tasks[j]!, tasks[i]!];
    return { ...r, tasks };
  });
  const removeAgent = (i: number): void => setRule((r) => {
    const gone = r.agents[i]!; const agents = r.agents.filter((_a, j) => j !== i);
    return { ...r, agents, tasks: r.tasks.map((x) => (x.agent === gone.id ? { ...x, agent: agents[0]?.id ?? '' } : x)) };  // its tasks go to the first remaining agent
  });

  const save = async (): Promise<void> => {
    setBusy(true); setError('');
    const r = await ipc.invoke<Env<{ id: string }>>('vyasa:rule-save', { root, rule: { ...rule, title: rule.title.trim() } });
    setBusy(false);
    if (!r.isSuccess) { setError(r.statusMessage || t['common.error']); return; }
    onChanged(); await load(rule.id);
  };
  const approve = async (): Promise<void> => {
    if (!loaded?.hash) return;
    setBusy(true); setError('');
    const r = await ipc.invoke('vyasa:rule-approve', { root, id: loaded.id, hash: loaded.hash });
    setBusy(false);
    if (!r.isSuccess) setError(r.statusMessage || t['common.error']);  // the rule changed under us: reload so the next approval is of what is shown
    onChanged(); await load(loaded.id);
  };
  const remove = async (): Promise<void> => {
    const r = await ipc.invoke('vyasa:rule-delete', { root, id: rule.id });
    if (r.isSuccess) { onChanged(); onBack(); } else { setRemoveOpen(false); setError(r.statusMessage || t['common.error']); }
  };

  return <Stack spacing={2}>
    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
      <Button onClick={onBack} disabled={busy}>{t['rule.back']}</Button>
      <Typography variant="h5" component="h2" sx={{ flex: 1, minWidth: 0, textTransform: 'none' }} noWrap>{isNew ? t['rules.new'] : rule.title}</Typography>
      {status && <Chip size="small" color={status === 'approved' ? 'success' : 'warning'} label={t['rules.status.' + status]} />}
      {!isNew && <Button color="error" disabled={busy} onClick={() => setRemoveOpen(true)}>{t['rules.delete']}</Button>}
      <Button disabled={busy || Boolean(problem) || !dirty} onClick={() => { void save(); }}>{t['workspace.save']}</Button>
      <Tooltip title={status === 'approved' ? t['rules.approvedHint'] : dirty && !isNew ? t['rules.saveFirst'] : ''}><span>
        <Button variant="contained" color="success" disabled={busy || !canApprove} onClick={() => { void approve(); }}>{`${t['rules.approve']}${loaded?.hash && status === 'draft' ? ` (${loaded.hash.slice(0, 8)})` : ''}`}</Button></span></Tooltip>
    </Stack>
    {error && <Alert severity="error" onClose={() => setError('')}>{error}</Alert>}
    {problem && <Typography variant="body2" color="text.secondary">{problem}</Typography>}
    {status === 'approved' && <Typography variant="body2" color="text.secondary">{t['rules.editWithdraws']}</Typography>}

    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 3fr) minmax(300px, 2fr)' }, gap: 3, alignItems: 'start' }}>
      <Stack spacing={3}>
        <Paper variant="outlined" sx={{ p: 2 }}>
          <Typography variant="subtitle1" fontWeight={600} gutterBottom>{t['rule.basics']}</Typography>
          <Stack spacing={2}>
            <TextField label={t['rules.fieldTitle']} value={rule.title} inputProps={{ maxLength: LIMITS.title }} autoFocus={isNew}
              onChange={(e) => patch({ title: e.target.value, ...(isNew ? { id: slug(e.target.value) } : {}) })} />
            <Stack direction="row" spacing={2}>
              <TextField fullWidth label={t['rules.fieldId']} value={rule.id} disabled={!isNew} inputProps={{ maxLength: LIMITS.id }} onChange={(e) => patch({ id: e.target.value })} helperText={isNew ? t['rules.idHint'] : ''} />
              <TextField select fullWidth label={t['dash.severity']} value={rule.severity} onChange={(e) => patch({ severity: e.target.value as WorkspaceRule['severity'] })}>
                {(['action', 'attention', 'info'] as const).map((s) => <MenuItem key={s} value={s}>{t['dash.sev.' + s]}</MenuItem>)}
              </TextField>
            </Stack>
          </Stack>
        </Paper>

        <Paper variant="outlined" sx={{ p: 2 }}>
          <Typography variant="subtitle1" fontWeight={600}>{t['rule.appliesTitle']}</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>{t['rule.appliesHint']}</Typography>
          <Autocomplete multiple freeSolo size="small" options={[...new Set([...technologies, ...LANGUAGE_CHOICES])]} value={rule.applies_to}
            onChange={(_e, value) => patch({ applies_to: [...new Set(value.map((v) => String(v).trim().toLowerCase()).filter(Boolean))] })}
            renderTags={(value, getTagProps) => value.map((v, index) => <Chip size="small" label={v} {...getTagProps({ index })} key={v} />)}
            renderInput={(params) => <TextField {...params} label={t['rule.appliesLabel']} placeholder={rule.applies_to.length ? '' : t['rule.appliesAll']} />} />
        </Paper>

        <Paper variant="outlined" sx={{ p: 2 }}>
          <Typography variant="subtitle1" fontWeight={600}>{t['rule.agentsTitle']}</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>{t['rule.agentsHint']}</Typography>
          <Stack spacing={2}>
            {rule.agents.map((a, i) => <Paper key={a.id} variant="outlined" sx={{ p: 1.5 }}>
              <Stack spacing={1.5}>
                <Stack direction="row" spacing={1} alignItems="center">
                  <Chip size="small" color="secondary" label={i + 1} />
                  <TextField size="small" fullWidth label={t['rule.role']} value={a.role} inputProps={{ maxLength: LIMITS.role }} onChange={(e) => setAgent(i, { role: e.target.value })} />
                  <Button size="small" color="error" disabled={rule.agents.length === 1} aria-label={`${t['rule.removeAgent']} ${i + 1}`} onClick={() => removeAgent(i)}>×</Button>
                </Stack>
                <TextField size="small" multiline minRows={2} label={t['rule.goal']} value={a.goal} inputProps={{ maxLength: LIMITS.goal }} onChange={(e) => setAgent(i, { goal: e.target.value })} />
                <TextField size="small" multiline minRows={2} label={t['rule.backstory']} value={a.backstory} inputProps={{ maxLength: LIMITS.backstory }} onChange={(e) => setAgent(i, { backstory: e.target.value })} />
              </Stack>
            </Paper>)}
            <Button sx={{ alignSelf: 'flex-start' }} disabled={rule.agents.length >= LIMITS.agents} onClick={() => setRule((r) => ({ ...r, agents: [...r.agents, blankAgent(r.agents)] }))}>{t['rule.addAgent']}</Button>
          </Stack>
        </Paper>

        <Paper variant="outlined" sx={{ p: 2 }}>
          <Typography variant="subtitle1" fontWeight={600}>{t['rule.tasksTitle']}</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>{t['rule.tasksHint']}</Typography>
          <Stack spacing={2}>
            {rule.tasks.map((x, i) => <Paper key={i} variant="outlined" sx={{ p: 1.5 }}>
              <Stack spacing={1.5}>
                <Stack direction="row" spacing={1} alignItems="center">
                  <Chip size="small" color="primary" label={i + 1} />
                  <TextField size="small" fullWidth label={t['rule.taskTitle']} value={x.title} inputProps={{ maxLength: LIMITS.taskTitle }} onChange={(e) => setTask(i, { title: e.target.value })} />
                  <Button size="small" disabled={i === 0} aria-label={`${t['rules.moveUp']} ${i + 1}`} onClick={() => moveTask(i, -1)}>↑</Button>
                  <Button size="small" disabled={i === rule.tasks.length - 1} aria-label={`${t['rules.moveDown']} ${i + 1}`} onClick={() => moveTask(i, 1)}>↓</Button>
                  <Button size="small" color="error" disabled={rule.tasks.length === 1} aria-label={`${t['rule.removeTask']} ${i + 1}`} onClick={() => setRule((r) => ({ ...r, tasks: r.tasks.filter((_t, j) => j !== i) }))}>×</Button>
                </Stack>
                <TextField size="small" select label={t['rule.performedBy']} value={rule.agents.some((a) => a.id === x.agent) ? x.agent : ''} onChange={(e) => setTask(i, { agent: e.target.value })}>
                  {rule.agents.map((a) => <MenuItem key={a.id} value={a.id}>{roleOf(rule, a.id)}</MenuItem>)}
                </TextField>
                <Autocomplete multiple size="small" options={skills.map((s) => s.id)} getOptionLabel={(id) => skillTitles.get(id) ?? id} value={x.skills ?? []}
                  onChange={(_e, value) => setTask(i, { skills: value })}
                  renderTags={(value, getTagProps) => value.map((v, index) => <Chip size="small" label={skillTitles.get(v) ?? v} {...getTagProps({ index })} key={v} />)}
                  renderInput={(params) => <TextField {...params} label={t['rule.skills']} helperText={skills.length ? t['rule.skillsHint'] : t['rule.noSkills']} />} />
                <TextField size="small" multiline minRows={3} label={t['rule.taskDescription']} value={x.description} inputProps={{ maxLength: LIMITS.taskDescription }} onChange={(e) => setTask(i, { description: e.target.value })} />
              </Stack>
            </Paper>)}
            <Button sx={{ alignSelf: 'flex-start' }} disabled={rule.tasks.length >= LIMITS.tasks} onClick={() => setRule((r) => ({ ...r, tasks: [...r.tasks, { title: '', description: '', agent: r.agents[0]?.id ?? '', skills: [] }] }))}>{t['rule.addTask']}</Button>
          </Stack>
        </Paper>
      </Stack>

      <Paper variant="outlined" sx={{ p: 2, position: { lg: 'sticky' }, top: { lg: 16 } }}>
        <Typography variant="subtitle1" fontWeight={600} sx={{ mb: 0.5 }}>{t['rules.workflow']}</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          {rule.applies_to.length ? t['rule.runsOnly'].replace('{tech}', rule.applies_to.join(', ')) : t['rule.runsAll']} {t['rule.monorepo']} {t['rule.sequential']}
        </Typography>
        <WorkflowView agents={rule.agents} tasks={rule.tasks} title={t['rules.workflow']} skillTitles={skillTitles} />
      </Paper>
    </Box>

    <Dialog open={removeOpen} onClose={() => setRemoveOpen(false)}><DialogTitle>{t['rules.deleteTitle']}</DialogTitle>
      <DialogContent><DialogContentText>{t['rules.deleteHelp']}</DialogContentText></DialogContent>
      <DialogActions><Button onClick={() => setRemoveOpen(false)}>{t['index.cancel']}</Button><Button color="error" variant="contained" onClick={() => { void remove(); }}>{t['rules.delete']}</Button></DialogActions>
    </Dialog>
  </Stack>;
}
