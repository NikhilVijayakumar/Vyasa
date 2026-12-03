import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, Paper, Stack, TextField, Typography } from '@mui/material';
import { IpcService } from '@nikhilvijayakumar/astra';
import { useLanguage } from '@nikhilvijayakumar/prati';
import { SKILL_LIMITS, blankSkill, skillProblem, slug, type Skill } from './model';

const ipc = new IpcService();
type Env<T> = { data: T };
const core = (s: Skill | null): string => JSON.stringify(s && { id: s.id, title: s.title, description: s.description, instructions: s.instructions, resources: s.resources });

/** The detail screen of one skill: reusable instructions plus attached files (design tokens, a folder-structure config, a script) that tasks of a rule can use. */
export function SkillDetail({ root, skillId, onBack, onChanged }: { root: string; skillId: string | null; onBack: () => void; onChanged: () => void }): React.JSX.Element {
  const { literal: t } = useLanguage();
  const isNew = skillId === null;
  const [skill, setSkill] = useState<Skill>(blankSkill());
  const [loaded, setLoaded] = useState<Skill | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [removeOpen, setRemoveOpen] = useState(false);

  const load = useCallback(async (id: string): Promise<void> => {
    const r = await ipc.invoke<Env<Skill>>('vyasa:skill-get', { root, id });
    if (r.isSuccess && r.data?.data) { setSkill(structuredClone(r.data.data)); setLoaded(r.data.data); } else setError(r.statusMessage || t['common.error']);
  }, [root]);
  useEffect(() => { if (skillId) void load(skillId); }, [skillId, load]);

  const problem = skillProblem(skill);
  const dirty = isNew || core(skill) !== core(loaded);
  const patch = (p: Partial<Skill>): void => { setSkill((s) => ({ ...s, ...p })); setNotice(''); };
  const setFile = (i: number, p: Partial<Skill['resources'][number]>): void => patch({ resources: skill.resources.map((f, j) => (j === i ? { ...f, ...p } : f)) });

  const save = async (): Promise<void> => {
    setBusy(true); setError(''); setNotice('');
    const r = await ipc.invoke<Env<{ used_by: string[] }>>('vyasa:skill-save', { root, skill: { ...skill, title: skill.title.trim() } });
    setBusy(false);
    if (!r.isSuccess) { setError(r.statusMessage || t['common.error']); return; }
    const used = r.data?.data?.used_by ?? [];
    if (used.length) setNotice(t['skill.usedBy'].replace('{rules}', used.join(', ')));
    onChanged(); await load(skill.id);
  };
  const remove = async (): Promise<void> => {
    const r = await ipc.invoke('vyasa:skill-delete', { root, id: skill.id });
    if (r.isSuccess) { onChanged(); onBack(); } else { setRemoveOpen(false); setError(r.statusMessage || t['common.error']); }
  };

  return <Stack spacing={2}>
    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
      <Button onClick={onBack} disabled={busy}>{t['rule.back']}</Button>
      <Typography variant="h5" component="h2" sx={{ flex: 1, minWidth: 0, textTransform: 'none' }} noWrap>{isNew ? t['skill.new'] : skill.title}</Typography>
      {!isNew && <Button color="error" disabled={busy} onClick={() => setRemoveOpen(true)}>{t['skill.delete']}</Button>}
      <Button variant="contained" disabled={busy || Boolean(problem) || !dirty} onClick={() => { void save(); }}>{t['workspace.save']}</Button>
    </Stack>
    {error && <Alert severity="error" onClose={() => setError('')}>{error}</Alert>}
    {notice && <Alert severity="warning" onClose={() => setNotice('')}>{notice}</Alert>}
    {problem && <Typography variant="body2" color="text.secondary">{problem}</Typography>}
    <Typography variant="body2" color="text.secondary">{t['skill.hint']}</Typography>

    <Paper variant="outlined" sx={{ p: 2 }}>
      <Stack spacing={2}>
        <TextField label={t['rules.fieldTitle']} value={skill.title} autoFocus={isNew} inputProps={{ maxLength: SKILL_LIMITS.title }} onChange={(e) => patch({ title: e.target.value, ...(isNew ? { id: slug(e.target.value) } : {}) })} />
        <TextField label={t['rules.fieldId']} value={skill.id} disabled={!isNew} inputProps={{ maxLength: 64 }} onChange={(e) => patch({ id: e.target.value })} helperText={isNew ? t['rules.idHint'] : ''} />
        <TextField label={t['skill.description']} value={skill.description} inputProps={{ maxLength: SKILL_LIMITS.description }} onChange={(e) => patch({ description: e.target.value })} helperText={t['skill.descriptionHint']} />
        <TextField multiline minRows={6} label={t['skill.instructions']} value={skill.instructions} inputProps={{ maxLength: SKILL_LIMITS.instructions }} onChange={(e) => patch({ instructions: e.target.value })} helperText={t['skill.instructionsHint']} />
      </Stack>
    </Paper>

    <Paper variant="outlined" sx={{ p: 2 }}>
      <Typography variant="subtitle1" fontWeight={600}>{t['skill.files']}</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>{t['skill.filesHint']}</Typography>
      <Stack spacing={2}>
        {skill.resources.map((f, i) => <Paper key={i} variant="outlined" sx={{ p: 1.5 }}>
          <Stack spacing={1.5}>
            <Stack direction="row" spacing={1} alignItems="center">
              <TextField size="small" fullWidth label={t['skill.fileName']} value={f.name} placeholder="tokens.json" inputProps={{ maxLength: 64 }} onChange={(e) => setFile(i, { name: e.target.value })} />
              <Button size="small" color="error" aria-label={`${t['skill.removeFile']} ${i + 1}`} onClick={() => patch({ resources: skill.resources.filter((_x, j) => j !== i) })}>×</Button>
            </Stack>
            <TextField size="small" multiline minRows={4} label={t['skill.fileContent']} value={f.content} onChange={(e) => setFile(i, { content: e.target.value })} inputProps={{ style: { fontFamily: 'Consolas, "Cascadia Mono", monospace', fontSize: 13 } }} />
          </Stack>
        </Paper>)}
        <Box><Button disabled={skill.resources.length >= SKILL_LIMITS.files} onClick={() => patch({ resources: [...skill.resources, { name: '', content: '' }] })}>{t['skill.addFile']}</Button></Box>
      </Stack>
    </Paper>

    <Dialog open={removeOpen} onClose={() => setRemoveOpen(false)}><DialogTitle>{t['skill.deleteTitle']}</DialogTitle>
      <DialogContent><DialogContentText>{t['skill.deleteHelp']}</DialogContentText></DialogContent>
      <DialogActions><Button onClick={() => setRemoveOpen(false)}>{t['index.cancel']}</Button><Button color="error" variant="contained" onClick={() => { void remove(); }}>{t['skill.delete']}</Button></DialogActions>
    </Dialog>
  </Stack>;
}
