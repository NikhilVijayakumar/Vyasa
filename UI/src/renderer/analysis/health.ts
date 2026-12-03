// Health rules over fact rows: fixed, deterministic, and honest about what is unknown. Each rule can say why a repository is listed.
import type { Row } from './rows';

export type Verdict = 'pass' | 'fail' | 'unknown' | 'na';
export type Severity = 'action' | 'attention' | 'info';
export interface Context { now: Date; ui: ReadonlySet<string> }
export interface Rule {
  id: string; title: string; severity: Severity; action: string;
  evaluate: (row: Row, ctx: Context) => Verdict;
  /** A short sentence for a repository that fails the rule or is unknown to it. */
  why: (row: Row, ctx: Context, verdict: Verdict) => string;
}
export const DEFAULT_ACTIVITY_DAYS = 14;
export const UI_CATEGORIES = ['ui-framework', 'desktop-framework', 'mobile-framework'];

export const makeContext = (now: Date, technologies: { key: string; category?: string }[] = []): Context =>
  ({ now, ui: new Set(technologies.filter((t) => t.category && UI_CATEGORIES.includes(t.category)).map((t) => t.key)) });
export const isUi = (row: Row, ctx: Context): boolean => row.technologies.some((k) => ctx.ui.has(k));

const hasCheckout = (r: Row): boolean => r.checkouts_active > 0;
const known = (counts: Row['counts']): boolean => counts.status === 'complete' && counts.code !== null && counts.documentation !== null;
export type EvidenceKind = 'commit' | 'file change' | 'git activity';
/** The newest of the last commit and the last file change, else the last git activity; null when nothing is known. */
export function evidenceOf(r: Row): { at: number; kind: EvidenceKind } | null {
  const commit = r.last_commit_at ? Date.parse(r.last_commit_at) : NaN;
  const change = r.last_change_at ? Date.parse(r.last_change_at) : NaN;
  if (!Number.isNaN(commit) || !Number.isNaN(change)) return !Number.isNaN(commit) && (Number.isNaN(change) || commit >= change) ? { at: commit, kind: 'commit' } : { at: change, kind: 'file change' };
  const last = r.last_activity_at ? Date.parse(r.last_activity_at) : NaN;
  return Number.isNaN(last) ? null : { at: last, kind: 'git activity' };
}
export const ageDays = (r: Row, ctx: { now: Date }): number | null => { const e = evidenceOf(r); return e ? Math.max(0, Math.floor((ctx.now.getTime() - e.at) / 86_400_000)) : null; };
/** The window of the repository's workspace, in days. */
export const windowOf = (r: Row): number => r.activity_days ?? DEFAULT_ACTIVITY_DAYS;
/** The owner's mark. From an older backend `activity` is the mark itself. */
export const markOf = (r: Row): 'active' | 'inactive' | null => (r.activity_mark !== undefined ? r.activity_mark : r.activity === 'unknown' ? null : r.activity);
/** One sentence on what decided the activity of a repository, for lists. */
export function activityText(r: Row, ctx: { now: Date }): string {
  const e = evidenceOf(r); const age = ageDays(r, ctx);
  if (markOf(r)) return `${r.activity} (your mark)${e ? `; last ${e.kind} ${age} days ago` : ''}`;
  return e ? `${r.activity}: last ${e.kind} ${age} days ago (window ${windowOf(r)})` : 'unknown: no commit or file change recorded';
}
const NO_EVIDENCE = 'no commit or file change time yet: scan to read it';
const NOT_READ = 'not read yet: scan to read it';
const NOT_COUNTED = 'files not fully counted yet: rescan';

const practice = (marker: keyof Row['markers']) => (r: Row): Verdict => (!hasCheckout(r) ? 'na' : r.markers[marker] === null || r.markers[marker] === undefined ? 'unknown' : r.markers[marker] ? 'pass' : 'fail');
/** Rules about code: not applicable when the complete count shows no code; unknown when the count is not known. */
const withCode = (r: Row, inner: () => Verdict): Verdict => {
  if (!hasCheckout(r)) return 'na';
  if (r.counts.code === null) return 'unknown';
  if (r.counts.status === 'complete' && r.counts.code === 0) return 'na';
  return inner();
};
const markerWhy = (fail: string) => (_r: Row, _c: Context, v: Verdict): string => (v === 'unknown' ? NOT_READ : fail);

