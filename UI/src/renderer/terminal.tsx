// The terminals (ported from ChitraKathaSutra). Two parts:
//  - AgentBar: on a selected project, the coding agents to start there. A start opens a tab and the window moves to Work.
//  - TerminalPanel: the Work screen. One tab per running agent session or app, each labelled by what it is
//    ("<project> / <agent>" for an agent, "<app name> / App"). Sessions keep running while the user visits other screens.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { IpcService } from '@nikhilvijayakumar/astra';
import { Alert, Box, Button, Chip, IconButton, MenuItem, Stack, TextField, Tooltip, Typography } from '@mui/material';
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import '@xterm/xterm/css/xterm.css';

const ipc = new IpcService();
interface Bridge { electronAPI: { on: (event: string, listener: (data: unknown) => void) => () => void } }
export const on = (event: string, listener: (data: unknown) => void): (() => void) => (window as unknown as Bridge).electronAPI.on(event, listener);

type Agent = { id: string; label: string; installed: boolean };
export type Checkout = { checkout_id: number; state: string; path: string };
export type Scope = { projectId: string; label: string; checkouts: Checkout[] };
type Tab = { id: string; title: string; subtitle: string; kind: 'agent' | 'app'; exited: number | null };
type Writer = (data: string) => void;

const folderName = (path: string): string => path.split(/[\\/]/).filter(Boolean).pop() ?? path;

/** Coding agents for the selected project. Each starts bare, in the project's checkout folder. */
export function AgentBar({ scope }: { scope: Scope }): React.JSX.Element {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [checkout, setCheckout] = useState<number | ''>('');
  useEffect(() => { void ipc.invoke<Agent[]>('terminal:agents').then((r) => setAgents(r.data ?? [])); }, []);
  useEffect(() => { setCheckout(''); setError(''); }, [scope.projectId]);

  const usable = scope.checkouts.filter((c) => c.state === 'active');
  const needsChoice = usable.length > 1;
  const start = async (agent: Agent): Promise<void> => {
    if (needsChoice && checkout === '') { setError('This project has several checkouts: choose which folder to work in.'); return; }
    setError(''); setBusy(true);
    const r = await ipc.invoke<{ id: string }>('terminal:start', { agent: agent.id, projectId: scope.projectId, checkoutId: checkout === '' ? undefined : checkout, title: scope.label });
    setBusy(false);
    if (!r.isSuccess) setError(r.statusMessage || 'The agent could not be started.');
  };

  return <Box>
    <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1 }}>Open this project in a coding agent</Typography>
    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
      {needsChoice && <TextField select size="small" label="Checkout folder" value={checkout} onChange={(e) => setCheckout(Number(e.target.value))} sx={{ minWidth: 220 }}>
        {usable.map((c) => <MenuItem key={c.checkout_id} value={c.checkout_id}>{folderName(c.path)} ({c.path})</MenuItem>)}
      </TextField>}
      {agents.map((a) => (
        <Tooltip key={a.id} title={a.installed ? `Start ${a.label} in this project's folder` : `${a.label} was not found on PATH`}>
          <span><Button variant="outlined" disabled={!a.installed || busy || (!needsChoice && usable.length === 0)} onClick={() => { void start(a); }}>{a.label}</Button></span>
        </Tooltip>
      ))}
    </Stack>
    {!needsChoice && usable.length === 0 && <Alert severity="warning" sx={{ mt: 1 }}>This project has no active checkout folder, so no agent can start in it.</Alert>}
    {error && <Alert severity="error" sx={{ mt: 1 }} onClose={() => setError('')}>{error}</Alert>}
  </Box>;
}

/** One terminal screen. It stays mounted while hidden, so its output is kept. */
function TermView({ id, active, register }: { id: string; active: boolean; register: (id: string, w: Writer) => () => void }): React.JSX.Element {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = host.current;
    if (!el) return undefined;
    const term = new Terminal({ fontFamily: 'Consolas, "Cascadia Mono", "Courier New", monospace', fontSize: 13, cursorBlink: true, scrollback: 5000, theme: { background: '#1e1e1e', foreground: '#d4d4d4' } });
    const fit = new FitAddon();
    term.loadAddon(fit);
    term.open(el);
    const unregister = register(id, (d) => term.write(d));
    const input = term.onData((d) => { void ipc.invoke('terminal:input', { id, data: d }); });
    const doFit = (): void => {
      if (el.offsetParent === null || el.clientHeight < 40) return;
      try { fit.fit(); void ipc.invoke('terminal:resize', { id, cols: term.cols, rows: term.rows }); } catch { /* not ready yet */ }
    };
    const ro = new ResizeObserver(doFit);
    ro.observe(el);
    doFit();
    return () => { ro.disconnect(); input.dispose(); unregister(); term.dispose(); };
  }, [id, register]);
  return <Box ref={host} sx={{ position: 'absolute', inset: 8, display: active ? 'block' : 'none' }} />;
}

