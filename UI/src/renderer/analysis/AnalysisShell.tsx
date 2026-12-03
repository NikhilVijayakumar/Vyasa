import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Button, CircularProgress, Stack, Tab, Tabs, Typography } from '@mui/material';
import { IpcService } from '@nikhilvijayakumar/astra';
import { useLanguage } from '@nikhilvijayakumar/prati';
import { needsRescan, stackKnown, type Meta } from './aggregate';
import { DrillList, type Ctx } from './drill';
import { FilterBar } from './FilterBar';
import type { TechnologyOption, WorkspaceOption } from './filter-fields';
import { isUi, makeContext, summarize } from './health';
import { NO_FILTERS, filterPayload, isEmpty, loadSaved, type Filters } from './model';
import { loadRows, type Invoke, type Loaded } from './rows';
import { ActivityTab, GroupsTab, HealthTab, LocalOnly, ORIGIN_MODES, OverviewTab, PracticesTab, StackTab, WORKSPACE_MODES } from './tabs';
import { UsageTab } from './UsageTab';
import { RulesTab } from '../rules/RulesTab';
import { toHealthRules, type RuleResult, type WorkspaceRule } from '../rules/model';

const ipc = new IpcService();
const BASE_TABS = ['overview', 'health', 'stack', 'origin', 'practices', 'activity', 'workspace', 'usage'] as const;
type TabId = typeof BASE_TABS[number] | 'rules';

