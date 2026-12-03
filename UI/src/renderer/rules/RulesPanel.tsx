import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert, Box, Button, Checkbox, Chip, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, FormControlLabel, MenuItem, Paper, Stack, TextField, Tooltip, Typography
} from '@mui/material';
import { IpcService } from '@nikhilvijayakumar/astra';
import { useLanguage } from '@nikhilvijayakumar/prati';
import { pickAgent, type Plan, type WorkspaceRule } from './model';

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

/** The rules of one workspace: the list, drafting with an agent, and scan-and-verify runs. A rule opens on its own detail screen. */
export function RulesPanel({ root, queue, onChanged, onOpen, preferred, embedded, refreshKey }: {
  root: string; queue: QueueApi; onChanged: () => void; onOpen: (id: string | null) => void; preferred?: string[]; embedded?: boolean; refreshKey?: number;
}): React.JSX.Element {
  const { literal: t } = useLanguage();
  const agents = useAgents();
  const [repos, setRepos] = useState<RepoRef[]>([]);
  useEffect(() => { setRepos([]); void ipc.invoke<Env<{ repos: RepoRef[] }>>('analysis:repos', { workspace: root }).then((r) => setRepos(r.data?.data?.repos ?? [])); }, [root]);
  const [rules, setRules] = useState<WorkspaceRule[]>([]);
  const [error, setError] = useState('');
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
  useEffect(() => { void load(); }, [load, queue.busy, refreshKey]);
  useEffect(() => { if (!agent || !agents.some((a) => a.id === agent && a.installed)) setAgent(pickAgent(agents, preferred)); }, [agents, agent, (preferred ?? []).join(',')]);

  const approved = rules.filter((r) => r.status === 'approved');
  const noRepos = repos.length === 0;
  const hasAgent = Boolean(pickAgent(agents));
  const canRun = !noRepos && hasAgent && !queue.busy;
  const openRun = (ids: string[]): void => { setChosen(ids); setPlan(null); setRunError(''); setRunOpen(true); };
  const remove = async (): Promise<void> => {
    const r = await ipc.invoke('vyasa:rule-delete', { root, id: removeId });
    if (r.isSuccess) { setRemoveId(''); await load(); onChanged(); } else setError(r.statusMessage || t['common.error']);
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

  const body = <>
    <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={2} flexWrap="wrap" useFlexGap>
      <Box sx={{ minWidth: 0 }}>
        <Typography variant={embedded ? 'subtitle1' : 'h6'} fontWeight={600}>{t['rules.title']}</Typography>
        <Typography variant="body2" color="text.secondary">{t['rules.hint']}</Typography>
      </Box>
      <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
        <Button onClick={() => onOpen(null)}>{t['rules.new']}</Button>
        <Tooltip title={noRepos ? t['rules.needRepos'] : !hasAgent ? t['rules.needAgent'] : ''}><span>
          <Button disabled={noRepos || !hasAgent || queue.busy} onClick={() => { setError(''); setDraftOpen(true); }}>{t['rules.draft']}</Button></span></Tooltip>
        <Tooltip title={!approved.length ? t['rules.needApproved'] : ''}><span>
          <Button variant="contained" disabled={!approved.length || !canRun} onClick={() => openRun(approved.map((r) => r.id))}>{t['rules.run']}</Button></span></Tooltip>
      </Stack>
    </Stack>
    {error && <Alert severity="error" sx={{ mt: 2 }} onClose={() => setError('')}>{error}</Alert>}
    {!rules.length && !error && <Typography color="text.secondary" sx={{ mt: 2 }}>{t['rules.none']}</Typography>}
    <Stack spacing={1} sx={{ mt: 2 }}>
      {rules.map((r) => <Paper key={r.id} variant="outlined" sx={{ p: 1.5 }}>
        <Stack direction="row" alignItems="center" spacing={1} flexWrap="wrap" useFlexGap>
          <Box sx={{ flex: 1, minWidth: 200, cursor: r.status === 'invalid' ? 'default' : 'pointer' }} onClick={() => { if (r.status !== 'invalid') onOpen(r.id); }}>
            <Typography fontWeight={600} noWrap>{r.title || r.id}</Typography>
            <Typography variant="caption" color="text.secondary">{r.status === 'invalid' ? r.message : `${r.agents?.length ?? 0} ${t['rule.agentsCount']} · ${r.tasks?.length ?? 0} ${t['rule.tasksCount']}`}</Typography>
          </Box>
          {r.status !== 'invalid' && <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
            {(r.applies_to?.length ? r.applies_to : [t['rule.appliesAllShort']]).map((a) => <Chip key={a} size="small" variant="outlined" label={a} />)}
          </Stack>}
          {r.severity && <Chip size="small" variant="outlined" label={t['dash.sev.' + r.severity]} />}
          <Chip size="small" color={r.status === 'approved' ? 'success' : r.status === 'invalid' ? 'error' : 'warning'} label={t['rules.status.' + r.status]} />
          {r.status === 'approved' && <Tooltip title={t['rules.verifyHint']}><span><Button size="small" disabled={!canRun} onClick={() => openRun([r.id])}>{t['rules.verify']}</Button></span></Tooltip>}
          {r.status !== 'invalid' && <Button size="small" onClick={() => onOpen(r.id)}>{t['rules.open']}</Button>}
          <Button size="small" color="error" aria-label={`${t['rules.delete']}: ${r.title || r.id}`} onClick={() => setRemoveId(r.id)}>{t['rules.delete']}</Button>
        </Stack>
      </Paper>)}
    </Stack>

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
          <Typography>{t['rules.planLine'].replace('{runs}', String(plan.runs)).replace('{repos}', String(plan.repositories)).replace('{rules}', String(plan.rules)).replace('{skipped}', String(plan.skipped_fresh)).replace('{na}', String(plan.not_applicable))}</Typography>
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