export const RULES: Rule[] = [
  { id: 'empty-repo', title: 'Empty repository', severity: 'action', action: 'Add code or documentation, or remove the folder.',
    evaluate: (r) => (!hasCheckout(r) ? 'na' : !known(r.counts) ? 'unknown' : r.counts.code === 0 && r.counts.documentation === 0 ? 'fail' : 'pass'),
    why: (_r, _c, v) => (v === 'unknown' ? NOT_COUNTED : 'no code and no documentation files') },
  { id: 'checkout-unavailable', title: 'Checkout missing or inaccessible', severity: 'action', action: 'Restore the folder or remove the project from the index.',
    evaluate: (r) => (r.state === 'missing' || r.state === 'inaccessible' ? 'fail' : 'pass'), why: (r) => `the checkout is ${r.state}` },
  { id: 'identity-review', title: 'Identity needs review', severity: 'action', action: 'Open the project and resolve the identity candidates.',
    evaluate: (r) => (r.has_open_candidates ? 'fail' : 'pass'), why: () => 'an identity review candidate is open' },
  { id: 'scan-incomplete', title: 'Scan incomplete', severity: 'action', action: 'Rescan the project.',
    evaluate: (r) => (!hasCheckout(r) ? 'na' : r.counts.status === 'unknown' ? 'unknown' : r.counts.status === 'complete' ? 'pass' : 'fail'),
    why: (r, _c, v) => (v === 'unknown' ? 'not scanned yet' : `the last scan was ${r.counts.status}`) },
  { id: 'code-no-docs', title: 'Code without documentation', severity: 'attention', action: 'Add documentation.',
    evaluate: (r) => withCode(r, () => (!known(r.counts) ? 'unknown' : r.counts.documentation === 0 ? 'fail' : 'pass')),
    why: (r, _c, v) => (v === 'unknown' ? NOT_COUNTED : `${r.counts.code} code files and no documentation files`) },
  { id: 'no-readme', title: 'No README', severity: 'attention', action: 'Add a README.', evaluate: practice('readme'), why: markerWhy('no README at the repository root') },
  { id: 'code-no-tests', title: 'Code without tests', severity: 'attention', action: 'Add tests.',
    evaluate: (r) => withCode(r, () => (r.markers.tests === true ? 'pass' : r.markers.tests === null ? 'unknown' : 'fail')), why: markerWhy('no tests folder or test files found') },
  { id: 'no-agent-instructions', title: 'No agent instructions', severity: 'attention', action: 'Add AGENTS.md or CLAUDE.md.', evaluate: practice('agent_instructions'),
    why: markerWhy('no AGENTS.md, CLAUDE.md or GEMINI.md found') },
  { id: 'local-only', title: 'Local only (no remote)', severity: 'attention', action: 'Publish the repository or accept that it is local.',
    evaluate: (r) => (!hasCheckout(r) ? 'na' : r.provider === 'none' ? 'fail' : 'pass'), why: () => 'no git remote is configured' },
  { id: 'active-idle', title: 'Marked active but idle', severity: 'attention', action: 'Clear the mark so Vyasa decides from the evidence, or resume work.',
    evaluate: (r, c) => { if (markOf(r) !== 'active') return 'na'; const a = ageDays(r, c); return a === null ? 'unknown' : a > windowOf(r) ? 'fail' : 'pass'; },
    why: (r, c, v) => (v === 'unknown' ? NO_EVIDENCE : `no commit or file change for ${ageDays(r, c)} days (window ${windowOf(r)})`) },
  { id: 'inactive-recent', title: 'Marked inactive but recently active', severity: 'attention', action: 'Clear the mark so Vyasa decides from the evidence.',
    evaluate: (r, c) => { if (markOf(r) !== 'inactive') return 'na'; const a = ageDays(r, c); return a === null ? 'unknown' : a <= windowOf(r) ? 'fail' : 'pass'; },
    why: (r, c, v) => (v === 'unknown' ? NO_EVIDENCE : `last ${evidenceOf(r)?.kind} ${ageDays(r, c)} days ago (window ${windowOf(r)})`) },
  { id: 'docs-only', title: 'Documentation only (no code)', severity: 'info', action: 'Nothing to do if this is intended.',
    evaluate: (r) => (!hasCheckout(r) ? 'na' : !known(r.counts) ? 'unknown' : r.counts.code === 0 && (r.counts.documentation ?? 0) > 0 ? 'fail' : 'pass'),
    why: (_r, _c, v) => (v === 'unknown' ? NOT_COUNTED : 'documentation files only, no code') },
  { id: 'no-openspec', title: 'No OpenSpec', severity: 'info', action: 'Adopt OpenSpec if specifications are wanted.', evaluate: practice('openspec_directory'), why: markerWhy('no openspec folder') },
  { id: 'no-knowledge', title: 'No knowledge bundle', severity: 'info', action: 'Add a knowledge folder with profile.json.', evaluate: practice('knowledge'), why: markerWhy('no knowledge/profile.json') },
  { id: 'no-e2e', title: 'No end-to-end tests', severity: 'info', action: 'Add end-to-end tests if the product needs them.',
    evaluate: (r) => withCode(r, () => (r.markers.e2e_tests === true ? 'pass' : r.markers.e2e_tests === null || r.markers.e2e_tests === undefined ? 'unknown' : 'fail')), why: markerWhy('no e2e folder, e2e test files or Playwright/Cypress config found') },
  { id: 'ui-no-mockups', title: 'UI without mockups', severity: 'info', action: 'Add mockups or wireframes (a mockups folder or design files).',
    evaluate: (r, c) => (!hasCheckout(r) || !isUi(r, c) ? 'na' : r.markers.ui_mockups === null || r.markers.ui_mockups === undefined ? 'unknown' : r.markers.ui_mockups ? 'pass' : 'fail'),
    why: markerWhy('a UI repository with no mockups folder or design files') },
];

