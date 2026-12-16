// One repository, of a product or a workspace: its team, its workflows stage by stage, its work and how to run it, chat and proposals.
// Laid out like the creative apps' division page.
import React, { useState } from 'react';
import { useLanguage } from '@nikhilvijayakumar/prati';
import { Alert, Box, Button, Card, CardActionArea, CardContent, Chip, MenuItem, Stack, Step, StepButton, Stepper, Tab, Tabs, TextField, Typography } from '@mui/material';
import { Chat } from './chat';
import { GuidelineAudit } from './principles';
import { Proposals } from './proposals';
import { backend, hosted, studio, useLoad } from './studio/api';
import { RepoWork } from './studio/RepoWork';

interface Flow { id: string; name: string; status: string; kind?: string; description?: string }
interface FlowStep { order: number; key: string; title: string; stage: string; stageId: string; role: string; team: string; dependsOn: string[]; objective: string; who: { id: string; name: string } | null }
interface Stage { name: string; steps: FlowStep[] }

/** The workflow's named stages; a workflow without stages is read in rounds: a step's round follows the last step it waits for. */
export function stagesOf(steps: FlowStep[], round: string): Stage[] {
  const depth = new Map<string, number>();
  const at = (key: string, seen: Set<string> = new Set()): number => {
    const known = depth.get(key);
    if (known !== undefined) return known;
    if (seen.has(key)) return 0; // a cycle cannot be run; do not recurse on it
    const step = steps.find((s) => s.key === key);
    const value = step ? 1 + Math.max(0, ...step.dependsOn.map((d) => at(d, new Set(seen).add(key)))) : 0;
    depth.set(key, value);
    return value;
  };
  const named = steps.every((s) => s.stage);
  const found = new Map<string, FlowStep[]>();
  for (const step of [...steps].sort((a, b) => (named ? a.order - b.order : at(a.key) - at(b.key) || a.order - b.order))) {
    const name = named ? step.stage : `${round} ${at(step.key)}`;
    found.set(name, [...(found.get(name) ?? []), step]);
  }
  return [...found].map(([name, list]) => ({ name, steps: list }));
}

const people = (steps: FlowStep[]): number => new Set(steps.map((s) => s.who?.id).filter(Boolean)).size;

const activeFlows = async (): Promise<Flow[]> => (hosted() ? (await studio<{ items: Flow[] }>('workflowList')).items.filter((w) => w.status === 'active').sort((a, b) => a.name.localeCompare(b.name)) : []);

/** A workflow chooser with its team (`team`) or its stages and steps (`workflow`). `only` narrows the choice. */
export function FlowPicker({ view, only }: { view: 'team' | 'workflow'; only?: string[] }): React.JSX.Element {
  const { literal: t } = useLanguage();
  const [picked, setPicked] = useState('');
  const flows = useLoad(async () => (await activeFlows()).filter((w) => !only || only.includes(w.name)), []);
  const workflowId = picked || flows.data?.[0]?.id || '';
  const flow = flows.data?.find((w) => w.id === workflowId);
  if (!hosted()) return <Alert severity="info">{t['guideline.review.hosted']}</Alert>;
  return <Stack spacing={2}>
    {flows.error && <Alert severity="error">{flows.error}</Alert>}
    <TextField select size="small" label={t['flows.workflow']} value={workflowId} onChange={(e) => setPicked(e.target.value)} sx={{ maxWidth: 520 }}>
      {(flows.data ?? []).map((w) => <MenuItem key={w.id} value={w.id}>{w.name}</MenuItem>)}
    </TextField>
    {flow?.description && <Typography variant="body2">{flow.description}</Typography>}
    {workflowId && <FlowView key={`${view}/${workflowId}`} workflowId={workflowId} view={view} />}
  </Stack>;
}

