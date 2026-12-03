import React from 'react';
import { Box, Chip, Paper, Stack, Typography } from '@mui/material';
import type { Persona, Task } from './model';

const Arrow = (): React.JSX.Element => <Box aria-hidden sx={{ textAlign: 'center', color: 'text.secondary', lineHeight: 1 }}>↓</Box>;
const End = ({ label }: { label: string }): React.JSX.Element => <Chip size="small" variant="outlined" label={label} sx={{ alignSelf: 'center' }} />;
const PALETTE = ['primary', 'secondary', 'success', 'warning', 'info', 'error'] as const;

/** The workflow of a rule as a vertical flow: each task with the persona who performs it, from start to the agent's verdict. Read-only; the editor changes the data. */
export function WorkflowView({ agents, tasks, title, skillTitles }: { agents: Persona[]; tasks: Task[]; title: string; skillTitles?: Map<string, string> }): React.JSX.Element {
  const colour = (id: string): (typeof PALETTE)[number] => PALETTE[Math.max(0, agents.findIndex((a) => a.id === id)) % PALETTE.length]!;
  const role = (id: string): string => agents.find((a) => a.id === id)?.role || 'no agent yet';
  return <Stack spacing={0.75} component="ol" aria-label={title} sx={{ listStyle: 'none', m: 0, p: 0 }}>
    <End label="Agent maps the repository, then starts" />
    {tasks.map((task, i) => <React.Fragment key={i}>
      <Arrow />
      <Paper component="li" variant="outlined" sx={{ p: 1.5 }}>
        <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 0.5 }} flexWrap="wrap" useFlexGap>
          <Chip size="small" color="primary" label={i + 1} />
          <Typography variant="body2" fontWeight={600}>{task.title || 'Untitled task'}</Typography>
          <Chip size="small" variant="outlined" color={colour(task.agent)} label={role(task.agent)} />
          {(task.skills ?? []).map((k) => <Chip key={k} size="small" label={skillTitles?.get(k) ?? k} sx={{ bgcolor: 'action.selected' }} />)}
        </Stack>
        <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }} color={task.description ? 'text.secondary' : 'text.disabled'}>{task.description || 'No description yet'}</Typography>
      </Paper>
    </React.Fragment>)}
    <Arrow />
    <End label="Hands back: pass, fail or unknown, with findings" />
  </Stack>;
}
