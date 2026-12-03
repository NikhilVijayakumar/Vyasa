import React, { useEffect, useMemo, useRef, useState } from 'react';
import { IpcService } from '@nikhilvijayakumar/astra';
import { useLanguage } from '@nikhilvijayakumar/prati';
import { Alert, Box, Button, Chip, CircularProgress, Collapse, Paper, Stack, Tab, Tabs, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import FilterListIcon from '@mui/icons-material/FilterList';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { ProjectFilterFields, type TechnologyOption, type WorkspaceOption } from './filter-fields';
import {
  NO_FILTERS, isEmpty, loadSaved, saveFilters, sameFilters, usageRequest, formatCost, formatTokens, sum, type Filters, type Group, type GroupBy, type Range
} from './model';
import { RankChart, ShareChart, TrendChart, UsageTable } from './usage-views';

const ipc = new IpcService();
interface Envelope<T> { data: T }
interface Summary { agents: { agent: string; status: string; first_day: string | null; last_day: string | null }[]; refreshed_at: string | null; cost_note: string }
interface Page { groups: Group[]; refreshed_at: string | null; cost_note: string }
const TABS: { id: string; by: GroupBy | 'overview'; label: string }[] = [
  { id: 'overview', by: 'overview', label: 'analysis.tab.overview' }, { id: 'repo', by: 'project', label: 'analysis.tab.repo' }, { id: 'agent', by: 'agent', label: 'analysis.tab.agent' },
  { id: 'model', by: 'model', label: 'analysis.tab.model' }, { id: 'time', by: 'day', label: 'analysis.tab.time' }, { id: 'workspace', by: 'workspace', label: 'analysis.tab.workspace' }
];

/** One grouping of usage under the current filters and range. A reply for an earlier request never replaces a newer one. */
function useGroups(enabled: boolean, groupBy: GroupBy, filters: Filters, range: Range, from: string, to: string, version: number, extra: Record<string, unknown> = {}) {
  const [state, setState] = useState<{ groups: Group[] | null; loading: boolean; error: string; refreshedAt: string | null }>({ groups: null, loading: false, error: '', refreshedAt: null });
  const latest = useRef(0);
  const key = JSON.stringify([enabled, usageRequest(groupBy, filters, range, from, to, extra), version]);
  useEffect(() => {
    if (!enabled) return;
    const mine = ++latest.current;
    setState((s) => ({ ...s, loading: true, error: '' }));
    void ipc.invoke<Envelope<Page>>('usage:query', usageRequest(groupBy, filters, range, from, to, extra)).then((r) => {
      if (mine !== latest.current) return;
      if (r.isSuccess && r.data) setState({ groups: r.data.data.groups, loading: false, error: '', refreshedAt: r.data.data.refreshed_at });
      else setState((s) => ({ ...s, loading: false, error: r.statusMessage || 'error' }));
    });
  }, [key]);
  return state;
}

export function AnalysisPage({ capabilities, workspaces, technologies, technologiesDisabled }: {
  capabilities: Record<string, number>; workspaces: WorkspaceOption[]; technologies: TechnologyOption[]; technologiesDisabled: boolean;
}): React.JSX.Element {
  const { literal: t } = useLanguage();
  const [saved, setSaved] = useState<Filters>(() => loadSaved());
  const [filters, setFilters] = useState<Filters>(saved);
  const [draft, setDraft] = useState<Filters>(saved);
  const [open, setOpen] = useState(false);
  const [range, setRange] = useState<Range>('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [tab, setTab] = useState(0);
  const [repo, setRepo] = useState<{ id: string; label: string } | null>(null);
  const [version, setVersion] = useState(0);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [summaryError, setSummaryError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState('');
  const [saveNote, setSaveNote] = useState('');

  const supported = Boolean(capabilities.agent_usage);
  const known = Object.keys(capabilities).length > 0;
  const loadSummary = (): void => { void ipc.invoke<Envelope<Summary>>('usage:summary').then((r) => { if (r.isSuccess && r.data) { setSummary(r.data.data); setSummaryError(''); } else setSummaryError(r.statusMessage || 'error'); }); };
  useEffect(() => { if (supported) loadSummary(); }, [supported]);
  const refresh = async (): Promise<void> => {
    setRefreshing(true); setRefreshError('');
    const r = await ipc.invoke('usage:refresh');
    setRefreshing(false);
    if (r.isSuccess) { setVersion((v) => v + 1); loadSummary(); } else setRefreshError(r.statusMessage || t['common.error']);
  };

  const ready = supported && Boolean(summary?.refreshed_at);
  const mode = TABS[tab].by;
  const detail = tab === 1 && repo ? { project_id: repo.id } : undefined;
  const q = (by: GroupBy, on: boolean, extra: Record<string, unknown> = {}) => useGroups(ready && on, by, detail ? NO_FILTERS : filters, range, from, to, version, { ...extra, ...detail });
  const days = q('day', mode === 'overview' || mode === 'day' || Boolean(detail));
  const projects = q('project', mode === 'overview' || (mode === 'project' && !detail));
  const agents = q('agent', mode === 'overview' || mode === 'agent' || Boolean(detail));
  const models = q('model', mode === 'model' || Boolean(detail));
  const workspacesGroups = q('workspace', mode === 'workspace');

  const apply = (next: Filters): void => { setFilters(next); setDraft(next); setRepo(null); };
  const chips = useMemo(() => {
    const out: [keyof Filters, string][] = [];
    const f = filters;
    if (f.workspace) out.push(['workspace', `${t['workspace.select']}: ${workspaces.find((w) => w.root === f.workspace)?.name || f.workspace}`]);
    if (f.query) out.push(['query', `${t['projects.search']}: ${f.query}`]);
    if (f.technology) out.push(['technology', `${t['projects.technology']}: ${technologies.find((x) => x.key === f.technology)?.name || f.technology}`]);
    if (f.activity) out.push(['activity', `${t['activity.label']}: ${t['activity.' + f.activity]}`]);
    if (f.origin) out.push(['origin', `${t['origin.label']}: ${f.origin}`]);
    if (f.code) out.push(['code', `${t['code.label']}: ${t['code.' + f.code]}`]);
    if (f.docs) out.push(['docs', `${t['docs.label']}: ${t['docs.' + f.docs]}`]);
    return out;
  }, [filters, workspaces, technologies, t]);

  const state = (s: { groups: Group[] | null; loading: boolean; error: string }, content: (g: Group[]) => React.ReactNode): React.ReactNode => {
    if (s.error && !s.groups) return <Alert severity="error">{s.error}</Alert>;
    if (!s.groups) return <CircularProgress size={22} aria-label={t['common.loading']} />;
    if (!s.groups.length) return <Stack spacing={1} alignItems="flex-start"><Typography color="text.secondary">{t['analysis.noMatch']}</Typography>{!isEmpty(filters) && <Button onClick={() => apply(NO_FILTERS)}>{t['analysis.clear']}</Button>}</Stack>;
    return <Stack spacing={2}>{s.loading && <CircularProgress size={18} aria-label={t['common.loading']} />}{content(s.groups)}{s.groups.length >= 200 && <Typography variant="caption" color="text.secondary">{t['analysis.first200']}</Typography>}</Stack>;
  };
  const grid = (chart: React.ReactNode, table: React.ReactNode): React.JSX.Element => <Stack spacing={2}>{chart}{table}</Stack>;
  const tile = (label: string, value: string): React.JSX.Element => <Paper variant="outlined" sx={{ p: 2, minWidth: 140, flex: 1 }}><Typography variant="caption" color="text.secondary">{label}</Typography><Typography variant="h5">{value}</Typography></Paper>;

  const overview = state(agents, (a) => {
    const s = sum(a);
    const mapped = (projects.groups || []).filter((g) => g.key !== 'unmapped').length;
    return <Stack spacing={3}>
      <Stack direction="row" spacing={2} useFlexGap flexWrap="wrap">
        {tile(t['usage.total'], formatTokens(s.total))}{tile(t['usage.cost'], formatCost(s.est_cost))}{tile(t['usage.sessions'], String(s.sessions))}
        {tile(t['analysis.repos'], (projects.groups?.length ?? 0) >= 200 ? '200+' : String(mapped))}
      </Stack>
      {s.unpriced > 0 && <Typography variant="body2" color="text.secondary">{formatTokens(s.unpriced)} {t['usage.unpriced']}</Typography>}
      {days.groups && <TrendChart rows={days.groups} title={t['analysis.dailyTokens']} />}
      {projects.groups && <RankChart rows={projects.groups} title={t['analysis.topRepos']} />}
      <UsageTable rows={a} header={t['usage.agent']} />
    </Stack>;
  });
  const repoDetail = <Stack spacing={2}>
    <Stack direction="row" spacing={1} alignItems="center"><Button onClick={() => setRepo(null)}>{t['analysis.back']}</Button><Typography variant="h6">{repo?.label}</Typography></Stack>
    {state(days, (g) => grid(<TrendChart rows={g} title={t['analysis.dailyTokens']} />, <UsageTable rows={g} header={t['usage.day']} />))}
    {state(agents, (g) => <UsageTable rows={g} header={t['usage.agent']} />)}
    {state(models, (g) => <UsageTable rows={g} header={t['usage.model']} />)}
  </Stack>;
  const views: React.ReactNode[] = [
    overview,
    repo ? repoDetail : state(projects, (g) => grid(<RankChart rows={g} title={t['analysis.topRepos']} />, <UsageTable rows={g} header={t['usage.repo']} onSelect={(x) => setRepo({ id: x.project_id as string, label: x.label })} />)),
    state(agents, (g) => grid(<ShareChart rows={g} title={t['analysis.agentShare']} />, <UsageTable rows={g} header={t['usage.agent']} />)),
    state(models, (g) => grid(<RankChart rows={g} title={t['analysis.byModel']} />, <UsageTable rows={g} header={t['usage.model']} />)),
    state(days, (g) => grid(<TrendChart rows={g} title={t['analysis.dailyTokens']} />, <UsageTable rows={[...g].sort((a, b) => b.key.localeCompare(a.key))} header={t['usage.day']} />)),
    state(workspacesGroups, (g) => grid(<RankChart rows={g} title={t['analysis.byWorkspace']} />, <UsageTable rows={g} header={t['usage.workspace']} />))
  ];

  if (!known) return <CircularProgress size={22} aria-label={t['common.loading']} />;
  if (!supported) return <Alert severity="info">{t['analysis.unsupported']}</Alert>;
  const unavailable = summary?.agents.filter((a) => a.status !== 'ok') || [];

  return <Stack spacing={2}>
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Stack direction="row" spacing={2} alignItems="center" justifyContent="space-between" useFlexGap flexWrap="wrap">
        <Box>
          <Typography variant="h5">{t['analysis.usageTitle']}</Typography>
          <Typography variant="body2" color="text.secondary">{summary?.refreshed_at ? `${t['analysis.refreshed']}: ${new Date(summary.refreshed_at).toLocaleString()}` : t['analysis.neverRefreshed']}</Typography>
          <Typography variant="caption" color="text.secondary">{summary?.cost_note || t['analysis.costNote']}</Typography>
        </Box>
        <Button variant="contained" onClick={() => { void refresh(); }} disabled={refreshing}>{refreshing ? t['analysis.refreshing'] : t['analysis.refresh']}</Button>
      </Stack>
      {refreshing && <CircularProgress size={18} sx={{ mt: 1 }} aria-label={t['analysis.refreshing']} />}
      {refreshError && <Alert severity="error" sx={{ mt: 1 }}>{refreshError}</Alert>}
      {summaryError && <Alert severity="error" sx={{ mt: 1 }}>{summaryError}</Alert>}
      {unavailable.length > 0 && <Stack direction="row" spacing={1} sx={{ mt: 1 }} useFlexGap flexWrap="wrap">{unavailable.map((a) => <Chip key={a.agent} size="small" variant="outlined" label={`${a.agent}: ${t['analysis.status.' + a.status] || a.status}`} />)}</Stack>}
    </Paper>

    <Paper variant="outlined" sx={{ p: 1.5 }}>
      <Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap">
        <Button aria-expanded={open} aria-controls="analysis-filters" startIcon={<FilterListIcon />} endIcon={<ExpandMoreIcon sx={{ transform: open ? 'rotate(180deg)' : 'none', transition: 'transform .15s' }} />} onClick={() => setOpen(!open)}>{t['analysis.filters']}</Button>
        {chips.map(([k, label]) => <Chip key={k} size="small" label={label} onDelete={() => apply({ ...filters, [k]: '' })} />)}
        {!sameFilters(filters, NO_FILTERS) && sameFilters(filters, saved) && <Typography variant="caption" color="text.secondary">{t['analysis.saved']}</Typography>}
        <Box sx={{ flex: 1 }} />
        <ToggleButtonGroup size="small" exclusive value={range === 'custom' ? null : range} onChange={(_e, v: Range | null) => { if (v) { setRange(v); setFrom(''); setTo(''); } }} aria-label={t['analysis.range']}>
          {(['7', '30', '90', 'all'] as Range[]).map((r) => <ToggleButton key={r} value={r}>{t['analysis.range.' + r]}</ToggleButton>)}
        </ToggleButtonGroup>
        <TextField size="small" type="date" label={t['analysis.from']} value={from} onChange={(e) => { setFrom(e.target.value); setRange('custom'); }} InputLabelProps={{ shrink: true }} />
        <TextField size="small" type="date" label={t['analysis.to']} value={to} onChange={(e) => { setTo(e.target.value); setRange('custom'); }} InputLabelProps={{ shrink: true }} />
      </Stack>
      <Collapse in={open} unmountOnExit>
        <Box id="analysis-filters" component="form" sx={{ mt: 2, maxWidth: 420 }} onSubmit={(e: React.FormEvent) => { e.preventDefault(); apply(draft); }}>
          <ProjectFilterFields values={draft} onChange={(p) => setDraft({ ...draft, ...p })} workspaces={workspaces} technologies={technologies} technologiesDisabled={technologiesDisabled} activityEnabled={Boolean(capabilities.project_activity)} withWorkspace />
          <Stack direction="row" spacing={1} sx={{ mt: 2 }}>
            <Button type="submit" variant="outlined">{t['analysis.apply']}</Button>
            <Button onClick={() => { apply(draft); const ok = saveFilters(draft); setSaveNote(ok ? '' : t['analysis.saveFailed']); if (ok) setSaved(draft); }}>{t['analysis.save']}</Button>
            <Button onClick={() => apply(NO_FILTERS)}>{t['analysis.clear']}</Button>
          </Stack>
          {saveNote && <Typography variant="caption" color="error">{saveNote}</Typography>}
        </Box>
      </Collapse>
    </Paper>

    {!summary && !summaryError && <CircularProgress size={22} aria-label={t['common.loading']} />}
    {summary && !summary.refreshed_at && <Alert severity="info" action={<Button color="inherit" onClick={() => { void refresh(); }} disabled={refreshing}>{t['analysis.refresh']}</Button>}>{t['analysis.neverRefreshedHelp']}</Alert>}
    {ready && <>
      <Tabs value={tab} onChange={(_e, v: number) => { setTab(v); setRepo(null); }} variant="scrollable" aria-label={t['analysis.usageTitle']}>{TABS.map((x) => <Tab key={x.id} label={t[x.label]} />)}</Tabs>
      <Box role="tabpanel">{views[tab]}</Box>
    </>}
  </Stack>;
}
