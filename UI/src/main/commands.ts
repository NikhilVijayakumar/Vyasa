// The only backend actions the renderer may reach, and how each one's input is checked.
// The renderer sends a channel name and one plain value; the action id and payload are built here, never taken from it.
import { validProjectId } from './project-scan';

export class BadRequest extends Error {}

type Payload = Record<string, unknown>;
export interface Command {
  action: string;
  payload: (input: unknown) => Payload;
}

const none = (): Payload => ({});
const bad = (message: string): never => { throw new BadRequest(message); };
const object = (input: unknown, message: string): Record<string, unknown> => (input && typeof input === 'object' ? input as Record<string, unknown> : bad(message));
const text = (value: unknown, max: number): boolean => typeof value === 'string' && value.length <= max;

export const projectId = (input: unknown): Payload => (validProjectId(input) ? { project_id: input } : bad('Invalid project identifier.'));

/** The repository page: every delivery request is checked here and again by the backend. */
const names = (value: unknown): value is string[] => Array.isArray(value) && value.length <= 8 && value.every((v) => typeof v === 'string' && v.length > 0 && v.length <= 80);
const deliveryRequest = (build: (o: Record<string, unknown>) => Payload | null) => (input: unknown): Payload => build(object(input, 'Invalid request.')) ?? bad('Invalid request.');
const deliveryView = deliveryRequest((o) => (validProjectId(o.id) && text(o.user, 80) && (o.add === undefined || names(o.add)) && (o.remove === undefined || names(o.remove))
  ? { project_id: o.id, user: o.user, ...(o.add ? { add: o.add } : {}), ...(o.remove ? { remove: o.remove } : {}) } : null));
const deliveryLink = deliveryRequest((o) => (validProjectId(o.id) && text(o.studioProject, 40) ? { project_id: o.id, studio_project: o.studioProject } : null));
const deliveryTime = deliveryRequest((o) => (validProjectId(o.id) && text(o.user, 80) && Number.isInteger(o.seconds) ? { project_id: o.id, user: o.user, seconds: o.seconds } : null));
const deliveryRepository = deliveryRequest((o) => (text(o.root, 500) && text(o.name, 80) && names(o.stacks) ? { root: o.root, name: o.name, stacks: o.stacks } : null));

/** Principle files: the backend checks the aspect, the fields and the path again. */
const principle = (build: (o: Record<string, unknown>) => Payload | null) => deliveryRequest((o) => {
  const rest = validProjectId(o.id) && typeof o.aspect === 'string' && /^[a-z-]{1,40}$/.test(o.aspect) ? build(o) : null;
  return rest ? { project_id: o.id, aspect: o.aspect, ...rest } : null;
});

const activity = (input: unknown): Payload => {
  const { id, activity: value } = object(input, 'Invalid activity request.');
  // 'auto' clears the mark, so the activity is derived from the evidence again
  return validProjectId(id) && (value === 'active' || value === 'inactive' || value === 'auto') ? { project_id: id, activity: value } : bad('Invalid activity request.');
};

const workspaceName = (input: unknown): Payload => {
  const { root, name } = object(input, 'Invalid workspace name request.');
  if (typeof root !== 'string' || !root || root.length > 500 || typeof name !== 'string' || !name.trim() || name.trim().length > 100) return bad('Invalid workspace name request.');
  return { root, name };
};

const workspaceRoot = (input: unknown): Payload => {
  const { root } = object(input, 'Invalid workspace request.');
  return typeof root === 'string' && root && root.length <= 500 ? { root } : bad('Invalid workspace request.');
};

/** What a workspace is for, what to look at and why, and its agents; the backend checks the root and the limits again. */
const workspaceProfile = (input: unknown): Payload => {
  const { root, focus, look_for: lookFor, agents } = object(input, 'Invalid workspace profile.');
  if (typeof root !== 'string' || !root || root.length > 500 || !text(focus, 1000) || !text(lookFor, 2000)
    || !Array.isArray(agents) || agents.length > 8 || !agents.every((a) => typeof a === 'string' && /^[a-z0-9_-]{1,40}$/.test(a))) return bad('Invalid workspace profile.');
  return { root, focus, look_for: lookFor, agents };
};