/** What to check once the work is done: pick one or more audits. An audit workflow reports and changes nothing; the guideline audit checks the code rules. */
function AuditChips({ id, name }: { id: string; name: string }): React.JSX.Element {
  const { literal: t } = useLanguage();
  const flows = useLoad(async () => (await activeFlows()).filter((w) => w.kind === 'audit'), []);
  const [chosen, setChosen] = useState<string[]>([]);
  const [guidelines, setGuidelines] = useState(false);
  const [busy, setBusy] = useState(false);
  const report = async (): Promise<void> => {
    setBusy(true); setMessage(null);
    try {
      const made = await backend<{ path: string; branch: string; committed: boolean }>('vyasa:principle-report', id);
      setMessage({ severity: 'success', text: `${made.committed ? t['repoPage.reportDone'] : t['repoPage.reportSame']} ${made.branch}: ${made.path}` });
    } catch (e) { setMessage({ severity: 'error', text: (e as Error).message }); }
    setBusy(false);
  };
  const [message, setMessage] = useState<{ severity: 'error' | 'info' | 'success'; text: string } | null>(null);
  const toggle = (flowId: string): void => setChosen((old) => (old.includes(flowId) ? old.filter((x) => x !== flowId) : [...old, flowId]));
  const run = async (): Promise<void> => {
    setBusy(true); setMessage(null);
    try {
      const divisions = await studio<{ items: { id: string; name: string }[] }>('divisionList');
      const division = divisions.items.find((d) => d.name === 'Vyasa Engineering') ?? divisions.items[0];
      for (const flow of (flows.data ?? []).filter((w) => chosen.includes(w.id))) {
        // read again each time: the first audit of a repository makes its project
        const view = await backend<{ path: string; studioProject: string }>('vyasa:delivery-view', { id, user: 'audits' });
        const made = await studio<{ projectId?: string }>('repoWork', { projectId: view.studioProject || undefined, name, divisionId: division?.id, workflowId: flow.id,
          title: `${flow.name} ${new Date().toISOString().slice(0, 10)}`, description: `Repository: ${view.path}\nAudit only: report, change nothing.` });
        if (!made.projectId) { setMessage({ severity: 'info', text: t['flows.approval'] }); continue; }
        if (made.projectId !== view.studioProject) await backend('vyasa:delivery-link', { id, studioProject: made.projectId });
        setMessage({ severity: 'success', text: t['repoPage.auditsAdded'] });
      }
      setChosen([]);
    } catch (e) { setMessage({ severity: 'error', text: (e as Error).message }); }
    setBusy(false);
  };
  return <Stack spacing={1.5}>
    <Typography variant="subtitle2">{t['repoPage.audits']}</Typography>
    {flows.error && <Alert severity="error">{flows.error}</Alert>}
    <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap alignItems="center">
      {(flows.data ?? []).map((w) => <Chip key={w.id} label={w.name} color={chosen.includes(w.id) ? 'primary' : 'default'} variant={chosen.includes(w.id) ? 'filled' : 'outlined'}
        aria-pressed={chosen.includes(w.id)} onClick={() => toggle(w.id)} />)}
      <Chip label={t['repoPage.guidelineAudit']} color={guidelines ? 'primary' : 'default'} variant={guidelines ? 'filled' : 'outlined'} aria-pressed={guidelines} onClick={() => setGuidelines(!guidelines)} />
      <Button variant="contained" disabled={busy || !chosen.length} onClick={() => void run()}>{t['repoPage.runAudits']}</Button>
      <Button variant="outlined" disabled={busy} onClick={() => void report()}>{t['repoPage.report']}</Button>
    </Stack>
    {message && <Alert severity={message.severity}>{message.text}</Alert>}
    {guidelines && <GuidelineAudit repo={id} name={name} />}
  </Stack>;
}

type Tabbed = 'team' | 'workflow' | 'work' | 'chat' | 'proposals';

export function RepoPage({ id, name, onBack, start }: { id: string; name: string; onBack?: () => void; start?: React.ReactNode }): React.JSX.Element {
  const { literal: t } = useLanguage();
  const [tab, setTab] = useState<Tabbed>('team');
  return <Stack spacing={2}>
    <Stack direction="row" spacing={2} alignItems="center">
      {onBack && <Button onClick={onBack}>{`← ${t['repoPage.back']}`}</Button>}
      <Typography variant="h6">{name}</Typography>
    </Stack>
    <Tabs value={tab} onChange={(_e, next: Tabbed) => setTab(next)} variant="scrollable">
      {(['team', 'workflow', 'work', 'chat', 'proposals'] as const).map((key) => <Tab key={key} value={key} label={t[`repoPage.${key}`]} />)}
    </Tabs>
    {(tab === 'team' || tab === 'workflow') && <FlowPicker key={tab} view={tab} />}
    {tab === 'work' && <>{start}{!start && <RepoWork key={id} id={id} name={name} finished={<AuditChips id={id} name={name} />} />}</>}
    {tab === 'chat' && <Chat about={{ id, name }} />}
    {tab === 'proposals' && <Proposals about={{ id, name }} />}
  </Stack>;
}

