// Groupings of fact rows. Every group keeps the ids of its rows, so a chart bar, a table row and a drill-down list are the same data.
import type { Marker, Row } from './rows';

export interface Group { key: string; ids: string[]; active: number; code: number; health: number | null }
export type Keys = (row: Row) => string[];
export const NONE = 'none detected';

export const byTechnology: Keys = (r) => (r.technologies.length ? r.technologies : [NONE]);
export const byLanguage: Keys = (r) => (r.languages.length ? r.languages : [NONE]);
export const byProvider: Keys = (r) => [r.provider ?? 'no checkout'];
export const byHost: Keys = (r) => [r.host ?? 'no remote'];
export const byOrganization: Keys = (r) => [r.organization ?? 'no organization'];
export const byWorkspace: Keys = (r) => [r.workspace ?? 'no checkout'];

/** One group per key, largest first then by key. A row with several keys is in several groups. */
export function groupBy(rows: Row[], keys: Keys, health: Map<string, number | null>): Group[] {
  const groups = new Map<string, { ids: string[]; active: number; code: number; scores: number[] }>();
  for (const row of rows) {
    for (const key of new Set(keys(row))) {
      const g = groups.get(key) ?? { ids: [], active: 0, code: 0, scores: [] };
      g.ids.push(row.project_id);
      if (row.activity === 'active') g.active++;
      g.code += row.counts.code ?? 0;
      const h = health.get(row.project_id);
      if (h !== null && h !== undefined) g.scores.push(h);
      groups.set(key, g);
    }
  }
  return [...groups].map(([key, g]) => ({ key, ids: g.ids, active: g.active, code: g.code, health: g.scores.length ? Math.round(g.scores.reduce((a, b) => a + b, 0) / g.scores.length) : null }))
    .sort((a, b) => b.ids.length - a.ids.length || a.key.localeCompare(b.key));
}

export const PRACTICES: Marker[] = ['readme', 'docs', 'tests', 'e2e_tests', 'agent_instructions', 'openspec_directory', 'knowledge', 'ui_mockups'];
/** `na` lists the repositories a practice does not apply to (UI mockups for a repository without a UI). */
export interface Practice { marker: Marker; present: string[]; absent: string[]; unknown: string[]; na: string[] }

/** Present, absent, unknown and not applicable repositories per practice. A repository without an active checkout is unknown. */
export function practices(rows: Row[], isUi: (row: Row) => boolean = () => true): Practice[] {
  return PRACTICES.map((marker) => {
    const p: Practice = { marker, present: [], absent: [], unknown: [], na: [] };
    for (const r of rows) {
      if (marker === 'ui_mockups' && r.checkouts_active && !isUi(r)) { p.na.push(r.project_id); continue; }
      const v = r.checkouts_active ? r.markers[marker] ?? null : null;
      (v === true ? p.present : v === false ? p.absent : p.unknown).push(r.project_id);
    }
    return p;
  });
}

/** Share of present among the repositories where the practice is known; null when none is known. */
export const adoption = (p: Practice): number | null => (p.present.length + p.absent.length ? Math.round((p.present.length / (p.present.length + p.absent.length)) * 100) : null);

export const BUCKETS = ['< 30 days', '30-90 days', '90-180 days', '> 180 days', 'no git history', 'unknown'] as const;
export type Bucket = typeof BUCKETS[number];
export const MARKS = ['active', 'inactive', 'unknown'] as const;

/** Age of the last git activity (the last commit when there is one) in a bucket; no reflog and not-yet-read are different answers. */
export function bucketOf(row: Row, now: Date): Bucket {
  if (row.git_status === 'none') return 'no git history';
  const t = row.last_commit_at ?? row.last_activity_at;
  if (row.git_status !== 'observed' || !t) return 'unknown';
  const days = (now.getTime() - Date.parse(t)) / 86_400_000;
  return days < 30 ? '< 30 days' : days < 90 ? '30-90 days' : days < 180 ? '90-180 days' : '> 180 days';
}

/** Ids per owner's mark and age bucket. */
export function activityMatrix(rows: Row[], now: Date): Record<string, Record<Bucket, string[]>> {
  const out: Record<string, Record<Bucket, string[]>> = {};
  for (const mark of MARKS) out[mark] = Object.fromEntries(BUCKETS.map((b) => [b, [] as string[]])) as Record<Bucket, string[]>;
  for (const row of rows) out[row.activity][bucketOf(row, now)].push(row.project_id);
  return out;
}

/** Unknown facts that a rescan would fill: git activity of repositories with an active checkout, and the knowledge marker. */
export function needsRescan(rows: Row[]): { git: number; knowledge: number; any: number } {
  let git = 0; let knowledge = 0; let any = 0;
  for (const r of rows) {
    if (!r.checkouts_active) continue;
    const g = r.git_status === 'unknown'; const k = r.markers.knowledge === null && r.counts.status !== 'failed';
    if (g) git++; if (k) knowledge++; if (g || k) any++;
  }
  return { git, knowledge, any };
}

/** What the catalogue says about a technology key. */
export interface Meta { key: string; name: string; category?: string; stack?: boolean }
export type Kind = 'framework' | 'engine' | 'library' | 'language' | 'none';
export interface View { keys: Keys; kinds: Map<string, Kind> }

const nameOf = (meta: Map<string, Meta>, key: string): string => meta.get(key)?.name ?? key;
/** True when the backend says which technologies are frameworks or engines. */
export const stackKnown = (meta: Map<string, Meta>): boolean => [...meta.values()].some((m) => m.stack === true);

/** The stack of a repository: its frameworks and engines, else its main language, else nothing detected. */
export function stackView(meta: Map<string, Meta>): View {
  const kinds = new Map<string, Kind>();
  const keys: Keys = (r) => {
    const stack = r.technologies.filter((k) => meta.get(k)?.stack === true).map((k) => { const m = meta.get(k)!; kinds.set(m.name, m.category === 'game-engine' ? 'engine' : 'framework'); return m.name; });
    if (stack.length) return stack;
    if (r.primary_language) { kinds.set(r.primary_language, 'language'); return [r.primary_language]; }
    kinds.set(NONE, 'none'); return [NONE];
  };
  return { keys, kinds };
}

/** Libraries and tools: the technologies that are not the stack (validation, testing, bundling, data). */
export function libraryView(meta: Map<string, Meta>): View {
  const kinds = new Map<string, Kind>();
  const keys: Keys = (r) => {
    const tools = r.technologies.filter((k) => meta.get(k)?.stack !== true).map((k) => { kinds.set(nameOf(meta, k), 'library'); return nameOf(meta, k); });
    if (tools.length) return tools;
    kinds.set(NONE, 'none'); return [NONE];
  };
  return { keys, kinds };
}

export function languageView(): View {
  const kinds = new Map<string, Kind>();
  const keys: Keys = (r) => byLanguage(r).map((k) => { kinds.set(k, k === NONE ? 'none' : 'language'); return k; });
  return { keys, kinds };
}