/** The activity window of one workspace: a whole number of days from 1 to 3650. */
const activityDays = (input: unknown): Payload => {
  const { root, days } = object(input, 'Invalid activity window request.');
  if (typeof root !== 'string' || !root || root.length > 500 || typeof days !== 'number' || !Number.isInteger(days) || days < 1 || days > 3650) return bad('Invalid activity window request.');
  return { root, days };
};

/** Workspace rules: every request names a workspace root; the backend validates the rest. */
const ruleText = (value: unknown, max: number): value is string => typeof value === 'string' && value.length > 0 && value.length <= max;
const ruleRequest = (message: string, build: (o: Record<string, unknown>) => Payload | null) => (input: unknown): Payload => {
  const o = object(input, message);
  const built = ruleText(o.root, 500) ? build(o) : null;
  return built ? { root: o.root, ...built } : bad(message);  // every rule action names its workspace root
};
const ruleIds = (value: unknown): value is string[] => Array.isArray(value) && value.length > 0 && value.length <= 50 && value.every((v) => ruleText(v, 64));
const AGENT_ID = /^[a-z0-9_-]{1,40}$/;
const RULE_COMMANDS: Record<string, Command> = {
  'vyasa:skill-list': { action: 'skill.list', payload: ruleRequest('Invalid skills request.', () => ({})) },
  'vyasa:skill-get': { action: 'skill.get', payload: ruleRequest('Invalid skill request.', (o) => (ruleText(o.id, 64) ? { id: o.id } : null)) },
  'vyasa:skill-save': { action: 'skill.save', payload: ruleRequest('Invalid skill.', (o) => (o.skill && typeof o.skill === 'object' && !Array.isArray(o.skill) ? { skill: o.skill } : null)) },
  'vyasa:skill-delete': { action: 'skill.delete', payload: ruleRequest('Invalid skill request.', (o) => (ruleText(o.id, 64) ? { id: o.id } : null)) },
  'vyasa:rule-list': { action: 'rule.list', payload: ruleRequest('Invalid rules request.', () => ({})) },
  'vyasa:rule-get': { action: 'rule.get', payload: ruleRequest('Invalid rule request.', (o) => (ruleText(o.id, 64) ? { id: o.id } : null)) },
  'vyasa:rule-save': { action: 'rule.save', payload: ruleRequest('Invalid rule.', (o) => (o.rule && typeof o.rule === 'object' && !Array.isArray(o.rule) ? { rule: o.rule } : null)) },
  'vyasa:rule-delete': { action: 'rule.delete', payload: ruleRequest('Invalid rule request.', (o) => (ruleText(o.id, 64) ? { id: o.id } : null)) },
  'vyasa:rule-approve': { action: 'rule.approve', payload: ruleRequest('Invalid approval request.', (o) => (ruleText(o.id, 64) && ruleText(o.hash, 128) ? { id: o.id, hash: o.hash } : null)) },
  'vyasa:rule-author': { action: 'rule.author.start', payload: ruleRequest('Describe the rule in 1 to 2000 characters.', (o) => (ruleText(o.description, 2000) && (o.agent === undefined || (typeof o.agent === 'string' && AGENT_ID.test(o.agent))) ? { description: o.description, ...(o.agent ? { agent: o.agent } : {}) } : null)) },
  'vyasa:rule-plan': { action: 'rule.run.plan', payload: ruleRequest('Invalid run plan.', (o) => (ruleIds(o.rule_ids) && typeof o.agent === 'string' && AGENT_ID.test(o.agent)
    && (o.project_ids === undefined || (Array.isArray(o.project_ids) && o.project_ids.length > 0 && o.project_ids.length <= 5000 && o.project_ids.every((v) => ruleText(v, 200))))
    ? { rule_ids: o.rule_ids, agent: o.agent, ...(o.project_ids ? { project_ids: o.project_ids } : {}) } : null)) },
  'vyasa:rule-start': { action: 'rule.run.start', payload: (input) => { const { plan_id } = object(input, 'Invalid plan.'); return ruleText(plan_id, 64) ? { plan_id } : bad('Invalid plan.'); } },
  'vyasa:rule-next': { action: 'rule.run.next', payload: ruleRequest('Invalid request.', () => ({})) },
  'vyasa:rule-cancel': { action: 'rule.run.cancel', payload: ruleRequest('Invalid request.', () => ({})) },
  'vyasa:rule-runs': { action: 'rule.run.list', payload: ruleRequest('Invalid request.', (o) => (o.limit === undefined ? { limit: 100 } : Number.isInteger(o.limit) && (o.limit as number) >= 1 && (o.limit as number) <= 500 ? { limit: o.limit } : null)) },
  'vyasa:rule-results': { action: 'rule.results', payload: ruleRequest('Invalid request.', () => ({})) },
  'vyasa:delivery-view': { action: 'delivery.view', payload: deliveryView },
  'vyasa:delivery-link': { action: 'delivery.link', payload: deliveryLink },
  'vyasa:product-list': { action: 'product.list', payload: deliveryRequest(() => ({})) },
  'vyasa:product-link': { action: 'product.link', payload: deliveryRequest((o) => (typeof o.product === 'string' && /^[a-z0-9]{1,40}$/.test(o.product) && validProjectId(o.id) && typeof o.name === 'string' && o.name.length >= 1 && o.name.length <= 200 ? { product: o.product, project_id: o.id, name: o.name } : null)) },
  'vyasa:product-approve': { action: 'product.approve', payload: deliveryRequest((o) => (typeof o.product === 'string' && /^[a-z0-9]{1,40}$/.test(o.product) && validProjectId(o.id) && names(o.stacks) && names(o.employees) && text(o.user, 80) && (o.user as string).length > 0
    ? { product: o.product, project_id: o.id, stacks: o.stacks, employees: o.employees, user: o.user } : null)) },
  'vyasa:principle-list': { action: 'principle.list', payload: none },
  'vyasa:principle-get': { action: 'principle.get', payload: principle(() => ({})) },
  'vyasa:principle-save': { action: 'principle.save', payload: principle((o) => (o.fields && typeof o.fields === 'object' && text(o.baseHash, 64) ? { fields: o.fields, base_hash: o.baseHash } : null)) },
  'vyasa:principle-review': { action: 'principle.review', payload: deliveryRequest((o) => (o.done === undefined || text(o.done, 80) ? { done: o.done ?? '' } : null)) },
  'vyasa:principle-amend': { action: 'principle.amend', payload: deliveryRequest((o) => (Array.isArray(o.changes) && o.changes.length <= 100 ? { changes: o.changes } : null)) },
  'vyasa:principle-advisories': { action: 'principle.advisories', payload: none },
  'vyasa:principle-report': { action: 'principle.report', payload: projectId },
  'vyasa:principle-references': { action: 'principle.references', payload: principle(() => ({})) },
  'vyasa:principle-audit': { action: 'principle.audit', payload: deliveryRequest((o) => (validProjectId(o.id) && (o.aspect === '' || (typeof o.aspect === 'string' && /^[a-z-]{1,40}$/.test(o.aspect))) ? { project_id: o.id, aspect: o.aspect } : null)) },
  'vyasa:delivery-time': { action: 'delivery.add_time', payload: deliveryTime },
  'vyasa:repository-create': { action: 'delivery.create_repository', payload: deliveryRepository },
  'vyasa:workforce-scope-list': { action: 'workforce.scope.list', payload: ruleRequest('Invalid workforce request.', () => ({})) },
  'vyasa:workforce-scope-get': { action: 'workforce.scope.get', payload: ruleRequest('Invalid scope request.', (o) => (ruleText(o.id, 160) ? { id: o.id } : null)) },
  'vyasa:workforce-scope-save': { action: 'workforce.scope.save', payload: ruleRequest('Invalid scope.', (o) => (o.scope && typeof o.scope === 'object' && !Array.isArray(o.scope) ? { scope: o.scope } : null)) },
  'vyasa:workforce-workflow-list': { action: 'workforce.workflow.list', payload: ruleRequest('Invalid workflow list.', (o) => (o.scope_id === undefined ? {} : ruleText(o.scope_id, 160) ? { scope_id: o.scope_id } : null)) },
  'vyasa:workforce-workflow-approve': { action: 'workforce.workflow.approve', payload: ruleRequest('Invalid workflow approval.', (o) => (ruleText(o.id, 160) && ruleText(o.hash, 128) ? { id: o.id, hash: o.hash } : null)) },
  'vyasa:workforce-employee-list': { action: 'workforce.employee.list', payload: ruleRequest('Invalid employee list.', (o) => (ruleText(o.scope_id, 160) ? { scope_id: o.scope_id, ...(o.status ? { status: o.status } : {}) } : null)) },
  'vyasa:workforce-employee-save': { action: 'workforce.employee.save', payload: ruleRequest('Invalid employee.', (o) => (o.employee && typeof o.employee === 'object' && !Array.isArray(o.employee) ? { employee: o.employee } : null)) },
  'vyasa:workforce-employee-retire': { action: 'workforce.employee.retire', payload: ruleRequest('Invalid employee retire.', (o) => (ruleText(o.id, 160) ? { id: o.id } : null)) },
  'vyasa:workforce-project-plan': { action: 'workforce.project.plan', payload: ruleRequest('Invalid plan request.', (o) => (o.plan && typeof o.plan === 'object' && !Array.isArray(o.plan) ? { plan: o.plan } : null)) },
  'vyasa:workforce-project-start': { action: 'workforce.project.start', payload: (input) => { const { plan_id } = object(input, 'Invalid plan.'); return ruleText(plan_id, 64) ? { plan_id } : bad('Invalid plan.'); } },
  'vyasa:workforce-project-list': { action: 'workforce.project.list', payload: ruleRequest('Invalid project list.', (o) => (o.scope_id === undefined ? {} : ruleText(o.scope_id, 160) ? { scope_id: o.scope_id } : null)) },
  'vyasa:workforce-task-list': { action: 'workforce.task.list', payload: ruleRequest('Invalid task list.', (o) => (o.project_id === undefined ? {} : ruleText(o.project_id, 64) ? { project_id: o.project_id } : null)) },
  'vyasa:workforce-task-brief': { action: 'workforce.task.brief', payload: ruleRequest('Invalid brief request.', (o) => (ruleText(o.id, 160) ? { id: o.id, ...(ruleText(o.openspec_change, 160) ? { openspec_change: o.openspec_change } : {}) } : null)) },
  'vyasa:workforce-sprint-list': { action: 'workforce.sprint.list', payload: ruleRequest('Invalid sprint list.', (o) => (o.scope_id === undefined ? {} : ruleText(o.scope_id, 160) ? { scope_id: o.scope_id } : null)) },
  'vyasa:workforce-sprint-create': { action: 'workforce.sprint.create', payload: ruleRequest('Invalid sprint.', (o) => (o.sprint && typeof o.sprint === 'object' && !Array.isArray(o.sprint) ? { sprint: o.sprint } : null)) },
  'vyasa:workforce-sprint-start': { action: 'workforce.sprint.start', payload: ruleRequest('Invalid sprint.', (o) => (ruleText(o.id, 64) ? { id: o.id } : null)) },
  'vyasa:workforce-sprint-close': { action: 'workforce.sprint.close', payload: ruleRequest('Invalid sprint.', (o) => (ruleText(o.id, 64) ? { id: o.id, ...(ruleText(o.carry_to, 64) ? { carry_to: o.carry_to } : {}) } : null)) },
  'vyasa:workforce-run-start': { action: 'workforce.run.start', payload: ruleRequest('Invalid run start.', (o) => (ruleText(o.id, 160) && ruleText(o.harness, 80) ? { id: o.id, harness: o.harness, ...(ruleText(o.openspec_change, 160) ? { openspec_change: o.openspec_change } : {}) } : null)) },
  'vyasa:workforce-run-submit': { action: 'workforce.run.submit', payload: (input) => { const o = object(input, 'Invalid run submit.'); return ruleText(o.run_id, 64) && o.result && typeof o.result === 'object' && !Array.isArray(o.result) ? { run_id: o.run_id, result: o.result } : bad('Invalid run submit.'); } },
  'vyasa:workforce-run-cancel': { action: 'workforce.run.cancel', payload: ruleRequest('Invalid run cancel.', (o) => (ruleText(o.id, 64) ? { id: o.id } : null)) },
  'vyasa:workforce-run-list': { action: 'workforce.run.list', payload: ruleRequest('Invalid run list.', (o) => ({ ...(ruleText(o.task_id, 160) ? { task_id: o.task_id } : {}), ...(ruleText(o.project_id, 64) ? { project_id: o.project_id } : {}) })) },
  'vyasa:workforce-report-timesheet': { action: 'workforce.report.timesheet', payload: ruleRequest('Invalid timesheet.', (o) => ({ ...(ruleText(o.group_by, 20) ? { group_by: o.group_by } : {}) })) },
  'vyasa:workforce-portfolio-list': { action: 'workforce.portfolio.list', payload: ruleRequest('Invalid portfolio.', () => ({})) },
  'vyasa:workforce-portfolio-get': { action: 'workforce.portfolio.get', payload: ruleRequest('Invalid portfolio.', (o) => (ruleText(o.scope_id, 160) ? { scope_id: o.scope_id } : null)) },
  'vyasa:workforce-bundle-export': { action: 'workforce.bundle.export', payload: ruleRequest('Invalid bundle export.', (o) => (ruleText(o.scope_id, 160) ? { scope_id: o.scope_id } : null)) },
  'vyasa:workforce-bundle-import': { action: 'workforce.bundle.import', payload: ruleRequest('Invalid bundle import.', (o) => (o.bundle && typeof o.bundle === 'object' && !Array.isArray(o.bundle) ? { bundle: o.bundle } : null)) },
  'vyasa:workforce-chakra-status': { action: 'workforce.chakra.status', payload: ruleRequest('Invalid chakra status.', (o) => (ruleText(o.scope_id, 160) ? { scope_id: o.scope_id } : null)) },
  'vyasa:workforce-chakra-push': { action: 'workforce.chakra.push', payload: ruleRequest('Invalid chakra push.', (o) => (ruleText(o.scope_id, 160) && ruleText(o.app_id, 120) ? { scope_id: o.scope_id, app_id: o.app_id } : null)) },
  'vyasa:workforce-chakra-pull': { action: 'workforce.chakra.pull', payload: ruleRequest('Invalid chakra pull.', (o) => (ruleText(o.scope_id, 160) && ruleText(o.app_id, 120) ? { scope_id: o.scope_id, app_id: o.app_id } : null)) }
};

