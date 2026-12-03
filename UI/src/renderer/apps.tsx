// The Apps screen: programs the owner registers once (name, folder, executable) and starts in a tab of the docked terminal.
import React, { useEffect, useRef, useState } from 'react';
import { IpcService } from '@nikhilvijayakumar/astra';
import { useLanguage } from '@nikhilvijayakumar/prati';
import { Alert, Box, Button, Card, CardContent, Chip, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, Paper, Stack, TextField, Typography } from '@mui/material';

const ipc = new IpcService();
interface Bridge { electronAPI: { on: (event: string, listener: (data: unknown) => void) => () => void } }
const on = (event: string, listener: (data: unknown) => void): (() => void) => (window as unknown as Bridge).electronAPI.on(event, listener);

interface App { id: string; name: string; folder: string; executable: string; args: string; running: boolean; problem: string | null }
const EMPTY = { id: '', name: '', folder: '', executable: '', args: '' };
/** Show a chosen file relative to the folder when it is inside it. */
const relative = (folder: string, file: string): string => {
  const f = folder.replace(/[\\/]+$/, '');
  return file.toLowerCase().startsWith(f.toLowerCase() + '\\') || file.toLowerCase().startsWith(f.toLowerCase() + '/') ? file.slice(f.length + 1) : file;
};

