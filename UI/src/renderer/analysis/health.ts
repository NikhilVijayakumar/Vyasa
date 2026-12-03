// Health rules over fact rows: fixed, deterministic, and honest about what is unknown. The table lives in the design of the change.
import type { Row } from './rows';

export type Verdict = 'pass' | 'fail' | 'unknown' | 'na';
export type Severity = 'action' | 'attention' | 'info';
export interface Context { now: Date; idleDays: number; recentDays: number }
export interface Rule { id: string; title: string; severity: Severity; action: string; evaluate: (row: Row, ctx: Context) => Verdict }
export const DEFAULTS = { idleDays: 90, recentDays: 30 };

const hasCheckout = (r: Row): boolean => r.checkouts_active > 0;
const known = (counts: Row['counts']): boolean => counts.status === 'complete' && counts.code !== null && counts.documentation !== null;
/** The last commit when there is one, else the last git activity. */
const lastTime = (r: Row): number | null => { const t = r.last_commit_at ?? r.last_activity_at; return t ? Date.parse(t) : null; };
const ageDays = (r: Row, ctx: Context): number | null => { const t = lastTime(r); return t === null ? null : (ctx.now.getTime() - t) / 86_400_000; };
const practice = (marker: keyof Row['markers']) => (r: Row): Verdict => (!hasCheckout(r) ? 'na' : r.markers[marker] === null ? 'unknown' : r.markers[marker] ? 'pass' : 'fail');
/** Rules about code: not applicable when the complete count shows no code; unknown when the count is not known. */
const withCode = (r: Row, inner: () => Verdict): Verdict => {
  if (!hasCheckout(r)) return 'na';
  if (r.counts.code === null) return 'unknown';
  if (r.counts.status === 'complete' && r.counts.code === 0) return 'na';
  return inner();
};

export const RULES: Rule[] = [
  { id: 'empty-repo', title: 'Empty repository', severity: 'action', action: 'Add code or documentation, or remove the folder.',
    evaluate: (r) => (!hasCheckout(r) ? 'na' : !known(r.counts) ? 'unknown' : r.counts.code === 0 && r.counts.documentation === 0 ? 'fail' : 'pass') },
  { id: 'checkout-unavailable', title: 'Checkout missing or inaccessible', severity: 'action', action: 'Restore the folder or remove the project from the index.',
    evaluate: (r) => (r.state === 'missing' || r.state === 'inaccessible' ? 'fail' : 'pass') },
  { id: 'identity-review', title: 'Identity needs review', severity: 'action', action: 'Open the project and resolve the identity candidates.',
    evaluate: (r) => (r.has_open_candidates ? 'fail' : 'pass') },
  { id: 'scan-incomplete', title: 'Scan incomplete', severity: 'action', action: 'Rescan the project.',
    evaluate: (r) => (!hasCheckout(r) ? 'na' : r.counts.status === 'unknown' ? 'unknown' : r.counts.status === 'complete' ? 'pass' : 'fail') },
  { id: 'code-no-docs', title: 'Code without documentation', severity: 'attention', action: 'Add documentation.',
    evaluate: (r) => withCode(r, () => (!known(r.counts) ? 'unknown' : r.counts.documentation === 0 ? 'fail' : 'pass')) },
  { id: 'no-readme', title: 'No README', severity: 'attention', action: 'Add a README.', evaluate: practice('readme') },
  { id: 'code-no-tests', title: 'Code without tests', severity: 'attention', action: 'Add tests.',
    evaluate: (r) => withCode(r, () => (r.markers.tests === true ? 'pass' : r.markers.tests === null ? 'unknown' : 'fail')) },
  { id: 'no-agent-instructions', title: 'No agent instructions', severity: 'attention', action: 'Add AGENTS.md or CLAUDE.md.', evaluate: practice('agent_instructions') },
  { id: 'local-only', title: 'Local only (no remote)', severity: 'attention', action: 'Publish the repository or accept that it is local.',
    evaluate: (r) => (!hasCheckout(r) ? 'na' : r.provider === 'none' ? 'fail' : 'pass') },
  { id: 'active-idle', title: 'Marked active but idle', severity: 'attention', action: 'Mark it inactive, or resume work.',
    evaluate: (r, c) => { if (r.activity !== 'active') return 'na'; const a = r.git_status === 'observed' ? ageDays(r, c) : null; return a === null ? 'unknown' : a > c.idleDays ? 'fail' : 'pass'; } },
  { id: 'inactive-recent', title: 'Marked inactive but recently active', severity: 'attention', action: 'Mark it active.',
    evaluate: (r, c) => { if (r.activity !== 'inactive') return 'na'; const a = r.git_status === 'observed' ? ageDays(r, c) : null; return a === null ? 'unknown' : a <= c.recentDays ? 'fail' : 'pass'; } },
  { id: 'unmarked', title: 'Activity not marked', severity: 'attention', action: 'Mark it active or inactive.',
    evaluate: (r) => (!hasCheckout(r) ? 'na' : r.activity === 'unknown' ? 'fail' : 'pass') },
  { id: 'docs-only', title: 'Documentation only (no code)', severity: 'info', action: 'Nothing to do if this is intended.',
    evaluate: (r) => (!hasCheckout(r) ? 'na' : !known(r.counts) ? 'unknown' : r.counts.code === 0 && (r.counts.documentation ?? 0) > 0 ? 'fail' : 'pass') },
  { id: 'no-openspec', title: 'No OpenSpec', severity: 'info', action: 'Adopt OpenSpec if specifications are wanted.', evaluate: practice('openspec_directory') },
  { id: 'no-knowledge', title: 'No knowledge bundle', severity: 'info', action: 'Add a knowledge folder with profile.json.', evaluate: practice('knowledge') },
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
}

export function summarize(rows: Row[], ctx: Context): Summary {
  const results = new Map<string, Results>(); const scores = new Map<string, number | null>();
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
  return { perRule, results, scores, needsAction, averageHealth: values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : null };
}
