// Talk with a model, or with one of Vyasa's employees, on the agent and model you choose. The conversation lasts while the app is open.
import React, { useState } from 'react';
import { useLanguage } from '@nikhilvijayakumar/prati';
import { Alert, Box, Button, CircularProgress, MenuItem, Paper, Stack, TextField, Typography } from '@mui/material';
import { backend, hosted, studio, useLoad } from './studio/api';
import { usePicker } from './workflow-run';

interface Message { role: 'user' | 'assistant'; text: string }
// kept per repository while the app is open
const kept = new Map<string, { employee: string; messages: Message[] }>();
interface About { id: string; name: string }
const chatIds = new Map<string, string>(); // one saved conversation until "New chat"

export function Chat({ about }: { about: About }): React.JSX.Element {
  const { literal: t } = useLanguage();
  if (!hosted()) return <Alert severity="info">{t['guideline.review.hosted']}</Alert>;
  return <Conversation key={about.id} about={about} />;
}

function Conversation({ about }: { about: About }): React.JSX.Element {
  const { literal: t } = useLanguage();
  const people = useLoad(async () => (await studio<{ items: { id: string; name: string; role_name?: string }[] }>('employeeList')).items, []);
  const { choice, ready, error: modelError, picker } = usePicker();
  const [employee, setEmployee] = useState(kept.get(about.id)?.employee ?? '');
  const [messages, setMessages] = useState<Message[]>(kept.get(about.id)?.messages ?? []);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  /** The Yojana project the talk is saved with: the repository's own, or the guidelines'. */
  const projectOf = async (): Promise<string> => {
    if (about.id !== 'guidelines') return (await backend<{ studioProject: string }>('vyasa:delivery-view', { id: about.id, user: 'chat' })).studioProject;
    return (await studio<{ projects: { id: string; name: string }[] }>('projectList')).projects.find((p) => p.name === about.name)?.id ?? '';
  };
  const saved = useLoad(async () => {
    const projectId = await projectOf();
    return projectId ? { projectId, items: (await studio<{ items: { id: string; title: string }[] }>('chatList', { projectId })).items } : { projectId: '', items: [] };
  }, []);
  const reopen = async (chatId: string): Promise<void> => {
    try {
      const { chat } = await studio<{ chat: { with: string; messages: Message[] } }>('chatList', { projectId: saved.data!.projectId, chatId });
      chatIds.set(about.id, chatId); keep(chat.with, chat.messages);
    } catch (e) { setError((e as Error).message); }
  };
  const keep = (who: string, said: Message[]): void => { kept.set(about.id, { employee: who, messages: said }); setEmployee(who); setMessages(said); };
  const send = async (): Promise<void> => {
    const said: Message[] = [...messages, { role: 'user', text: text.trim() }];
    keep(employee, said); setText(''); setBusy(true); setError('');
    try {
      if (!chatIds.has(about.id) || messages.length === 0) chatIds.set(about.id, String(Date.now()));
      const { answer } = await studio<{ answer: string }>('chat', { ...choice, projectId: (await projectOf()) || undefined, chatId: chatIds.get(about.id), employeeId: employee || undefined, messages: said.slice(-40).map((m, i) => (i === 0 ? { ...m, text: `About the repository ${about.name}. ${m.text}`.slice(0, 8000) } : m)) });
      keep(employee, [...said, { role: 'assistant', text: answer }]);
      saved.reload();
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
      {Boolean(saved.data?.items.length) && <TextField select size="small" label={t['chat.earlier']} value="" onChange={(e) => void reopen(e.target.value)} sx={{ minWidth: 220 }} disabled={busy}>
        {saved.data!.items.map((item) => <MenuItem key={item.id} value={item.id}>{item.title}</MenuItem>)}
      </TextField>}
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
