import React, { useEffect, useRef, useState } from 'react';
import { IpcService, useDataState, StateType } from '@nikhilvijayakumar/astra';
import { Apps } from './apps';
import { AgentBar, TerminalPanel, on, type Checkout } from './terminal';
import { AnalysisShell } from './analysis/AnalysisShell';
import { ProjectFilterFields } from './analysis/filter-fields';
import { ActivityWindow } from './analysis/ActivityWindow';
import { RulesPanel } from './rules/RulesPanel';
import { RuleDetail } from './rules/RuleDetail';
import { SkillDetail } from './rules/SkillDetail';
import { SkillsPanel } from './rules/SkillsPanel';
import { WorkspaceBrief } from './rules/WorkspaceBrief';
import { NewRepository } from './studio/NewRepository';
import { Overall } from './studio/Overall';
import { RepoWork } from './studio/RepoWork';
import { Products } from './products';
import { Principles } from './principles';
import { Workflows } from './workflows';
import { Chat } from './chat';
import { Proposals } from './proposals';
import { useRuleQueue } from './rules/queue';
import { DataTable, ThemeToggle, useLanguage, useTheme } from '@nikhilvijayakumar/prati';
import {
  Alert, AppBar, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent,
  DialogContentText, DialogTitle, Divider, List, ListItemButton, ListItemText, Paper,
  Stack, Tab, Tabs, TextField, Toolbar, Typography, MenuItem, Card, CardActionArea, CardContent, IconButton, Tooltip
} from '@mui/material';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';

declare const __APP_VERSION__: string;
interface Envelope<T> { schema_version: string; data: T; meta?: { freshness?: string } }
interface ProjectSummary { project_id: string; display_name: string; state: string; activity?: string; languages: string[] }
interface SearchResult { projects: ProjectSummary[]; page: { next_cursor?: string | null; has_more?: boolean } }
interface ProjectDetail { project_id: string; display_name: string; state: string; activity?: string; activity_mark?: string | null; checkouts: unknown[]; profile?: unknown; identity?: unknown; review_candidates?: unknown[] }
interface ScanResult { status: string; output: string; warning: string }
interface ProjectScanResult { project_id: string; run_id: string; status: 'completed' | 'partial' | 'failed'; checkouts: { checkout_id: number; status: string; reason: string | null }[] }
interface Workspace { root: string; status: string; name?: string | null; activity_days?: number; focus?: string; look_for?: string; agents?: string[] }
interface Technology { key: string; name: string; category: string; ecosystem: string; stack?: boolean }
const ipc = new IpcService();
interface ElectronBridge { electronAPI: { on: (event: string, listener: (data: unknown) => void) => () => void } }

// A response for a previous selection must never overwrite the current project's state.
function useSelectedRequest<T>(selected: string | null, channel: string) {
  const [state, , setState] = useDataState<Envelope<T>>();
  useEffect(() => {
    if (!selected) return;
    let current = true;
    setState((old) => ({ ...old, state: StateType.LOADING }));
    void ipc.invoke<Envelope<T>>(channel, selected).then((response) => {
      if (!current) return;
      setState((old) => ({
        ...old, state: StateType.COMPLETED, isError: response.isError, isSuccess: response.isSuccess,
        status: response.status, statusMessage: response.statusMessage, data: response.data ?? null
      }));
    });
    return () => { current = false; };
  }, [selected, channel]);
  return state;
}

function DataBlock({ title, data }: { title: string; data: unknown }): React.JSX.Element {
  const { literal: t } = useLanguage();
  const renderValue = (value: unknown, depth = 0): React.ReactNode => {
    if (value === null || value === undefined) return <Typography variant="body2" color="text.secondary">{t['common.unknown']}</Typography>;
    if (Array.isArray(value)) {
      if (!value.length) return <Typography variant="body2" color="text.secondary">{t['common.unavailable']}</Typography>;
      return <Stack spacing={1}>{value.map((v, i) => <Box key={i} sx={{ pl: depth ? 1 : 0, borderLeft: depth ? 1 : 0, borderColor: 'divider' }}>{renderValue(v, depth + 1)}</Box>)}</Stack>;
    }
    if (typeof value === 'object') return <Box component="dl" sx={{ m: 0 }}>{Object.entries(value as Record<string, unknown>).map(([key, v]) =>
      <Box key={key} sx={{ py: 0.5, display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'minmax(120px, 180px) minmax(0, 1fr)' }, gap: 1 }}>
        <Typography component="dt" variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>{key.replaceAll('_', ' ')}</Typography>
        <Box component="dd" sx={{ m: 0, minWidth: 0, overflowWrap: 'anywhere' }}>{renderValue(v, depth + 1)}</Box>
      </Box>)}</Box>;
    return <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>{String(value)}</Typography>;
  };
  return <Box><Typography variant="subtitle1" fontWeight={600} sx={{ mb: 1 }}>{title}</Typography>{renderValue(data)}</Box>;
}