export type Results = Record<string, Verdict>;
export function evaluate(row: Row, ctx: Context, rules: Rule[] = RULES): Results {
  return Object.fromEntries(rules.map((rule) => [rule.id, rule.evaluate(row, ctx)]));
}

/** Share of passed rules among the known, applicable action and attention rules, as a whole percent; null when none is known. */
export function score(results: Results, rules: Rule[] = RULES): { percent: number | null; passed: number; failed: number; failing: string[] } {
  let passed = 0; const failing: string[] = [];
  for (const rule of rules) {
    if (rule.severity === 'info') continue;
    const v = results[rule.id];
    if (v === 'pass') passed++; else if (v === 'fail') failing.push(rule.id);
  }
  const total = passed + failing.length;
  return { percent: total ? Math.round((passed / total) * 100) : null, passed, failed: failing.length, failing };
}

export interface RuleSummary { rule: Rule; fail: number; pass: number; unknown: number; na: number; failIds: string[]; unknownIds: string[] }
export interface Summary {
  perRule: RuleSummary[]; results: Map<string, Results>; scores: Map<string, number | null>;
  needsAction: string[]; averageHealth: number | null;
  /** Why a repository is listed under a rule (its failure or its unknown), or an empty string. */
  why: (projectId: string, ruleId: string) => string;
}

/** `extra` are rules added to the fixed ones (a workspace's own rules): they are rolled up and scored like the others. */
export function summarize(rows: Row[], ctx: Context, extra: Rule[] = []): Summary {
  const all = [...RULES, ...extra];
  const results = new Map<string, Results>(); const scores = new Map<string, number | null>(); const byId = new Map(rows.map((r) => [r.project_id, r]));
  const perRule: RuleSummary[] = all.map((rule) => ({ rule, fail: 0, pass: 0, unknown: 0, na: 0, failIds: [], unknownIds: [] }));
  const needsAction: string[] = [];
  for (const row of rows) {
    const r = evaluate(row, ctx, all);
    results.set(row.project_id, r); scores.set(row.project_id, score(r, all).percent);
    perRule.forEach((s) => {
      const v = r[s.rule.id];
      if (v === 'fail') { s.fail++; s.failIds.push(row.project_id); } else if (v === 'pass') s.pass++; else if (v === 'unknown') { s.unknown++; s.unknownIds.push(row.project_id); } else s.na++;
    });
    if (all.some((rule) => rule.severity === 'action' && r[rule.id] === 'fail')) needsAction.push(row.project_id);
  }
  const values = [...scores.values()].filter((v): v is number => v !== null);
  const why = (projectId: string, ruleId: string): string => {
    const row = byId.get(projectId); const rule = all.find((x) => x.id === ruleId); const verdict = results.get(projectId)?.[ruleId];
    return row && rule && (verdict === 'fail' || verdict === 'unknown') ? rule.why(row, ctx, verdict) : '';
  };
  return { perRule, results, scores, needsAction, averageHealth: values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : null, why };
}
