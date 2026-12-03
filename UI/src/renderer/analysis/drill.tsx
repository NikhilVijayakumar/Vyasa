import React from 'react';
import { Box, Button, Chip, Paper, Stack, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material';
import { BarChart } from '@mui/x-charts/BarChart';
import { useLanguage } from '@nikhilvijayakumar/prati';
import { RULES, activityText, type Summary } from './health';
import type { Meta } from './aggregate';
import type { Row } from './rows';

export interface Ctx {
  rows: Row[]; byId: Map<string, Row>; summary: Summary; now: Date; meta: Map<string, Meta>; isUi: (row: Row) => boolean; stackKnown: boolean;
  open: (title: string, ids: string[], ruleId?: string) => void; reload: () => void;
}
export interface Item { key: string; value: number; ids: string[]; rule?: string }
const short = (s: string): string => (s.length > 22 ? s.slice(0, 21) + '…' : s);
export const folder = (path: string | null): string => (path ? path.split(/[\\/]/).filter(Boolean).pop() || path : '—');
export const percent = (v: number | null): string => (v === null ? 'n/a' : v + '%');

/** The repositories behind a number, with the facts that explain why they are counted. */
export function DrillList({ title, ids, ruleId, ctx, onClose }: { title: string; ids: string[]; ruleId?: string; ctx: Ctx; onClose: () => void }): React.JSX.Element {
  const { literal: t } = useLanguage();
  const rows = ids.map((id) => ctx.byId.get(id)).filter((r): r is Row => Boolean(r)).sort((a, b) => a.display_name.localeCompare(b.display_name));
  const titles = new Map(RULES.map((r) => [r.id, r.title]));
  return <Paper variant="outlined" sx={{ p: 2 }} role="region" aria-label={title}>
    <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
      <Typography variant="h6">{title} <Chip size="small" label={rows.length} /></Typography>
      <Button onClick={onClose}>{t['dash.close']}</Button>
    </Stack>
    <Box sx={{ overflowX: 'auto' }}>
      <Table size="small" aria-label={title}>
        <TableHead><TableRow><TableCell>{t['dash.repo']}</TableCell><TableCell>{t['dash.workspace']}</TableCell><TableCell>{t['dash.activity']}</TableCell><TableCell align="right">{t['dash.health']}</TableCell><TableCell>{ruleId ? t['dash.why'] : t['dash.issues']}</TableCell></TableRow></TableHead>
        <TableBody>{rows.map((r) => {
          const res = ctx.summary.results.get(r.project_id) || {};
          const failing = RULES.filter((rule) => rule.severity !== 'info' && res[rule.id] === 'fail').map((rule) => titles.get(rule.id));
          return <TableRow key={r.project_id}>
            <TableCell sx={{ overflowWrap: 'anywhere' }}>{r.display_name}</TableCell><TableCell>{folder(r.workspace)}</TableCell><TableCell>{activityText(r, ctx)}</TableCell>
            <TableCell align="right">{percent(ctx.summary.scores.get(r.project_id) ?? null)}</TableCell>
            <TableCell>{ruleId ? (ctx.summary.why(r.project_id, ruleId) || '—') : failing.length ? failing.join(', ') : '—'}</TableCell>
          </TableRow>;
        })}</TableBody>
      </Table>
    </Box>
  </Paper>;
}

/** A horizontal bar chart whose bars open their repositories. The table next to it is the accessible form. */
export function Bars({ items, title, onPick, format = String }: { items: Item[]; title: string; onPick?: (item: Item) => void; format?: (v: number) => string }): React.JSX.Element {
  return <Box aria-hidden sx={{ width: '100%' }}>
    <Typography variant="subtitle2" sx={{ mb: 1 }}>{title}</Typography>
    <BarChart layout="horizontal" height={Math.max(120, items.length * 30 + 60)} margin={{ left: 230 }} hideLegend
      yAxis={[{ scaleType: 'band', data: items.map((i) => short(i.key)) }]} series={[{ data: items.map((i) => i.value), valueFormatter: (v) => format(v ?? 0) }]}
      onItemClick={(_e, d) => { const item = d.dataIndex === undefined ? undefined : items[d.dataIndex]; if (item && onPick) onPick(item); }} />
  </Box>;
}

export function Stacked({ labels, series, title }: { labels: string[]; series: { label: string; data: number[] }[]; title: string }): React.JSX.Element {
  return <Box aria-hidden sx={{ width: '100%' }}>
    <Typography variant="subtitle2" sx={{ mb: 1 }}>{title}</Typography>
    <BarChart layout="horizontal" height={Math.max(160, labels.length * 30 + 90)} margin={{ left: 230 }}
      yAxis={[{ scaleType: 'band', data: labels.map(short) }]} series={series.map((s) => ({ ...s, stack: 'all' }))} />
  </Box>;
}

/** A clickable figure: the number opens the repositories it counts. */
export function Tile({ label, value, onClick, hint }: { label: string; value: string; onClick?: () => void; hint?: string }): React.JSX.Element {
  return <Paper variant="outlined" sx={{ p: 2, minWidth: 150, flex: 1, cursor: onClick ? 'pointer' : 'default' }} onClick={onClick} role={onClick ? 'button' : undefined}
    tabIndex={onClick ? 0 : undefined} onKeyDown={onClick ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(); } } : undefined} aria-label={`${label}: ${value}`}>
    <Typography variant="caption" color="text.secondary">{label}</Typography>
    <Typography variant="h4">{value}</Typography>
    {hint && <Typography variant="caption" color="text.secondary">{hint}</Typography>}
  </Paper>;
}
