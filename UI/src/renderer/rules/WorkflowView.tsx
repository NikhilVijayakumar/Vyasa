import React from 'react';
import { Box, Chip, Paper, Stack, Typography } from '@mui/material';
import type { Step } from './model';

const Arrow = (): React.JSX.Element => <Box aria-hidden sx={{ textAlign: 'center', color: 'text.secondary', lineHeight: 1 }}>↓</Box>;
const End = ({ label }: { label: string }): React.JSX.Element => <Chip size="small" variant="outlined" label={label} sx={{ alignSelf: 'center' }} />;

/** The workflow of a rule as a vertical flow: start, each step with its task and skill, then the agent's verdict. Read-only; the editor changes the steps. */
export function WorkflowView({ steps, title }: { steps: Step[]; title: string }): React.JSX.Element {
  return <Stack spacing={0.75} component="ol" aria-label={title} sx={{ listStyle: 'none', m: 0, p: 0 }}>
    <End label="Agent starts in the repository" />
    {steps.map((step, i) => <React.Fragment key={i}>
      <Arrow />
      <Paper component="li" variant="outlined" sx={{ p: 1.5 }}>
        <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 0.5 }}>
          <Chip size="small" color="primary" label={i + 1} />
          <Chip size="small" variant="outlined" label={step.skill || 'no skill yet'} />
        </Stack>
        <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }} color={step.task ? 'text.primary' : 'text.secondary'}>{step.task || 'No task yet'}</Typography>
      </Paper>
    </React.Fragment>)}
    <Arrow />
    <End label="Hands back: pass, fail or unknown, with findings" />
  </Stack>;
}
