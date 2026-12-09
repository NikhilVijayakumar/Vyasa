import React, { useEffect, useState } from 'react';
import { IpcService, StateType, useDataState } from '@nikhilvijayakumar/astra';
import { DataTable, useLanguage } from '@nikhilvijayakumar/prati';
import {
  Alert, Box, Button, Chip, CircularProgress, Divider, MenuItem, Paper,
  Stack, Tab, Tabs, TextField, Typography
} from '@mui/material';

interface Envelope<T> { schema_version: string; data: T }
interface ScopeSummary { id: string; name: string; objective: string; technologies: string[]; status: string }
interface WorkflowSummary { id: string; scope_id: string; name: string; kind: string; step_count: number; hash: string; status: string }
interface EmployeeSummary { id: string; scope_id: string; team_id: string; role_id: string; name: string; reports_to: string | null; status: string }
interface ProjectSummary { project_id: string; scope_id: string; workflow_id: string; name: string; status: string; task_count: number }
interface TaskSummary { task_id: string; project_id: string; step_key: string; role_id: string; assignee_id: string; status: string }
interface SprintSummary { sprint_id: string; name: string; status: string }
interface RunSummary { run_id: string; task_id: string; employee_id: string; harness: string; model: string | null; state: string; outcome: string | null; duration_s: number | null; tokens: number | null }

const ipc = new IpcService();

