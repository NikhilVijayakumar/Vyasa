/** Shapes what Chakra's studio returns into what the repository page shows. Pure functions. */

export interface Employee { id: string; name: string; role_template_id: string; section?: string; role_name?: string }
export interface Workflow { id: string; name: string; status: string; steps: { role: string; roleTemplateId: string }[] }
export interface Task { id: string; status: string; depends_on?: string; assignee_id?: string; runtime?: string; model?: string; review_status?: string; kind?: string; title?: string; description?: string; output_ref?: string; blocker_reason?: string }
export interface Run { duration_s: string; tokens: string }

export const ASSESSMENT = 'Existing project assessment';
export const STACKS = ['Static web (React)', 'Desktop app (Electron)', 'Python CLI', 'Agent backend (Amsha)'];

export interface Member { name: string; role: string }

/** Who would do the work: each role of the workflow once, with the people who hold it. */
export function teamOf(workflow: Workflow | undefined, people: Employee[]): Member[] {
  const roles = new Map((workflow?.steps ?? []).map((s) => [s.roleTemplateId, s.role]));
  return [...roles].flatMap(([id, role]) => people.filter((p) => p.role_template_id === id).map((p) => ({ name: p.name, role })));
}

export interface Progress { done: number; total: number; blocked: number; percent: number }

export function progress(tasks: Task[]): Progress {
  const done = tasks.filter((t) => t.status === 'done').length;
  return { done, total: tasks.length, blocked: tasks.filter((t) => t.status === 'blocked').length, percent: tasks.length ? Math.round((done * 100) / tasks.length) : 0 };
}

export interface Standing { completed: number; pending: number; blocked: number; tested: number }

/** What a product owner reports: completed, pending (not done, not blocked), blocked, and tested (done and approved in review). */
export function standing(tasks: Task[]): Standing {
  const done = tasks.filter((t) => t.status === 'done');
  return { completed: done.length, pending: tasks.filter((t) => t.status !== 'done' && t.status !== 'blocked').length,
    blocked: tasks.filter((t) => t.status === 'blocked').length, tested: done.filter((t) => t.review_status === 'approved').length };
}

export type ProposalState = 'discussing' | 'held' | 'awaiting' | 'approved' | 'declined';
export const DECISION = { approved: 'approved', declined: 'declined' } as const; // kept in the task's output_ref

/** A feature proposal is a Yojana task of kind "proposal": todo/doing = AI teams discuss it, blocked = held, waiting_on_human = the AI director shared it with the person. */
export function proposalState(task: Task): ProposalState {
  if (task.status === 'done') return task.output_ref === DECISION.declined ? 'declined' : 'approved';
  return task.status === 'waiting_on_human' ? 'awaiting' : task.status === 'blocked' ? 'held' : 'discussing';
}

export const proposals = (tasks: Task[]): Task[] => tasks.filter((t) => t.kind === 'proposal');

/** What the AI employees spent, from the work log. A run that reported no number adds nothing. */
export function spent(runs: Run[]): { seconds: number; tokens: number } {
  const sum = (key: keyof Run): number => runs.reduce((all, r) => all + (Number(r[key]) || 0), 0);
  return { seconds: Math.round(sum('duration_s')), tokens: sum('tokens') };
}

export function duration(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  if (seconds < 60) return `${seconds}s`;
  return minutes < 60 ? `${minutes}m` : `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}

export const GENERAL_OWNER = 'General';

export interface Owner { id: string; name: string; product: string }

/** The dedicated product owners (section "Product"), each for one app, with the one that fits the repository name first. */
export function productOwners(people: Employee[], repository: string): Owner[] {
  const key = (text: string): string => text.toLowerCase().replace(/[^a-z0-9]/g, '');
  const owners = people.filter((p) => p.section === 'Product').map((p) => ({ id: p.id, name: p.name, product: (p.role_name ?? '').replace(/ Product Owner$/, '') }));
  const fits = (o: Owner): number => (key(o.product) === key(repository) ? 0 : o.product === GENERAL_OWNER ? 2 : 1);
  return owners.sort((a, b) => fits(a) - fits(b) || a.product.localeCompare(b.product));
}

export const HARNESSES: [string, string][] = [['lmstudio', 'Strata (local)'], ['opencode', 'OpenCode'], ['agy', 'Antigravity'], ['claude', 'Claude'], ['codex', 'Codex']];
export const GROUPS = ['plan', 'work', 'qa', 'audit'] as const;
export type Group = (typeof GROUPS)[number];

/** The stage a task belongs to, from its kind. */
export function groupOf(kind?: string): Group {
  const k = kind ?? '';
  return k.startsWith('plan') ? 'plan' : k.startsWith('qa') ? 'qa' : k.startsWith('audit') || k === 'fix' ? 'audit' : 'work';
}

/** Ready to run: todo, and every task it depends on (ids split by ; or ,) is done. */
export function runnable(task: Task, all: Task[]): boolean {
  const needs = (task.depends_on ?? '').split(/[;,]/).map((x) => x.trim()).filter(Boolean);
  return task.status === 'todo' && needs.every((id) => all.find((t) => t.id === id)?.status === 'done');
}
