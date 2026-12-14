import React, { useState } from 'react';
import { useLanguage } from '@nikhilvijayakumar/prati';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { backend } from './api';
import { STACKS } from './model';

/** Greenfield: a new repository in a workspace. It is scanned afterwards, and its first work is started from its page. */
export function NewRepository({ roots, onClose, onMade }: { roots: string[]; onClose: () => void; onMade: (root: string) => void }): React.JSX.Element {
  const { literal: t } = useLanguage();
  const [root, setRoot] = useState(roots[0] ?? '');
  const [name, setName] = useState('');
  const [stacks, setStacks] = useState<string[]>([]);
  const [failed, setFailed] = useState('');
  const [busy, setBusy] = useState(false);

  const create = async (): Promise<void> => {
    setBusy(true);
    setFailed('');
    try {
      await backend('vyasa:repository-create', { root, name: name.trim(), stacks });
      onMade(root);
    } catch (e) {
      setFailed((e as Error).message);
      setBusy(false);
    }
  };

  return <Dialog open onClose={busy ? undefined : onClose} maxWidth="sm" fullWidth>
    <DialogTitle>{t['repo.new']}</DialogTitle>
    <DialogContent>
      <Stack spacing={2} sx={{ pt: 1 }}>
        {failed && <Alert severity="error">{failed}</Alert>}
        <TextField select label={t['workspace.select']} value={root} onChange={(e) => setRoot(e.target.value)}>
          {roots.map((r) => <MenuItem key={r} value={r}>{r}</MenuItem>)}
        </TextField>
        <TextField label={t['repo.name']} value={name} onChange={(e) => setName(e.target.value)} inputProps={{ maxLength: 80 }} autoFocus />
        <TextField select label={t['repo.stacks']} value={stacks} SelectProps={{ multiple: true }}
          onChange={(e) => { const v = e.target.value as unknown; setStacks(typeof v === 'string' ? v.split(',') : v as string[]); }}>
          {STACKS.map((s) => <MenuItem key={s} value={s}>{s}</MenuItem>)}
        </TextField>
        <Typography variant="body2" color="text.secondary">{t['repo.newHelp']}</Typography>
      </Stack>
    </DialogContent>
    <DialogActions>
      <Button onClick={onClose} disabled={busy}>{t['dash.cancel']}</Button>
      <Button variant="contained" onClick={() => void create()} disabled={busy || !root || !name.trim() || !stacks.length}>{t['common.create']}</Button>
    </DialogActions>
  </Dialog>;
}
