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

/** The activity window of one workspace: a whole number of days from 1 to 3650. */
const activityDays = (input: unknown): Payload => {
  const { root, days } = object(input, 'Invalid activity window request.');
  if (typeof root !== 'string' || !root || root.length > 500 || typeof days !== 'number' || !Number.isInteger(days) || days < 1 || days > 3650) return bad('Invalid activity window request.');
  return { root, days };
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
  'vyasa:workspace-activity-days': { action: 'workspace.set_activity_days', payload: activityDays },
  'analysis:repos': { action: 'analysis.repos', payload: analysisRepos },
  'usage:refresh': { action: 'usage.refresh', payload: none },
  'usage:summary': { action: 'usage.summary', payload: none },
  'usage:query': { action: 'usage.query', payload: usageQuery }
};
