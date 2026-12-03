import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Box, Button, Chip, CircularProgress, Collapse, MenuItem, Paper, Stack, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography } from '@mui/material';
import { IpcService } from '@nikhilvijayakumar/astra';
import { useLanguage } from '@nikhilvijayakumar/prati';
import type { WorkspaceOption } from '../analysis/filter-fields';
import { WorkflowView } from './WorkflowView';
import { coverage, type RuleResult, type RuleRun, type WorkspaceRule } from './model';

const ipc = new IpcService();
type Env<T> = { data: T };

/** The detail analysis of a workspace's own rules: its brief, each rule with its workflow and how far it has been verified, the results per repository and recent runs.
 *  Every result is agent-made: stale, outdated and never-run ones are labelled, never shown as a pass. */
export function RulesTab({ workspaces, names, refreshKey }: { workspaces: WorkspaceOption[]; names: Map<string, string>; refreshKey: number }): React.JSX.Element {
  const { literal: t } = useLanguage();
  const [root, setRoot] = useState(workspaces[0]?.root ?? '');
  const [rules, setRules] = useState<WorkspaceRule[]>([]);
  const [results, setResults] = useState<RuleResult[]>([]);
  const [runs, setRuns] = useState<RuleRun[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [openRow, setOpenRow] = useState('');
  const [openFlow, setOpenFlow] = useState('');
  useEffect(() => { if (!root && workspaces[0]) setRoot(workspaces[0].root); }, [workspaces, root]);
  const workspace = workspaces.find((w) => w.root === root);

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

  const shown = rules.filter((r) => r.status !== 'invalid');
  const approved = rules.filter((r) => r.status === 'approved');
  const verdictChip = (r: RuleResult): React.JSX.Element => {
    const unknown = !r.submitted_at;
    return <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
      <Chip size="small" color={unknown ? 'default' : r.verdict === 'pass' ? 'success' : r.verdict === 'fail' ? 'error' : 'default'} label={unknown ? t['rules.notRun'] : r.verdict === 'skipped' ? t['rules.skipped'] : t['dash.' + r.verdict]} />
      {!unknown && <Chip size="small" variant="outlined" label={t['rules.agentMade']} />}
      {r.stale && <Chip size="small" color="warning" variant="outlined" label={t['rules.stale']} />}
      {r.outdated && <Chip size="small" color="warning" variant="outlined" label={t['rules.outdated']} />}
    </Stack>;
  };

  return <Stack spacing={2}>
    <TextField select size="small" label={t['workspace.select']} value={root} onChange={(e) => setRoot(e.target.value)} sx={{ maxWidth: 420 }}>
      {workspaces.map((w) => <MenuItem key={w.root} value={w.root}>{w.name ? `${w.name} — ${w.root}` : w.root}</MenuItem>)}
    </TextField>
    <Typography variant="body2" color="text.secondary">{t['rules.tabHint']}</Typography>
    {loading && <CircularProgress size={22} aria-label={t['common.loading']} />}
    {error && <Alert severity="error">{error}</Alert>}

    <Paper variant="outlined" sx={{ p: 2 }}>
      <Typography variant="subtitle1" fontWeight={600} gutterBottom>{t['brief.title']}</Typography>
      {!workspace?.focus && !workspace?.look_for && !(workspace?.agents?.length) && <Typography color="text.secondary">{t['rules.briefEmpty']}</Typography>}
      {workspace?.focus && <Box sx={{ mb: 1 }}><Typography variant="caption" color="text.secondary">{t['brief.focus']}</Typography><Typography sx={{ whiteSpace: 'pre-wrap' }}>{workspace.focus}</Typography></Box>}
      {workspace?.look_for && <Box sx={{ mb: 1 }}><Typography variant="caption" color="text.secondary">{t['brief.lookFor']}</Typography><Typography sx={{ whiteSpace: 'pre-wrap' }}>{workspace.look_for}</Typography></Box>}
      {(workspace?.agents?.length ?? 0) > 0 && <Stack direction="row" spacing={0.5} alignItems="center" flexWrap="wrap" useFlexGap><Typography variant="caption" color="text.secondary" sx={{ mr: 1 }}>{t['brief.agents']}</Typography>{workspace!.agents!.map((a) => <Chip key={a} size="small" label={a} />)}</Stack>}
    </Paper>

    {!loading && !error && !shown.length && <Typography color="text.secondary">{t['rules.tabNone']}</Typography>}
    {shown.map((rule) => {
      const c = coverage(rule.id, results);
      const isApproved = rule.status === 'approved';
      return <Paper key={rule.id} variant="outlined" sx={{ p: 2 }}>
        <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
          <Typography variant="subtitle1" fontWeight={600} sx={{ flex: 1, minWidth: 0 }}>{rule.title}</Typography>
          <Chip size="small" variant="outlined" label={t['dash.sev.' + rule.severity]} />
          <Chip size="small" color={isApproved ? 'success' : 'warning'} label={t['rules.status.' + rule.status]} />
          <Button size="small" onClick={() => setOpenFlow(openFlow === rule.id ? '' : rule.id)}>{openFlow === rule.id ? t['rules.hideWorkflow'] : t['rules.showWorkflow']}</Button>
        </Stack>
        <Stack direction="row" spacing={0.5} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mt: 0.5 }}>
          <Typography variant="caption" color="text.secondary" sx={{ mr: 1 }}>{t['rule.appliesTitle']}</Typography>
          {(rule.applies_to.length ? rule.applies_to : [t['rule.appliesAllShort']]).map((a) => <Chip key={a} size="small" variant="outlined" label={a} />)}
          <Typography variant="caption" color="text.secondary" sx={{ ml: 2 }}>{rule.agents.map((a) => a.role).join(' · ')}</Typography>
        </Stack>
        {isApproved ? <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mt: 1 }} aria-label={`${rule.title}: ${t['rules.coverage']}`}>
          <Chip size="small" color={c.applied === null ? 'default' : c.applied === 100 ? 'success' : 'warning'} label={c.applied === null ? t['rules.notVerified'] : t['rules.applied'].replace('{n}', String(c.applied))} />
          <Chip size="small" variant="outlined" label={`${t['rules.judged']}: ${c.judged}/${c.repositories}`} />
          <Chip size="small" variant="outlined" label={`${t['dash.pass']}: ${c.pass}`} />
          <Chip size="small" variant="outlined" label={`${t['dash.fail']}: ${c.fail}`} />
          {c.stale > 0 && <Chip size="small" color="warning" variant="outlined" label={`${t['rules.stale']}: ${c.stale}`} />}
          {c.outdated > 0 && <Chip size="small" color="warning" variant="outlined" label={`${t['rules.outdated']}: ${c.outdated}`} />}
          {c.skipped > 0 && <Chip size="small" variant="outlined" label={`${t['rules.skipped']}: ${c.skipped}`} />}
          {c.notRun > 0 && <Chip size="small" variant="outlined" label={`${t['rules.notRun']}: ${c.notRun}`} />}
        </Stack> : <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>{t['rules.draftNotRun']}</Typography>}
        <Collapse in={openFlow === rule.id} unmountOnExit><Box sx={{ mt: 2, maxWidth: 560 }}><WorkflowView agents={rule.agents} tasks={rule.tasks} title={`${t['rules.workflow']}: ${rule.title}`} /></Box></Collapse>
      </Paper>;
    })}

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
