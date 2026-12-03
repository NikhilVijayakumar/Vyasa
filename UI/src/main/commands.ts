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
  return validProjectId(id) && (value === 'active' || value === 'inactive') ? { project_id: id, activity: value } : bad('Invalid activity request.');
};

const workspaceName = (input: unknown): Payload => {
  const { root, name } = object(input, 'Invalid workspace name request.');
  if (typeof root !== 'string' || !root || root.length > 500 || typeof name !== 'string' || !name.trim() || name.trim().length > 100) return bad('Invalid workspace name request.');
  return { root, name };
};

/** Where a project came from. The backend cannot tell GitHub Enterprise from another self-hosted server: both are 'other'. */
const ORIGINS = ['github', 'gitlab', 'bitbucket', 'other', 'local'];

const search = (input: unknown): Payload => {
  const { query, technology, cursor, workspace, activity: state, sort, marker, provider, has_code: hasCode, has_documentation: hasDocs } = object(input, 'Invalid search request.');
  const invalid = [query, technology, workspace].some((v) => v !== undefined && !text(v, 500))
    || (cursor !== undefined && !text(cursor, 4000))
    || (marker !== undefined && marker !== 'openspec_directory')
    || (provider !== undefined && !ORIGINS.includes(provider as string))
    || [hasCode, hasDocs].some((v) => v !== undefined && typeof v !== 'boolean')
    || (state !== undefined && !['active', 'inactive', 'unknown'].includes(state as string))
    || (sort !== undefined && !['workspace', 'technology', 'workspace-technology'].includes(sort as string));
  if (invalid) return bad('Invalid search request.');
  const payload: Payload = { limit: 50 };
  if (typeof query === 'string' && query.trim()) payload.query = query.trim();
  if (typeof technology === 'string' && technology.trim()) payload.technology = technology.trim();
  if (typeof workspace === 'string' && workspace) payload.workspace = workspace;
  if (typeof state === 'string') payload.activity = state;
  if (typeof sort === 'string') payload.sort = sort;
  if (marker === 'openspec_directory') payload.marker = marker;
  if (typeof hasCode === 'boolean') payload.has_code = hasCode;
  if (typeof hasDocs === 'boolean') payload.has_documentation = hasDocs;
  if (typeof provider === 'string') payload.provider = provider === 'local' ? ['local', 'none'] : provider; // local: a local remote or none at all
  if (typeof cursor === 'string' && cursor) payload.cursor = cursor;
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
  'vyasa:workspace-name': { action: 'workspace.set_name', payload: workspaceName }
};