export function Apps(): React.JSX.Element {
  const { literal: t } = useLanguage();
  const [apps, setApps] = useState<App[]>([]);
  const [error, setError] = useState('');
  const [form, setForm] = useState<typeof EMPTY | null>(null);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const waiting = useRef(new Map<string, () => void>());

  const load = (): void => { void ipc.invoke<App[]>('process:list').then((r) => { if (r.isSuccess) setApps(r.data ?? []); }); };
  useEffect(() => {
    load();
    return on('process:status', (m) => {
      const { id, running } = m as { id: string; running: boolean };
      load();
      if (!running) { waiting.current.get(id)?.(); waiting.current.delete(id); }
    });
  }, []);

  const call = async (channel: string, id: string): Promise<boolean> => {
    setError('');
    const r = await ipc.invoke(channel, id);
    if (!r.isSuccess) setError(r.statusMessage || t['common.error']);
    return r.isSuccess;
  };
  const restart = async (id: string): Promise<void> => {
    const stopped = new Promise<void>((resolve) => { waiting.current.set(id, resolve); setTimeout(resolve, 8000); });
    if (await call('process:stop', id)) { await stopped; await call('process:start', id); }
  };
  const browseFolder = async (): Promise<void> => {
    const r = await ipc.invoke<{ path: string | null }>('vyasa:pick-folder');
    if (r.isSuccess && r.data?.path) setForm((f) => (f ? { ...f, folder: r.data!.path! } : f));
  };
  const browseFile = async (): Promise<void> => {
    if (!form) return;
    const r = await ipc.invoke<{ path: string | null }>('vyasa:pick-file', form.folder || undefined);
    if (r.isSuccess && r.data?.path) setForm((f) => (f ? { ...f, executable: f.folder ? relative(f.folder, r.data!.path!) : r.data!.path!, folder: f.folder || r.data!.path!.replace(/[\\/][^\\/]*$/, '') } : f));
  };
  const save = async (): Promise<void> => {
    if (!form) return;
    setSaving(true); setFormError('');
    const r = await ipc.invoke('process:save', { ...form, id: form.id || undefined });
    setSaving(false);
    if (r.isSuccess) { setForm(null); load(); } else setFormError(r.statusMessage || t['common.error']);
  };
  const set = (key: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement>): void => setForm((f) => (f ? { ...f, [key]: e.target.value } : f));

  return <>
    <Stack direction="row" spacing={1} sx={{ mb: 2 }}><Button variant="contained" onClick={() => { setFormError(''); setForm({ ...EMPTY }); }}>{t['apps.add']}</Button></Stack>
    {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}
    {!apps.length && <Paper variant="outlined" sx={{ p: 4, textAlign: 'center' }}><Typography color="text.secondary">{t['apps.none']}</Typography></Paper>}
    <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 2 }}>
      {apps.map((a) => <Card key={a.id} elevation={2}>
        <CardContent>
          <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1}>
            <Typography variant="h6" noWrap sx={{ textTransform: 'none' }}>{a.name}</Typography>
            {a.running ? <Chip size="small" color="success" label={t['apps.running']} /> : a.problem ? <Chip size="small" color="warning" label={t['apps.missing']} /> : <Chip size="small" label={t['apps.stopped']} />}
          </Stack>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1, overflowWrap: 'anywhere' }}>{a.folder}</Typography>
          <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>{a.executable}{a.args ? ` ${a.args}` : ''}</Typography>
          {a.problem && <Typography variant="caption" color="warning.main">{a.problem}</Typography>}
          <Stack direction="row" spacing={1} sx={{ mt: 2 }} flexWrap="wrap" useFlexGap>
            {a.running
              ? <><Button variant="contained" color="error" onClick={() => { void call('process:stop', a.id); }}>{t['apps.stop']}</Button><Button onClick={() => { void restart(a.id); }}>{t['apps.restart']}</Button></>
              : <Button variant="contained" disabled={Boolean(a.problem)} onClick={() => { void call('process:start', a.id); }}>{t['apps.start']}</Button>}
            <Button onClick={() => { setFormError(''); setForm({ id: a.id, name: a.name, folder: a.folder, executable: a.executable, args: a.args }); }}>{t['apps.edit']}</Button>
            <Button disabled={a.running} onClick={() => { void call('process:remove', a.id).then(load); }}>{t['apps.remove']}</Button>
          </Stack>
        </CardContent>
      </Card>)}
    </Box>
    <Dialog open={form !== null} onClose={() => { if (!saving) setForm(null); }} fullWidth maxWidth="sm"><DialogTitle>{form?.id ? t['apps.edit'] : t['apps.add']}</DialogTitle>
      <DialogContent>
        <DialogContentText>{t['apps.help']}</DialogContentText>
        <TextField autoFocus fullWidth required sx={{ mt: 2 }} label={t['apps.name']} value={form?.name ?? ''} onChange={set('name')} inputProps={{ maxLength: 60 }} />
        <Stack direction="row" spacing={1} sx={{ mt: 2 }} alignItems="flex-start">
          <TextField fullWidth required label={t['apps.folder']} value={form?.folder ?? ''} onChange={set('folder')} />
          <Button variant="outlined" onClick={() => { void browseFolder(); }} sx={{ whiteSpace: 'nowrap', height: 56 }}>{t['workspace.browse']}</Button>
        </Stack>
        <Stack direction="row" spacing={1} sx={{ mt: 2 }} alignItems="flex-start">
          <TextField fullWidth required label={t['apps.executable']} value={form?.executable ?? ''} onChange={set('executable')} helperText={t['apps.executableHelp']} />
          <Button variant="outlined" onClick={() => { void browseFile(); }} sx={{ whiteSpace: 'nowrap', height: 56 }}>{t['workspace.browse']}</Button>
        </Stack>
        <TextField fullWidth sx={{ mt: 2 }} label={t['apps.args']} value={form?.args ?? ''} onChange={set('args')} helperText={t['apps.argsHelp']} />
        {formError && <Alert severity="error" sx={{ mt: 2 }}>{formError}</Alert>}
      </DialogContent>
      <DialogActions><Button disabled={saving} onClick={() => setForm(null)}>{t['index.cancel']}</Button>
        <Button variant="contained" disabled={saving || !form?.name.trim() || !form?.folder.trim() || !form?.executable.trim()} onClick={() => { void save(); }}>{t['apps.save']}</Button></DialogActions>
    </Dialog>
  </>;
}
