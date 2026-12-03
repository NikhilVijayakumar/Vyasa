import React, { useEffect, useState } from 'react';
import { Alert, Box, Button, Chip, Stack, Table, TableBody, TableCell, TableHead, TableRow, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { IpcService } from '@nikhilvijayakumar/astra';
import { useLanguage } from '@nikhilvijayakumar/prati';
import {
  BUCKETS, MARKS, PRACTICES, activityMatrix, adoption, byHost, byOrganization, byProvider, byWorkspace, groupBy, languageView, libraryView, practices, stackView, type Keys, type Kind
} from './aggregate';
import { RULES, suggest } from './health';
import { formatCost, formatTokens } from './model';
import { Bars, Stacked, Tile, folder, percent, type Ctx } from './drill';

const ipc = new IpcService();
const link = { cursor: 'pointer', textDecoration: 'underline' } as const;

/** A count that opens the repositories it counts. */
function Count({ ids, title, ctx, ruleId }: { ids: string[]; title: string; ctx: Ctx; ruleId?: string }): React.JSX.Element {
  const open = (e: React.SyntheticEvent): void => { e.stopPropagation(); ctx.open(title, ids, ruleId); };
  return ids.length ? <Box component="span" role="button" tabIndex={0} sx={link} onClick={open} onKeyDown={(e) => { if (e.key === 'Enter') open(e); }}>{ids.length}</Box> : <>0</>;
}

export function OverviewTab({ ctx, usageEnabled, openUsage }: { ctx: Ctx; usageEnabled: boolean; openUsage: () => void }): React.JSX.Element {
  const { literal: t } = useLanguage();
  const { rows, summary } = ctx;
  const ids = rows.map((r) => r.project_id);
  const of = (a: string): string[] => rows.filter((r) => r.activity === a).map((r) => r.project_id);
  const issues = summary.perRule.filter((s) => s.rule.severity !== 'info' && s.fail).sort((a, b) => b.fail - a.fail).slice(0, 8);
  const prac = practices(rows, ctx.isUi);
  const stack = stackView(ctx.meta);
  const tech = groupBy(rows, stack.keys, summary.scores).slice(0, 8);
  const origin = groupBy(rows, byProvider, summary.scores);
  const [usage, setUsage] = useState<{ total: number; cost: number | null } | null>(null);
  useEffect(() => {
    if (!usageEnabled) return;
    const from = new Date(Date.now() - 29 * 86_400_000).toISOString().slice(0, 10);
    void ipc.invoke<{ data: { groups: { total: number; est_cost: number | null }[] } }>('usage:query', { group_by: 'agent', from }).then((r) => {
      const g = r.data?.data?.groups; if (r.isSuccess && g) setUsage({ total: g.reduce((a, x) => a + x.total, 0), cost: g.some((x) => x.est_cost !== null) ? g.reduce((a, x) => a + (x.est_cost ?? 0), 0) : null });
    });
  }, [usageEnabled]);
  return <Stack spacing={3}>
    <Stack direction="row" spacing={2} useFlexGap flexWrap="wrap">
      <Tile label={t['dash.repos']} value={String(rows.length)} hint={t['dash.hint.repos']} onClick={() => ctx.open(t['dash.repos'], ids)} />
      <Tile label={t['activity.active']} value={String(of('active').length)} hint={t['dash.hint.marks']} onClick={() => ctx.open(t['activity.active'], of('active'))} />
      <Tile label={t['activity.inactive']} value={String(of('inactive').length)} onClick={() => ctx.open(t['activity.inactive'], of('inactive'))} />
      <Tile label={t['dash.unmarked']} value={String(of('unknown').length)} hint={t['dash.hint.unmarked']} onClick={() => ctx.open(t['dash.unmarked'], of('unknown'), 'unmarked')} />
      <Tile label={t['dash.needsAction']} value={String(summary.needsAction.length)} hint={t['dash.hint.action']} onClick={() => ctx.open(t['dash.needsAction'], summary.needsAction)} />
      <Tile label={t['dash.avgHealth']} value={percent(summary.averageHealth)} hint={t['dash.healthHint']} />
      {usage && <Tile label={t['dash.tokens30']} value={`${formatTokens(usage.total)} · ${formatCost(usage.cost)}`} onClick={openUsage} hint={t['dash.openUsage']} />}
    </Stack>
    <Bars title={t['dash.topIssues']} items={issues.map((s) => ({ key: s.rule.title, value: s.fail, ids: s.failIds, rule: s.rule.id }))} onPick={(i) => ctx.open(i.key, i.ids, i.rule)} />
    <Bars title={t['dash.adoption']} format={(v) => v + '%'} items={prac.map((p) => ({ key: t['practice.' + p.marker], value: adoption(p) ?? 0, ids: p.absent }))} onPick={(i) => ctx.open(`${t['dash.lacking']}: ${i.key}`, i.ids)} />
    <Bars title={t['dash.topTech']} items={tech.map((g) => ({ key: g.key, value: g.ids.length, ids: g.ids }))} onPick={(i) => ctx.open(i.key, i.ids)} />
    <Bars title={t['dash.originSplit']} items={origin.map((g) => ({ key: g.key, value: g.ids.length, ids: g.ids }))} onPick={(i) => ctx.open(i.key, i.ids)} />
    <Typography variant="caption" color="text.secondary">{t['dash.unknownNote']}</Typography>
  </Stack>;
}

export function HealthTab({ ctx }: { ctx: Ctx }): React.JSX.Element {
  const { literal: t } = useLanguage();
  const sev = (s: string): 'error' | 'warning' | 'default' => (s === 'action' ? 'error' : s === 'attention' ? 'warning' : 'default');
  const list = ctx.summary.perRule;
  return <Stack spacing={2}>
    <Typography variant="body2" color="text.secondary">{t['dash.healthIntro']}</Typography>
    <Stacked title={t['dash.byRule']} labels={list.map((s) => s.rule.title)} series={[{ label: t['dash.pass'], data: list.map((s) => s.pass) }, { label: t['dash.fail'], data: list.map((s) => s.fail) }, { label: t['dash.unknown'], data: list.map((s) => s.unknown) }]} />
    <Box sx={{ overflowX: 'auto' }}>
      <Table size="small" aria-label={t['dash.byRule']}>
        <TableHead><TableRow><TableCell>{t['dash.severity']}</TableCell><TableCell>{t['dash.rule']}</TableCell><TableCell align="right">{t['dash.fail']}</TableCell><TableCell align="right">{t['dash.pass']}</TableCell>
          <TableCell align="right">{t['dash.unknown']}</TableCell><TableCell align="right">{t['dash.na']}</TableCell><TableCell>{t['dash.action']}</TableCell></TableRow></TableHead>
        <TableBody>{list.map((s) => {
          const open = (): void => ctx.open(`${t['dash.fail']}: ${s.rule.title}`, s.failIds, s.rule.id);
          return <TableRow key={s.rule.id} hover={s.fail > 0} onClick={s.fail ? open : undefined} sx={s.fail ? { cursor: 'pointer' } : undefined}>
            <TableCell><Chip size="small" color={sev(s.rule.severity)} variant="outlined" label={t['dash.sev.' + s.rule.severity]} /></TableCell>
            <TableCell>{s.fail ? <Button size="small" sx={{ textTransform: 'none', textAlign: 'left' }} onClick={(e) => { e.stopPropagation(); open(); }}>{s.rule.title}</Button> : s.rule.title}</TableCell>
            <TableCell align="right">{s.fail}</TableCell><TableCell align="right">{s.pass}</TableCell>
            <TableCell align="right"><Count ids={s.unknownIds} title={`${t['dash.unknown']}: ${s.rule.title}`} ctx={ctx} ruleId={s.rule.id} /></TableCell><TableCell align="right">{s.na}</TableCell>
            <TableCell>{s.rule.action}</TableCell>
          </TableRow>;
        })}</TableBody>
      </Table>
    </Box>
    <Typography variant="caption" color="text.secondary">{t['dash.healthExplain']}</Typography>
  </Stack>;
}

export interface Mode { id: string; label: string; keys: Keys; kinds?: Map<string, Kind> }

/** Groups of repositories under one of several keys. A mode with kinds shows what each group is (framework, engine, library, language). */
export function GroupsTab({ ctx, modes, extra, note }: { ctx: Ctx; modes: Mode[]; extra?: React.ReactNode; note?: React.ReactNode }): React.JSX.Element {
  const { literal: t } = useLanguage();
  const [mode, setMode] = useState(modes[0].id);
  const current = modes.find((m) => m.id === mode) || modes[0];
  const groups = groupBy(ctx.rows, current.keys, ctx.summary.scores);
  const kind = (key: string): string => (current.kinds?.get(key) ? t['dash.kind.' + current.kinds.get(key)] : '');
  return <Stack spacing={2}>
    {modes.length > 1 && <ToggleButtonGroup size="small" exclusive value={mode} onChange={(_e, v: string | null) => { if (v) setMode(v); }} aria-label={t['dash.groupBy']}>{modes.map((m) => <ToggleButton key={m.id} value={m.id}>{m.label}</ToggleButton>)}</ToggleButtonGroup>}
    {note}
    {extra}
    <Bars title={current.label} items={groups.slice(0, 15).map((g) => ({ key: g.key, value: g.ids.length, ids: g.ids }))} onPick={(i) => ctx.open(i.key, i.ids)} />
    <Box sx={{ overflowX: 'auto' }}>
      <Table size="small" aria-label={current.label}>
        <TableHead><TableRow><TableCell>{current.label}</TableCell>{current.kinds && <TableCell>{t['dash.kind']}</TableCell>}<TableCell align="right">{t['dash.repos']}</TableCell><TableCell align="right">{t['activity.active']}</TableCell><TableCell align="right">{t['dash.codeFiles']}</TableCell><TableCell align="right">{t['dash.health']}</TableCell></TableRow></TableHead>
        <TableBody>{groups.map((g) => <TableRow key={g.key} hover onClick={() => ctx.open(g.key, g.ids)} sx={{ cursor: 'pointer' }}>
          <TableCell sx={{ overflowWrap: 'anywhere' }}><Button size="small" sx={{ textTransform: 'none', textAlign: 'left' }} onClick={(e) => { e.stopPropagation(); ctx.open(g.key, g.ids); }}>{g.key}</Button></TableCell>
          {current.kinds && <TableCell>{kind(g.key)}</TableCell>}
          <TableCell align="right">{g.ids.length}</TableCell>
          <TableCell align="right">{g.active}</TableCell><TableCell align="right">{g.code}</TableCell><TableCell align="right">{percent(g.health)}</TableCell>
        </TableRow>)}</TableBody>
      </Table>
    </Box>
  </Stack>;
}

/** The stack views: frameworks and engines (default), libraries and tools, languages. Built from the catalogue so kinds are known. */
export function StackTab({ ctx }: { ctx: Ctx }): React.JSX.Element {
  const { literal: t } = useLanguage();
  const stack = stackView(ctx.meta); const libs = libraryView(ctx.meta); const langs = languageView();
  const modes: Mode[] = [
    { id: 'stack', label: t['dash.stack.frameworks'], keys: stack.keys, kinds: stack.kinds },
    { id: 'libraries', label: t['dash.stack.libraries'], keys: libs.keys, kinds: libs.kinds },
    { id: 'languages', label: t['dash.stack.languages'], keys: langs.keys, kinds: langs.kinds },
  ];
  return <GroupsTab ctx={ctx} modes={modes} note={<>
    {!ctx.stackKnown && <Alert severity="warning">{t['dash.stackLegacy']}</Alert>}
    <Typography variant="caption" color="text.secondary">{t['dash.stackNote']}</Typography>
  </>} />;
}

export const ORIGIN_MODES = (t: Record<string, string>): Mode[] => [{ id: 'provider', label: t['dash.provider'], keys: byProvider }, { id: 'host', label: t['dash.host'], keys: byHost }, { id: 'organization', label: t['dash.organization'], keys: byOrganization }];
export const WORKSPACE_MODES = (t: Record<string, string>): Mode[] => [{ id: 'workspace', label: t['dash.workspace'], keys: byWorkspace }];

export function LocalOnly({ ctx }: { ctx: Ctx }): React.JSX.Element {
  const { literal: t } = useLanguage();
  const ids = ctx.summary.perRule.find((s) => s.rule.id === 'local-only')?.failIds || [];
  return <Button sx={{ alignSelf: 'flex-start' }} variant="outlined" disabled={!ids.length} onClick={() => ctx.open(t['dash.localOnly'], ids, 'local-only')}>{t['dash.localOnly']} ({ids.length})</Button>;
}

export function PracticesTab({ ctx }: { ctx: Ctx }): React.JSX.Element {
  const { literal: t } = useLanguage();
  const prac = practices(ctx.rows, ctx.isUi);
  const naIds = new Set(prac.find((p) => p.marker === 'ui_mockups')?.na || []);
  const cell = (id: string, marker: typeof PRACTICES[number], v: boolean | null | undefined): string => (marker === 'ui_mockups' && naIds.has(id) ? t['dash.na'] : v === true ? t['dash.yes'] : v === false ? t['dash.no'] : t['dash.unknown']);
  const absent = (r: typeof ctx.rows[number]): number => PRACTICES.filter((m) => r.markers[m] === false && !(m === 'ui_mockups' && naIds.has(r.project_id))).length;
  const sorted = [...ctx.rows].sort((a, b) => absent(b) - absent(a) || a.display_name.localeCompare(b.display_name));
  const workspaces = [...new Set(ctx.rows.map((r) => r.workspace ?? ''))].filter(Boolean);
  const header = (m: typeof PRACTICES[number]): string => t['practice.' + m];
  return <Stack spacing={2}>
    <Bars title={t['dash.adoption']} format={(v) => v + '%'} items={prac.map((p) => ({ key: header(p.marker), value: adoption(p) ?? 0, ids: p.absent }))} onPick={(i) => ctx.open(`${t['dash.lacking']}: ${i.key}`, i.ids)} />
    <Box sx={{ overflowX: 'auto' }}>
      <Table size="small" aria-label={t['dash.adoptionByWorkspace']}>
        <TableHead><TableRow><TableCell>{t['dash.workspace']}</TableCell>{PRACTICES.map((m) => <TableCell key={m} align="right">{header(m)}</TableCell>)}</TableRow></TableHead>
        <TableBody>{workspaces.map((w) => {
          const rows = ctx.rows.filter((r) => r.workspace === w);
          return <TableRow key={w}><TableCell>{folder(w)}</TableCell>{practices(rows, ctx.isUi).map((p) => <TableCell key={p.marker} align="right">{percent(adoption(p))}</TableCell>)}</TableRow>;
        })}</TableBody>
      </Table>
    </Box>
    <Box sx={{ overflowX: 'auto' }}>
      <Table size="small" aria-label={t['dash.matrix']}>
        <TableHead><TableRow><TableCell>{t['dash.repo']}</TableCell>{prac.map((p) => <TableCell key={p.marker} align="center">
          <Box component="span" role="button" tabIndex={0} sx={link} onClick={() => ctx.open(`${t['dash.lacking']}: ${header(p.marker)}`, p.absent)} onKeyDown={(e) => { if (e.key === 'Enter') ctx.open(`${t['dash.lacking']}: ${header(p.marker)}`, p.absent); }}>{header(p.marker)}</Box></TableCell>)}</TableRow></TableHead>
        <TableBody>{sorted.slice(0, 300).map((r) => <TableRow key={r.project_id}><TableCell sx={{ overflowWrap: 'anywhere' }}>{r.display_name}</TableCell>
          {PRACTICES.map((m) => <TableCell key={m} align="center">{cell(r.project_id, m, r.checkouts_active ? r.markers[m] : null)}</TableCell>)}</TableRow>)}</TableBody>
      </Table>
    </Box>
    {ctx.rows.length > 300 && <Typography variant="caption" color="text.secondary">{t['dash.first300']}</Typography>}
  </Stack>;
}

/** The owner's decision: which repositories are active. A suggestion comes from git activity and is never applied without a click. */
function Decide({ ctx }: { ctx: Ctx }): React.JSX.Element | null {
  const { literal: t } = useLanguage();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState('');
  const undecided = ctx.rows.filter((r) => r.checkouts_active > 0 && r.activity === 'unknown').sort((a, b) => a.display_name.localeCompare(b.display_name));
  if (!undecided.length) return null;
  const suggestions = undecided.map((r) => ({ r, s: suggest(r, ctx.now) })).filter((x): x is { r: typeof undecided[number]; s: NonNullable<ReturnType<typeof suggest>> } => x.s !== null);
  const mark = async (items: { id: string; activity: 'active' | 'inactive' }[]): Promise<void> => {
    setBusy(true); setError(''); setConfirm(false);
    let failed = 0;
    for (const item of items) { const r = await ipc.invoke('vyasa:activity', item); if (!r.isSuccess) failed++; }
    setBusy(false);
    if (failed) setError(t['dash.markError'].replace('{n}', String(failed)));
    ctx.reload();
  };
  return <Stack spacing={1} role="region" aria-label={t['dash.decide']}>
    <Typography variant="h6">{t['dash.decide']} <Chip size="small" label={undecided.length} /></Typography>
    <Typography variant="body2" color="text.secondary">{t['dash.decideHelp']}</Typography>
    <Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap">
      {!confirm && <Button variant="outlined" disabled={busy || !suggestions.length} onClick={() => setConfirm(true)}>{t['dash.applySuggestions'].replace('{n}', String(suggestions.length))}</Button>}
      {confirm && <><Typography variant="body2">{t['dash.confirmApply'].replace('{n}', String(suggestions.length))}</Typography>
        <Button variant="contained" disabled={busy} onClick={() => { void mark(suggestions.map(({ r, s }) => ({ id: r.project_id, activity: s.mark }))); }}>{t['dash.confirm']}</Button>
        <Button onClick={() => setConfirm(false)}>{t['dash.cancel']}</Button></>}
    </Stack>
    {error && <Alert severity="error">{error}</Alert>}
    <Box sx={{ overflowX: 'auto', maxHeight: 420 }}>
      <Table size="small" aria-label={t['dash.decide']} stickyHeader>
        <TableHead><TableRow><TableCell>{t['dash.repo']}</TableCell><TableCell>{t['dash.workspace']}</TableCell><TableCell>{t['dash.suggestion']}</TableCell><TableCell align="right">{t['dash.markAs']}</TableCell></TableRow></TableHead>
        <TableBody>{undecided.map((r) => {
          const s = suggest(r, ctx.now);
          return <TableRow key={r.project_id}>
            <TableCell sx={{ overflowWrap: 'anywhere' }}>{r.display_name}</TableCell><TableCell>{folder(r.workspace)}</TableCell>
            <TableCell>{s ? `${t['activity.' + s.mark]}: ${s.reason}` : t['dash.noSuggestion']}</TableCell>
            <TableCell align="right"><Stack direction="row" spacing={1} justifyContent="flex-end">
              <Button size="small" disabled={busy} onClick={() => { void mark([{ id: r.project_id, activity: 'active' }]); }}>{t['dash.markActive']}</Button>
              <Button size="small" disabled={busy} onClick={() => { void mark([{ id: r.project_id, activity: 'inactive' }]); }}>{t['dash.markInactive']}</Button></Stack></TableCell>
          </TableRow>;
        })}</TableBody>
      </Table>
    </Box>
  </Stack>;
}

export function ActivityTab({ ctx }: { ctx: Ctx }): React.JSX.Element {
  const { literal: t } = useLanguage();
  const matrix = activityMatrix(ctx.rows, ctx.now);
  const rule = (id: string): string[] => ctx.summary.perRule.find((s) => s.rule.id === id)?.failIds || [];
  const lists: [string, string[]][] = [['active-idle', rule('active-idle')], ['inactive-recent', rule('inactive-recent')]];
  return <Stack spacing={3}>
    <Decide ctx={ctx} />
    <Stack spacing={2}>
      <Stacked title={t['dash.markByAge']} labels={MARKS.map((m) => t['activity.' + m])} series={BUCKETS.map((b) => ({ label: b, data: MARKS.map((m) => matrix[m][b].length) }))} />
      <Box sx={{ overflowX: 'auto' }}>
        <Table size="small" aria-label={t['dash.markByAge']}>
          <TableHead><TableRow><TableCell>{t['dash.activity']}</TableCell>{BUCKETS.map((b) => <TableCell key={b} align="right">{b}</TableCell>)}</TableRow></TableHead>
          <TableBody>{MARKS.map((m) => <TableRow key={m}><TableCell>{t['activity.' + m]}</TableCell>{BUCKETS.map((b) => <TableCell key={b} align="right"><Count ids={matrix[m][b]} title={`${t['activity.' + m]} · ${b}`} ctx={ctx} /></TableCell>)}</TableRow>)}</TableBody>
        </Table>
      </Box>
      <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
        {lists.map(([id, ids]) => { const title = RULES.find((r) => r.id === id)?.title || id; return <Button key={id} variant="outlined" disabled={!ids.length} onClick={() => ctx.open(title, ids, id)}>{title} ({ids.length})</Button>; })}
      </Stack>
      <Alert severity="info">{t['dash.activityNote']}</Alert>
    </Stack>
  </Stack>;
}