/** Where a project came from. The backend cannot tell GitHub Enterprise from another self-hosted server: both are 'other'. */
const ORIGINS = ['github', 'gitlab', 'bitbucket', 'other', 'local'];

/** The project filters shared by project search and usage analysis: checked here, then built into the backend payload. */
const projectFilters = (o: Record<string, unknown>, message: string): Payload => {
  const { query, technology, workspace, activity: state, marker, provider, has_code: hasCode, has_documentation: hasDocs } = o;
  const invalid = [query, technology, workspace].some((v) => v !== undefined && !text(v, 500))
    || (marker !== undefined && marker !== 'openspec_directory')
    || (provider !== undefined && !ORIGINS.includes(provider as string))
    || [hasCode, hasDocs].some((v) => v !== undefined && typeof v !== 'boolean')
    || (state !== undefined && !['active', 'inactive', 'unknown'].includes(state as string));
  if (invalid) return bad(message);
  const payload: Payload = {};
  if (typeof query === 'string' && query.trim()) payload.query = query.trim();
  if (typeof technology === 'string' && technology.trim()) payload.technology = technology.trim();
  if (typeof workspace === 'string' && workspace) payload.workspace = workspace;
  if (typeof state === 'string') payload.activity = state;
  if (marker === 'openspec_directory') payload.marker = marker;
  if (typeof hasCode === 'boolean') payload.has_code = hasCode;
  if (typeof hasDocs === 'boolean') payload.has_documentation = hasDocs;
  if (typeof provider === 'string') payload.provider = provider === 'local' ? ['local', 'none'] : provider; // local: a local remote or none at all
  return payload;
};

