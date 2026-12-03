import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert, Box, Button, Checkbox, Chip, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, FormControlLabel, IconButton,
  MenuItem, Paper, Stack, TextField, Tooltip, Typography
} from '@mui/material';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import { IpcService } from '@nikhilvijayakumar/astra';
import { useLanguage } from '@nikhilvijayakumar/prati';
import { WorkflowView } from './WorkflowView';
import { LIMITS, blankRule, pickAgent, ruleProblem, slug, type Plan, type WorkspaceRule } from './model';

const ipc = new IpcService();
type Env<T> = { data: T };
type Agent = { id: string; label: string; installed: boolean };
export interface RepoRef { project_id: string; display_name: string }
export interface QueueApi { startQueue: (root: string, label: string, agent: string) => void; watchAuthor: (root: string, runId: string, projectId: string, agent: string) => Promise<string>; busy: boolean }

function useAgents(): Agent[] {
  const [agents, setAgents] = useState<Agent[]>([]);
  useEffect(() => { void ipc.invoke<Agent[]>('terminal:agents').then((r) => setAgents(r.data ?? [])); }, []);
  return agents;
}
const AgentSelect = ({ agents, value, onChange, label }: { agents: Agent[]; value: string; onChange: (v: string) => void; label: string }): React.JSX.Element =>
  <TextField select fullWidth size="small" label={label} value={value} onChange={(e) => onChange(e.target.value)} sx={{ mt: 2 }}>
    {agents.map((a) => <MenuItem key={a.id} value={a.id} disabled={!a.installed}>{a.label}{a.installed ? '' : ' (not found on PATH)'}</MenuItem>)}
  </TextField>;
const firstInstalled = (agents: Agent[]): string => pickAgent(agents);