export function Desktop(): React.JSX.Element {
  const { literal: t } = useLanguage();
  const themeContext = useTheme();
  const [page, setPage] = useState<'products' | 'principles' | 'flows' | 'chat' | 'proposals' | 'workspaces' | 'work' | 'apps' | 'analysis' | 'settings'>('products');
  const [query, setQuery] = useState('');
  const [technology, setTechnology] = useState('');
  const [workspace, setWorkspace] = useState('');
  const [activity, setActivity] = useState('');
  const [sort, setSort] = useState('');
  const [capabilities, setCapabilities] = useState<Record<string, number>>({});
  const [actionError, setActionError] = useState('');
  const [scanWorkspace, setScanWorkspace] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [detailTab, setDetailTab] = useState(0);
  const [items, setItems] = useState<ProjectSummary[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const searchRequest = useRef(0);
  const [scanOpen, setScanOpen] = useState(false);
  const [analysisRefresh, setAnalysisRefresh] = useState(0);
  const [skillScreen, setSkillScreen] = useState<{ id: string | null } | null>(null);   // the detail screen of one skill (null id: a new skill)
  const [ruleScreen, setRuleScreen] = useState<{ id: string | null } | null>(null);   // the detail screen of one rule (null id: a new rule)
  const ruleQueue = useRuleQueue(() => setAnalysisRefresh((n) => n + 1));   // bumped after a scan so the open Analysis area reloads its facts
  const [scanProgress, setScanProgress] = useState<{ roots_done: number; roots_total: number } | null>(null);
  const [projectScanOpen, setProjectScanOpen] = useState(false);
  const [projectScanSupported, setProjectScanSupported] = useState(false);
  const [projectScanResult, setProjectScanResult] = useState<ProjectScanResult | null>(null);
  const [removeRoot, setRemoveRoot] = useState('');  // the workspace awaiting removal confirmation; empty when the dialog is closed
  const [removeError, setRemoveError] = useState('');
  const [nameOpen, setNameOpen] = useState(false);
  const [nameInput, setNameInput] = useState('');
  const [nameRoot, setNameRoot] = useState('');  // the workspace being renamed
  const [nameError, setNameError] = useState('');
  const [nameSaving, setNameSaving] = useState(false);
  const [scanResult, setScanResult] = useState<ScanResult | null>(null);
  const [searchState, executeSearch] = useDataState<Envelope<SearchResult>>();
  const detailState = useSelectedRequest<ProjectDetail>(selected, 'vyasa:project');
  const reportState = useSelectedRequest<Record<string, unknown>>(selected, 'vyasa:report');
  const dependencyState = useSelectedRequest<Record<string, unknown>>(selected, 'vyasa:dependencies');
  const checkoutsState = useSelectedRequest<{ checkouts: Checkout[] }>(selected, 'vyasa:checkouts');
  const [wsDetail, setWsDetail] = useState(false);
  const [origin, setOrigin] = useState('');
  const [code, setCode] = useState('');   // '' | 'yes' | 'no': does the repository have source code
  const [docs, setDocs] = useState('');   // '' | 'yes' | 'no': does it have documentation
  const [addOpen, setAddOpen] = useState(false);
  const [newRepository, setNewRepository] = useState(false);
  const [addName, setAddName] = useState('');
  const [addPath, setAddPath] = useState('');
  const [addError, setAddError] = useState('');
  const [addSaving, setAddSaving] = useState(false);
  const contextState = useSelectedRequest<Record<string, unknown>>(selected, 'vyasa:context');
  const [statusState, executeStatus] = useDataState<Envelope<Record<string, unknown>>>();
  const [backendInfo, setBackendInfo] = useState<{ path: string; source: string; exists: boolean } | null>(null);
  const [versionState, executeVersion] = useDataState<Envelope<{ version: string }>>();
  const [scanState, executeScan, setScanState] = useDataState<ScanResult>();
  const [projectScanState, executeProjectScan, setProjectScanState] = useDataState<ProjectScanResult>();
  const [workspaceState, executeWorkspaces] = useDataState<Envelope<{ workspaces: Workspace[] }>>();
  const [technologyState, executeTechnologies] = useDataState<Envelope<{ registry_version: number; technologies: Technology[] }>>();

  const loadStatus = (): void => {
    void ipc.invoke<Envelope<{ capabilities: Record<string, number> }>>('vyasa:capabilities').then((result) => setCapabilities(result.data?.data?.capabilities || {}));
    setProjectScanSupported(false);
    void ipc.invoke<boolean>('vyasa:project-scan-capability').then((result) => setProjectScanSupported(result.isSuccess && result.data === true));
    void executeStatus(() => ipc.invoke<Envelope<Record<string, unknown>>>('vyasa:status'));
    void ipc.invoke<{ path: string; source: string; exists: boolean }>('vyasa:backend-info').then((r) => { if (r.isSuccess && r.data) setBackendInfo(r.data); });
    void executeVersion(() => ipc.invoke<Envelope<{ version: string }>>('vyasa:version'));
    void executeWorkspaces(() => ipc.invoke<Envelope<{ workspaces: Workspace[] }>>('vyasa:workspaces'));
    void executeTechnologies(() => ipc.invoke<Envelope<{ registry_version: number; technologies: Technology[] }>>('vyasa:technologies'));
  };
  const search = (cursor?: string): void => {
    const request = ++searchRequest.current;
    void executeSearch(async () => {
      const result = await ipc.invoke<Envelope<SearchResult>>('vyasa:search', {
        query: query.trim() || undefined, technology: technology.trim() || undefined,
        workspace: workspace || undefined, activity: activity || undefined, sort: sort || undefined, provider: origin || undefined, has_code: code ? code === 'yes' : undefined, has_documentation: docs ? docs === 'yes' : undefined, cursor
      });
      if (request === searchRequest.current && result.isSuccess && result.data) {
        const data = result.data.data;
        setItems((old) => {
          const all = [...(cursor ? old : []), ...data.projects];
          return Array.from(new Map(all.map((p) => [p.project_id, p])).values());
        });
        setNextCursor(data.page?.next_cursor || null);
      }
      return result;
    });
  };

  useEffect(() => { loadStatus(); }, []);
  useEffect(() => (window as unknown as ElectronBridge).electronAPI.on('vyasa:scan-progress', (data) => setScanProgress(data as { roots_done: number; roots_total: number })), []);
  const cancelScan = (): void => { void ipc.invoke('vyasa:scan-cancel'); };
  useEffect(() => { setItems([]); setNextCursor(null); search(); }, [page, workspace, technology, activity, sort, origin, code, docs]); // Text search is submitted explicitly.
  useEffect(() => { setSelected(null); }, [workspace, technology, activity, sort, origin, code, docs]); // A page change keeps the open project; a filter change drops it.
  useEffect(() => {
    setProjectScanOpen(false);
  }, [selected]);
  useEffect(() => {
    if (scanState.isSuccess && scanState.data) { setScanResult(scanState.data); loadStatus(); setItems([]); search(); setAnalysisRefresh((n) => n + 1); }
  }, [scanState]);
  useEffect(() => {
    if (projectScanState.isSuccess && projectScanState.data) { setProjectScanResult(projectScanState.data); loadStatus(); setItems([]); search(); setAnalysisRefresh((n) => n + 1); }
  }, [projectScanState]);

  const submitSearch = (): void => { setItems([]); setSelected(null); setNextCursor(null); search(); };
  const chooseBackend = async (): Promise<void> => {
    const result = await ipc.invoke<{ canceled: boolean }>('vyasa:select');
    if (result.isSuccess && !result.data?.canceled) { setWorkspace(''); setScanWorkspace(''); setTechnology(''); setActivity(''); setSort(''); loadStatus(); setItems([]); if (!workspace && !technology && !activity && !sort) search(); }
  };
  const resetBackend = async (): Promise<void> => {
    const result = await ipc.invoke<{ canceled: boolean }>('vyasa:select-reset');
    if (result.isSuccess) { setWorkspace(''); setScanWorkspace(''); setTechnology(''); setActivity(''); setSort(''); loadStatus(); setItems([]); search(); }
  };
  const saveWorkspaceName = async (): Promise<void> => {
    setNameSaving(true); setNameError('');
    const result = await ipc.invoke<Envelope<{ root: string; name: string }>>('vyasa:workspace-name', { root: nameRoot, name: nameInput });
    setNameSaving(false);
    if (result.isSuccess) { setNameOpen(false); loadStatus(); }
    else setNameError(result.statusMessage || t['common.error']);
  };
  const removeWorkspace = async (): Promise<void> => {
    const result = await ipc.invoke<Envelope<{ root: string }>>('vyasa:workspace-remove', { root: removeRoot });
    if (result.isSuccess) {
      if (removeRoot === workspace) { setWsDetail(false); setWorkspace(''); setSelected(null); setItems([]); }
      setRemoveRoot(''); loadStatus(); setAnalysisRefresh((n) => n + 1);
    } else setRemoveError(result.statusMessage || t['common.error']);
  };
  const openName = (root: string, name?: string | null): void => { setNameRoot(root); setNameInput(name || ''); setNameError(''); setNameOpen(true); };
  const openAdd = (): void => { setAddName(''); setAddPath(''); setAddError(''); setAddOpen(true); };
  const browseFolder = async (): Promise<void> => {
    const result = await ipc.invoke<{ path: string | null }>('vyasa:pick-folder');
    if (result.isSuccess && result.data?.path) setAddPath(result.data.path);
  };
  const addWorkspace = async (): Promise<void> => {
    setAddSaving(true); setAddError('');
    const result = await ipc.invoke<{ root: string }>('vyasa:workspace-add', { root: addPath, name: addName.trim() || undefined });
    setAddSaving(false);
    if (result.isSuccess) { setAddOpen(false); loadStatus(); }
    else setAddError(result.statusMessage || t['common.error']);
  };
  const folderLabel = (item: Workspace): string => item.name || item.root.split(/[\\/]/).filter(Boolean).pop() || item.root;
  const markActivity = async (value: string): Promise<void> => {
    if (!selected) return;
    setActionError('');
    const result = await ipc.invoke<Envelope<unknown>>('vyasa:activity', { id: selected, activity: value });
    if (result.isError) setActionError(result.statusMessage || t['common.error']);
    else { setSelected(null); search(); }
  };
  const workspaceLabel = (item: Workspace): string => `${item.name ? item.name + ' — ' : ''}${item.root} (${item.status})`;
  const detail = detailState.data?.data?.project_id === selected ? detailState.data.data : undefined;
  const version = versionState.data?.data.version;
  const dependencies = dependencyState.data?.data?.project_id === selected ? dependencyState.data.data.dependencies : undefined;
  const dependencyRows = Array.isArray(dependencies) ? dependencies.map((row: Record<string, unknown>, index: number) => ({ ...row, rowKey: String(index) })) : [];

  const noIndex = (message?: string): boolean => /not available|run a scan|no configuration file/i.test(message || '');
  const workspaces = workspaceState.data?.data?.workspaces || [];
  const pageTitle: Record<string, string> = { products: 'nav.products', principles: 'nav.principles', flows: 'nav.flows', chat: 'nav.chat', proposals: 'nav.proposals', workspaces: 'nav.workspaces', work: 'nav.work', apps: 'nav.apps', analysis: 'nav.analysis', settings: 'nav.settings' };
  // Any new terminal session (an agent from a project, or an app from Apps) moves the window to Work, where it runs.
  useEffect(() => on('terminal:opened', () => setPage('work')), []);
  const agentScope = selected && detail ? { projectId: selected, label: detail.display_name, checkouts: checkoutsState.data?.data?.checkouts || [] } : null;
  const NavItem = ({ id, indent }: { id: typeof page; indent?: boolean }): React.JSX.Element =>
    <ListItemButton selected={page === id} onClick={() => setPage(id)} sx={{ borderRadius: 1, pl: indent ? 4 : 2 }}><ListItemText primary={t['nav.' + id]} /></ListItemButton>;

  const projectItems = <>
    {searchState.state === StateType.LOADING && <CircularProgress size={22} sx={{ mt: 2 }} aria-label={t['common.loading']} />}
    {searchState.isError && !noIndex(searchState.statusMessage) && <Alert severity="error" sx={{ mt: 2 }}>{searchState.statusMessage}</Alert>}
    {searchState.isError && noIndex(searchState.statusMessage) && <Typography sx={{ mt: 2 }} color="text.secondary">{t['projects.noData']}</Typography>}
    {!searchState.isError && searchState.isSuccess && !items.length && <Typography sx={{ mt: 2 }} color="text.secondary">{t['projects.empty']}</Typography>}
    <List>{items.map((p) => <ListItemButton key={p.project_id} selected={p.project_id === selected} onClick={() => setSelected(p.project_id)}>
      <ListItemText primary={p.display_name} secondary={[p.activity ? t['activity.' + p.activity] : p.state, ...(p.languages || [])].join(' · ')} />
    </ListItemButton>)}</List>
    {nextCursor && <Button onClick={() => search(nextCursor)}>{t['projects.more']}</Button>}
  </>;
  const filtersFor = (withWorkspace: boolean): React.JSX.Element => <Stack component="form" spacing={1.5} onSubmit={(e: React.FormEvent) => { e.preventDefault(); submitSearch(); }}>
    <ProjectFilterFields withWorkspace={withWorkspace} values={{ workspace, query, technology, activity, origin, code, docs }} workspaces={workspaces} technologies={technologyState.data?.data.technologies || []}
      technologiesDisabled={technologyState.isError || technologyState.state === StateType.LOADING} activityEnabled={Boolean(capabilities.project_activity)}
      onChange={(p) => { if (p.workspace !== undefined) setWorkspace(p.workspace); if (p.query !== undefined) setQuery(p.query); if (p.technology !== undefined) setTechnology(p.technology); if (p.activity !== undefined) setActivity(p.activity); if (p.origin !== undefined) setOrigin(p.origin); if (p.code !== undefined) setCode(p.code); if (p.docs !== undefined) setDocs(p.docs); }} />
    <Button type="submit" variant="outlined">{t['projects.apply']}</Button>
  </Stack>;
  const detailPanel = (
      <Paper component="section" aria-label={t['project.details']} variant="outlined" sx={{ p: 3, minWidth: 0 }}>
        {!selected && <Typography color="text.secondary">{t['project.choose']}</Typography>}
        {selected && detailState.state === StateType.LOADING && <CircularProgress size={24} aria-label={t['common.loading']} />}
        {selected && detailState.isError && <Alert severity="error">{detailState.statusMessage}</Alert>}
        {selected && detail && <Stack spacing={2}>
          <Typography variant="h5">{detail.display_name}</Typography>
          {agentScope && <AgentBar scope={agentScope} />}
          <RepoWork key={selected} id={selected} name={detail.display_name} />
          {capabilities.project_activity && <Button onClick={() => { void markActivity(detail.activity === 'active' ? 'inactive' : 'active'); }}>{detail.activity === 'active' ? t['activity.markInactive'] : t['activity.markActive']}</Button>}
          {capabilities.project_activity && detail.activity_mark && <Button onClick={() => { void markActivity('auto'); }}>{t['dash.clearOverride']}</Button>}
          <Button variant="outlined" disabled={!projectScanSupported} onClick={() => setProjectScanOpen(true)}>{t['project.scan']}</Button>
          {!projectScanSupported && <Typography variant="body2" color="text.secondary">{t['scan.unsupported']}</Typography>}
          {projectScanResult?.project_id === selected && <Alert severity={projectScanResult.status === 'completed' ? 'success' : projectScanResult.status === 'partial' ? 'warning' : 'error'}>
            {projectScanResult.status === 'completed' ? t['index.completed'] : projectScanResult.status === 'partial' ? t['index.partial'] : t['index.failed']}
            <DataBlock title={t['project.scanOutcomes']} data={projectScanResult.checkouts} />
          </Alert>}
          <Stack direction="row" spacing={1}><Chip label={detail.state} size="small" /><Chip label={detailState.data?.meta?.freshness || t['common.unknown']} size="small" /></Stack>
          <Typography variant="body2" color="text.secondary">{t['analysis.external']}</Typography><Divider />
          <Tabs value={detailTab} onChange={(_event, value: number) => setDetailTab(value)} variant="scrollable" allowScrollButtonsMobile aria-label={t['project.evidence']}>
            {['overview', 'profile', 'report', 'dependencies', 'context'].map((key, index) => <Tab key={key} id={`project-tab-${index}`} aria-controls={`project-tabpanel-${index}`} label={t['project.' + key]} />)}
          </Tabs>
          <Box role="tabpanel" id={`project-tabpanel-${detailTab}`} aria-labelledby={`project-tab-${detailTab}`}>
            {detailTab === 0 && <DataBlock title={t['project.observations']} data={detail.checkouts} />}
            {detailTab === 1 && <DataBlock title={t['project.evidence']} data={{ profile: detail.profile, identity: detail.identity, review_candidates: detail.review_candidates }} />}
            {detailTab === 2 && reportState.isSuccess && reportState.data?.data?.project_id === selected && <DataBlock title={t['project.report']} data={reportState.data.data} />}
            {detailTab === 2 && reportState.isError && <Alert severity="warning">{reportState.statusMessage}</Alert>}
            {detailTab === 3 && dependencyState.isSuccess && dependencyState.data?.data?.project_id === selected && <>
              <DataBlock title={t['project.coverage']} data={dependencyState.data?.data?.coverage} />
              <Typography variant="subtitle1" fontWeight={600}>{t['project.dependencies']}</Typography>
              <DataTable columns={[{ id: 'name', label: t['project.name'] }, { id: 'scope', label: t['project.scope'] }, { id: 'constraint', label: t['project.constraint'] }, { id: 'source', label: t['project.source'] }, { id: 'resolution', label: t['project.resolution'] }]} data={dependencyRows} keyField="rowKey" aria-label={t['project.dependencies']} />
            </>}
            {detailTab === 3 && dependencyState.isError && <Alert severity="warning">{dependencyState.statusMessage}</Alert>}
            {detailTab === 4 && <>
              <Typography variant="body2" color="text.secondary">{t['project.contextDescription']}</Typography>
              {contextState.state === StateType.LOADING && <CircularProgress size={22} aria-label={t['common.loading']} />}
              {contextState.isError && <Alert severity="warning">{contextState.statusMessage}</Alert>}
              {contextState.isSuccess && contextState.data?.data?.project_id === selected && <DataBlock title={t['project.context']} data={contextState.data.data} />}
            </>}
          </Box>
        </Stack>}
      </Paper>
  );
  return <Box sx={{ height: '100vh', display: 'flex', bgcolor: 'background.default' }}>
    <Paper square elevation={0} component="nav" sx={{ width: 220, flexShrink: 0, borderRight: 1, borderColor: 'divider', p: 2, overflowY: 'auto' }}>
      <Typography variant="h6" sx={{ px: 1, py: 2, fontWeight: 700 }}>{t['app.title']}</Typography>
      <List>
        <NavItem id="products" />
        <NavItem id="principles" />
        <NavItem id="flows" />
        <NavItem id="chat" />
        <NavItem id="proposals" />
        <NavItem id="workspaces" />
        <NavItem id="work" />
        <NavItem id="apps" />
        <NavItem id="analysis" />
        <Divider sx={{ my: 1 }} />
        <NavItem id="settings" />
      </List>
    </Paper>
    <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
      <AppBar position="static" color="transparent" elevation={0} sx={{ borderBottom: 1, borderColor: 'divider' }}>
        <Toolbar><Typography variant="body2" color="text.secondary">{t['app.tagline']}</Typography>
          <Box sx={{ flex: 1 }} />{ruleQueue.state && <Stack direction="row" spacing={1} alignItems="center" sx={{ mr: 2 }} role="status">
            <Chip size="small" color="primary" label={`${t['rules.queue']}: ${ruleQueue.state.message}${ruleQueue.state.left ? ` · ${t['rules.queueLeft'].replace('{n}', String(ruleQueue.state.left))}` : ''}`} />
            {ruleQueue.state.label && <Button size="small" color="error" onClick={ruleQueue.cancel}>{t['rules.cancelQueue']}</Button>}
          </Stack>}<Chip size="small" label={statusState.data?.meta?.freshness || t['common.unknown']} /><ThemeToggle themeContext={themeContext} />
        </Toolbar>
      </AppBar>
      <Box component="main" sx={{ flex: 1, minHeight: 0, overflowY: 'auto', p: 3, display: page === 'work' ? 'none' : 'block' }}>
        <Box sx={{ maxWidth: 1500, mx: 'auto' }}>
          {page !== 'settings' && <Box sx={{ mb: 3 }}>
            <Typography variant="h4" component="h1" gutterBottom>{t[pageTitle[page] + '.title']}</Typography>
            <Typography color="text.secondary">{t[pageTitle[page] + '.about']}</Typography>
          </Box>}
          {page !== 'settings' && statusState.isError && (noIndex(statusState.statusMessage)
            ? <Alert severity="info" sx={{ mb: 2 }}>{t['index.none']}</Alert>
            : <Alert severity="error" sx={{ mb: 2 }}>{statusState.statusMessage} <Button onClick={() => setPage('settings')}>{t['nav.settings']}</Button></Alert>)}
          {actionError && <Alert severity="error" sx={{ mb: 2 }}>{actionError}</Alert>}
          {scanResult && <Alert severity={scanResult.status === 'partial' ? 'warning' : 'success'} sx={{ mb: 2 }}>{scanResult.status === 'partial' ? t['index.partial'] : t['index.completed']}: {scanResult.output}</Alert>}
          {page !== 'settings' && workspaceState.isError && !noIndex(workspaceState.statusMessage) && <Alert severity="error" sx={{ mb: 2 }}>{workspaceState.statusMessage} <Button onClick={loadStatus}>{t['common.retry']}</Button></Alert>}

          {page === 'products' && <Products />}
          {page === 'principles' && <Principles />}
          {page === 'flows' && <Workflows />}
          {page === 'chat' && <Chat />}
          {page === 'proposals' && <Proposals />}
          {page === 'workspaces' && wsDetail && workspace && ruleScreen && <RuleDetail root={workspace} ruleId={ruleScreen.id} onBack={() => setRuleScreen(null)} onChanged={() => setAnalysisRefresh((n) => n + 1)} />}
          {page === 'workspaces' && wsDetail && workspace && skillScreen && <SkillDetail root={workspace} skillId={skillScreen.id} onBack={() => setSkillScreen(null)} onChanged={() => setAnalysisRefresh((n) => n + 1)} />}
          {page === 'workspaces' && !ruleScreen && !skillScreen && (!wsDetail || !workspace ? <>
            <Stack direction="row" spacing={1} sx={{ mb: 2 }}>
              <Button variant="contained" disabled={!capabilities.workspace_add} onClick={openAdd}>{t['workspace.add']}</Button>
              <Button disabled={!workspaces.length} onClick={() => { setScanWorkspace(''); setScanOpen(true); }}>{t['workspace.scanAll']}</Button>
              <Button disabled={!workspaces.length} onClick={() => setNewRepository(true)}>{t['repo.new']}</Button>
            </Stack>
            <Overall />
            {newRepository && <NewRepository roots={workspaces.map((w) => w.root)} onClose={() => setNewRepository(false)} onMade={(root) => { setNewRepository(false); setScanWorkspace(root); setScanOpen(true); }} />}
            {!workspaces.length && <Paper variant="outlined" sx={{ p: 4, textAlign: 'center' }}><Typography color="text.secondary">{t['workspace.none']}</Typography></Paper>}
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 2 }}>
              {workspaces.map((item) => <Card key={item.root} elevation={2} sx={{ position: 'relative', transition: 'box-shadow .15s, transform .15s', '&:hover': { boxShadow: 8, transform: 'translateY(-2px)' } }}>
                <CardActionArea onClick={() => { setWorkspace(item.root); setWsDetail(true); }} sx={{ height: '100%' }}>
                  <CardContent sx={{ pb: 7 }}>
                    <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1}>
                      <Typography variant="h6" noWrap sx={{ textTransform: "none" }}>{folderLabel(item)}</Typography>
                      <Chip size="small" color={item.status === 'accessible' ? 'success' : 'warning'} label={item.status} />
                    </Stack>
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 1, overflowWrap: 'anywhere' }}>{item.root}</Typography>
                  </CardContent>
                </CardActionArea>
                <Stack direction="row" spacing={0.5} sx={{ position: 'absolute', right: 8, bottom: 8 }}>
                  <Tooltip title={t['workspace.nameAction']}><IconButton size="small" aria-label={`${t['workspace.nameAction']}: ${folderLabel(item)}`} onClick={() => openName(item.root, item.name)}><EditOutlinedIcon fontSize="small" /></IconButton></Tooltip>
                  {capabilities.workspace_remove && <Tooltip title={t['workspace.remove']}><IconButton size="small" color="error" aria-label={`${t['workspace.remove']}: ${folderLabel(item)}`}
                    onClick={() => { setRemoveError(''); setRemoveRoot(item.root); }}><DeleteOutlineIcon fontSize="small" /></IconButton></Tooltip>}
                </Stack>
              </Card>)}
            </Box>
          </> : <Stack spacing={2}>
            <Button sx={{ alignSelf: 'flex-start' }} onClick={() => { setRuleScreen(null); setSkillScreen(null); setWsDetail(false); setWorkspace(''); setQuery(''); setTechnology(''); setOrigin(''); setActivity(''); setCode(''); setDocs(''); }}>{t['workspace.back']}</Button>
            <Paper variant="outlined" sx={{ p: 3 }}>
              {(() => { const current = workspaces.find((w) => w.root === workspace); return <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={2} flexWrap="wrap" useFlexGap>
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="h5" sx={{ textTransform: "none" }}>{current ? folderLabel(current) : workspace}</Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>{workspace}</Typography>
                </Box>
                <Stack direction="row" spacing={1} alignItems="center">
                  {current && <Chip size="small" color={current.status === 'accessible' ? 'success' : 'warning'} label={current.status} />}
                  <Button onClick={() => openName(workspace, current?.name)}>{t['workspace.nameAction']}</Button>
                  <Button variant="contained" onClick={() => { setScanWorkspace(workspace); setScanOpen(true); }}>{t['workspace.scanThis']}</Button>
                </Stack>
              </Stack>; })()}
              {capabilities.workspace_settings && <ActivityWindow root={workspace} days={workspaces.find((w) => w.root === workspace)?.activity_days ?? 14} onSaved={() => { loadStatus(); setAnalysisRefresh((n) => n + 1); }} />}
            </Paper>
            {(capabilities.workspace_profile || capabilities.workspace_rules) && <Paper variant="outlined" sx={{ p: 2 }}>
              <Typography variant="h6">{t['ws.section']}</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>{t['ws.sectionHint']}</Typography>
              {capabilities.workspace_profile && (() => { const w = workspaces.find((x) => x.root === workspace); return <WorkspaceBrief embedded root={workspace} name={w ? folderLabel(w) : workspace} rulesEnabled={Boolean(capabilities.workspace_rules)}
                profile={{ focus: w?.focus ?? '', look_for: w?.look_for ?? '', agents: w?.agents ?? [] }} onSaved={loadStatus} />; })()}
              {capabilities.workspace_profile && capabilities.workspace_rules && <Divider sx={{ my: 3 }} />}
              {capabilities.workspace_rules && <RulesPanel embedded root={workspace} preferred={workspaces.find((x) => x.root === workspace)?.agents} queue={{ startQueue: ruleQueue.startQueue, watchAuthor: ruleQueue.watchAuthor, busy: ruleQueue.state !== null }} onChanged={() => setAnalysisRefresh((n) => n + 1)} onOpen={(id) => setRuleScreen({ id })} refreshKey={analysisRefresh} />}
              {capabilities.workspace_skills && <><Divider sx={{ my: 3 }} /><SkillsPanel root={workspace} onOpen={(id) => setSkillScreen({ id })} refreshKey={analysisRefresh} /></>}
            </Paper>}
            <Paper variant="outlined" sx={{ p: 2 }}>
              <Typography variant="h6">{t['workspace.projects']}</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>{t['workspace.projectsHint']}</Typography>
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'minmax(260px, 330px) minmax(0, 1fr)' }, gap: 2 }}>
                <Box>{filtersFor(false)}{projectItems}</Box>
                {detailPanel}
              </Box>
            </Paper>
          </Stack>)}
          {page === 'apps' && <Apps />}
          {page === 'analysis' && <AnalysisShell capabilities={capabilities} workspaces={workspaces} technologies={technologyState.data?.data.technologies || []} technologiesDisabled={technologyState.isError || technologyState.state === StateType.LOADING} refreshKey={analysisRefresh} onScan={() => { setScanWorkspace(''); setScanOpen(true); }} />}
          {page === 'settings' && <Paper variant="outlined" sx={{ p: 3 }}>
            <Typography variant="h5" gutterBottom>{t['settings.title']}</Typography>
            <Typography color="text.secondary">{t['settings.description']}</Typography>
            <Stack direction="row" spacing={2} sx={{ my: 2 }} alignItems="center">
              <TextField size="small" fullWidth label={t['settings.cliPath']} value={backendInfo?.path || ''} placeholder={t['settings.notFound']} InputProps={{ readOnly: true }} />
              <Button variant="outlined" onClick={chooseBackend} sx={{ whiteSpace: 'nowrap' }}>{t['settings.choose']}</Button>
              {backendInfo?.source === 'chosen' && <Button onClick={resetBackend} sx={{ whiteSpace: 'nowrap' }}>{t['settings.auto']}</Button>}
              <Button onClick={loadStatus}>{t['common.retry']}</Button>
            </Stack>
            {backendInfo && <Typography variant="body2" color="text.secondary" gutterBottom>{t[`settings.source.${backendInfo.source}`]}</Typography>}
            {versionState.isError && <Alert severity="error">{versionState.statusMessage}</Alert>}
            <Stack direction="row" spacing={1} alignItems="center">
              <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: version ? 'success.main' : versionState.isError ? 'error.main' : 'text.disabled' }} />
              <Typography>{t['settings.connected']} {version || t['settings.pending']}</Typography>
            </Stack>
            <Typography>{t['settings.uiVersion']}: {__APP_VERSION__}</Typography>
            {!projectScanSupported && <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>{t['scan.unsupported']}</Typography>}
          </Paper>}
        </Box>
      </Box>
      <Box component="section" aria-label={t['nav.work.title']} sx={{ flex: 1, minHeight: 0, p: 3, display: page === 'work' ? 'flex' : 'none', flexDirection: 'column' }}>
        <Box sx={{ mb: 2 }}>
          <Typography variant="h4" component="h1" gutterBottom>{t['nav.work.title']}</Typography>
          <Typography color="text.secondary">{t['nav.work.about']}</Typography>
        </Box>
        <TerminalPanel />
      </Box>
    </Box>
    <Dialog open={addOpen} onClose={() => { if (!addSaving) setAddOpen(false); }} fullWidth maxWidth="sm"><DialogTitle>{t['workspace.add']}</DialogTitle>
      <DialogContent>
        <DialogContentText>{t['workspace.addHelp']}</DialogContentText>
        <TextField autoFocus fullWidth sx={{ mt: 2 }} label={t['workspace.nameLabel']} value={addName} onChange={(e) => setAddName(e.target.value)} inputProps={{ maxLength: 100 }} helperText={t['workspace.nameOptional']} />
        <Stack direction="row" spacing={1} sx={{ mt: 2 }} alignItems="flex-start">
          <TextField fullWidth required label={t['workspace.pathLabel']} value={addPath} onChange={(e) => setAddPath(e.target.value)} placeholder="E:\\Python" />
          <Button variant="outlined" onClick={() => { void browseFolder(); }} sx={{ whiteSpace: 'nowrap', height: 56 }}>{t['workspace.browse']}</Button>
        </Stack>
        {addError && <Alert severity="error" sx={{ mt: 2 }}>{addError}</Alert>}
      </DialogContent>
      <DialogActions><Button disabled={addSaving} onClick={() => setAddOpen(false)}>{t['index.cancel']}</Button>
        <Button variant="contained" disabled={addSaving || !addPath.trim()} onClick={() => { void addWorkspace(); }}>{t['workspace.add']}</Button></DialogActions>
    </Dialog>
    <Dialog open={Boolean(removeRoot)} onClose={() => setRemoveRoot('')}><DialogTitle>{t['workspace.removeTitle']}</DialogTitle>
      <DialogContent><DialogContentText sx={{ overflowWrap: 'anywhere' }}><strong>{(() => { const w = workspaces.find((x) => x.root === removeRoot); return w ? folderLabel(w) : removeRoot; })()}</strong><br />{removeRoot}<br /><br />{t['workspace.removeHelp']}</DialogContentText>{removeError && <Alert severity="error" sx={{ mt: 2 }}>{removeError}</Alert>}</DialogContent>
      <DialogActions><Button onClick={() => setRemoveRoot('')}>{t['index.cancel']}</Button><Button color="error" variant="contained" onClick={() => { void removeWorkspace(); }}>{t['workspace.remove']}</Button></DialogActions>
    </Dialog>
    <Dialog open={scanOpen}onClose={() => setScanOpen(false)}><DialogTitle>{t['index.refresh']}</DialogTitle>
      <DialogContent><DialogContentText>{t['index.confirm']}</DialogContentText><TextField select fullWidth sx={{ mt: 2 }} label={t['workspace.select']} value={scanWorkspace} onChange={(e) => setScanWorkspace(e.target.value)}>
        <MenuItem value="">{t['workspace.all']}</MenuItem>
        {(workspaceState.data?.data.workspaces || []).map((item) => <MenuItem key={item.root} value={item.root}>{workspaceLabel(item)}</MenuItem>)}
      </TextField></DialogContent>
      <DialogActions><Button onClick={() => setScanOpen(false)}>{t['index.cancel']}</Button><Button onClick={() => { setScanOpen(false); setScanResult(null); setScanProgress(null); void executeScan(() => ipc.invoke<ScanResult>('vyasa:scan', scanWorkspace || undefined)); }}>{t['index.scan']}</Button></DialogActions>
    </Dialog>
    <Dialog open={projectScanOpen} onClose={() => setProjectScanOpen(false)}><DialogTitle>{t['project.scan']}</DialogTitle>
      <DialogContent><DialogContentText>{t['project.scanConfirm']} {detail?.display_name}</DialogContentText></DialogContent>
      <DialogActions><Button onClick={() => setProjectScanOpen(false)}>{t['index.cancel']}</Button><Button disabled={!selected || !projectScanSupported} onClick={() => { const id = selected; setProjectScanOpen(false); setProjectScanResult(null); if (id) void executeProjectScan(() => ipc.invoke<ProjectScanResult>('vyasa:project-scan', id)); }}>{t['index.scan']}</Button></DialogActions>
    </Dialog>
    {projectScanState.state === StateType.LOADING && <Dialog open><DialogContent><Stack direction="row" spacing={2} alignItems="center"><CircularProgress size={24} /><Typography>{t['project.scanning']}</Typography></Stack></DialogContent><DialogActions><Button onClick={cancelScan}>{t['index.stop']}</Button></DialogActions></Dialog>}
    {projectScanState.isError && <Dialog open onClose={() => setProjectScanState((s) => ({ ...s, isError: false }))}><DialogTitle>{t['common.error']}</DialogTitle><DialogContent>{projectScanState.statusMessage}</DialogContent><DialogActions><Button onClick={() => setProjectScanState((s) => ({ ...s, isError: false }))}>{t['common.close']}</Button></DialogActions></Dialog>}
    {scanState.state === StateType.LOADING && <Dialog open><DialogContent><Stack direction="row" spacing={2} alignItems="center"><CircularProgress size={24} /><Typography>{t['index.running']}{scanProgress ? ` ${scanProgress.roots_done} / ${scanProgress.roots_total}` : ''}</Typography></Stack></DialogContent><DialogActions><Button onClick={cancelScan}>{t['index.stop']}</Button></DialogActions></Dialog>}
    {scanState.isError && <Dialog open onClose={() => setScanState((s) => ({ ...s, isError: false }))}><DialogTitle>{t['common.error']}</DialogTitle><DialogContent>{scanState.statusMessage}</DialogContent><DialogActions><Button onClick={() => setScanState((s) => ({ ...s, isError: false }))}>{t['common.close']}</Button></DialogActions></Dialog>}
    <Dialog open={nameOpen} onClose={() => { if (!nameSaving) setNameOpen(false); }}><DialogTitle>{t['workspace.nameTitle']}</DialogTitle>
      <DialogContent><DialogContentText>{workspace}</DialogContentText><DialogContentText>{t['workspace.nameHelp']}</DialogContentText>
        <TextField autoFocus fullWidth sx={{ mt: 2 }} label={t['workspace.nameLabel']} value={nameInput} onChange={(e) => setNameInput(e.target.value)} inputProps={{ maxLength: 100 }} />
        {nameError && <Alert severity="error" sx={{ mt: 2 }}>{nameError}</Alert>}
      </DialogContent><DialogActions><Button disabled={nameSaving} onClick={() => setNameOpen(false)}>{t['index.cancel']}</Button>
        <Button disabled={nameSaving || !nameInput.trim()} onClick={() => { void saveWorkspaceName(); }}>{t['workspace.save']}</Button></DialogActions>
    </Dialog>
  </Box>;
}
