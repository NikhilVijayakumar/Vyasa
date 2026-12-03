// Pure helpers of the analysis view: filters, date ranges, requests, saved filters, number formatting.
export interface Filters { workspace: string; query: string; technology: string; activity: string; origin: string; code: string; docs: string }
export const NO_FILTERS: Filters = { workspace: '', query: '', technology: '', activity: '', origin: '', code: '', docs: '' };
export type Range = '7' | '30' | '90' | 'all' | 'custom';
export type GroupBy = 'project' | 'workspace' | 'agent' | 'model' | 'day';

/** One group as the backend returns it. est_cost is null when nothing could be priced. */
export interface Group {
  key: string; label: string; input: number; output: number; cache_read: number; cache_write: number; total: number;
  sessions: number; est_cost: number | null; unpriced_tokens: number; last_used: string; project_id?: string | null;
}

export const isEmpty = (f: Filters): boolean => (Object.keys(NO_FILTERS) as (keyof Filters)[]).every((k) => !f[k]);

/** The filters as the message of one request. The same rules as the Workspaces page search. */
export function filterPayload(f: Filters): Record<string, unknown> {
  const p: Record<string, unknown> = {};
  if (f.workspace) p.workspace = f.workspace;
  if (f.query.trim()) p.query = f.query.trim();
  if (f.technology) p.technology = f.technology;
  if (f.activity) p.activity = f.activity;
  if (f.origin) p.provider = f.origin;
  if (f.code) p.has_code = f.code === 'yes';
  if (f.docs) p.has_documentation = f.docs === 'yes';
  return p;
}

const day = (d: Date): string => d.toISOString().slice(0, 10);

/** The inclusive UTC day range of a preset, or the dates the user typed. */
export function rangeDates(range: Range, from: string, to: string, now: Date = new Date()): { from?: string; to?: string } {
  if (range === 'all') return {};
  if (range === 'custom') return { ...(from ? { from } : {}), ...(to ? { to } : {}) };
  const start = new Date(now.getTime() - (Number(range) - 1) * 86_400_000);
  return { from: day(start), to: day(now) };
}

export function usageRequest(groupBy: GroupBy, f: Filters, range: Range, from: string, to: string, extra: Record<string, unknown> = {}, now?: Date): Record<string, unknown> {
  return { group_by: groupBy, ...filterPayload(f), ...rangeDates(range, from, to, now), ...extra };
}

export const SAVED_KEY = 'vyasa.analysis.filters';
interface Store { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }
const browserStore = (): Store | undefined => { try { return window.localStorage; } catch { return undefined; } };

/** Saved filters, or none when nothing is saved, the data is damaged or storage is unavailable. */
export function loadSaved(store: Store | undefined = browserStore()): Filters {
  try {
    const raw = store?.getItem(SAVED_KEY);
    const parsed = raw ? JSON.parse(raw) as { v?: number; filters?: Record<string, unknown> } : null;
    if (!parsed || parsed.v !== 1 || !parsed.filters) return NO_FILTERS;
    const out = { ...NO_FILTERS };
    for (const k of Object.keys(NO_FILTERS) as (keyof Filters)[]) if (typeof parsed.filters[k] === 'string') out[k] = parsed.filters[k] as string;
    return out;
  } catch { return NO_FILTERS; }
}

/** Saving no filters removes the saved set. Returns false when storage failed. */
export function saveFilters(f: Filters, store: Store | undefined = browserStore()): boolean {
  try {
    if (!store) return false;
    if (isEmpty(f)) store.removeItem(SAVED_KEY); else store.setItem(SAVED_KEY, JSON.stringify({ v: 1, filters: f }));
    return true;
  } catch { return false; }
}

export const sameFilters = (a: Filters, b: Filters): boolean => (Object.keys(NO_FILTERS) as (keyof Filters)[]).every((k) => a[k] === b[k]);

export function formatTokens(n: number): string {
  if (n >= 1e9) return (n / 1e9).toFixed(2) + 'B';
  if (n >= 1e6) return (n / 1e6).toFixed(2) + 'M';
  if (n >= 1e3) return (n / 1e3).toFixed(1) + 'K';
  return String(n);
}
export const formatCost = (c: number | null): string => (c === null ? '—' : '$' + (c >= 100 ? c.toFixed(0) : c.toFixed(2)));

/** The first n groups; the backend already orders by total tokens. */
export const top = (groups: Group[], n: number): Group[] => groups.slice(0, n);
/** Days in order, for a trend. */
export const byDay = (groups: Group[]): Group[] => [...groups].sort((a, b) => a.key.localeCompare(b.key));
/** The sum of groups: the overview tiles. */
export function sum(groups: Group[]): { total: number; est_cost: number | null; sessions: number; unpriced: number } {
  let cost: number | null = null;
  for (const g of groups) if (g.est_cost !== null) cost = (cost ?? 0) + g.est_cost;
  return { total: groups.reduce((a, g) => a + g.total, 0), est_cost: cost, sessions: groups.reduce((a, g) => a + g.sessions, 0), unpriced: groups.reduce((a, g) => a + g.unpriced_tokens, 0) };
}
