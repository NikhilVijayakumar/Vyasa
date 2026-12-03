import React from 'react';
import { MenuItem, Stack, TextField } from '@mui/material';
import { useLanguage } from '@nikhilvijayakumar/prati';
import type { Filters } from './model';

export const ORIGINS: [string, string][] = [['github', 'GitHub'], ['gitlab', 'GitLab'], ['bitbucket', 'Bitbucket'], ['other', 'Other (GitHub Enterprise, self-hosted)'], ['local', 'Local (no hosted remote)']];
export interface WorkspaceOption { root: string; status: string; name?: string | null; activity_days?: number; focus?: string; look_for?: string; agents?: string[] }
export interface TechnologyOption { key: string; name: string; ecosystem: string; category?: string; stack?: boolean }

/** The project filter fields shared by the Workspaces page and the Analysis view, so the two cannot drift apart. */
export function ProjectFilterFields({ values, onChange, workspaces, technologies, technologiesDisabled, activityEnabled, withWorkspace }: {
  values: Filters; onChange: (patch: Partial<Filters>) => void; workspaces: WorkspaceOption[]; technologies: TechnologyOption[];
  technologiesDisabled?: boolean; activityEnabled: boolean; withWorkspace: boolean;
}): React.JSX.Element {
  const { literal: t } = useLanguage();
  const label = (w: WorkspaceOption): string => `${w.name ? w.name + ' — ' : ''}${w.root} (${w.status})`;
  const yesNo = (name: 'code' | 'docs'): React.JSX.Element => <TextField select size="small" label={t[name + '.label']} value={values[name]} onChange={(e) => onChange({ [name]: e.target.value })} fullWidth>
    <MenuItem value="">{t[name + '.all']}</MenuItem><MenuItem value="yes">{t[name + '.yes']}</MenuItem><MenuItem value="no">{t[name + '.no']}</MenuItem>
  </TextField>;
  return <Stack spacing={1.5}>
    {withWorkspace && <TextField select size="small" label={t['workspace.select']} value={values.workspace} onChange={(e) => onChange({ workspace: e.target.value })} fullWidth>
      <MenuItem value="">{t['workspace.all']}</MenuItem>
      {workspaces.map((item) => <MenuItem key={item.root} value={item.root}>{label(item)}</MenuItem>)}
    </TextField>}
    <TextField size="small" label={t['projects.search']} value={values.query} onChange={(e) => onChange({ query: e.target.value })} fullWidth />
    <TextField select size="small" label={t['projects.technology']} value={values.technology} onChange={(e) => onChange({ technology: e.target.value })} fullWidth disabled={technologiesDisabled}>
      <MenuItem value="">{t['projects.allTechnologies']}</MenuItem>
      {technologies.map((item) => <MenuItem key={item.key} value={item.key}>{item.name} ({item.ecosystem})</MenuItem>)}
    </TextField>
    <TextField select size="small" label={t['activity.label']} value={values.activity} onChange={(e) => onChange({ activity: e.target.value })} fullWidth disabled={!activityEnabled}>
      <MenuItem value="">{t['activity.all']}</MenuItem>
      {['active', 'inactive', 'unknown'].map((value) => <MenuItem key={value} value={value}>{t['activity.' + value]}</MenuItem>)}
    </TextField>
    <TextField select size="small" label={t['origin.label']} value={values.origin} onChange={(e) => onChange({ origin: e.target.value })} fullWidth>
      <MenuItem value="">{t['origin.all']}</MenuItem>
      {ORIGINS.map(([value, name]) => <MenuItem key={value} value={value}>{name}</MenuItem>)}
    </TextField>
    {yesNo('code')}
    {yesNo('docs')}
  </Stack>;
}