function FlowView({ workflowId, view }: { workflowId: string; view: 'team' | 'workflow' }): React.JSX.Element {
  const { literal: t } = useLanguage();
  // the people come from the division asked about
  const { data, error } = useLoad(async () => {
    const divisions = await studio<{ items: { id: string; name: string }[] }>('divisionList');
    const division = divisions.items.find((d) => d.name === 'Vyasa Engineering') ?? divisions.items[0];
    return studio<{ steps: FlowStep[] }>('workflowShow', { workflowId, divisionId: division?.id });
  }, [workflowId]);
  const [chosen, setChosen] = useState(0);
  if (error) return <Alert severity="error">{error}</Alert>;
  if (!data) return <Typography>{t['common.loading']}</Typography>;
  const stages = stagesOf(data.steps, t['repoPage.round']);
  const title = (key: string): string => data.steps.find((s) => s.key === key)?.title ?? key;
  const stage = stages[Math.min(chosen, stages.length - 1)];
  const badge = (n: number): React.JSX.Element => <Box sx={{ width: 28, height: 28, borderRadius: '50%', bgcolor: 'primary.main', color: 'primary.contrastText', display: 'grid', placeItems: 'center', flexShrink: 0 }}>{n}</Box>;

  if (view === 'team') {
    const departments = new Set(data.steps.map((s) => s.team).filter(Boolean));
    return <Stack spacing={2}>
      <Typography variant="body2">{t['repoPage.summary'].replace('{people}', String(people(data.steps))).replace('{departments}', String(departments.size)).replace('{stages}', String(stages.length)).replace('{steps}', String(data.steps.length))}</Typography>
      <Typography variant="overline">{t['repoPage.moves']}</Typography>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: 1.5 }}>
        {stages.map((s, i) => <Card key={s.name} variant="outlined"><CardContent>
          <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>{badge(i + 1)}<Typography variant="subtitle2">{s.name}</Typography></Stack>
          {s.steps.map((x) => <Typography key={x.key} variant="body2">{`${x.who?.name ?? t['flows.unassigned']} · ${x.role}`}</Typography>)}
          <Typography variant="caption" color="primary" fontWeight={700}>{t['repoPage.people'].replace('{n}', String(people(s.steps)))}</Typography>
        </CardContent></Card>)}
      </Box>
    </Stack>;
  }
  return <Stack spacing={2}>
    <Stepper nonLinear activeStep={chosen} alternativeLabel sx={{ overflowX: 'auto' }}>
      {stages.map((s, i) => <Step key={s.name}><StepButton onClick={() => setChosen(i)} optional={<Typography variant="caption" display="block" textAlign="center">{s.steps.length}</Typography>}>{s.name}</StepButton></Step>)}
    </Stepper>
    {stage && <>
      <Alert severity="info" icon={false}>{`${Math.min(chosen, stages.length - 1) + 1}. ${stage.name} · ${t['repoPage.stepCount'].replace('{n}', String(stage.steps.length))}`}</Alert>
      {stage.steps.map((s, i) => <Card key={s.key} variant="outlined"><CardActionArea component="div"><CardContent>
        <Stack direction="row" spacing={1.5}>
          {badge(i + 1)}
          <Box>
            <Typography variant="subtitle2">{s.title}</Typography>
            <Typography variant="body2">{`${s.who?.name ?? t['flows.unassigned']} · ${s.role}`}</Typography>
            <Typography variant="body2" color="text.secondary">{s.objective}</Typography>
            {s.dependsOn.length > 0 && <Typography variant="caption" color="text.secondary">{`${t['flows.after']} ${s.dependsOn.map(title).join(', ')}`}</Typography>}
          </Box>
        </Stack>
      </CardContent></CardActionArea></Card>)}
    </>}
  </Stack>;
}
