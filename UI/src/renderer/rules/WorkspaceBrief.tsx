import React, { useEffect, useState } from 'react';
import { Alert, Box, Button, Checkbox, Chip, FormControlLabel, Paper, Stack, TextField, Tooltip, Typography } from '@mui/material';
import { IpcService } from '@nikhilvijayakumar/astra';
import { useLanguage } from '@nikhilvijayakumar/prati';
import { briefLine } from './model';

const ipc = new IpcService();
type Agent = { id: string; label: string; installed: boolean };
export interface Profile { focus: string; look_for: string; agents: string[] }

/** What the workspace is for, what to look at and why, and which agents it needs; plus an agent terminal opened at the workspace folder. */
export function WorkspaceBrief({ root, name, profile, rulesEnabled, onSaved, embedded }: { root: string; name: string; profile: Profile; rulesEnabled: boolean; onSaved: () => void; embedded?: boolean }): React.JSX.Element {
  const { literal: t } = useLanguage();
  const [agents, setAgents] = useState<Agent[]>([]);
  const [focus, setFocus] = useState(profile.focus);
  const [lookFor, setLookFor] = useState(profile.look_for);
  const [chosen, setChosen] = useState<string[]>(profile.agents);
  const [brief, setBrief] = useState(rulesEnabled);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => { void ipc.invoke<Agent[]>('terminal:agents').then((r) => setAgents(r.data ?? [])); }, []);
  useEffect(() => { setFocus(profile.focus); setLookFor(profile.look_for); setChosen(profile.agents); setSaved(false); setError(''); }, [root, profile.focus, profile.look_for, profile.agents.join(',')]);

  const dirty = focus !== profile.focus || lookFor !== profile.look_for || chosen.join(',') !== profile.agents.join(',');
  const save = async (): Promise<void> => {
    setBusy(true); setError(''); setSaved(false);
    const r = await ipc.invoke('vyasa:workspace-profile', { root, focus, look_for: lookFor, agents: chosen });
    setBusy(false);
    if (r.isSuccess) { setSaved(true); onSaved(); } else setError(r.statusMessage || t['common.error']);
  };
  const open = async (agent: Agent): Promise<void> => {
    setError('');
    const r = await ipc.invoke<{ id: string }>('terminal:start-workspace', { agent: agent.id, root, title: name });
    if (!r.isSuccess || !r.data) { setError(r.statusMessage || t['common.error']); return; }
    if (!brief) return;
    const launcher = ((await ipc.invoke<{ path: string }>('vyasa:backend-info')).data?.path) || 'vyasa';
    const line = briefLine(launcher, root, { focus, look_for: lookFor });
    setTimeout(() => { void ipc.invoke('terminal:input', { id: r.data!.id, data: line + '\r' }); }, 3500);  // after the agent has started
  };
  const toggle = (id: string, on: boolean): void => setChosen((c) => (on ? [...c, id] : c.filter((x) => x !== id)));

  const body = <>
    <Typography variant={embedded ? 'subtitle1' : 'h6'} fontWeight={600}>{t['brief.title']}</Typography>
    <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>{t['brief.hint']}</Typography>
    <Stack spacing={2}>
      <TextField multiline minRows={2} label={t['brief.focus']} value={focus} inputProps={{ maxLength: 1000 }} onChange={(e) => { setFocus(e.target.value); setSaved(false); }} helperText={t['brief.focusHint']} />
      <TextField multiline minRows={3} label={t['brief.lookFor']} value={lookFor} inputProps={{ maxLength: 2000 }} onChange={(e) => { setLookFor(e.target.value); setSaved(false); }} helperText={t['brief.lookForHint']} />
      <Box>
        <Typography variant="subtitle2">{t['brief.agents']}</Typography>
        <Typography variant="caption" color="text.secondary">{t['brief.agentsHint']}</Typography>
        <Stack direction="row" flexWrap="wrap" useFlexGap>
          {agents.map((a) => <FormControlLabel key={a.id} control={<Checkbox checked={chosen.includes(a.id)} onChange={(e) => toggle(a.id, e.target.checked)} />}
            label={<>{a.label}{!a.installed && <Chip size="small" sx={{ ml: 1 }} variant="outlined" label={t['brief.notInstalled']} />}</>} />)}
        </Stack>
      </Box>
      <Stack direction="row" spacing={2} alignItems="center">
        <Button variant="contained" disabled={busy || !dirty} onClick={() => { void save(); }}>{t['workspace.save']}</Button>
        {saved && !dirty && <Typography variant="body2" color="success.main" role="status">{t['brief.saved']}</Typography>}
      </Stack>
      <Box>
        <Typography variant="subtitle2">{t['brief.terminalTitle']}</Typography>
        <Typography variant="caption" color="text.secondary">{t['brief.terminalHint']}</Typography>
        <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mt: 1 }}>
          {agents.map((a) => <Tooltip key={a.id} title={a.installed ? '' : `${a.label} ${t['brief.notFound']}`}><span>
            <Button variant="outlined" disabled={!a.installed} onClick={() => { void open(a); }}>{a.label}</Button></span></Tooltip>)}
          {rulesEnabled && <FormControlLabel control={<Checkbox checked={brief} onChange={(e) => setBrief(e.target.checked)} />} label={t['brief.sendBrief']} />}
        </Stack>
      </Box>
      {error && <Alert severity="error" onClose={() => setError('')}>{error}</Alert>}
    </Stack>
  </>;
  return embedded ? <Box>{body}</Box> : <Paper variant="outlined" sx={{ p: 2 }}>{body}</Paper>;
}
