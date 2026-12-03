import React, { useEffect, useState } from 'react';
import { Alert, Button, Stack, TextField, Typography } from '@mui/material';
import { IpcService } from '@nikhilvijayakumar/astra';
import { useLanguage } from '@nikhilvijayakumar/prati';

const ipc = new IpcService();

/** The activity window of a workspace in days: a repository with a commit or file change inside it is active. Whole numbers from 1 to 3650. */
export function ActivityWindow({ root, days, onSaved }: { root: string; days: number; onSaved: () => void }): React.JSX.Element {
  const { literal: t } = useLanguage();
  const [value, setValue] = useState(String(days));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  useEffect(() => { setValue(String(days)); setError(''); }, [root, days]);
  const parsed = /^\d+$/.test(value.trim()) ? Number(value.trim()) : NaN;
  const valid = Number.isInteger(parsed) && parsed >= 1 && parsed <= 3650;
  const save = async (): Promise<void> => {
    if (!valid) { setError(t['workspace.windowInvalid']); return; }
    setSaving(true); setError('');
    const result = await ipc.invoke('vyasa:workspace-activity-days', { root, days: parsed });
    setSaving(false);
    if (result.isSuccess) onSaved(); else setError(result.statusMessage || t['common.error']);
  };
  return <Stack spacing={1} sx={{ mt: 2 }} component="form" onSubmit={(e: React.FormEvent) => { e.preventDefault(); void save(); }}>
    <Typography variant="subtitle2">{t['workspace.window']}</Typography>
    <Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap">
      <TextField size="small" label={t['workspace.windowDays']} value={value} onChange={(e) => setValue(e.target.value)} error={Boolean(error) || !valid}
        inputProps={{ inputMode: 'numeric', 'aria-label': t['workspace.windowDays'] }} sx={{ width: 160 }} />
      <Button type="submit" variant="outlined" disabled={saving || !valid || parsed === days}>{t['analysis.save']}</Button>
      <Typography variant="caption" color="text.secondary">{t['workspace.windowHelp']}</Typography>
    </Stack>
    {error && <Alert severity="error">{error}</Alert>}
  </Stack>;
}