const search = (input: unknown): Payload => {
  const o = object(input, 'Invalid search request.');
  const { cursor, sort } = o;
  if ((cursor !== undefined && !text(cursor, 4000)) || (sort !== undefined && !['workspace', 'technology', 'workspace-technology'].includes(sort as string))) return bad('Invalid search request.');
  const payload: Payload = { limit: 50, ...projectFilters(o, 'Invalid search request.') };
  if (typeof sort === 'string') payload.sort = sort;
  if (typeof cursor === 'string' && cursor) payload.cursor = cursor;
  return payload;
};

/** All project facts for analysis: the project filters, a page of up to 500 rows, and the cursor of the next page. */
const analysisRepos = (input: unknown): Payload => {
  const o = object(input, 'Invalid analysis request.');
  if (o.cursor !== undefined && !text(o.cursor, 4000)) return bad('Invalid analysis request.');
  const payload: Payload = { limit: 500, ...projectFilters(o, 'Invalid analysis request.') };
  if (typeof o.cursor === 'string' && o.cursor) payload.cursor = o.cursor;
  return payload;
};

export const USAGE_GROUPS = ['project', 'workspace', 'agent', 'model', 'day'];
const AGENT_IDS = ['claude', 'codex', 'opencode'];
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const validDay = (v: unknown): boolean => typeof v === 'string' && DAY.test(v) && !Number.isNaN(Date.parse(v));

