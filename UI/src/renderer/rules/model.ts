// Workspace rules in the renderer: the shapes the backend returns, the checks that mirror its limits (so the editor can say what is wrong
// before saving), the lines typed to an agent, and the mapping of results onto the dashboard's rule rollup.
import type { Rule as HealthRule, Verdict } from '../analysis/health';
import type { Row } from '../analysis/rows';

export type Severity = 'action' | 'attention' | 'info';
/** An agent persona of a rule's crew. */
export interface Persona { id: string; role: string; goal: string; backstory: string }
/** A task of the workflow, performed by one persona. */
export interface Task { title: string; description: string; agent: string; skills?: string[] }
/** A reusable skill: instructions and attached files (configuration, YAML, JSON, scripts) that tasks can use. */
export interface SkillFile { name: string; content: string }
export interface Skill { id: string; title: string; description: string; instructions: string; resources: SkillFile[]; hash?: string; status?: 'ok' | 'invalid'; message?: string }
export interface WorkspaceRule {
  id: string; title: string; severity: Severity; applies_to: string[]; agents: Persona[]; tasks: Task[];
  hash?: string; status?: 'draft' | 'approved' | 'invalid'; approved_at?: string | null; message?: string;
}
export interface Finding { severity: Severity; title: string; location?: string; evidence?: string; recommendation?: string }
export interface RuleResult {
  rule_id: string; project_id: string; verdict: 'pass' | 'fail' | 'unknown' | 'skipped'; score: number | null; findings: Finding[];
  source: 'agent'; rule_hash: string | null; submitted_at: string | null; agent: string | null; stale: boolean; outdated: boolean;
}
export interface Plan { plan_id: string; agent: string; rules: number; repositories: number; runs: number; skipped_fresh: number; not_applicable: number }
export interface RuleRun { run_id: string; kind: 'evaluate' | 'author'; rule_id: string | null; project_id: string | null; display_name?: string | null; agent: string; state: 'queued' | 'running' | 'submitted' | 'cancelled'; checkout_folder?: string | null; created_at?: string; submitted_at?: string | null }

export const SKILL_LIMITS = { title: 120, description: 300, instructions: 8000, files: 8, fileBytes: 16 * 1024, totalBytes: 64 * 1024 };
export const FILE_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
export const blankSkill = (): Skill => ({ id: '', title: '', description: '', instructions: '', resources: [] });
const bytes = (text: string): number => new TextEncoder().encode(text).length;

/** What is wrong with a skill, in words, or an empty string when the backend would accept it. */
export function skillProblem(skill: Skill): string {
  if (!skill.title.trim()) return 'Give the skill a title.';
  if (!skill.id || skill.id.length > 64 || !ID_PATTERN.test(skill.id)) return 'The id uses lowercase letters, digits and hyphens.';
  if (skill.title.trim().length > SKILL_LIMITS.title) return `The title has at most ${SKILL_LIMITS.title} characters.`;
  if (skill.description.length > SKILL_LIMITS.description) return `The description has at most ${SKILL_LIMITS.description} characters.`;
  if (!skill.instructions.trim()) return 'Write the instructions the agent follows.';
  if (skill.instructions.length > SKILL_LIMITS.instructions) return `The instructions have at most ${SKILL_LIMITS.instructions} characters.`;
  if (skill.resources.length > SKILL_LIMITS.files) return `A skill has at most ${SKILL_LIMITS.files} files.`;
  let total = 0;
  for (const [i, f] of skill.resources.entries()) {
    if (!FILE_NAME.test(f.name)) return `File ${i + 1}: use a name of letters, digits, dots, hyphens and underscores, without a folder.`;
    if (skill.resources.findIndex((x) => x.name === f.name) !== i) return `File ${f.name} appears twice.`;
    if (bytes(f.content) > SKILL_LIMITS.fileBytes) return `File ${f.name} has at most ${SKILL_LIMITS.fileBytes / 1024} KiB.`;
    total += bytes(f.content);
  }
  return total > SKILL_LIMITS.totalBytes ? `A skill's files have at most ${SKILL_LIMITS.totalBytes / 1024} KiB in all.` : '';
}

export const LIMITS = { id: 64, title: 120, role: 120, goal: 500, backstory: 1500, taskTitle: 120, taskDescription: 2000, agents: 6, tasks: 12, applies: 12, appliesEntry: 40 };
export const ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const APPLIES_PATTERN = /^[a-z0-9][a-z0-9+#._ -]*$/;

/** Languages offered next to the detected technologies when choosing what a rule applies to. */
export const LANGUAGE_CHOICES = ['python', 'typescript', 'javascript', 'rust', 'go', 'c++', 'c#', 'gdscript'];

export const blankRule = (): WorkspaceRule => ({ id: '', title: '', severity: 'attention', applies_to: [], agents: [blankAgent([])], tasks: [{ title: '', description: '', agent: 'agent-1', skills: [] }] });

/** A new persona with an id that no other persona has; ids never change, the role is what people read. */
export function blankAgent(existing: Persona[]): Persona {
  let n = 1;
  while (existing.some((a) => a.id === `agent-${n}`)) n += 1;
  return { id: `agent-${n}`, role: '', goal: '', backstory: '' };
}

/** A readable id from a title: lowercase words joined by hyphens. */
export const slug = (title: string): string => title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, LIMITS.id).replace(/-+$/, '');

