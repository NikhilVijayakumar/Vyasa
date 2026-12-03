import React from 'react';
import { Box, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material';
import { BarChart } from '@mui/x-charts/BarChart';
import { LineChart } from '@mui/x-charts/LineChart';
import { PieChart } from '@mui/x-charts/PieChart';
import { useLanguage } from '@nikhilvijayakumar/prati';
import { byDay, formatCost, formatTokens, top, type Group } from './model';

const short = (s: string): string => (s.length > 18 ? s.slice(0, 17) + '…' : s);

/** The table is the accessible form of every chart: the chart is hidden from assistive technology. */
export function UsageTable({ rows, header, onSelect }: { rows: Group[]; header: string; onSelect?: (g: Group) => void }): React.JSX.Element {
  const { literal: t } = useLanguage();
  const num = { align: 'right' as const };
  return <Box sx={{ overflowX: 'auto' }}>
    <Table size="small" aria-label={header}>
      <TableHead><TableRow>
        <TableCell>{header}</TableCell><TableCell {...num}>{t['usage.total']}</TableCell><TableCell {...num}>{t['usage.input']}</TableCell><TableCell {...num}>{t['usage.output']}</TableCell>
        <TableCell {...num}>{t['usage.cacheRead']}</TableCell><TableCell {...num}>{t['usage.cacheWrite']}</TableCell><TableCell {...num}>{t['usage.sessions']}</TableCell>
        <TableCell {...num}>{t['usage.cost']}</TableCell><TableCell>{t['usage.lastUsed']}</TableCell>
      </TableRow></TableHead>
      <TableBody>{rows.map((g) => {
        const clickable = onSelect && g.project_id;
        return <TableRow key={g.key} hover={Boolean(clickable)} onClick={clickable ? () => onSelect(g) : undefined} sx={clickable ? { cursor: 'pointer' } : undefined}
          tabIndex={clickable ? 0 : undefined} onKeyDown={clickable ? (e) => { if (e.key === 'Enter') onSelect(g); } : undefined}>
          <TableCell sx={{ overflowWrap: 'anywhere' }}>{g.label}</TableCell>
          <TableCell {...num}>{formatTokens(g.total)}</TableCell><TableCell {...num}>{formatTokens(g.input)}</TableCell><TableCell {...num}>{formatTokens(g.output)}</TableCell>
          <TableCell {...num}>{formatTokens(g.cache_read)}</TableCell><TableCell {...num}>{formatTokens(g.cache_write)}</TableCell><TableCell {...num}>{g.sessions}</TableCell>
          <TableCell {...num}>{formatCost(g.est_cost)}{g.unpriced_tokens > 0 ? ` (+${formatTokens(g.unpriced_tokens)} ${t['usage.unpriced']})` : ''}</TableCell>
          <TableCell>{g.last_used.slice(0, 10)}</TableCell>
        </TableRow>;
      })}</TableBody>
    </Table>
  </Box>;
}

export function RankChart({ rows, title, limit = 10 }: { rows: Group[]; title: string; limit?: number }): React.JSX.Element {
  const shown = top(rows, limit);
  return <Box aria-hidden sx={{ width: '100%' }} title={title}>
    <Typography variant="subtitle2" sx={{ mb: 1 }}>{title}</Typography>
    <BarChart height={300} xAxis={[{ scaleType: 'band', data: shown.map((g) => short(g.label)) }]} series={[{ data: shown.map((g) => g.total), label: title, valueFormatter: (v) => formatTokens(v ?? 0) }]} hideLegend />
  </Box>;
}

export function TrendChart({ rows, title }: { rows: Group[]; title: string }): React.JSX.Element {
  const days = byDay(rows);
  return <Box aria-hidden sx={{ width: '100%' }} title={title}>
    <Typography variant="subtitle2" sx={{ mb: 1 }}>{title}</Typography>
    <LineChart height={300} xAxis={[{ scaleType: 'point', data: days.map((g) => g.key) }]} series={[{ data: days.map((g) => g.total), label: title, showMark: days.length < 40, valueFormatter: (v) => formatTokens(v ?? 0) }]} hideLegend />
  </Box>;
}

export function ShareChart({ rows, title }: { rows: Group[]; title: string }): React.JSX.Element {
  return <Box aria-hidden sx={{ width: '100%' }} title={title}>
    <Typography variant="subtitle2" sx={{ mb: 1 }}>{title}</Typography>
    <PieChart height={300} series={[{ data: rows.map((g, i) => ({ id: i, value: g.total, label: g.label })), valueFormatter: (v) => formatTokens(v.value) }]} />
  </Box>;
}
