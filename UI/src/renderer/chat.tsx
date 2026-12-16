// Talk with a model, or with one of Vyasa's employees, on the agent and model you choose. The conversation lasts while the app is open.
import React, { useState } from 'react';
import { useLanguage } from '@nikhilvijayakumar/prati';
import { Alert, Box, Button, CircularProgress, MenuItem, Paper, Stack, TextField, Typography } from '@mui/material';
import { hosted, studio, useLoad } from './studio/api';
import { usePicker } from './workflow-run';

interface Message { role: 'user' | 'assistant'; text: string }
let kept: { employee: string; messages: Message[] } = { employee: '', messages: [] };

export function Chat(): React.JSX.Element {
  const { literal: t } = useLanguage();
  if (!hosted()) return <Alert severity="info">{t['guideline.review.hosted']}</Alert>;
  return <Conversation />;
}

function Conversation(): React.JSX.Element {
  const { literal: t } = useLanguage();
  const people = useLoad(async () => (await studio<{ items: { id: string; name: string; role_name?: string }[] }>('employeeList')).items, []);
  const { choice, ready, error: modelError, picker } = usePicker();
  const [employee, setEmployee] = useState(kept.employee);
  const [messages, setMessages] = useState<Message[]>(kept.messages);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const keep = (who: string, said: Message[]): void => { kept = { employee: who, messages: said }; setEmployee(who); setMessages(said); };
  const send = async (): Promise<void> => {
    const said: Message[] = [...messages, { role: 'user', text: text.trim() }];
    keep(employee, said); setText(''); setBusy(true); setError('');
    try {
      const { answer } = await studio<{ answer: string }>('chat', { ...choice, employeeId: employee || undefined, messages: said.slice(-40) });
      keep(employee, [...said, { role: 'assistant', text: answer }]);
    } catch (e) { setError((e as Error).message); }
    setBusy(false);
  };
  return <Stack spacing={1.5} sx={{ maxWidth: 900 }}>
    {(error || modelError || people.error) && <Alert severity="error">{error || modelError || people.error}</Alert>}
    <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
      <TextField select size="small" label={t['chat.with']} value={employee} onChange={(e) => keep(e.target.value, [])} sx={{ minWidth: 240 }} SelectProps={{ displayEmpty: true }} InputLabelProps={{ shrink: true }}>
        <MenuItem value="">{t['chat.model']}</MenuItem>
        {(people.data ?? []).map((p) => <MenuItem key={p.id} value={p.id}>{p.role_name ? `${p.name} · ${p.role_name}` : p.name}</MenuItem>)}
      </TextField>
      {picker}
      <Button onClick={() => keep(employee, [])} disabled={busy || !messages.length}>{t['chat.new']}</Button>
    </Stack>
    {messages.map((m, index) => <Paper key={index} variant="outlined" sx={{ p: 1.5, ml: m.role === 'user' ? 6 : 0, mr: m.role === 'user' ? 0 : 6 }}>
      <Typography variant="caption" color="text.secondary">{t[`chat.${m.role}`]}</Typography>
      <Box sx={{ whiteSpace: 'pre-wrap' }}><Typography variant="body2">{m.text}</Typography></Box>
    </Paper>)}
    {busy && <CircularProgress size={22} aria-label={t['common.loading']} />}
    <Stack direction="row" spacing={1} alignItems="flex-end">
      <TextField multiline minRows={2} fullWidth size="small" label={t['chat.message']} value={text} onChange={(e) => setText(e.target.value)} inputProps={{ maxLength: 8000 }} />
      <Button variant="contained" disabled={busy || !ready || !text.trim()} onClick={() => void send()}>{t['chat.send']}</Button>
    </Stack>
  </Stack>;
}
