// Workspace rules in the renderer: the shapes the backend returns, the checks that mirror its limits (so the editor can say what is wrong
// before saving), the one line typed to an agent, and the mapping of results onto the dashboard's rule rollup.
import type { Rule as HealthRule, Verdict } from '../analysis/health';
import type { Row } from '../analysis/rows';

export type Severity = 'action' | 'attention' | 'info';
export interface Step { task: string; skill: string }
export interface WorkspaceRule {
  id: string; title: string; severity: Severity; filter: string; steps: Step[];
  hash?: string; status?: 'draft' | 'approved' | 'invalid'; approved_at?: string | null; message?: string;
}
export interface Finding { severity: Severity; title: string; location?: string; evidence?: string; recommendation?: string }
export interface RuleResult {
  rule_id: string; project_id: string; verdict: 'pass' | 'fail' | 'unknown'; score: number | null; findings: Finding[];
  source: 'agent'; rule_hash: string | null; submitted_at: string | null; agent: string | null; stale: boolean; outdated: boolean;
}
export interface Plan { plan_id: string; agent: string; rules: number; repositories: number; runs: number; skipped_fresh: number }
export interface RuleRun { run_id: string; kind: 'evaluate' | 'author'; rule_id: string | null; project_id: string | null; display_name?: string | null; agent: string; state: 'queued' | 'running' | 'submitted' | 'cancelled'; checkout_folder?: string | null; created_at?: string; submitted_at?: string | null }

export const LIMITS = { id: 64, title: 120, filter: 300, task: 2000, skill: 100, steps: 12 };
export const ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const blankRule = (): WorkspaceRule => ({ id: '', title: '', severity: 'attention', filter: '', steps: [{ task: '', skill: '' }] });

/** A readable id from a title: lowercase words joined by hyphens. */
export const slug = (title: string): string => title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, LIMITS.id).replace(/-+$/, '');

/** What is wrong with a rule, in words, or an empty string when the backend would accept it. */
export function ruleProblem(rule: WorkspaceRule): string {
  if (!rule.title.trim()) return 'Give the rule a title.';
  if (rule.title.trim().length > LIMITS.title) return `The title has at most ${LIMITS.title} characters.`;
  if (!rule.id || rule.id.length > LIMITS.id || !ID_PATTERN.test(rule.id)) return 'The id uses lowercase letters, digits and hyphens.';
  if (rule.filter.length > LIMITS.filter) return `The filter has at most ${LIMITS.filter} characters.`;
  if (rule.steps.length < 1 || rule.steps.length > LIMITS.steps) return `A rule has 1 to ${LIMITS.steps} steps.`;
  for (const [i, step] of rule.steps.entries()) {
    if (!step.task.trim()) return `Step ${i + 1} needs a task.`;
    if (!step.skill.trim()) return `Step ${i + 1} needs a skill.`;
    if (step.task.length > LIMITS.task || step.skill.length > LIMITS.skill) return `Step ${i + 1} is too long.`;
  }
  return '';
}

/** The single line typed to an agent: it points at the Vyasa command line, which holds the task and takes the answer. */
export function agentLine(launcher: string, runId: string, kind: 'evaluate' | 'author'): string {
  const exe = launcher.includes(' ') || /[()&]/.test(launcher) ? `"${launcher}"` : launcher;
  const what = kind === 'author' ? 'draft the rule' : 'evaluate this repository';
  return `Run ${exe} rule task ${runId} to read your task, ${what} as it says, then hand your answer back with ${exe} rule submit ${runId} (JSON on standard input). Write no files in this folder.`;
}

export interface Coverage { repositories: number; judged: number; pass: number; fail: number; unknown: number; stale: number; outdated: number; notRun: number; applied: number | null }
/** How far a rule has been verified: judged = submitted, not stale and not outdated; `applied` is the share of judged repositories that pass, or null when none is judged. */
export function coverage(ruleId: string, results: RuleResult[]): Coverage {
  const mine = results.filter((r) => r.rule_id === ruleId);
  const judged = mine.filter((r) => r.submitted_at && !r.stale && !r.outdated);
  const count = (v: RuleResult['verdict']): number => judged.filter((r) => r.verdict === v).length;
  const decided = count('pass') + count('fail');
  return { repositories: mine.length, judged: judged.length, pass: count('pass'), fail: count('fail'), unknown: count('unknown'),
    stale: mine.filter((r) => r.submitted_at && r.stale).length, outdated: mine.filter((r) => r.submitted_at && r.outdated).length,
    notRun: mine.filter((r) => !r.submitted_at).length, applied: decided ? Math.round((count('pass') / decided) * 100) : null };
}

/** One line (a pasted newline would submit early) that briefs an agent opened at the workspace folder to help define rules. */
export function briefLine(launcher: string, root: string, profile: { focus: string; look_for: string }): string {
  const exe = launcher.includes(' ') || /[()&]/.test(launcher) ? `"${launcher}"` : launcher;
  const one = (text: string): string => text.replace(/\s+/g, ' ').trim();
  const context = [profile.focus && `Focus of this workspace: ${one(profile.focus)}.`, profile.look_for && `What to look at, and why: ${one(profile.look_for)}.`].filter(Boolean).join(' ');
  return `Help me define evaluation rules for the workspace at "${root}". ${context} Propose rules and for each an ordered workflow of steps (a task and the skill it follows), and discuss them with me. `
    + `When I agree to one, save it as a draft by running ${exe} rule save --root "${root}" --file - with the rule as JSON on standard input (id, title, severity action|attention|info, filter, steps [{task, skill}]). `
    + 'Never approve a rule: I approve in Vyasa. Write no files in this folder.';
}

/** The agent to preselect: the first installed one the workspace asked for, else the first installed one. */
export const pickAgent = (agents: { id: string; installed: boolean }[], preferred: string[] = []): string =>
  preferred.find((id) => agents.some((a) => a.id === id && a.installed)) ?? agents.find((a) => a.installed)?.id ?? '';

const settled = (r: RuleResult | undefined): r is RuleResult => Boolean(r) && !r!.stale && !r!.outdated;
const FOLLOW_UP = 'Open the Rules tab to read the findings.';

/** An approved workspace rule as a dashboard rule: stale, outdated or never-run results count as unknown, never as a pass. */
export function toHealthRules(root: string, rules: WorkspaceRule[], results: RuleResult[]): HealthRule[] {
  return rules.filter((r) => r.status === 'approved').map((rule) => {
    const byProject = new Map(results.filter((x) => x.rule_id === rule.id).map((x) => [x.project_id, x]));
    const found = (row: Row): RuleResult | undefined => byProject.get(row.project_id);
    return {
      id: `ws:${root}:${rule.id}`, title: `${rule.title} (workspace rule)`, severity: rule.severity, action: FOLLOW_UP,
      evaluate: (row: Row): Verdict => {
        if (row.workspace !== root) return 'na';
        const r = found(row);
        return !r || !r.submitted_at ? 'unknown' : !settled(r) ? 'unknown' : r.verdict;
      },
      why: (row: Row, _ctx, verdict: Verdict): string => {
        const r = found(row);
        if (verdict === 'unknown') return !r || !r.submitted_at ? 'not evaluated yet: run the rule' : r.outdated ? 'the rule changed since an agent judged this' : r.stale ? 'the repository changed since an agent judged this' : 'the agent could not decide';
        return r?.findings.slice(0, 2).map((f) => f.title).join('; ') || 'an agent judged it failing';
      }
    };
  });
}
