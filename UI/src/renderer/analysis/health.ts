// Health rules over fact rows: fixed, deterministic, and honest about what is unknown. Each rule can say why a repository is listed.
import type { Row } from './rows';

export type Verdict = 'pass' | 'fail' | 'unknown' | 'na';
export type Severity = 'action' | 'attention' | 'info';
export interface Context { now: Date; idleDays: number; recentDays: number; ui: ReadonlySet<string> }
export interface Rule {
  id: string; title: string; severity: Severity; action: string;
  evaluate: (row: Row, ctx: Context) => Verdict;
  /** A short sentence for a repository that fails the rule or is unknown to it. */
  why: (row: Row, ctx: Context, verdict: Verdict) => string;
}
export const DEFAULTS = { idleDays: 90, recentDays: 30 };
export const SUGGEST_ACTIVE_DAYS = 30;
export const SUGGEST_INACTIVE_DAYS = 180;
export const UI_CATEGORIES = ['ui-framework', 'desktop-framework', 'mobile-framework'];

export const makeContext = (now: Date, technologies: { key: string; category?: string }[] = []): Context =>
  ({ now, ...DEFAULTS, ui: new Set(technologies.filter((t) => t.category && UI_CATEGORIES.includes(t.category)).map((t) => t.key)) });
export const isUi = (row: Row, ctx: Context): boolean => row.technologies.some((k) => ctx.ui.has(k));

const hasCheckout = (r: Row): boolean => r.checkouts_active > 0;
const known = (counts: Row['counts']): boolean => counts.status === 'complete' && counts.code !== null && counts.documentation !== null;
/** The last commit when there is one, else the last git activity. */
const lastTime = (r: Row): number | null => { const t = r.last_commit_at ?? r.last_activity_at; return t ? Date.parse(t) : null; };
const ageDays = (r: Row, ctx: Context): number | null => { const t = lastTime(r); return t === null ? null : Math.floor((ctx.now.getTime() - t) / 86_400_000); };
const gitAge = (r: Row, ctx: Context): number | null => (r.git_status === 'observed' ? ageDays(r, ctx) : null);
const what = (r: Row): string => (r.last_commit_at ? 'commit' : 'git activity');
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

/** What Vyasa would suggest for a repository whose activity is not marked, and why. Never applied silently. */
export function suggest(row: Row, now: Date): { mark: 'active' | 'inactive'; reason: string } | null {
  if (row.activity !== 'unknown' || !hasCheckout(row) || row.git_status !== 'observed') return null;
  const days = ageDays(row, { now, ...DEFAULTS, ui: new Set() });
  if (days === null) return null;
  const reason = `last ${what(row)} ${days} days ago`;
  return days < SUGGEST_ACTIVE_DAYS ? { mark: 'active', reason } : days > SUGGEST_INACTIVE_DAYS ? { mark: 'inactive', reason } : null;
}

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
  { id: 'active-idle', title: 'Marked active but idle', severity: 'attention', action: 'Mark it inactive, or resume work.',
    evaluate: (r, c) => { if (r.activity !== 'active') return 'na'; const a = gitAge(r, c); return a === null ? 'unknown' : a > c.idleDays ? 'fail' : 'pass'; },
    why: (r, c, v) => (v === 'unknown' ? `git activity ${NOT_READ}` : `last ${what(r)} ${gitAge(r, c)} days ago`) },
  { id: 'inactive-recent', title: 'Marked inactive but recently active', severity: 'attention', action: 'Mark it active.',
    evaluate: (r, c) => { if (r.activity !== 'inactive') return 'na'; const a = gitAge(r, c); return a === null ? 'unknown' : a <= c.recentDays ? 'fail' : 'pass'; },
    why: (r, c, v) => (v === 'unknown' ? `git activity ${NOT_READ}` : `last ${what(r)} ${gitAge(r, c)} days ago`) },
  { id: 'unmarked', title: 'Active or inactive not decided', severity: 'info', action: 'Mark it active or inactive (a suggestion is shown on the Activity tab).',
    evaluate: (r) => (!hasCheckout(r) ? 'na' : r.activity === 'unknown' ? 'fail' : 'pass'),
    why: (r, c) => { const s = suggest(r, c.now); return s ? `not marked; suggested ${s.mark}: ${s.reason}` : 'not marked; no suggestion (git activity is unknown or in between)'; } },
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
export function evaluate(row: Row, ctx: Context): Results {
  return Object.fromEntries(RULES.map((rule) => [rule.id, rule.evaluate(row, ctx)]));
}

/** Share of passed rules among the known, applicable action and attention rules, as a whole percent; null when none is known. */
export function score(results: Results): { percent: number | null; passed: number; failed: number; failing: string[] } {
  let passed = 0; const failing: string[] = [];
  for (const rule of RULES) {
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

export function summarize(rows: Row[], ctx: Context): Summary {
  const results = new Map<string, Results>(); const scores = new Map<string, number | null>(); const byId = new Map(rows.map((r) => [r.project_id, r]));
  const perRule: RuleSummary[] = RULES.map((rule) => ({ rule, fail: 0, pass: 0, unknown: 0, na: 0, failIds: [], unknownIds: [] }));
  const needsAction: string[] = [];
  for (const row of rows) {
    const r = evaluate(row, ctx);
    results.set(row.project_id, r); scores.set(row.project_id, score(r).percent);
    perRule.forEach((s) => {
      const v = r[s.rule.id];
      if (v === 'fail') { s.fail++; s.failIds.push(row.project_id); } else if (v === 'pass') s.pass++; else if (v === 'unknown') { s.unknown++; s.unknownIds.push(row.project_id); } else s.na++;
    });
    if (RULES.some((rule) => rule.severity === 'action' && r[rule.id] === 'fail')) needsAction.push(row.project_id);
  }
  const values = [...scores.values()].filter((v): v is number => v !== null);
  const why = (projectId: string, ruleId: string): string => {
    const row = byId.get(projectId); const rule = RULES.find((x) => x.id === ruleId); const verdict = results.get(projectId)?.[ruleId];
    return row && rule && (verdict === 'fail' || verdict === 'unknown') ? rule.why(row, ctx, verdict) : '';
  };
  return { perRule, results, scores, needsAction, averageHealth: values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : null, why };
}
