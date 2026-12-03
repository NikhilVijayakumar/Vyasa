import React, { useEffect, useRef, useState } from 'react';
import { IpcService, useDataState, StateType } from '@nikhilvijayakumar/astra';
import { DataTable, ThemeToggle, useLanguage, useTheme } from '@nikhilvijayakumar/prati';
import {
  Alert, AppBar, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent,
  DialogContentText, DialogTitle, Divider, List, ListItemButton, ListItemText, Paper,
  Stack, Tab, Tabs, TextField, Toolbar, Typography, MenuItem
} from '@mui/material';

declare const __APP_VERSION__: string;
interface Envelope<T> { schema_version: string; data: T; meta?: { freshness?: string } }
interface ProjectSummary { project_id: string; display_name: string; state: string; activity?: string; languages: string[] }
interface SearchResult { projects: ProjectSummary[]; page: { next_cursor?: string | null; has_more?: boolean } }
interface ProjectDetail { project_id: string; display_name: string; state: string; activity?: string; checkouts: unknown[]; profile?: unknown; identity?: unknown; review_candidates?: unknown[] }
interface ScanResult { status: string; output: string; warning: string }
interface ProjectScanResult { project_id: string; run_id: string; status: 'completed' | 'partial' | 'failed'; checkouts: { checkout_id: number; status: string; reason: string | null }[] }
interface Workspace { root: string; status: string; name?: string | null }
interface Technology { key: string; name: string; category: string; ecosystem: string }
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
  const [page, setPage] = useState<'workspaces' | 'technologies' | 'analysis' | 'settings'>('workspaces');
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
  const [scanProgress, setScanProgress] = useState<{ roots_done: number; roots_total: number } | null>(null);
  const [projectScanOpen, setProjectScanOpen] = useState(false);
  const [projectScanSupported, setProjectScanSupported] = useState(false);
  const [projectScanResult, setProjectScanResult] = useState<ProjectScanResult | null>(null);
  const [nameOpen, setNameOpen] = useState(false);
  const [nameInput, setNameInput] = useState('');
  const [nameError, setNameError] = useState('');
  const [nameSaving, setNameSaving] = useState(false);
  const [scanResult, setScanResult] = useState<ScanResult | null>(null);
  const [searchState, executeSearch] = useDataState<Envelope<SearchResult>>();
  const detailState = useSelectedRequest<ProjectDetail>(selected, 'vyasa:project');
  const reportState = useSelectedRequest<Record<string, unknown>>(selected, 'vyasa:report');
  const dependencyState = useSelectedRequest<Record<string, unknown>>(selected, 'vyasa:dependencies');
  const contextState = useSelectedRequest<Record<string, unknown>>(selected, 'vyasa:context');
  const [statusState, executeStatus] = useDataState<Envelope<Record<string, unknown>>>();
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
    void executeVersion(() => ipc.invoke<Envelope<{ version: string }>>('vyasa:version'));
    void executeWorkspaces(() => ipc.invoke<Envelope<{ workspaces: Workspace[] }>>('vyasa:workspaces'));
    void executeTechnologies(() => ipc.invoke<Envelope<{ registry_version: number; technologies: Technology[] }>>('vyasa:technologies'));
  };
  const search = (cursor?: string): void => {
    const request = ++searchRequest.current;
    void executeSearch(async () => {
      const result = await ipc.invoke<Envelope<SearchResult>>('vyasa:search', {
        query: query.trim() || undefined, technology: technology.trim() || undefined,
        workspace: workspace || undefined, activity: activity || undefined, sort: sort || undefined, cursor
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
  useEffect(() => { setItems([]); setSelected(null); setNextCursor(null); search(); }, [page, workspace, technology, activity, sort]); // Text search is submitted explicitly.
  useEffect(() => {
    setProjectScanOpen(false);
  }, [selected]);
  useEffect(() => {
    if (scanState.isSuccess && scanState.data) { setScanResult(scanState.data); loadStatus(); setItems([]); search(); }
  }, [scanState]);
  useEffect(() => {
    if (projectScanState.isSuccess && projectScanState.data) { setProjectScanResult(projectScanState.data); loadStatus(); setItems([]); search(); }
  }, [projectScanState]);

  const submitSearch = (): void => { setItems([]); setSelected(null); setNextCursor(null); search(); };
  const chooseBackend = async (): Promise<void> => {
    const result = await ipc.invoke<{ canceled: boolean }>('vyasa:select');
    if (result.isSuccess && !result.data?.canceled) { setWorkspace(''); setScanWorkspace(''); setTechnology(''); setActivity(''); setSort(''); loadStatus(); setItems([]); if (!workspace && !technology && !activity && !sort) search(); }
  };
  const saveWorkspaceName = async (): Promise<void> => {
    setNameSaving(true); setNameError('');
    const result = await ipc.invoke<Envelope<{ root: string; name: string }>>('vyasa:workspace-name', { root: workspace, name: nameInput });
    setNameSaving(false);
    if (result.isSuccess) { setNameOpen(false); loadStatus(); }
    else setNameError(result.statusMessage || t['common.error']);
  };
  const addWorkspace = async (): Promise<void> => {
    setActionError('');
    const result = await ipc.invoke<Envelope<unknown>>('vyasa:workspace-add');
    if (result.isError) setActionError(result.statusMessage || t['common.error']);
    else loadStatus();
  };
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

  return <Box sx={{ minHeight: '100vh', display: 'flex', bgcolor: 'background.default' }}>
    <Paper square elevation={0} component="nav" sx={{ width: 220, flexShrink: 0, borderRight: 1, borderColor: 'divider', p: 2 }}>
      <Typography variant="h6" sx={{ px: 1, py: 2, fontWeight: 700 }}>{t['app.title']}</Typography>
      <List>
        {(['workspaces', 'technologies', 'analysis', 'settings'] as const).map((key) =>
          <ListItemButton key={key} selected={page === key} onClick={() => setPage(key)} sx={{ borderRadius: 1 }}>
            <ListItemText primary={t['nav.' + key]} />
          </ListItemButton>)}
      </List>
    </Paper>
    <Box component="main" sx={{ flex: 1, minWidth: 0 }}>
      <AppBar position="static" color="transparent" elevation={0} sx={{ borderBottom: 1, borderColor: 'divider' }}>
        <Toolbar><Typography variant="body2" color="text.secondary">{t['app.tagline']}</Typography>
          <Box sx={{ flex: 1 }} /><Chip size="small" label={statusState.data?.meta?.freshness || t['common.unknown']} /><ThemeToggle themeContext={themeContext} />
        </Toolbar>
      </AppBar>
      <Box sx={{ p: 3, maxWidth: 1500, mx: 'auto' }}>
        {page === 'settings' ? <Paper variant="outlined" sx={{ p: 3 }}>
          <Typography variant="h5" gutterBottom>{t['settings.title']}</Typography>
          <Typography color="text.secondary">{t['settings.description']}</Typography>
          <Stack direction="row" spacing={2} sx={{ my: 2 }}><Button variant="contained" onClick={chooseBackend}>{t['settings.select']}</Button><Button onClick={loadStatus}>{t['common.retry']}</Button></Stack>
          {versionState.isError && <Alert severity="error">{versionState.statusMessage}</Alert>}
          <Typography>{t['settings.version']}: {version || t['settings.pending']}</Typography>
          <Typography>{t['settings.uiVersion']}: {__APP_VERSION__}</Typography>
          {!projectScanSupported && <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>{t['scan.unsupported']}</Typography>}
        </Paper> : <>
          <Stack direction="row" justifyContent="space-between" alignItems="start" spacing={2} sx={{ mb: 3 }}>
            <Box><Typography variant="h4" component="h1" gutterBottom>{t[page === 'analysis' ? 'analysis.title' : 'projects.title']}</Typography>
              <Typography color="text.secondary">{t[page === 'analysis' ? 'analysis.caption' : 'projects.caption']}</Typography></Box>
            {page === 'workspaces' && <Button variant="contained" onClick={() => setScanOpen(true)}>{t['index.refresh']}</Button>}
          </Stack>
          {statusState.isError && <Alert severity="error" sx={{ mb: 2 }}>{statusState.statusMessage} <Button onClick={() => setPage('settings')}>{t['nav.settings']}</Button></Alert>}
          {actionError && <Alert severity="error" sx={{ mb: 2 }}>{actionError}</Alert>}
          {scanResult && <Alert severity={scanResult.status === 'partial' ? 'warning' : 'success'} sx={{ mb: 2 }}>{scanResult.status === 'partial' ? t['index.partial'] : t['index.completed']}: {scanResult.output}</Alert>}
          <Alert severity="info" sx={{ mb: 2 }}>{page === 'workspaces' ? t['workspace.help'] : t['technology.help']}</Alert>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'minmax(260px, 330px) minmax(0,1fr)' }, gap: 2 }}>
            <Paper variant="outlined" sx={{ p: 2 }}>
              <Stack component="form" spacing={1.5} onSubmit={(e: React.FormEvent) => { e.preventDefault(); submitSearch(); }}>
                <TextField select size="small" label={t['workspace.select']} value={workspace} onChange={(e) => setWorkspace(e.target.value)} fullWidth>
                  <MenuItem value="">{t['workspace.all']}</MenuItem>
                  {(workspaceState.data?.data.workspaces || []).map((item) => <MenuItem key={item.root} value={item.root}>{workspaceLabel(item)}</MenuItem>)}
                </TextField>
                <Button disabled={!capabilities.workspace_add} onClick={() => { void addWorkspace(); }}>{t['workspace.add']}</Button>
                {page === 'workspaces' && <Button disabled={!workspace} onClick={() => { setNameInput(workspaceState.data?.data.workspaces.find((item) => item.root === workspace)?.name || ''); setNameError(''); setNameOpen(true); }}>{t['workspace.nameAction']}</Button>}
                <TextField size="small" label={t['projects.search']} value={query} onChange={(e) => setQuery(e.target.value)} fullWidth />
                <TextField select size="small" label={t['projects.technology']} value={technology} onChange={(e) => setTechnology(e.target.value)} fullWidth disabled={technologyState.isError || technologyState.state === StateType.LOADING}>
                  <MenuItem value="">{t['projects.allTechnologies']}</MenuItem>
                  {(technologyState.data?.data.technologies || []).map((item) => <MenuItem key={item.key} value={item.key}>{item.name} ({item.ecosystem})</MenuItem>)}
                </TextField>
                <TextField select size="small" label={t['activity.label']} value={activity} onChange={(e) => setActivity(e.target.value)} fullWidth disabled={!capabilities.project_activity}>
                  <MenuItem value="">{t['activity.all']}</MenuItem>
                  {['active', 'inactive', 'unknown'].map((value) => <MenuItem key={value} value={value}>{t['activity.' + value]}</MenuItem>)}
                </TextField>
                {page === 'analysis' && <TextField select size="small" label={t['analysis.sort']} value={sort} onChange={(e) => setSort(e.target.value)} fullWidth disabled={!capabilities.inventory_sort}>
                  <MenuItem value="">{t['analysis.sortName']}</MenuItem>
                  <MenuItem value="workspace">{t['analysis.sortWorkspace']}</MenuItem>
                  <MenuItem value="technology">{t['analysis.sortTechnology']}</MenuItem>
                  <MenuItem value="workspace-technology">{t['analysis.sortBoth']}</MenuItem>
                </TextField>}
                <Button type="submit" variant="outlined">{t['projects.apply']}</Button>
              </Stack>
              {workspaceState.isError && <Alert severity="error" sx={{ mt: 2 }}>{workspaceState.statusMessage} <Button onClick={loadStatus}>{t['common.retry']}</Button></Alert>}
              {technologyState.isError && <Alert severity="error" sx={{ mt: 2 }}>{technologyState.statusMessage} <Button onClick={loadStatus}>{t['common.retry']}</Button></Alert>}
              {searchState.state === StateType.LOADING && <CircularProgress size={22} sx={{ mt: 2 }} aria-label={t['common.loading']} />}
              {searchState.isError && <Alert severity="error" sx={{ mt: 2 }}>{searchState.statusMessage}</Alert>}
              {!searchState.isError && searchState.isSuccess && !items.length && <Typography sx={{ mt: 2 }} color="text.secondary">{t['projects.empty']}</Typography>}
              <List>{items.map((p) => <ListItemButton key={p.project_id} selected={p.project_id === selected} onClick={() => setSelected(p.project_id)}>
                <ListItemText primary={p.display_name} secondary={[p.activity ? t['activity.' + p.activity] : p.state, ...(p.languages || [])].join(' · ')} />
              </ListItemButton>)}</List>
              {nextCursor && <Button onClick={() => search(nextCursor)}>{t['projects.more']}</Button>}
            </Paper>
            <Paper component="section" aria-label={t['project.details']} variant="outlined" sx={{ p: 3, minWidth: 0 }}>
              {!selected && <Typography color="text.secondary">{t['project.choose']}</Typography>}
              {selected && detailState.state === StateType.LOADING && <CircularProgress size={24} aria-label={t['common.loading']} />}
              {selected && detailState.isError && <Alert severity="error">{detailState.statusMessage}</Alert>}
              {selected && detail && <Stack spacing={2}>
                <Typography variant="h5">{detail.display_name}</Typography>
                {capabilities.project_activity && <Button onClick={() => { void markActivity(detail.activity === 'active' ? 'inactive' : 'active'); }}>{detail.activity === 'active' ? t['activity.markInactive'] : t['activity.markActive']}</Button>}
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
          </Box>
        </>}
      </Box>
    </Box>
    <Dialog open={scanOpen} onClose={() => setScanOpen(false)}><DialogTitle>{t['index.refresh']}</DialogTitle>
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