/** The Work screen body: always mounted (so sessions survive navigation); the caller shows or hides it. */
export function TerminalPanel(): React.JSX.Element {
  const [tabs, setTabs] = useState<Tab[]>([]);
  const [active, setActive] = useState('');
  const writers = useRef(new Map<string, Writer>());
  const pending = useRef(new Map<string, string[]>());

  const register = useCallback((id: string, w: Writer): (() => void) => {
    writers.current.set(id, w);
    for (const d of pending.current.get(id) ?? []) w(d);
    pending.current.delete(id);
    return () => { writers.current.delete(id); };
  }, []);

  useEffect(() => {
    const offOpened = on('terminal:opened', (m) => {
      const tab = m as Omit<Tab, 'exited'>;
      setTabs((all) => (all.some((x) => x.id === tab.id) ? all : [...all, { ...tab, exited: null }]));
      setActive(tab.id);
    });
    const offData = on('terminal:data', (m) => {
      const { id, data } = m as { id: string; data: string };
      const w = writers.current.get(id);
      if (w) w(data); else pending.current.set(id, [...(pending.current.get(id) ?? []), data]);
    });
    const offExit = on('terminal:exit', (m) => {
      const { id, code } = m as { id: string; code: number };
      writers.current.get(id)?.(`\r\n[exited ${code}]\r\n`);
      setTabs((all) => all.map((x) => (x.id === id ? { ...x, exited: code } : x)));
    });
    return () => { offOpened(); offData(); offExit(); };
  }, []);
  useEffect(() => { if (!tabs.some((x) => x.id === active)) setActive(tabs[tabs.length - 1]?.id ?? ''); }, [tabs, active]);

  const close = async (id: string): Promise<void> => {
    await ipc.invoke('terminal:close', id); // a session that already ended is refused, which is fine: the tab goes either way
    writers.current.delete(id); pending.current.delete(id);
    setTabs((all) => all.filter((x) => x.id !== id));
  };

  return <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
    <Stack direction="row" spacing={1} role="tablist" aria-label="Running sessions" sx={{ pb: 1, overflowX: 'auto', flexShrink: 0 }}>
      {tabs.map((tab) => (
        <Stack key={tab.id} direction="row" alignItems="center" sx={{ border: 1, borderColor: tab.id === active ? 'primary.main' : 'divider', borderRadius: 1, flexShrink: 0, bgcolor: tab.id === active ? 'action.selected' : 'transparent' }}>
          <Button role="tab" aria-selected={tab.id === active} onClick={() => setActive(tab.id)} sx={{ textTransform: 'none', textAlign: 'left', opacity: tab.exited === null ? 1 : 0.6, px: 1.5 }}>
            <Box>
              <Stack direction="row" spacing={0.75} alignItems="center">
                <Chip size="small" label={tab.kind === 'app' ? 'App' : 'Agent'} color={tab.kind === 'app' ? 'secondary' : 'primary'} variant="outlined" sx={{ height: 18, fontSize: 11 }} />
                <Typography variant="body2" fontWeight={600} noWrap sx={{ maxWidth: 220 }}>{tab.title}</Typography>
              </Stack>
              <Typography variant="caption" color="text.secondary">{tab.kind === 'app' ? 'Application' : tab.subtitle}{tab.exited === null ? '' : ` · exited (${tab.exited})`}</Typography>
            </Box>
          </Button>
          <IconButton size="small" aria-label={`Close ${tab.title} ${tab.subtitle}`} onClick={() => { void close(tab.id); }}>×</IconButton>
        </Stack>
      ))}
    </Stack>
    <Box sx={{ position: 'relative', flex: 1, minHeight: 0, bgcolor: '#1e1e1e', borderRadius: 1 }}>
      {tabs.length === 0 && <Typography variant="body2" sx={{ color: '#9d9d9d', p: 2 }}>Nothing is running. Start an app from Apps, or select a project in Workspaces and choose a coding agent. It opens here.</Typography>}
      {tabs.map((tab) => <TermView key={tab.id} id={tab.id} active={tab.id === active} register={register} />)}
    </Box>
  </Box>;
}
