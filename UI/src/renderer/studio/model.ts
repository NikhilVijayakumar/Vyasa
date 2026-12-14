/** Shapes what Chakra's studio returns into what the repository page shows. Pure functions. */

export interface Employee { id: string; name: string; role_template_id: string }
export interface Workflow { id: string; name: string; status: string; steps: { role: string; roleTemplateId: string }[] }
export interface Task { id: string; status: string }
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
