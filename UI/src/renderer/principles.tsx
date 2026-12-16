// Guidelines: what each layer intends per aspect, in numbered versions kept in Vyasa. No repository is written to; apps move versions only with a director.
import React, { useEffect, useState } from 'react';
import { useLanguage } from '@nikhilvijayakumar/prati';
import { Alert, Box, Button, Card, CardContent, Checkbox, Chip, FormControlLabel, IconButton, MenuItem, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import { IpcService } from '@nikhilvijayakumar/astra';
import { Tab, Tabs } from '@mui/material';
import { Chat } from './chat';
import { GuidelineReview } from './guideline-review';
import { Proposals } from './proposals';
import { FlowPicker } from './repo-page';
import { chatLine, leadOf } from './rules/model';
import { typeWhenReady } from './rules/queue';
import { backend, useLoad } from './studio/api';

type Layer = 'common' | 'language' | 'framework' | 'product';
type Check = 'code' | 'graph' | 'judgement';
interface Source { id: string; name: string; layer: Layer; repo: string }
interface Rule { id: string; title: string }
interface Fields { intent: string; principles: { text: string; check: Check; rule?: string; partly?: boolean }[]; good: string; bad: string }
interface Shown { version: number; hash: string; fields: Fields; inherited: (Fields & { name: string; version: number; latest: number })[] }

const ipc = new IpcService();

const FLOWS = ['Guideline authoring', 'Guideline review', 'Guideline adoption'];
const OWN = { id: 'guidelines', name: 'Vyasa Guidelines' };
type Tabbed = 'library' | 'team' | 'workflow' | 'work' | 'chat' | 'proposals';
let lastTab: Tabbed = 'library';

/** Guidelines are worked on like any repository: team, workflow, runs, audit, chat and proposals, beside the guidelines themselves. */
export function Principles(): React.JSX.Element {
  const { literal: t } = useLanguage();
  const [tab, setTab] = useState<Tabbed>(lastTab);
  lastTab = tab;
  return <Stack spacing={2}>
    <Tabs value={tab} onChange={(_e, next: Tabbed) => setTab(next)} variant="scrollable">
      {(['library', 'team', 'workflow', 'work', 'chat', 'proposals'] as const).map((key) => <Tab key={key} value={key} label={t[key === 'library' ? 'nav.principles' : `repoPage.${key}`]} />)}
    </Tabs>
    {tab === 'library' && <Library />}
    {(tab === 'team' || tab === 'workflow') && <FlowPicker key={tab} view={tab} only={FLOWS} />}
    {tab === 'work' && <><GuidelineReview /><GuidelineAudit /></>}
    {tab === 'chat' && <Chat about={OWN} />}
    {tab === 'proposals' && <Proposals about={OWN} />}
  </Stack>;
}

/** The guideline audit, one aspect or all, of a chosen repository (or of the one given). */
export function GuidelineAudit({ repo, name }: { repo?: string; name?: string }): React.JSX.Element {
  const list = useLoad(() => backend<{ sources: Source[]; aspects: string[] }>('vyasa:principle-list', {}), []);
  const sources = repo ? [{ id: repo, name: name ?? repo, layer: 'product' as const, repo }] : (list.data?.sources ?? []).filter((s) => s.repo);
  if (list.error) return <Alert severity="warning">{list.error}</Alert>;
  return <Audit sources={sources} aspects={list.data?.aspects ?? []} initial={repo ?? ''} />;
}

// Asking an agent moves the window to Work; the choice is kept for the way back.
let kept: { layer: Layer; source: string; aspect: string } = { layer: 'framework', source: '', aspect: 'localization' };

function Library(): React.JSX.Element {
  const { literal: t } = useLanguage();
  const list = useLoad(() => backend<{ sources: Source[]; aspects: string[]; rules: Rule[] }>('vyasa:principle-list', {}), []);
  const [layer, setLayer] = useState<Layer>(kept.layer);
  const [source, setSource] = useState(kept.source);
  const [aspect, setAspect] = useState(kept.aspect);
  const choices = (list.data?.sources ?? []).filter((s) => s.layer === layer);
  const id = choices.some((s) => s.id === source) ? source : (choices.find((s) => s.name.toLowerCase() === 'prati') ?? choices[0])?.id ?? '';
  kept = { layer, source: id, aspect };
  const repo = choices.find((s) => s.id === id)?.repo ?? '';
  if (list.error) return <Alert severity="warning">{list.error}</Alert>;
  if (list.loading) return <Typography>{t['common.loading']}</Typography>;
  return <Stack spacing={2} sx={{ maxWidth: 900 }}>
    <ToggleButtonGroup exclusive size="small" value={layer} onChange={(_e, next: Layer | null) => { if (next) setLayer(next); }} aria-label={t['principles.scope']}>
      {(['common', 'language', 'framework', 'product'] as const).map((l) => <ToggleButton key={l} value={l}>{t[`principles.layer.${l}`]}</ToggleButton>)}
    </ToggleButtonGroup>
    <Stack direction="row" spacing={2}>
      <TextField select fullWidth size="small" label={t[`principles.layer.${layer}`]} value={id} onChange={(e) => setSource(e.target.value)} disabled={!choices.length}>
        {choices.map((s) => <MenuItem key={s.id} value={s.id}>{s.name}</MenuItem>)}
      </TextField>
      <TextField select fullWidth size="small" label={t['principles.aspect']} value={aspect} onChange={(e) => setAspect(e.target.value)}>
        {list.data?.aspects.map((a) => <MenuItem key={a} value={a}>{t[`principles.aspect.${a}`]}</MenuItem>)}
      </TextField>
    </Stack>
    {id ? <Editor key={`${id}/${aspect}`} projectId={id} aspect={aspect} rules={list.data?.rules ?? []} /> : <Alert severity="info">{t['principles.noSource']}</Alert>}
    {id && <LeadChat key={`chat/${id}/${aspect}`} scope={id} repo={repo || (list.data?.sources.find((s) => s.repo)?.repo ?? '')} aspect={aspect} />}
    {repo && <References key={`ref/${id}/${aspect}`} projectId={id} aspect={aspect} />}
  </Stack>;
}

function Editor({ projectId, aspect, rules }: { projectId: string; aspect: string; rules: Rule[] }): React.JSX.Element {
  const { literal: t } = useLanguage();
  const [shown, setShown] = useState<Shown | null>(null);
  const [draft, setDraft] = useState<Fields | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const run = async (channel: string, input: Record<string, unknown>): Promise<void> => {
    setBusy(true); setError('');
    try {
      const next = await backend<Shown>(channel, { id: projectId, aspect, ...input });
      setShown(next); setDraft(next.fields);
    } catch (e) { setError((e as Error).message); }
    setBusy(false);
  };
  useEffect(() => { void run('vyasa:principle-get', {}); }, []); // eslint-disable-line react-hooks/exhaustive-deps -- remounted per repository and aspect
  if (!shown || !draft) return error ? <Alert severity="error">{error}</Alert> : <Typography>{t['common.loading']}</Typography>;

  const dirty = JSON.stringify(draft) !== JSON.stringify(shown.fields);
  const item = (index: number, change: Partial<Fields['principles'][number]>): void =>
    setDraft({ ...draft, principles: draft.principles.map((p, i) => (i === index ? { ...p, ...change } : p)) });
  const area = (key: 'intent' | 'good' | 'bad'): React.JSX.Element =>
    <TextField multiline minRows={2} fullWidth label={t[`principles.${key}`]} value={draft[key]} onChange={(e) => setDraft({ ...draft, [key]: e.target.value })} />;

  return <Card><CardContent><Stack spacing={2}>
    {shown.inherited.map((f) => <Alert key={f.name} severity="info" icon={false}>
      <Typography variant="subtitle2">{`${t['principles.inherited']}: ${f.name} · ${t['principles.version']} ${f.version}${f.version < f.latest ? ` (${t['principles.latest']} ${f.latest})` : ''}`}</Typography>
      {f.principles.map((p, index) => <Typography key={index} variant="body2">{`${index + 1}. ${p.text}`}</Typography>)}
    </Alert>)}
    <Box><Chip size="small" color={shown.version ? 'success' : 'default'} label={shown.version ? `${t['principles.version']} ${shown.version}` : t['principles.notWritten']} /></Box>
    {error && <Alert severity="error" onClose={() => setError('')}>{error}</Alert>}
    {area('intent')}
    {draft.principles.map((p, index) => <Stack key={index} direction="row" spacing={1} alignItems="center">
      <TextField fullWidth size="small" label={`${t['principles.principle']} ${index + 1}`} value={p.text} onChange={(e) => item(index, { text: e.target.value })} />
      <TextField select size="small" label={t['principles.check']} value={p.check} sx={{ width: 160 }} onChange={(e) => item(index, { check: e.target.value as Check })}>
        {(['code', 'graph', 'judgement'] as const).map((c) => <MenuItem key={c} value={c}>{t[`principles.check.${c}`]}</MenuItem>)}
      </TextField>
      {p.check !== 'judgement' && <TextField select size="small" label={t['principles.rule']} value={p.rule ?? ''} sx={{ width: 240 }} onChange={(e) => item(index, { rule: e.target.value })}>
        <MenuItem value="">{t['principles.noRule']}</MenuItem>
        {p.rule && !rules.some((r) => r.id === p.rule) && <MenuItem value={p.rule}>{p.rule}</MenuItem>}
        {rules.map((r) => <MenuItem key={r.id} value={r.id}>{`${r.id} · ${r.title}`}</MenuItem>)}
      </TextField>}
      {p.check !== 'judgement' && p.rule && <FormControlLabel label={t['principles.partly']} control={<Checkbox size="small" checked={Boolean(p.partly)} onChange={(e) => item(index, { partly: e.target.checked })} />} />}
      <IconButton aria-label={`${t['principles.remove']} ${index + 1}`} onClick={() => setDraft({ ...draft, principles: draft.principles.filter((_p, i) => i !== index) })}><DeleteOutlineIcon fontSize="small" /></IconButton>
    </Stack>)}
    <Button sx={{ alignSelf: 'flex-start' }} onClick={() => setDraft({ ...draft, principles: [...draft.principles, { text: '', check: 'judgement', rule: '', partly: false }] })}>{t['principles.add']}</Button>
    {area('good')}
    {area('bad')}
    <Stack direction="row" spacing={1}>
      <Button variant="contained" disabled={busy || !dirty} onClick={() => void run('vyasa:principle-save', { fields: draft, baseHash: shown.hash })}>{t['principles.publish']}</Button>
    </Stack>
  </Stack></CardContent></Card>;
}

function LeadChat({ scope, repo, aspect }: { scope: string; repo: string; aspect: string }): React.JSX.Element {
  const { literal: t } = useLanguage();
  const agents = useLoad(async () => (await ipc.invoke<{ id: string; label: string }[]>('terminal:agents')).data ?? [], []);
  const [chosen, setChosen] = useState('');
  const [error, setError] = useState('');
  const agent = chosen || agents.data?.[0]?.id || '';
  const ask = async (): Promise<void> => {
    setError('');
    const opened = await ipc.invoke<{ id: string }>('terminal:start', { agent, projectId: repo, title: leadOf(scope, aspect) });
    if (!opened.isSuccess || !opened.data) { setError(opened.statusMessage || 'Request failed'); return; }
    const launcher = (await ipc.invoke<{ path: string }>('vyasa:backend-info')).data?.path || 'vyasa';
    typeWhenReady(opened.data.id, chatLine(launcher, leadOf(scope, aspect), scope, aspect));
  };
  return <Card><CardContent><Stack spacing={1}>
    <Typography variant="h6">{`${t['principles.team']}: ${leadOf(scope, aspect)}`}</Typography>
    <Typography variant="body2" color="text.secondary">{t['principles.teamHelp']}</Typography>
    {error && <Alert severity="error">{error}</Alert>}
    <Stack direction="row" spacing={1}>
      <TextField select size="small" label={t['principles.agent']} value={agent} onChange={(e) => setChosen(e.target.value)} sx={{ minWidth: 200 }}>
        {(agents.data ?? []).map((a) => <MenuItem key={a.id} value={a.id}>{a.label}</MenuItem>)}
      </TextField>
      <Button variant="outlined" disabled={!agent || !repo} onClick={() => void ask()}>{t['principles.ask']}</Button>
    </Stack>
  </Stack></CardContent></Card>;
}

function References({ projectId, aspect }: { projectId: string; aspect: string }): React.JSX.Element {
  const { literal: t } = useLanguage();
  const { data, error } = useLoad(() => backend<{ documents: { path: string; text: string }[] }>('vyasa:principle-references', { id: projectId, aspect }), []);
  const [open, setOpen] = useState('');
  return <Card><CardContent><Stack spacing={1}>
    <Typography variant="h6">{t['principles.reference']}</Typography>
    {error && <Alert severity="error">{error}</Alert>}
    {data && !data.documents.length && <Typography variant="body2" color="text.secondary">{t['principles.noReference']}</Typography>}
    {data?.documents.map((d) => <Box key={d.path}>
      <Button size="small" aria-expanded={open === d.path} onClick={() => setOpen(open === d.path ? '' : d.path)} sx={{ textTransform: 'none' }}>{d.path}</Button>
      {open === d.path && <Box component="pre" sx={{ whiteSpace: 'pre-wrap', fontSize: 13, m: 0, p: 1 }}>{d.text}</Box>}
    </Box>)}
  </Stack></CardContent></Card>;
}

interface Result { aspect: string; source: string; version: number; latest: number; principles: { number: number; text: string; status: 'pass' | 'fail' | 'needs review' | 'not checked'; total: number; findings: { location: string; evidence: string }[] }[] }
interface Report { results: Result[]; unlocked: string[]; skipped: string[]; truncated: boolean }
const COLOURS = { pass: 'success', fail: 'error', 'needs review': 'warning', 'not checked': 'default' } as const;

function Audit({ sources, aspects, initial }: { sources: Source[]; aspects: string[]; initial: string }): React.JSX.Element {
  const { literal: t } = useLanguage();
  const [aspect, setAspect] = useState('design');
  const [target, setTarget] = useState(initial);
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const run = async (only: string): Promise<void> => {
    setBusy(true); setError(''); setReport(null);
    try { setReport(await backend<Report>('vyasa:principle-audit', { id: target, aspect: only })); } catch (e) { setError((e as Error).message); }
    setBusy(false);
  };
  return <Card><CardContent><Stack spacing={1.5}>
    <Typography variant="h6">{t['principles.audit']}</Typography>
    <Typography variant="body2" color="text.secondary">{t['principles.auditHelp']}</Typography>
    <TextField select size="small" label={t['principles.target']} value={sources.some((s) => s.repo === target) ? target : ''} onChange={(e) => { setTarget(e.target.value); setReport(null); }}>
      {sources.map((s) => <MenuItem key={s.repo} value={s.repo}>{s.name}</MenuItem>)}
    </TextField>
    <TextField select size="small" label={t['principles.aspect']} value={aspects.includes(aspect) ? aspect : ''} onChange={(e) => { setAspect(e.target.value); setReport(null); }}>
      {aspects.map((a) => <MenuItem key={a} value={a}>{t[`principles.aspect.${a}`]}</MenuItem>)}
    </TextField>
    <Stack direction="row" spacing={1}>
      <Button variant="contained" disabled={busy || !target} onClick={() => void run(aspect)}>{t['principles.runAspect']}</Button>
      <Button variant="outlined" disabled={busy || !target} onClick={() => void run('')}>{t['principles.runAll']}</Button>
    </Stack>
    {busy && <Typography>{t['common.loading']}</Typography>}
    {error && <Alert severity="error">{error}</Alert>}
    {report && (report.skipped.length > 0 || report.truncated) && <Alert severity="warning">{t['principles.incomplete']}</Alert>}
    {report?.results.map((r) => <Box key={`${r.aspect}/${r.source}`}>
      <Typography variant="subtitle2">{`${t[`principles.aspect.${r.aspect}`]} · ${r.source} · ${t['principles.version']} ${r.version}${r.version < r.latest ? ` (${t['principles.latest']} ${r.latest})` : ''}`}</Typography>
      {r.principles.map((p) => <Box key={p.number} sx={{ mt: 1 }}>
        <Chip size="small" color={COLOURS[p.status]} label={t[`principles.status.${p.status}`]} sx={{ mr: 1 }} />
        <Typography component="span" variant="body2">{`${p.number}. ${p.text}`}</Typography>
        {p.total > 0 && <Typography variant="caption" display="block">{`${p.total} ${t['principles.findings']}`}</Typography>}
        {p.findings.map((f, index) => <Typography key={index} variant="caption" display="block" sx={{ fontFamily: 'monospace', wordBreak: 'break-all' }}>{`${f.location}  ${f.evidence}`}</Typography>)}
      </Box>)}
    </Box>)}
    {report && report.unlocked.length > 0 && <Typography variant="body2" color="text.secondary">{`${t['principles.unlocked']}: ${report.unlocked.map((a) => t[`principles.aspect.${a}`]).join(', ')}`}</Typography>}
  </Stack></CardContent></Card>;
}