/** What is wrong with a rule, in words, or an empty string when the backend would accept it. */
export function ruleProblem(rule: WorkspaceRule): string {
  if (!rule.title.trim()) return 'Give the rule a title.';
  if (rule.title.trim().length > LIMITS.title) return `The title has at most ${LIMITS.title} characters.`;
  if (!rule.id || rule.id.length > LIMITS.id || !ID_PATTERN.test(rule.id)) return 'The id uses lowercase letters, digits and hyphens.';
  if (rule.applies_to.length > LIMITS.applies || rule.applies_to.some((a) => !APPLIES_PATTERN.test(a) || a.length > LIMITS.appliesEntry)) return 'Applies to: use technology or language names such as electron, python or c++.';
  if (rule.agents.length < 1 || rule.agents.length > LIMITS.agents) return `A rule has 1 to ${LIMITS.agents} agents.`;
  for (const [i, a] of rule.agents.entries()) {
    if (!a.role.trim()) return `Agent ${i + 1} needs a role.`;
    if (!a.goal.trim()) return `Agent ${i + 1} needs a goal.`;
    if (a.role.length > LIMITS.role || a.goal.length > LIMITS.goal || a.backstory.length > LIMITS.backstory) return `Agent ${i + 1} is too long.`;
  }
  if (rule.tasks.length < 1 || rule.tasks.length > LIMITS.tasks) return `A rule has 1 to ${LIMITS.tasks} tasks.`;
  for (const [i, t] of rule.tasks.entries()) {
    if (!t.title.trim()) return `Task ${i + 1} needs a title.`;
    if (!t.description.trim()) return `Task ${i + 1} needs a description.`;
    if (!rule.agents.some((a) => a.id === t.agent)) return `Task ${i + 1} needs an agent.`;
    if (t.title.length > LIMITS.taskTitle || t.description.length > LIMITS.taskDescription) return `Task ${i + 1} is too long.`;
  }
  return '';
}

/** The role of the agent that performs a task, for display. */
export const roleOf = (rule: Pick<WorkspaceRule, 'agents'>, id: string): string => rule.agents.find((a) => a.id === id)?.role || id;

const quote = (launcher: string): string => (launcher.includes(' ') || /[()&]/.test(launcher) ? `"${launcher}"` : launcher);

/** The single line typed to an agent: it points at the Vyasa command line, which holds the task and takes the answer. */
export function agentLine(launcher: string, runId: string, kind: 'evaluate' | 'author'): string {
  const exe = quote(launcher);
  const what = kind === 'author' ? 'draft the rule' : 'evaluate this repository';
  return `Run ${exe} rule task ${runId} to read your task, ${what} as it says, then hand your answer back with ${exe} rule submit ${runId} (JSON on standard input). Write no files in this folder.`;
}

/** What an agent is told to chat as a guideline's lead: a change is published only when both agree. */
export function chatLine(launcher: string, lead: string, scope: string, aspect: string): string {
  const exe = quote(launcher);
  return `You are Vyasa's ${lead}. Read the guideline with ${exe} guideline-show ${scope} ${aspect} , then discuss with me what I want to change. Say plainly when you disagree and why. Only when you agree with a change and I say yes, publish the new version with ${exe} guideline-submit ${scope} ${aspect} , as JSON on standard input: {"intent": "...", "principles": [{"text": "...", "check": "code|graph|judgement", "rule": "", "partly": false}], "good": "...", "bad": "..."}, keeping every principle we did not change. Write no files in this folder.`;
}

/** The lead who owns a guideline. */
export function leadOf(scope: string, aspect: string): string {
  const frameworks: Record<string, string> = { prati: 'Prati Lead', astra: 'Astra Lead', amsha: 'Amsha Lead', 'adhara-sutra': 'AdharaSutra Lead', python: 'Python Lead', typescript: 'TypeScript Lead' };
  if (aspect === 'security' || aspect.startsWith('build')) return 'Security Lead';
  if (frameworks[scope]) return frameworks[scope];
  return ['design', 'theme-and-color', 'spacing-and-placement', 'components', 'localization', 'design-direction'].includes(aspect) ? 'Design Lead' : 'Software Architect';
}