/** The rules of one workspace: list, edit with the workflow view, approve, draft with an agent, run. */
export function RulesPanel({ root, queue, onChanged, preferred, embedded }: { root: string; queue: QueueApi; onChanged: () => void; preferred?: string[]; embedded?: boolean }): React.JSX.Element {
  const { literal: t } = useLanguage();
  const agents = useAgents();
  const [repos, setRepos] = useState<RepoRef[]>([]);
  useEffect(() => { setRepos([]); void ipc.invoke<Env<{ repos: RepoRef[] }>>('analysis:repos', { workspace: root }).then((r) => setRepos(r.data?.data?.repos ?? [])); }, [root]);
  const [rules, setRules] = useState<WorkspaceRule[]>([]);
  const [error, setError] = useState('');
  const [edit, setEdit] = useState<{ rule: WorkspaceRule; isNew: boolean; loaded: WorkspaceRule | null } | null>(null);
  const [editError, setEditError] = useState('');
  const [busy, setBusy] = useState(false);
  const [draftOpen, setDraftOpen] = useState(false);
  const [description, setDescription] = useState('');
  const [agent, setAgent] = useState('');
  const [runOpen, setRunOpen] = useState(false);
  const [chosen, setChosen] = useState<string[]>([]);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [runError, setRunError] = useState('');
  const [removeId, setRemoveId] = useState('');

  const load = useCallback(async (): Promise<void> => {
    const r = await ipc.invoke<Env<{ rules: WorkspaceRule[] }>>('vyasa:rule-list', { root });
    if (r.isSuccess) { setRules(r.data?.data?.rules ?? []); setError(''); } else setError(r.statusMessage || t['common.error']);
  }, [root]);
  useEffect(() => { void load(); }, [load, queue.busy]);
  useEffect(() => { if (!agent || !agents.some((a) => a.id === agent && a.installed)) setAgent(pickAgent(agents, preferred)); }, [agents, agent, (preferred ?? []).join(',')]);

  const approved = rules.filter((r) => r.status === 'approved');
  const open = async (id: string): Promise<void> => {
    const r = await ipc.invoke<Env<WorkspaceRule>>('vyasa:rule-get', { root, id });
    if (r.isSuccess && r.data?.data) { setEdit({ rule: structuredClone(r.data.data), isNew: false, loaded: r.data.data }); setEditError(''); } else setError(r.statusMessage || t['common.error']);
  };
  const dirty = edit !== null && JSON.stringify({ ...edit.rule, hash: undefined, status: undefined, approved_at: undefined }) !== JSON.stringify({ ...edit.loaded, hash: undefined, status: undefined, approved_at: undefined });
  const save = async (): Promise<void> => {
    if (!edit) return;
    setBusy(true); setEditError('');
    const { id, title, severity, filter, steps } = edit.rule;
    const r = await ipc.invoke<Env<{ id: string }>>('vyasa:rule-save', { root, rule: { id, title: title.trim(), severity, filter, steps } });
    setBusy(false);
    if (!r.isSuccess) { setEditError(r.statusMessage || t['common.error']); return; }
    await load(); onChanged(); await open(id);
  };
  const approve = async (): Promise<void> => {
    if (!edit?.loaded?.hash) return;
    setBusy(true); setEditError('');
    const r = await ipc.invoke('vyasa:rule-approve', { root, id: edit.loaded.id, hash: edit.loaded.hash });
    setBusy(false);
    if (!r.isSuccess) { setEditError(r.statusMessage || t['common.error']); await open(edit.loaded.id); return; }  // reload: the rule changed under us
    await load(); onChanged(); await open(edit.loaded.id);
  };
  const remove = async (): Promise<void> => {
    const r = await ipc.invoke('vyasa:rule-delete', { root, id: removeId });
    if (r.isSuccess) { setRemoveId(''); setEdit(null); await load(); onChanged(); } else setError(r.statusMessage || t['common.error']);
  };
  const startDraft = async (): Promise<void> => {
    setBusy(true); setError('');
    const r = await ipc.invoke<Env<{ run_id: string }>>('vyasa:rule-author', { root, description: description.trim(), agent });
    if (!r.isSuccess || !r.data?.data) { setBusy(false); setError(r.statusMessage || t['common.error']); return; }
    const failed = await queue.watchAuthor(root, r.data.data.run_id, repos[0]!.project_id, agent);
    setBusy(false);
    if (failed) setError(failed); else { setDraftOpen(false); setDescription(''); }
  };
  const makePlan = async (): Promise<void> => {
    setBusy(true); setRunError('');
    const r = await ipc.invoke<Env<Plan>>('vyasa:rule-plan', { root, rule_ids: chosen, agent });
    setBusy(false);
    if (r.isSuccess && r.data?.data) setPlan(r.data.data); else setRunError(r.statusMessage || t['common.error']);
  };
  const confirmRun = async (): Promise<void> => {
    if (!plan) return;
    setBusy(true);
    const r = await ipc.invoke('vyasa:rule-start', { plan_id: plan.plan_id });
    setBusy(false);
    if (!r.isSuccess) { setRunError(r.statusMessage || t['common.error']); return; }
    setRunOpen(false); setPlan(null);
    queue.startQueue(root, `${plan.rules} rule(s)`, plan.agent);
  };

  const noRepos = repos.length === 0;
  const openRun = (ids: string[]): void => { setChosen(ids); setPlan(null); setRunError(''); setRunOpen(true); };
  const canRun = !noRepos && Boolean(firstInstalled(agents)) && !queue.busy;
  const problem = edit ? ruleProblem(edit.rule) : '';
  const status = edit?.loaded?.status;
  const canApprove = Boolean(edit && !edit.isNew && !dirty && status === 'draft' && !problem && edit.loaded?.hash);
  const setRule = (patch: Partial<WorkspaceRule>): void => setEdit((e) => (e ? { ...e, rule: { ...e.rule, ...patch } } : e));
  const setStep = (i: number, patch: Partial<WorkspaceRule['steps'][number]>): void => setEdit((e) => (e ? { ...e, rule: { ...e.rule, steps: e.rule.steps.map((s, j) => (j === i ? { ...s, ...patch } : s)) } } : e));
  const moveStep = (i: number, by: number): void => setEdit((e) => {
    if (!e) return e;
    const steps = [...e.rule.steps]; const j = i + by;
    if (j < 0 || j >= steps.length) return e;
    [steps[i], steps[j]] = [steps[j]!, steps[i]!];
    return { ...e, rule: { ...e.rule, steps } };
  });

  const body = <>
    <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={2} flexWrap="wrap" useFlexGap>
      <Box sx={{ minWidth: 0 }}>
        <Typography variant={embedded ? 'subtitle1' : 'h6'} fontWeight={600}>{t['rules.title']}</Typography>
        <Typography variant="body2" color="text.secondary">{t['rules.hint']}</Typography>
      </Box>
      <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
        <Button onClick={() => { setEdit({ rule: blankRule(), isNew: true, loaded: null }); setEditError(''); }}>{t['rules.new']}</Button>
        <Tooltip title={noRepos ? t['rules.needRepos'] : !firstInstalled(agents) ? t['rules.needAgent'] : ''}><span>
          <Button disabled={noRepos || !firstInstalled(agents) || queue.busy} onClick={() => { setError(''); setDraftOpen(true); }}>{t['rules.draft']}</Button></span></Tooltip>
        <Tooltip title={!approved.length ? t['rules.needApproved'] : ''}><span>
          <Button variant="contained" disabled={!approved.length || !canRun} onClick={() => openRun(approved.map((r) => r.id))}>{t['rules.run']}</Button></span></Tooltip>
      </Stack>
    </Stack>
    {error && <Alert severity="error" sx={{ mt: 2 }} onClose={() => setError('')}>{error}</Alert>}
    {!rules.length && !error && <Typography color="text.secondary" sx={{ mt: 2 }}>{t['rules.none']}</Typography>}
    <Stack spacing={1} sx={{ mt: 2 }}>
      {rules.map((r) => <Paper key={r.id} variant="outlined" sx={{ p: 1.5 }}>
        <Stack direction="row" alignItems="center" spacing={1}>
          <Box sx={{ flex: 1, minWidth: 0, cursor: r.status === 'invalid' ? 'default' : 'pointer' }} onClick={() => { if (r.status !== 'invalid') void open(r.id); }}>
            <Typography fontWeight={600} noWrap>{r.title || r.id}</Typography>
            <Typography variant="caption" color="text.secondary">{r.status === 'invalid' ? r.message : `${r.steps?.length ?? 0} ${t['rules.steps']}`}</Typography>
          </Box>
          {r.severity && <Chip size="small" variant="outlined" label={t['dash.sev.' + r.severity]} />}
          <Chip size="small" color={r.status === 'approved' ? 'success' : r.status === 'invalid' ? 'error' : 'warning'} label={t['rules.status.' + r.status]} />
          {r.status === 'approved' && <Tooltip title={t['rules.verifyHint']}><span><Button size="small" disabled={!canRun} onClick={() => openRun([r.id])}>{t['rules.verify']}</Button></span></Tooltip>}
          {r.status !== 'invalid' && <Button size="small" onClick={() => { void open(r.id); }}>{t['rules.open']}</Button>}
          <Tooltip title={t['rules.delete']}><IconButton size="small" color="error" aria-label={`${t['rules.delete']}: ${r.title || r.id}`} onClick={() => setRemoveId(r.id)}><DeleteOutlineIcon fontSize="small" /></IconButton></Tooltip>
        </Stack>
      </Paper>)}
    </Stack>

    <Dialog open={edit !== null} onClose={() => { if (!busy) setEdit(null); }} fullWidth maxWidth="lg">
      <DialogTitle>{edit?.isNew ? t['rules.new'] : edit?.rule.title}{status && <Chip size="small" sx={{ ml: 1.5 }} color={status === 'approved' ? 'success' : 'warning'} label={t['rules.status.' + status]} />}</DialogTitle>
      <DialogContent>
        {edit && <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1fr) minmax(0, 1fr)' }, gap: 3, mt: 1 }}>
          <Stack spacing={2}>
            <TextField label={t['rules.fieldTitle']} value={edit.rule.title} inputProps={{ maxLength: LIMITS.title }} autoFocus
              onChange={(e) => setRule({ title: e.target.value, ...(edit.isNew ? { id: slug(e.target.value) } : {}) })} />
            <Stack direction="row" spacing={2}>
              <TextField fullWidth label={t['rules.fieldId']} value={edit.rule.id} disabled={!edit.isNew} inputProps={{ maxLength: LIMITS.id }} onChange={(e) => setRule({ id: e.target.value })} helperText={edit.isNew ? t['rules.idHint'] : ''} />
              <TextField select fullWidth label={t['dash.severity']} value={edit.rule.severity} onChange={(e) => setRule({ severity: e.target.value as WorkspaceRule['severity'] })}>
                {(['action', 'attention', 'info'] as const).map((s) => <MenuItem key={s} value={s}>{t['dash.sev.' + s]}</MenuItem>)}
              </TextField>
            </Stack>
            <TextField label={t['rules.fieldFilter']} value={edit.rule.filter} inputProps={{ maxLength: LIMITS.filter }} onChange={(e) => setRule({ filter: e.target.value })} helperText={t['rules.filterHint']} />
            <Typography variant="subtitle2">{t['rules.stepsTitle']}</Typography>
            {edit.rule.steps.map((s, i) => <Paper key={i} variant="outlined" sx={{ p: 1.5 }}>
              <Stack spacing={1}>
                <Stack direction="row" spacing={1} alignItems="center">
                  <Chip size="small" color="primary" label={i + 1} />
                  <TextField size="small" fullWidth label={t['rules.skill']} value={s.skill} inputProps={{ maxLength: LIMITS.skill }} onChange={(e) => setStep(i, { skill: e.target.value })} />
                  <Button size="small" disabled={i === 0} aria-label={`${t['rules.moveUp']} ${i + 1}`} onClick={() => moveStep(i, -1)}>↑</Button>
                  <Button size="small" disabled={i === edit.rule.steps.length - 1} aria-label={`${t['rules.moveDown']} ${i + 1}`} onClick={() => moveStep(i, 1)}>↓</Button>
                  <Button size="small" color="error" disabled={edit.rule.steps.length === 1} aria-label={`${t['rules.removeStep']} ${i + 1}`} onClick={() => setEdit((e) => (e ? { ...e, rule: { ...e.rule, steps: e.rule.steps.filter((_x, j) => j !== i) } } : e))}>×</Button>
                </Stack>
                <TextField size="small" multiline minRows={2} label={t['rules.task']} value={s.task} inputProps={{ maxLength: LIMITS.task }} onChange={(e) => setStep(i, { task: e.target.value })} />
              </Stack>
            </Paper>)}
            <Button sx={{ alignSelf: 'flex-start' }} disabled={edit.rule.steps.length >= LIMITS.steps} onClick={() => setEdit((e) => (e ? { ...e, rule: { ...e.rule, steps: [...e.rule.steps, { task: '', skill: '' }] } } : e))}>{t['rules.addStep']}</Button>
          </Stack>
          <Box>
            <Typography variant="subtitle2" sx={{ mb: 1 }}>{t['rules.workflow']}</Typography>
            <WorkflowView steps={edit.rule.steps} title={t['rules.workflow']} />
          </Box>
        </Box>}
        {editError && <Alert severity="error" sx={{ mt: 2 }}>{editError}</Alert>}
        {edit && problem && <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>{problem}</Typography>}
        {edit && !edit.isNew && dirty && <Typography variant="body2" color="warning.main" sx={{ mt: 1 }}>{t['rules.saveFirst']}</Typography>}
        {edit && !edit.isNew && status === 'approved' && <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>{t['rules.editWithdraws']}</Typography>}
      </DialogContent>
      <DialogActions>
        <Button disabled={busy} onClick={() => setEdit(null)}>{t['common.close']}</Button>
        <Button disabled={busy || Boolean(problem) || (!edit?.isNew && !dirty)} onClick={() => { void save(); }}>{t['workspace.save']}</Button>
        <Tooltip title={status === 'approved' ? t['rules.approvedHint'] : ''}><span>
          <Button variant="contained" color="success" disabled={busy || !canApprove} onClick={() => { void approve(); }}>{`${t['rules.approve']}${edit?.loaded?.hash && status === 'draft' ? ` (${edit.loaded.hash.slice(0, 8)})` : ''}`}</Button></span></Tooltip>
      </DialogActions>
    </Dialog>

    <Dialog open={removeId !== ''} onClose={() => setRemoveId('')}><DialogTitle>{t['rules.deleteTitle']}</DialogTitle>
      <DialogContent><DialogContentText>{t['rules.deleteHelp']}</DialogContentText></DialogContent>
      <DialogActions><Button onClick={() => setRemoveId('')}>{t['index.cancel']}</Button><Button color="error" variant="contained" onClick={() => { void remove(); }}>{t['rules.delete']}</Button></DialogActions>
    </Dialog>

    <Dialog open={draftOpen} onClose={() => { if (!busy) setDraftOpen(false); }} fullWidth maxWidth="sm"><DialogTitle>{t['rules.draft']}</DialogTitle>
      <DialogContent>
        <DialogContentText>{t['rules.draftHelp']}</DialogContentText>
        <TextField autoFocus fullWidth multiline minRows={3} sx={{ mt: 2 }} label={t['rules.describe']} value={description} inputProps={{ maxLength: 2000 }} onChange={(e) => setDescription(e.target.value)} />
        <AgentSelect agents={agents} value={agent} onChange={setAgent} label={t['rules.agent']} />
      </DialogContent>
      <DialogActions><Button disabled={busy} onClick={() => setDraftOpen(false)}>{t['index.cancel']}</Button>
        <Button variant="contained" disabled={busy || !description.trim() || !agent} onClick={() => { void startDraft(); }}>{t['rules.startDraft']}</Button></DialogActions>
    </Dialog>

    <Dialog open={runOpen} onClose={() => { if (!busy) setRunOpen(false); }} fullWidth maxWidth="sm"><DialogTitle>{plan ? t['rules.confirmTitle'] : t['rules.run']}</DialogTitle>
      <DialogContent>
        {!plan && <>
          <DialogContentText>{t['rules.runHelp']}</DialogContentText>
          <Stack sx={{ mt: 1 }}>{approved.map((r) => <FormControlLabel key={r.id} label={r.title} control={<Checkbox checked={chosen.includes(r.id)} onChange={(e) => setChosen((c) => (e.target.checked ? [...c, r.id] : c.filter((x) => x !== r.id)))} />} />)}</Stack>
          <AgentSelect agents={agents} value={agent} onChange={setAgent} label={t['rules.agent']} />
        </>}
        {plan && <Stack spacing={1.5}>
          <Typography>{t['rules.planLine'].replace('{runs}', String(plan.runs)).replace('{repos}', String(plan.repositories)).replace('{rules}', String(plan.rules)).replace('{skipped}', String(plan.skipped_fresh))}</Typography>
          <Typography variant="body2" color="text.secondary">{t['rules.planConsent'].replace('{agent}', agents.find((a) => a.id === plan.agent)?.label ?? plan.agent)}</Typography>
          {plan.runs === 0 && <Alert severity="info">{t['rules.nothingToRun']}</Alert>}
        </Stack>}
        {runError && <Alert severity="error" sx={{ mt: 2 }}>{runError}</Alert>}
      </DialogContent>
      <DialogActions><Button disabled={busy} onClick={() => { if (plan) setPlan(null); else setRunOpen(false); }}>{plan ? t['common.back'] : t['index.cancel']}</Button>
        {!plan && <Button variant="contained" disabled={busy || !chosen.length || !agent} onClick={() => { void makePlan(); }}>{t['rules.reviewPlan']}</Button>}
        {plan && <Button variant="contained" disabled={busy || plan.runs === 0} onClick={() => { void confirmRun(); }}>{t['rules.confirm']}</Button>}
      </DialogActions>
    </Dialog>
  </>;
  return embedded ? <Box>{body}</Box> : <Paper variant="outlined" sx={{ p: 2 }}>{body}</Paper>;
}
