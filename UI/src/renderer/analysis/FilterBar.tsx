import React, { useMemo, useState } from 'react';
import { Box, Button, Chip, Collapse, Paper, Stack, Typography } from '@mui/material';
import FilterListIcon from '@mui/icons-material/FilterList';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { useLanguage } from '@nikhilvijayakumar/prati';
import { ProjectFilterFields, type TechnologyOption, type WorkspaceOption } from './filter-fields';
import { NO_FILTERS, isEmpty, saveFilters, sameFilters, type Filters } from './model';

/** The activity window in force: that of the selected workspace, or a hint when all workspaces are shown. */
function windowCaption(root: string, workspaces: WorkspaceOption[], t: Record<string, string>): string {
  const days = workspaces.find((w) => w.root === root)?.activity_days;
  return root && days ? t['dash.window'].replace('{days}', String(days)) : t['dash.windowEach'];
}

/** The collapsible filter panel of the Analysis area: closed by default, with Apply, Save, Clear and a chip per active filter. */
export function FilterBar({ filters, saved, onApply, onSaved, workspaces, technologies, technologiesDisabled, activityEnabled }: {
  filters: Filters; saved: Filters; onApply: (f: Filters) => void; onSaved: (f: Filters) => void; workspaces: WorkspaceOption[]; technologies: TechnologyOption[];
  technologiesDisabled: boolean; activityEnabled: boolean;
}): React.JSX.Element {
  const { literal: t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Filters>(filters);
  const [note, setNote] = useState('');
  const apply = (next: Filters): void => { setDraft(next); onApply(next); };
  const chips = useMemo(() => {
    const out: [keyof Filters, string][] = [];
    const f = filters;
    if (f.workspace) out.push(['workspace', `${t['workspace.select']}: ${workspaces.find((w) => w.root === f.workspace)?.name || f.workspace}`]);
    if (f.query) out.push(['query', `${t['projects.search']}: ${f.query}`]);
    if (f.technology) out.push(['technology', `${t['projects.technology']}: ${technologies.find((x) => x.key === f.technology)?.name || f.technology}`]);
    if (f.activity) out.push(['activity', `${t['activity.label']}: ${t['activity.' + f.activity]}`]);
    if (f.origin) out.push(['origin', `${t['origin.label']}: ${f.origin}`]);
    if (f.code) out.push(['code', `${t['code.label']}: ${t['code.' + f.code]}`]);
    if (f.docs) out.push(['docs', `${t['docs.label']}: ${t['docs.' + f.docs]}`]);
    return out;
  }, [filters, workspaces, technologies, t]);
  return <Paper variant="outlined" sx={{ p: 1.5 }}>
    <Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap">
      <Button aria-expanded={open} aria-controls="analysis-filters" startIcon={<FilterListIcon />} endIcon={<ExpandMoreIcon sx={{ transform: open ? 'rotate(180deg)' : 'none', transition: 'transform .15s' }} />}
        onClick={() => { setOpen(!open); setDraft(filters); }}>{t['analysis.filters']}</Button>
      {chips.map(([k, label]) => <Chip key={k} size="small" label={label} onDelete={() => apply({ ...filters, [k]: '' })} />)}
      {!isEmpty(filters) && sameFilters(filters, saved) && <Typography variant="caption" color="text.secondary">{t['analysis.saved']}</Typography>}
      <Box sx={{ flex: 1 }} />
      <Typography variant="caption" color="text.secondary">{windowCaption(filters.workspace, workspaces, t)}</Typography>
    </Stack>
    <Collapse in={open} unmountOnExit>
      <Box id="analysis-filters" component="form" sx={{ mt: 2, maxWidth: 420 }} onSubmit={(e: React.FormEvent) => { e.preventDefault(); apply(draft); }}>
        <ProjectFilterFields values={draft} onChange={(p) => setDraft({ ...draft, ...p })} workspaces={workspaces} technologies={technologies} technologiesDisabled={technologiesDisabled} activityEnabled={activityEnabled} withWorkspace />
        <Stack direction="row" spacing={1} sx={{ mt: 2 }}>
          <Button type="submit" variant="outlined">{t['analysis.apply']}</Button>
          <Button onClick={() => { apply(draft); const ok = saveFilters(draft); setNote(ok ? '' : t['analysis.saveFailed']); if (ok) onSaved(draft); }}>{t['analysis.save']}</Button>
          <Button onClick={() => apply(NO_FILTERS)}>{t['analysis.clear']}</Button>
        </Stack>
        {note && <Typography variant="caption" color="error">{note}</Typography>}
      </Box>
    </Collapse>
  </Paper>;
}