export interface Coverage { repositories: number; skipped: number; judged: number; pass: number; fail: number; unknown: number; stale: number; outdated: number; notRun: number; applied: number | null }
/** How far a rule has been verified: judged = submitted, not stale and not outdated; `applied` is the share of judged repositories that pass, or null when none is decided. */
export function coverage(ruleId: string, results: RuleResult[]): Coverage {
  const all = results.filter((r) => r.rule_id === ruleId);
  const skipped = all.filter((r) => r.submitted_at && r.verdict === 'skipped' && !r.outdated).length;   // an agent found the rule does not apply there
  const mine = all.filter((r) => !(r.submitted_at && r.verdict === 'skipped' && !r.outdated));
  const judged = mine.filter((r) => r.submitted_at && !r.stale && !r.outdated);
  const count = (v: RuleResult['verdict']): number => judged.filter((r) => r.verdict === v).length;
  const decided = count('pass') + count('fail');
  return { repositories: mine.length, skipped, judged: judged.length, pass: count('pass'), fail: count('fail'), unknown: count('unknown'),
    stale: mine.filter((r) => r.submitted_at && r.stale).length, outdated: mine.filter((r) => r.submitted_at && r.outdated).length,
    notRun: mine.filter((r) => !r.submitted_at).length, applied: decided ? Math.round((count('pass') / decided) * 100) : null };
}

/** One line (a pasted newline would submit early) that briefs an agent opened at the workspace folder to help define rules. */
export function briefLine(launcher: string, root: string, profile: { focus: string; look_for: string }): string {
  const exe = quote(launcher);
  const one = (text: string): string => text.replace(/\s+/g, ' ').trim();
  const context = [profile.focus && `Focus of this workspace: ${one(profile.focus)}.`, profile.look_for && `What to look at, and why: ${one(profile.look_for)}.`].filter(Boolean).join(' ');
  return `Help me define evaluation rules for the workspace at "${root}". ${context} A rule is a small crew: which technologies it applies to (applies_to, for example electron or python), `
    + 'agent personas (id, role, goal, backstory) and ordered tasks (title, description, the persona who performs it). Propose rules, discuss them with me, and note that a repository with several components is mapped component by component. '
    + `Reusable skills (instructions plus configuration, YAML, JSON or script files, for example a design-system or architecture check) can be saved with ${exe} skill save --root "${root}" --file - (JSON: id, title, description, instructions, resources [{name, content}]) and named in a task's skills. `
    + `When I agree to one, save it as a draft by running ${exe} rule save --root "${root}" --file - with the rule as JSON on standard input (id, title, severity action|attention|info, applies_to, agents, tasks). `
    + 'Never approve a rule: I approve in Vyasa. Write no files in this folder.';
}

/** The agent to preselect: the first installed one the workspace asked for, else the first installed one. */
export const pickAgent = (agents: { id: string; installed: boolean }[], preferred: string[] = []): string =>
  preferred.find((id) => agents.some((a) => a.id === id && a.installed)) ?? agents.find((a) => a.installed)?.id ?? '';

const settled = (r: RuleResult | undefined): r is RuleResult => Boolean(r) && !r!.stale && !r!.outdated;
const FOLLOW_UP = 'Open the Rules tab to read the findings.';

/** An approved workspace rule as a dashboard rule. The backend lists a result row only for repositories the rule applies to, so a repository with no row is
 *  not applicable; stale, outdated or never-run results count as unknown, never as a pass. */
export function toHealthRules(root: string, rules: WorkspaceRule[], results: RuleResult[]): HealthRule[] {
  return rules.filter((r) => r.status === 'approved').map((rule) => {
    const byProject = new Map(results.filter((x) => x.rule_id === rule.id).map((x) => [x.project_id, x]));
    const found = (row: Row): RuleResult | undefined => byProject.get(row.project_id);
    return {
      id: `ws:${root}:${rule.id}`, title: `${rule.title} (workspace rule)`, severity: rule.severity, action: FOLLOW_UP,
      evaluate: (row: Row): Verdict => {
        if (row.workspace !== root) return 'na';
        const r = found(row);
        if (!r) return 'na';
        if (r.submitted_at && r.verdict === 'skipped' && !r.outdated) return 'na';   // an agent found the rule does not apply to this repository
        return !r.submitted_at ? 'unknown' : !settled(r) ? 'unknown' : (r.verdict as Verdict);
      },
      why: (row: Row, _ctx, verdict: Verdict): string => {
        const r = found(row);
        if (verdict === 'unknown') return !r || !r.submitted_at ? 'not evaluated yet: run the rule' : r.outdated ? 'the rule changed since an agent judged this' : r.stale ? 'the repository changed since an agent judged this' : 'the agent could not decide';
        return r?.findings.slice(0, 2).map((f) => f.title).join('; ') || 'an agent judged it failing';
      }
    };
  });
}
