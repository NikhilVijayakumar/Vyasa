import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Box, Chip, CircularProgress, Collapse, MenuItem, Paper, Stack, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography } from '@mui/material';
import { IpcService } from '@nikhilvijayakumar/astra';
import { useLanguage } from '@nikhilvijayakumar/prati';
import type { WorkspaceOption } from '../analysis/filter-fields';
import type { RuleResult, RuleRun, WorkspaceRule } from './model';

const ipc = new IpcService();
type Env<T> = { data: T };

/** Results of a workspace's own rules, and its recent runs. Every result is agent-made: stale, outdated and never-run ones are labelled, never shown as a pass. */
export function RulesTab({ workspaces, names, refreshKey }: { workspaces: WorkspaceOption[]; names: Map<string, string>; refreshKey: number }): React.JSX.Element {
  const { literal: t } = useLanguage();
  const [root, setRoot] = useState(workspaces[0]?.root ?? '');
  const [rules, setRules] = useState<WorkspaceRule[]>([]);
  const [results, setResults] = useState<RuleResult[]>([]);
  const [runs, setRuns] = useState<RuleRun[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [openRow, setOpenRow] = useState('');
  useEffect(() => { if (!root && workspaces[0]) setRoot(workspaces[0].root); }, [workspaces, root]);

  const load = useCallback(async (): Promise<void> => {
    if (!root) return;
    setLoading(true);
    const [a, b, c] = await Promise.all([
      ipc.invoke<Env<{ rules: WorkspaceRule[] }>>('vyasa:rule-list', { root }),
      ipc.invoke<Env<{ results: RuleResult[] }>>('vyasa:rule-results', { root }),
      ipc.invoke<Env<{ runs: RuleRun[] }>>('vyasa:rule-runs', { root, limit: 20 })
    ]);
    setLoading(false);
    const failed = [a, b, c].find((x) => !x.isSuccess);
    setError(failed ? failed.statusMessage || t['common.error'] : '');
    setRules(a.data?.data?.rules ?? []); setResults(b.data?.data?.results ?? []); setRuns(c.data?.data?.runs ?? []);
  }, [root]);
  useEffect(() => { void load(); }, [load, refreshKey]);

  const approved = rules.filter((r) => r.status === 'approved');
  const verdictChip = (r: RuleResult): React.JSX.Element => {
    const unknown = !r.submitted_at;
    return <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
      <Chip size="small" color={unknown ? 'default' : r.verdict === 'pass' ? 'success' : r.verdict === 'fail' ? 'error' : 'default'} label={unknown ? t['rules.notRun'] : t['dash.' + r.verdict]} />
      {!unknown && <Chip size="small" variant="outlined" label={t['rules.agentMade']} />}
      {r.stale && <Chip size="small" color="warning" variant="outlined" label={t['rules.stale']} />}
      {r.outdated && <Chip size="small" color="warning" variant="outlined" label={t['rules.outdated']} />}
    </Stack>;
  };
  const counts = useMemo(() => approved.map((rule) => {
    const mine = results.filter((r) => r.rule_id === rule.id);
    const settled = mine.filter((r) => r.submitted_at && !r.stale && !r.outdated);
    return { rule, pass: settled.filter((r) => r.verdict === 'pass').length, fail: settled.filter((r) => r.verdict === 'fail').length, other: mine.length - settled.filter((r) => r.verdict !== 'unknown').length };
  }), [approved.length, results]);

  return <Stack spacing={2}>
    <TextField select size="small" label={t['workspace.select']} value={root} onChange={(e) => setRoot(e.target.value)} sx={{ maxWidth: 420 }}>
      {workspaces.map((w) => <MenuItem key={w.root} value={w.root}>{w.name ? `${w.name} — ${w.root}` : w.root}</MenuItem>)}
    </TextField>
    <Typography variant="body2" color="text.secondary">{t['rules.tabHint']}</Typography>
    {loading && <CircularProgress size={22} aria-label={t['common.loading']} />}
    {error && <Alert severity="error">{error}</Alert>}
    {!loading && !error && !approved.length && <Typography color="text.secondary">{t['rules.tabNone']}</Typography>}
    {counts.length > 0 && <Paper variant="outlined" sx={{ overflowX: 'auto' }}>
      <Table size="small" aria-label={t['rules.title']}>
        <TableHead><TableRow><TableCell>{t['dash.rule']}</TableCell><TableCell align="right">{t['dash.pass']}</TableCell><TableCell align="right">{t['dash.fail']}</TableCell><TableCell align="right">{t['rules.unsettled']}</TableCell></TableRow></TableHead>
        <TableBody>{counts.map((c) => <TableRow key={c.rule.id}><TableCell>{c.rule.title}</TableCell><TableCell align="right">{c.pass}</TableCell><TableCell align="right">{c.fail}</TableCell><TableCell align="right">{c.other}</TableCell></TableRow>)}</TableBody>
      </Table>
    </Paper>}
    {approved.length > 0 && <Paper variant="outlined" sx={{ overflowX: 'auto' }}>
      <Table size="small" aria-label={t['rules.results']}>
        <TableHead><TableRow><TableCell>{t['rules.repository']}</TableCell><TableCell>{t['dash.rule']}</TableCell><TableCell>{t['rules.verdict']}</TableCell><TableCell>{t['rules.agent']}</TableCell></TableRow></TableHead>
        <TableBody>{results.filter((r) => approved.some((a) => a.id === r.rule_id)).map((r) => {
          const key = `${r.rule_id}:${r.project_id}`; const title = approved.find((a) => a.id === r.rule_id)?.title ?? r.rule_id;
          return <React.Fragment key={key}>
            <TableRow hover={r.findings.length > 0} onClick={r.findings.length ? () => setOpenRow(openRow === key ? '' : key) : undefined} sx={r.findings.length ? { cursor: 'pointer' } : undefined}>
              <TableCell>{names.get(r.project_id) ?? r.project_id}</TableCell><TableCell>{title}</TableCell><TableCell>{verdictChip(r)}</TableCell><TableCell>{r.agent ?? ''}</TableCell>
            </TableRow>
            {r.findings.length > 0 && <TableRow><TableCell colSpan={4} sx={{ py: 0, borderBottom: openRow === key ? undefined : 'none' }}>
              <Collapse in={openRow === key} unmountOnExit><Box sx={{ py: 1 }}>{r.findings.map((f, i) => <Box key={i} sx={{ mb: 1 }}>
                <Typography variant="body2" fontWeight={600}>{t['dash.sev.' + f.severity]}: {f.title}</Typography>
                {f.location && <Typography variant="caption" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>{f.location}</Typography>}
                {f.evidence && <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>{f.evidence}</Typography>}
                {f.recommendation && <Typography variant="body2" color="text.secondary">{f.recommendation}</Typography>}
              </Box>)}</Box></Collapse></TableCell></TableRow>}
          </React.Fragment>;
        })}</TableBody>
      </Table>
    </Paper>}
    {runs.length > 0 && <Paper variant="outlined" sx={{ p: 2 }}>
      <Typography variant="subtitle2" gutterBottom>{t['rules.recentRuns']}</Typography>
      {runs.map((r) => <Typography key={r.run_id} variant="body2" color="text.secondary">{`${r.kind === 'author' ? t['rules.draftRun'] : `${rules.find((x) => x.id === r.rule_id)?.title ?? r.rule_id} · ${r.display_name ?? r.project_id}`} — ${t['rules.run.' + r.state]} (${r.agent})`}</Typography>)}
    </Paper>}
  </Stack>;
}