/** The Analysis area: one filter panel, one set of fact rows, and the perspectives over them. */
export function AnalysisShell({ capabilities, workspaces, technologies, technologiesDisabled, onScan, refreshKey }: {
  capabilities: Record<string, number>; workspaces: WorkspaceOption[]; technologies: TechnologyOption[]; technologiesDisabled: boolean; onScan: () => void; refreshKey: number;
}): React.JSX.Element {
  const { literal: t } = useLanguage();
  const [saved, setSaved] = useState<Filters>(() => loadSaved());
  const [filters, setFilters] = useState<Filters>(saved);
  const [tab, setTab] = useState(0);
  const [drill, setDrill] = useState<{ title: string; ids: string[]; ruleId?: string } | null>(null);
  const [loaded, setLoaded] = useState<(Loaded & { now: Date }) | null>(null);
  const [loading, setLoading] = useState(false);
  const [retry, setRetry] = useState(0);
  const latest = useRef(0);
  const drillRef = useRef<HTMLDivElement>(null);
  const known = Object.keys(capabilities).length > 0;
  const facts = Boolean(capabilities.repo_analysis);
  const TABS: readonly TabId[] = capabilities.workspace_rules ? [...BASE_TABS.slice(0, 7), 'rules', 'usage'] : BASE_TABS;
  const id = TABS[tab] ?? 'overview';
  const [workspaceRules, setWorkspaceRules] = useState<ReturnType<typeof toHealthRules>>([]);
  useEffect(() => {
    if (!capabilities.workspace_rules) { setWorkspaceRules([]); return; }
    let live = true;
    void Promise.all(workspaces.map(async (w) => {
      const [list, found] = await Promise.all([ipc.invoke<{ data: { rules: WorkspaceRule[] } }>('vyasa:rule-list', { root: w.root }), ipc.invoke<{ data: { results: RuleResult[] } }>('vyasa:rule-results', { root: w.root })]);
      return toHealthRules(w.root, list.data?.data?.rules ?? [], found.data?.data?.results ?? []);
    })).then((all) => { if (live) setWorkspaceRules(all.flat()); });
    return () => { live = false; };
  }, [capabilities.workspace_rules, workspaces, refreshKey]);
  const needsRows = id !== 'usage' && id !== 'rules';
  const key = JSON.stringify([filterPayload(filters), refreshKey, retry, facts]);

  useEffect(() => {
    if (!facts) return;
    const mine = ++latest.current;
    setLoading(true);
    void loadRows(((channel, payload) => ipc.invoke(channel, payload)) as Invoke, filterPayload(filters)).then((result) => {
      if (mine !== latest.current) return;
      setLoaded({ ...result, now: new Date() }); setLoading(false); setDrill(null);
    });
  }, [key]);

  const rows = loaded?.rows ?? [];
  const meta = useMemo(() => new Map<string, Meta>(technologies.map((x) => [x.key, { key: x.key, name: x.name, category: x.category, stack: x.stack }])), [technologies]);
  const context = useMemo(() => makeContext(loaded?.now ?? new Date(), technologies), [loaded, technologies]);
  const summary = useMemo(() => summarize(rows, context, workspaceRules), [loaded, context, workspaceRules]);
  const ctx: Ctx = useMemo(() => ({
    rows, byId: new Map(rows.map((r) => [r.project_id, r])), summary, now: context.now, meta, isUi: (row) => isUi(row, context), stackKnown: stackKnown(meta),
    open: (title, ids, ruleId) => { setDrill({ title, ids, ruleId }); setTimeout(() => drillRef.current?.scrollIntoView?.({ block: 'nearest' }), 0); },
    reload: () => setRetry((n) => n + 1),
  }), [loaded, summary, meta, context]);
  const rescan = needsRescan(rows);
  const noIndex = /not available|run a scan|no configuration file/i.test(loaded?.error || '');

  const body = (): React.ReactNode => {
    if (!facts) return <Alert severity="info">{t['dash.unsupported']}</Alert>;
    if (!loaded || (loading && !rows.length && !loaded.error)) return <CircularProgress size={22} aria-label={t['common.loading']} />;
    if (noIndex) return <Typography color="text.secondary">{t['projects.noData']}</Typography>;
    if (loaded.error && !rows.length) return <Alert severity="error" action={<Button color="inherit" onClick={() => setRetry((n) => n + 1)}>{t['common.retry']}</Button>}>{loaded.error}</Alert>;
    if (!rows.length) return <Stack spacing={1} alignItems="flex-start"><Typography color="text.secondary">{isEmpty(filters) ? t['dash.noRepos'] : t['dash.noMatch']}</Typography>{!isEmpty(filters) && <Button onClick={() => setFilters(NO_FILTERS)}>{t['analysis.clear']}</Button>}</Stack>;
    switch (id) {
      case 'rules': return null;
      case 'overview': return <OverviewTab ctx={ctx} usageEnabled={Boolean(capabilities.agent_usage)} openUsage={() => setTab(TABS.indexOf('usage'))} />;
      case 'health': return <HealthTab ctx={ctx} />;
      case 'stack': return <StackTab ctx={ctx} />;
      case 'origin': return <GroupsTab ctx={ctx} modes={ORIGIN_MODES(t)} extra={<LocalOnly ctx={ctx} />} />;
      case 'practices': return <PracticesTab ctx={ctx} />;
      case 'activity': return <ActivityTab ctx={ctx} />;
      case 'workspace': return <GroupsTab ctx={ctx} modes={WORKSPACE_MODES(t)} />;
      default: return null;
    }
  };

  if (!known) return <CircularProgress size={22} aria-label={t['common.loading']} />;
  return <Stack spacing={2}>
    <FilterBar filters={filters} saved={saved} onApply={setFilters} onSaved={setSaved} workspaces={workspaces} technologies={technologies} technologiesDisabled={technologiesDisabled} activityEnabled={Boolean(capabilities.project_activity)} />
    {needsRows && facts && rescan.any > 0 && <Alert severity="warning" action={<Button color="inherit" onClick={onScan}>{t['dash.scan']}</Button>}>
      {t['dash.rescan'].replace('{git}', String(rescan.git)).replace('{knowledge}', String(rescan.knowledge))}</Alert>}
    {needsRows && loaded?.truncated && <Alert severity="info">{t['dash.truncated'].replace('{n}', String(rows.length))}</Alert>}
    {needsRows && loaded?.error && rows.length > 0 && <Alert severity="error">{loaded.error}</Alert>}
    <Tabs value={tab} onChange={(_e, v: number) => { setTab(v); setDrill(null); }} variant="scrollable" aria-label={t['nav.analysis']}>{TABS.map((x) => <Tab key={x} label={t['dash.tab.' + x]} />)}</Tabs>
    <div ref={drillRef}>{needsRows && drill && <DrillList title={drill.title} ids={drill.ids} ruleId={drill.ruleId} ctx={ctx} onClose={() => setDrill(null)} />}</div>
    {id === 'rules' ? <RulesTab workspaces={workspaces} names={new Map(rows.map((r) => [r.project_id, r.display_name]))} refreshKey={refreshKey} /> : id === 'usage' ? <UsageTab filters={filters} capabilities={capabilities} workspaces={workspaces} technologies={technologies} onClearFilters={() => setFilters(NO_FILTERS)} /> : body()}
  </Stack>;
}
