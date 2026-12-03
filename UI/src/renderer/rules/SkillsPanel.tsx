import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Box, Button, Chip, Paper, Stack, Typography } from '@mui/material';
import { IpcService } from '@nikhilvijayakumar/astra';
import { useLanguage } from '@nikhilvijayakumar/prati';
import type { Skill } from './model';

const ipc = new IpcService();

/** The skills of one workspace: reusable instructions with files, used by the tasks of its rules. A skill opens on its own screen. */
export function SkillsPanel({ root, onOpen, refreshKey }: { root: string; onOpen: (id: string | null) => void; refreshKey?: number }): React.JSX.Element {
  const { literal: t } = useLanguage();
  const [skills, setSkills] = useState<Skill[]>([]);
  const [error, setError] = useState('');
  const load = useCallback(async (): Promise<void> => {
    const r = await ipc.invoke<{ data: { skills: Skill[] } }>('vyasa:skill-list', { root });
    if (r.isSuccess) { setSkills(r.data?.data?.skills ?? []); setError(''); } else setError(r.statusMessage || t['common.error']);
  }, [root]);
  useEffect(() => { void load(); }, [load, refreshKey]);

  return <Box>
    <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={2} flexWrap="wrap" useFlexGap>
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="subtitle1" fontWeight={600}>{t['skill.title']}</Typography>
        <Typography variant="body2" color="text.secondary">{t['skill.panelHint']}</Typography>
      </Box>
      <Button onClick={() => onOpen(null)}>{t['skill.new']}</Button>
    </Stack>
    {error && <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert>}
    {!skills.length && !error && <Typography color="text.secondary" sx={{ mt: 2 }}>{t['skill.none']}</Typography>}
    <Stack spacing={1} sx={{ mt: 2 }}>
      {skills.map((s) => <Paper key={s.id} variant="outlined" sx={{ p: 1.5 }}>
        <Stack direction="row" alignItems="center" spacing={1} flexWrap="wrap" useFlexGap>
          <Box sx={{ flex: 1, minWidth: 200, cursor: s.status === 'invalid' ? 'default' : 'pointer' }} onClick={() => { if (s.status !== 'invalid') onOpen(s.id); }}>
            <Typography fontWeight={600} noWrap>{s.title || s.id}</Typography>
            <Typography variant="caption" color="text.secondary">{s.status === 'invalid' ? s.message : s.description || `${s.resources.length} ${t['skill.filesCount']}`}</Typography>
          </Box>
          {s.status === 'ok' && s.resources.length > 0 && <Chip size="small" variant="outlined" label={`${s.resources.length} ${t['skill.filesCount']}`} />}
          {s.status !== 'invalid' && <Button size="small" onClick={() => onOpen(s.id)}>{t['rules.open']}</Button>}
        </Stack>
      </Paper>)}
    </Stack>
  </Box>;
}
