// What each layer intends per aspect. Save writes the file in that repository; Lock approves the exact text audits will use.
import React, { useEffect, useState } from 'react';
import { useLanguage } from '@nikhilvijayakumar/prati';
import { Alert, Box, Button, Card, CardContent, Chip, IconButton, MenuItem, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import { IpcService } from '@nikhilvijayakumar/astra';
import { typeWhenReady } from './rules/queue';
import { backend, currentUser, useLoad } from './studio/api';

type Layer = 'company' | 'framework' | 'product';
type Check = 'code' | 'graph' | 'judgement';
interface Source { id: string; name: string; layer: Layer }
interface Fields { intent: string; principles: { text: string; check: Check }[]; good: string; bad: string }
interface Shown { path: string; hash: string; fields: Fields; inherited: (Fields & { name: string; version: number })[]; locked: { version: number; by: string; current: boolean } | null }

const ipc = new IpcService();

// Asking an agent moves the window to Work; the choice is kept for the way back.
let kept: { layer: Layer; source: string; aspect: string } = { layer: 'framework', source: '', aspect: 'localization' };

export function Principles(): React.JSX.Element {
  const { literal: t } = useLanguage();
  const list = useLoad(() => backend<{ sources: Source[]; aspects: string[] }>('vyasa:principle-list', {}), []);
  const [layer, setLayer] = useState<Layer>(kept.layer);
  const [source, setSource] = useState(kept.source);
  const [aspect, setAspect] = useState(kept.aspect);
  const choices = (list.data?.sources ?? []).filter((s) => s.layer === layer);
  const id = choices.some((s) => s.id === source) ? source : (choices.find((s) => s.name.toLowerCase() === 'prati') ?? choices[0])?.id ?? '';
  kept = { layer, source: id, aspect };
  if (list.error) return <Alert severity="warning">{list.error}</Alert>;
  if (list.loading) return <Typography>{t['common.loading']}</Typography>;
  return <Stack spacing={2} sx={{ maxWidth: 900 }}>
    <ToggleButtonGroup exclusive size="small" value={layer} onChange={(_e, next: Layer | null) => { if (next) setLayer(next); }} aria-label={t['principles.scope']}>
      {(['company', 'framework', 'product'] as const).map((l) => <ToggleButton key={l} value={l}>{t[`principles.layer.${l}`]}</ToggleButton>)}
    </ToggleButtonGroup>
    <Stack direction="row" spacing={2}>
      <TextField select fullWidth size="small" label={t[`principles.layer.${layer}`]} value={id} onChange={(e) => setSource(e.target.value)} disabled={!choices.length}>
        {choices.map((s) => <MenuItem key={s.id} value={s.id}>{s.name}</MenuItem>)}
      </TextField>
      <TextField select fullWidth size="small" label={t['principles.aspect']} value={aspect} onChange={(e) => setAspect(e.target.value)}>
        {list.data?.aspects.map((a) => <MenuItem key={a} value={a}>{t[`principles.aspect.${a}`]}</MenuItem>)}
      </TextField>
    </Stack>
    {id ? <Editor key={`${id}/${aspect}`} projectId={id} aspect={aspect} /> : <Alert severity="info">{t['principles.noSource']}</Alert>}
    {id && <Team key={`team/${id}/${aspect}`} projectId={id} aspect={aspect} />}
    {id && <References key={`ref/${id}/${aspect}`} projectId={id} aspect={aspect} />}
    <Audit sources={list.data?.sources ?? []} aspect={aspect} initial={id} />
  </Stack>;
}

function Editor({ projectId, aspect }: { projectId: string; aspect: string }): React.JSX.Element {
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
  const state = !shown.hash ? t['principles.notWritten'] : !shown.locked ? t['principles.draft']
    : `${t['principles.version']} ${shown.locked.version} · ${shown.locked.current ? t['principles.locked'] : t['principles.changed']}`;
  const area = (key: 'intent' | 'good' | 'bad'): React.JSX.Element =>
    <TextField multiline minRows={2} fullWidth label={t[`principles.${key}`]} value={draft[key]} onChange={(e) => setDraft({ ...draft, [key]: e.target.value })} />;

  return <Card><CardContent><Stack spacing={2}>
    {shown.inherited.map((f) => <Alert key={f.name} severity="info" icon={false}>
      <Typography variant="subtitle2">{`${t['principles.inherited']}: ${f.name} · ${t['principles.version']} ${f.version}`}</Typography>
      {f.principles.map((p, index) => <Typography key={index} variant="body2">{`${index + 1}. ${p.text}`}</Typography>)}
    </Alert>)}
    <Box><Chip size="small" color={shown.locked?.current ? 'success' : 'warning'} label={state} />
      <Typography variant="caption" color="text.secondary" sx={{ ml: 1, wordBreak: 'break-all' }}>{shown.path}</Typography></Box>
    {error && <Alert severity="error" onClose={() => setError('')}>{error}</Alert>}
    {area('intent')}
    {draft.principles.map((p, index) => <Stack key={index} direction="row" spacing={1} alignItems="center">
      <TextField fullWidth size="small" label={`${t['principles.principle']} ${index + 1}`} value={p.text} onChange={(e) => item(index, { text: e.target.value })} />
      <TextField select size="small" label={t['principles.check']} value={p.check} sx={{ width: 160 }} onChange={(e) => item(index, { check: e.target.value as Check })}>
        {(['code', 'graph', 'judgement'] as const).map((c) => <MenuItem key={c} value={c}>{t[`principles.check.${c}`]}</MenuItem>)}
      </TextField>
      <IconButton aria-label={`${t['principles.remove']} ${index + 1}`} onClick={() => setDraft({ ...draft, principles: draft.principles.filter((_p, i) => i !== index) })}><DeleteOutlineIcon fontSize="small" /></IconButton>
    </Stack>)}
    <Button sx={{ alignSelf: 'flex-start' }} onClick={() => setDraft({ ...draft, principles: [...draft.principles, { text: '', check: 'judgement' }] })}>{t['principles.add']}</Button>
    {area('good')}
    {area('bad')}
    <Stack direction="row" spacing={1}>
      <Button variant="contained" disabled={busy || !dirty} onClick={() => void run('vyasa:principle-save', { fields: draft, baseHash: shown.hash })}>{t['principles.save']}</Button>
      <Button variant="outlined" disabled={busy || dirty || !shown.hash || Boolean(shown.locked?.current)}
        onClick={() => { void currentUser().then((user) => run('vyasa:principle-lock', { hash: shown.hash, user })); }}>{t['principles.lock']}</Button>
    </Stack>
  </Stack></CardContent></Card>;
}

const AGENT_SHAPE = 'front matter (type: Principles, title), then only the headings "## Intent", "## Principles", "## Good example", "## Bad example"; each principle is one line "N. text (check: code|graph|judgement)"';

function Team({ projectId, aspect }: { projectId: string; aspect: string }): React.JSX.Element {
  const { literal: t } = useLanguage();
  const agents = useLoad(async () => (await ipc.invoke<{ id: string; label: string }[]>('terminal:agents')).data ?? [], []);
  const [chosen, setChosen] = useState('');
  const [error, setError] = useState('');
  const agent = chosen || agents.data?.[0]?.id || '';
  const ask = async (): Promise<void> => {
    setError('');
    const opened = await ipc.invoke<{ id: string }>('terminal:start', { agent, projectId, title: t[`principles.aspect.${aspect}`] });
    if (!opened.isSuccess || !opened.data) { setError(opened.statusMessage || 'Request failed'); return; }
    typeWhenReady(opened.data.id, `Read this repository's knowledge and code, then write conformance/principles/${aspect}.md: what this repository intends for ${aspect.replace(/-/g, ' ')}. Format: ${AGENT_SHAPE}. State only intent you can find in the repository and list anything unsure in your reply, not in the file. Keep existing principles in their order, and change no other file.`);
  };
  return <Card><CardContent><Stack spacing={1}>
    <Typography variant="h6">{t['principles.team']}</Typography>
    <Typography variant="body2" color="text.secondary">{t['principles.teamHelp']}</Typography>
    {error && <Alert severity="error">{error}</Alert>}
    <Stack direction="row" spacing={1}>
      <TextField select size="small" label={t['principles.agent']} value={agent} onChange={(e) => setChosen(e.target.value)} sx={{ minWidth: 200 }}>
        {(agents.data ?? []).map((a) => <MenuItem key={a.id} value={a.id}>{a.label}</MenuItem>)}
      </TextField>
      <Button variant="outlined" disabled={!agent} onClick={() => void ask()}>{t['principles.ask']}</Button>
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

interface Result { aspect: string; source: string; version: number; principles: { number: number; text: string; status: 'pass' | 'fail' | 'needs review' | 'not checked'; total: number; findings: { location: string; evidence: string }[] }[] }
interface Report { results: Result[]; unlocked: string[]; skipped: string[]; truncated: boolean }
const COLOURS = { pass: 'success', fail: 'error', 'needs review': 'warning', 'not checked': 'default' } as const;

function Audit({ sources, aspect, initial }: { sources: Source[]; aspect: string; initial: string }): React.JSX.Element {
  const { literal: t } = useLanguage();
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
    <TextField select size="small" label={t['principles.target']} value={sources.some((s) => s.id === target) ? target : ''} onChange={(e) => { setTarget(e.target.value); setReport(null); }}>
      {sources.map((s) => <MenuItem key={s.id} value={s.id}>{s.name}</MenuItem>)}
    </TextField>
    <Stack direction="row" spacing={1}>
      <Button variant="contained" disabled={busy || !target} onClick={() => void run(aspect)}>{t['principles.runAspect']}</Button>
      <Button variant="outlined" disabled={busy || !target} onClick={() => void run('')}>{t['principles.runAll']}</Button>
    </Stack>
    {busy && <Typography>{t['common.loading']}</Typography>}
    {error && <Alert severity="error">{error}</Alert>}
    {report && (report.skipped.length > 0 || report.truncated) && <Alert severity="warning">{t['principles.incomplete']}</Alert>}
    {report?.results.map((r) => <Box key={`${r.aspect}/${r.source}`}>
      <Typography variant="subtitle2">{`${t[`principles.aspect.${r.aspect}`]} · ${r.source} · ${t['principles.version']} ${r.version}`}</Typography>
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