export function WorkforcePanel({ root }: { root: string }): React.JSX.Element {
  const { literal: t } = useLanguage();
  const [subTab, setSubTab] = useState(0);
  const [selectedScope, setSelectedScope] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [refresh, setRefresh] = useState(0);

  const [scopesState, , setScopesState] = useDataState<Envelope<{ scopes: ScopeSummary[] }>>();
  const [portfolio, setPortfolio] = useState<Record<string, unknown> | null>(null);
  const [workflows, setWorkflows] = useState<WorkflowSummary[]>([]);
  const [employees, setEmployees] = useState<EmployeeSummary[]>([]);
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [tasks, setTasks] = useState<TaskSummary[]>([]);
  const [sprints, setSprints] = useState<SprintSummary[]>([]);
  const [runs, setRuns] = useState<RunSummary[]>([]);
  const [timesheet, setTimesheet] = useState<{ groups: Record<string, unknown>[]; total_hours: number } | null>(null);
  const [briefText, setBriefText] = useState('');
  const [bundleJson, setBundleJson] = useState('');
  const [chakraAppId, setChakraAppId] = useState('vyasa');
  const [chakraStatus, setChakraStatus] = useState<Record<string, unknown> | null>(null);

  // Forms
  const [scopeSlug, setScopeSlug] = useState('');
  const [scopeName, setScopeName] = useState('');
  const [scopeObjective, setScopeObjective] = useState('');
  const [empTeam, setEmpTeam] = useState('');
  const [empRole, setEmpRole] = useState('');
  const [empSlug, setEmpSlug] = useState('');
  const [empName, setEmpName] = useState('');
  const [sprintName, setSprintName] = useState('');
  const [openspecChange, setOpenspecChange] = useState('');

  const call = async <T,>(channel: string, payload: Record<string, unknown>): Promise<T | null> => {
    setError('');
    const res = await ipc.invoke<Envelope<T>>(channel, { root, ...payload });
    if (res.isError || !res.data) {
      setError(res.statusMessage || t['common.error']);
      return null;
    }
    return res.data.data;
  };

  useEffect(() => {
    let active = true;
    setScopesState((old) => ({ ...old, state: StateType.LOADING }));
    void ipc.invoke<Envelope<{ scopes: ScopeSummary[] }>>('vyasa:workforce-scope-list', { root }).then((res) => {
      if (!active) return;
      setScopesState((old) => ({
        ...old, state: StateType.COMPLETED, isError: res.isError, isSuccess: res.isSuccess,
        status: res.status, statusMessage: res.statusMessage, data: res.data ?? null,
      }));
      const list = res.data?.data?.scopes || [];
      if (list.length && (!selectedScope || !list.some((s) => s.id === selectedScope))) {
        setSelectedScope(list[0].id);
      }
    });
    return () => { active = false; };
  }, [root, refresh]);

  useEffect(() => {
    if (!selectedScope) return;
    void (async () => {
      const [p, wfs, emps, projs, tks, sps, rns, ts, cs] = await Promise.all([
        call<Record<string, unknown>>('vyasa:workforce-portfolio-get', { scope_id: selectedScope }),
        call<{ workflows: WorkflowSummary[] }>('vyasa:workforce-workflow-list', { scope_id: selectedScope }),
        call<{ employees: EmployeeSummary[] }>('vyasa:workforce-employee-list', { scope_id: selectedScope }),
        call<{ projects: ProjectSummary[] }>('vyasa:workforce-project-list', { scope_id: selectedScope }),
        call<{ tasks: TaskSummary[] }>('vyasa:workforce-task-list', {}),
        call<{ sprints: SprintSummary[] }>('vyasa:workforce-sprint-list', { scope_id: selectedScope }),
        call<{ runs: RunSummary[] }>('vyasa:workforce-run-list', {}),
        call<{ groups: Record<string, unknown>[]; total_hours: number }>('vyasa:workforce-report-timesheet', { group_by: 'person' }),
        call<Record<string, unknown>>('vyasa:workforce-chakra-status', { scope_id: selectedScope }),
      ]);
      if (p) setPortfolio(p);
      if (wfs) setWorkflows(wfs.workflows);
      if (emps) setEmployees(emps.employees);
      if (projs) setProjects(projs.projects);
      if (tks) setTasks(tks.tasks);
      if (sps) setSprints(sps.sprints);
      if (rns) setRuns(rns.runs);
      if (ts) setTimesheet(ts);
      if (cs) setChakraStatus(cs);
    })();
  }, [root, selectedScope, refresh]);

  const scopes = scopesState.data?.data?.scopes || [];
  const reload = (msg?: string) => { if (msg) setNotice(msg); setRefresh((n) => n + 1); };

  const createScope = async () => {
    const res = await call<{ id: string }>('vyasa:workforce-scope-save', {
      scope: { slug: scopeSlug, name: scopeName, objective: scopeObjective, technologies: [] },
    });
    if (res) {
      setSelectedScope(res.id);
      setScopeSlug(''); setScopeName(''); setScopeObjective('');
      reload(`${t['workforce.scopeCreated']}: ${res.id}`);
    }
  };

  const approveWorkflow = async (wf: WorkflowSummary) => {
    const res = await call<{ id: string }>('vyasa:workforce-workflow-approve', { id: wf.id, hash: wf.hash });
    if (res) reload(`${t['workforce.approved']}: ${wf.id}`);
  };

  const hireEmployee = async () => {
    const res = await call<{ id: string }>('vyasa:workforce-employee-save', {
      employee: {
        scope_id: selectedScope, team_id: empTeam, role_id: empRole,
        slug: empSlug, name: empName, goal: 'Deliver scope work', backstory: 'Local AI employee', skills: [],
      },
    });
    if (res) {
      setEmpSlug(''); setEmpName('');
      reload(`${t['workforce.hired']}: ${res.id}`);
    }
  };

  const retireEmployee = async (id: string) => {
    const res = await call<{ id: string }>('vyasa:workforce-employee-retire', { id });
    if (res) reload(`${t['workforce.retired']}: ${id}`);
  };

  const startWorkflowProject = async (wf: WorkflowSummary) => {
    const plan = await call<{ plan_id: string; blocked: boolean }>('vyasa:workforce-project-plan', {
      plan: { scope_id: selectedScope, workflow_id: wf.id, name: `${wf.name} (${new Date().toISOString().slice(0, 10)})` },
    });
    if (!plan) return;
    if (plan.blocked) {
      setError(t['workforce.planBlocked']);
      return;
    }
    const started = await ipc.invoke<Envelope<{ project_id: string }>>('vyasa:workforce-project-start', { plan_id: plan.plan_id });
    if (started.isError || !started.data) {
      setError(started.statusMessage || t['common.error']);
      return;
    }
    reload(`${t['workforce.projectStarted']}: ${started.data.data.project_id}`);
  };

  const createSprint = async () => {
    const res = await call<{ sprint_id: string }>('vyasa:workforce-sprint-create', {
      sprint: { scope_id: selectedScope, name: sprintName },
    });
    if (res) { setSprintName(''); reload(`${t['workforce.sprintCreated']}: ${res.sprint_id}`); }
  };

  const assembleBrief = async (taskId: string) => {
    const res = await call<{ text: string }>('vyasa:workforce-task-brief', {
      id: taskId, ...(openspecChange ? { openspec_change: openspecChange } : {}),
    });
    if (res) setBriefText(res.text);
  };

  const startTaskRun = async (taskId: string) => {
    const res = await call<{ run_id: string }>('vyasa:workforce-run-start', {
      id: taskId, harness: 'claude', ...(openspecChange ? { openspec_change: openspecChange } : {}),
    });
    if (res) reload(`${t['workforce.runStarted']}: ${res.run_id}`);
  };

  const exportBundle = async () => {
    const res = await call<Record<string, unknown>>('vyasa:workforce-bundle-export', { scope_id: selectedScope });
    if (res) setBundleJson(JSON.stringify(res, null, 2));
  };

  const importBundle = async () => {
    try {
      const parsed = JSON.parse(bundleJson);
      const res = await call<{ scope_id: string; quarantine: unknown[] }>('vyasa:workforce-bundle-import', { bundle: parsed });
      if (res) reload(`${t['workforce.imported']}: ${res.scope_id} (quarantine: ${res.quarantine.length})`);
    } catch {
      setError(t['workforce.invalidJson']);
    }
  };

  return (
    <Box>
      <Typography variant="h4" component="h1" gutterBottom>{t['nav.workforce.title']}</Typography>
      <Typography color="text.secondary" sx={{ mb: 2 }}>{t['nav.workforce.about']}</Typography>
      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}
      {notice && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setNotice('')}>{notice}</Alert>}

      {scopesState.state === StateType.LOADING && <CircularProgress size={22} sx={{ mb: 2 }} />}

      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems="center" sx={{ mb: 2 }}>
        <TextField select size="small" label={t['workforce.scope']} value={selectedScope}
          onChange={(e) => setSelectedScope(e.target.value)} sx={{ minWidth: 260 }}>
          {scopes.map((s) => <MenuItem key={s.id} value={s.id}>{s.name} ({s.id})</MenuItem>)}
        </TextField>
        <Button variant="outlined" size="small" onClick={() => reload()}>{t['common.refresh']}</Button>
      </Stack>

      <Tabs value={subTab} onChange={(_, v) => setSubTab(v)} sx={{ mb: 2 }}>
        <Tab label={t['workforce.tab.divisions']} />
        <Tab label={t['workforce.tab.employees']} />
        <Tab label={t['workforce.tab.work']} />
        <Tab label={t['workforce.tab.chakra']} />
      </Tabs>

      {subTab === 0 && (
        <Stack spacing={2}>
          <Paper variant="outlined" sx={{ p: 2 }}>
            <Typography variant="subtitle1" fontWeight={600} gutterBottom>{t['workforce.newScope']}</Typography>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
              <TextField size="small" label="Slug" value={scopeSlug} onChange={(e) => setScopeSlug(e.target.value)} />
              <TextField size="small" label="Name" value={scopeName} onChange={(e) => setScopeName(e.target.value)} />
              <TextField size="small" label="Objective" value={scopeObjective} onChange={(e) => setScopeObjective(e.target.value)} sx={{ flex: 1 }} />
              <Button variant="contained" onClick={createScope} disabled={!scopeSlug || !scopeName || !scopeObjective}>{t['common.create']}</Button>
            </Stack>
          </Paper>

          {portfolio && (
            <Paper variant="outlined" sx={{ p: 2 }}>
              <Typography variant="subtitle1" fontWeight={600} gutterBottom>{t['workforce.portfolio']}</Typography>
              <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                <Chip label={`Freshness: ${String(portfolio.index_freshness || 'unknown')}`} size="small" />
                <Chip label={`Projects: ${String(portfolio.projects_started ?? 0)}`} size="small" />
                <Chip label={`Missing evidence: ${String(portfolio.missing_evidence_count ?? 0)}`} size="small" />
              </Stack>
            </Paper>
          )}

          <Paper variant="outlined" sx={{ p: 2 }}>
            <Typography variant="subtitle1" fontWeight={600} gutterBottom>{t['workforce.workflows']}</Typography>
            {workflows.length === 0
              ? <Typography color="text.secondary">{t['workforce.emptyWorkflows']}</Typography>
              : <DataTable
                  keyField="id"
                  data={workflows as unknown as Record<string, unknown>[]}
                  columns={[
                    { id: 'name', label: 'Workflow', render: (r) => String(r.name) },
                    { id: 'kind', label: 'Kind', render: (r) => String(r.kind) },
                    { id: 'step_count', label: 'Steps', render: (r) => String(r.step_count) },
                    { id: 'status', label: 'Status', render: (r) => <Chip size="small" label={String(r.status)} color={r.status === 'approved' ? 'success' : 'default'} /> },
                    { id: 'actions', label: '', render: (r) => {
                      const wf = r as unknown as WorkflowSummary;
                      return (
                        <Stack direction="row" spacing={1}>
                          {wf.status !== 'approved' && <Button size="small" onClick={() => approveWorkflow(wf)}>{t['workforce.approve']}</Button>}
                          {wf.status === 'approved' && <Button size="small" variant="outlined" onClick={() => startWorkflowProject(wf)}>{t['workforce.startProject']}</Button>}
                        </Stack>
                      );
                    } }
                  ]}
                />}
          </Paper>
        </Stack>
      )}

      {subTab === 1 && (
        <Stack spacing={2}>
          <Paper variant="outlined" sx={{ p: 2 }}>
            <Typography variant="subtitle1" fontWeight={600} gutterBottom>{t['workforce.hireEmployee']}</Typography>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
              <TextField size="small" label="Team ID" value={empTeam} onChange={(e) => setEmpTeam(e.target.value)} />
              <TextField size="small" label="Role ID" value={empRole} onChange={(e) => setEmpRole(e.target.value)} />
              <TextField size="small" label="Slug" value={empSlug} onChange={(e) => setEmpSlug(e.target.value)} />
              <TextField size="small" label="Name" value={empName} onChange={(e) => setEmpName(e.target.value)} />
              <Button variant="contained" onClick={hireEmployee} disabled={!selectedScope || !empTeam || !empRole || !empSlug || !empName}>{t['common.create']}</Button>
            </Stack>
          </Paper>
          <Paper variant="outlined" sx={{ p: 2 }}>
            <Typography variant="subtitle1" fontWeight={600} gutterBottom>{t['workforce.tab.employees']}</Typography>
            {employees.length === 0
              ? <Typography color="text.secondary">{t['workforce.emptyEmployees']}</Typography>
              : <DataTable
                  keyField="id"
                  data={employees as unknown as Record<string, unknown>[]}
                  columns={[
                    { id: 'name', label: 'Name', render: (r) => String(r.name) },
                    { id: 'role_id', label: 'Role', render: (r) => String(r.role_id) },
                    { id: 'team_id', label: 'Division', render: (r) => String(r.team_id) },
                    { id: 'status', label: 'Status', render: (r) => <Chip size="small" label={String(r.status)} /> },
                    { id: 'actions', label: '', render: (r) => r.status === 'active'
                      ? <Button size="small" color="warning" onClick={() => retireEmployee(String(r.id))}>{t['workforce.retire']}</Button>
                      : null }
                  ]}
                />}
          </Paper>
        </Stack>
      )}

      {subTab === 2 && (
        <Stack spacing={2}>
          <Paper variant="outlined" sx={{ p: 2 }}>
            <Typography variant="subtitle1" fontWeight={600} gutterBottom>{t['workforce.sprints']}</Typography>
            <Stack direction="row" spacing={1.5} sx={{ mb: 1.5 }}>
              <TextField size="small" label="Sprint Name" value={sprintName} onChange={(e) => setSprintName(e.target.value)} />
              <Button variant="contained" onClick={createSprint} disabled={!selectedScope || !sprintName}>{t['common.create']}</Button>
              <TextField size="small" label="OpenSpec Change (optional)" value={openspecChange} onChange={(e) => setOpenspecChange(e.target.value)} />
            </Stack>
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
              {sprints.map((s) => <Chip key={s.sprint_id} label={`${s.name} (${s.status})`} size="small" />)}
            </Stack>
          </Paper>

          <Paper variant="outlined" sx={{ p: 2 }}>
            <Typography variant="subtitle1" fontWeight={600} gutterBottom>{t['workforce.tasks']} ({projects.length} projects)</Typography>
            {tasks.length === 0
              ? <Typography color="text.secondary">{t['workforce.emptyTasks']}</Typography>
              : <DataTable
                  keyField="task_id"
                  data={tasks as unknown as Record<string, unknown>[]}
                  columns={[
                    { id: 'step_key', label: 'Step', render: (r) => String(r.step_key) },
                    { id: 'assignee_id', label: 'Assignee', render: (r) => String(r.assignee_id) },
                    { id: 'status', label: 'Status', render: (r) => <Chip size="small" label={String(r.status)} /> },
                    { id: 'actions', label: '', render: (r) => (
                      <Stack direction="row" spacing={1}>
                        <Button size="small" onClick={() => assembleBrief(String(r.task_id))}>{t['workforce.brief']}</Button>
                        <Button size="small" variant="outlined" onClick={() => startTaskRun(String(r.task_id))}>{t['workforce.startRun']}</Button>
                      </Stack>
                    ) }
                  ]}
                />}
          </Paper>

          {briefText && (
            <Paper variant="outlined" sx={{ p: 2 }}>
              <Typography variant="subtitle1" fontWeight={600} gutterBottom>{t['workforce.brief']}</Typography>
              <Box component="pre" sx={{ whiteSpace: 'pre-wrap', fontSize: 12, maxHeight: 260, overflow: 'auto', m: 0 }}>{briefText}</Box>
            </Paper>
          )}

          {timesheet && (
            <Paper variant="outlined" sx={{ p: 2 }}>
              <Typography variant="subtitle1" fontWeight={600} gutterBottom>
                {t['workforce.timesheet']} — {timesheet.total_hours}h ({runs.length} runs)
              </Typography>
              <Divider sx={{ mb: 1 }} />
              {timesheet.groups.map((g, idx) => (
                <Typography key={idx} variant="body2">
                  {String(g.label)}: {String(g.hours)}h · {String(g.tokens)} tokens ({String(g.runs)} runs)
                </Typography>
              ))}
            </Paper>
          )}
        </Stack>
      )}

      {subTab === 3 && (
        <Stack spacing={2}>
          <Paper variant="outlined" sx={{ p: 2 }}>
            <Typography variant="subtitle1" fontWeight={600} gutterBottom>{t['workforce.chakraSync']}</Typography>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems="center">
              <TextField size="small" label="Chakra App ID" value={chakraAppId} onChange={(e) => setChakraAppId(e.target.value)} />
              <Button variant="outlined" onClick={async () => {
                const res = await call<Record<string, unknown>>('vyasa:workforce-chakra-push', { scope_id: selectedScope, app_id: chakraAppId });
                if (res) reload('Pushed to Chakra');
              }} disabled={!selectedScope}>{t['workforce.push']}</Button>
              <Button variant="outlined" onClick={async () => {
                const res = await call<Record<string, unknown>>('vyasa:workforce-chakra-pull', { scope_id: selectedScope, app_id: chakraAppId });
                if (res) reload('Pulled from Chakra');
              }} disabled={!selectedScope}>{t['workforce.pull']}</Button>
              {chakraStatus && <Chip size="small" label={`Configured: ${String(chakraStatus.configured)} · Pending runs: ${String(chakraStatus.pending_runs)}`} />}
            </Stack>
          </Paper>
          <Paper variant="outlined" sx={{ p: 2 }}>
            <Typography variant="subtitle1" fontWeight={600} gutterBottom>{t['workforce.bundle']}</Typography>
            <Stack direction="row" spacing={1.5} sx={{ mb: 1.5 }}>
              <Button variant="contained" onClick={exportBundle} disabled={!selectedScope}>{t['workforce.export']}</Button>
              <Button variant="outlined" onClick={importBundle} disabled={!bundleJson.trim()}>{t['workforce.import']}</Button>
            </Stack>
            <TextField multiline minRows={6} maxRows={14} fullWidth size="small" value={bundleJson}
              onChange={(e) => setBundleJson(e.target.value)} placeholder="chakra-bundle/1 JSON" />
          </Paper>
        </Stack>
      )}
    </Box>
  );
}