/** One usage grouping, optionally limited by dates, an agent and the project filters. The backend caps a page at 200 groups. */
const usageQuery = (input: unknown): Payload => {
  const o = object(input, 'Invalid usage request.');
  const { group_by: groupBy, from, to, agent } = o;
  if (!USAGE_GROUPS.includes(groupBy as string) || (from !== undefined && !validDay(from)) || (to !== undefined && !validDay(to))
    || (agent !== undefined && !AGENT_IDS.includes(agent as string))) return bad('Invalid usage request.');
  const payload: Payload = { group_by: groupBy, limit: 200, ...projectFilters(o, 'Invalid usage request.') };
  if (typeof from === 'string') payload.from = from;
  if (typeof to === 'string') payload.to = to;
  if (typeof agent === 'string') payload.agent = agent;
  return payload;
};

/** The workspace to scan: none means every configured root. */
export const scanPayload = (workspace: unknown): Payload => {
  if (workspace === undefined) return {};
  return typeof workspace === 'string' && workspace && workspace.length <= 500 ? { workspace } : bad('Invalid workspace.');
};

export const COMMANDS: Record<string, Command> = {
  'vyasa:version': { action: 'backend.version', payload: none },
  'vyasa:capabilities': { action: 'backend.capabilities', payload: none },
  'vyasa:status': { action: 'index.status', payload: none },
  'vyasa:workspaces': { action: 'workspace.list', payload: none },
  'vyasa:technologies': { action: 'technology.list', payload: none },
  'vyasa:search': { action: 'project.search', payload: search },
  'vyasa:project': { action: 'project.get', payload: projectId },
  'vyasa:context': { action: 'project.context', payload: projectId },
  'vyasa:report': { action: 'project.report', payload: projectId },
  'vyasa:checkouts': { action: 'project.checkouts', payload: projectId },
  'vyasa:dependencies': { action: 'project.dependencies', payload: projectId },
  'vyasa:activity': { action: 'project.set_activity', payload: activity },
  'vyasa:workspace-remove': { action: 'workspace.remove', payload: workspaceRoot },
  'vyasa:workspace-name': { action: 'workspace.set_name', payload: workspaceName },
  'vyasa:workspace-profile': { action: 'workspace.set_profile', payload: workspaceProfile },
  'vyasa:workspace-activity-days': { action: 'workspace.set_activity_days', payload: activityDays },
  'analysis:repos': { action: 'analysis.repos', payload: analysisRepos },
  'usage:refresh': { action: 'usage.refresh', payload: none },
  'usage:summary': { action: 'usage.summary', payload: none },
  'usage:query': { action: 'usage.query', payload: usageQuery },
  ...RULE_COMMANDS
};
