// The in-app terminal: one pseudo-terminal per tab, started only from a fixed list of coding agents, bare (no arguments), in a project checkout folder.
// Ported from ChitraKathaSutra's terminal service. The folder comes from the backend (project.checkouts), never from the renderer.
import { existsSync, statSync } from 'node:fs';
import { delimiter, extname, join } from 'node:path';
import { spawn as spawnProcess } from 'node:child_process';

export type PtyLike = {
  pid: number;
  onData(cb: (data: string) => void): unknown;
  onExit(cb: (e: { exitCode: number }) => unknown): unknown;
  write(data: string): void;
  resize(cols: number, rows: number): void;
  kill(): void;
};
export type SpawnFn = (file: string, args: string[] | string, opts: { name: string; cols: number; rows: number; cwd: string; env: Record<string, string> }) => PtyLike;

/** The only programs that can be started. Each starts with no arguments; the user types the agent's own commands (resume, continue) in the session. */
export const AGENTS: Record<string, { label: string; program: string }> = {
  claude: { label: 'Claude Code', program: 'claude' },
  codex: { label: 'Codex CLI', program: 'codex' },
  opencode: { label: 'OpenCode', program: 'opencode' },
  agy: { label: 'Antigravity', program: 'agy' }
};

/** The user's own environment, without internal application variables. */
export function cleanEnv(env: NodeJS.ProcessEnv): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(env)) {
    if (v === undefined || /^vyasa_/i.test(k) || /^electron_(run_as_node|renderer_url)$/i.test(k)) continue;
    out[k] = v;
  }
  return out;
}

/** The first file on PATH named like the program (with the usual Windows extensions), or undefined. */
export function findProgram(program: string, env: NodeJS.ProcessEnv = process.env, win: boolean = process.platform === 'win32'): string | undefined {
  const exts = win ? ['', ...(env.PATHEXT ?? env.Pathext ?? '.COM;.EXE;.BAT;.CMD').split(';').filter(Boolean)] : [''];
  const dirs = (env.PATH ?? env.Path ?? '').split(delimiter).filter(Boolean);
  for (const d of dirs) {
    for (const e of exts) {
      const f = join(d, program + e);
      if ((e !== '' || !win || extname(program) !== '') && existsSync(f)) return f;
    }
  }
  return undefined;
}

/** The raw command line for `cmd /c`: wrapped in one more pair of quotes (with /s) so a path or argument with spaces survives. node-pty passes a string through untouched. */
export function cmdLine(program: string, args: string[]): string {
  const quote = (a: string): string => `"${a.replace(/"/g, '')}"`;
  const plain = (a: string): string => (/^[\w.:\/=+@-]+$/.test(a) ? a : quote(a));
  return `/d /s /c "${[quote(program), ...args.map(plain)].join(' ')}"`;
}

export const isFolder = (path: string): boolean => { try { return statSync(path).isDirectory(); } catch { return false; } };

export type AgentInfo = { id: string; label: string; installed: boolean };
type Tab = { pty: PtyLike };

export class TerminalService {
  private tabs = new Map<string, Tab>();
  private seq = 0;

  constructor(private readonly deps: {
    spawn: SpawnFn;
    /** The working folder of a project's checkout, from the backend. Throws when there is none. */
    folder: (projectId: string, checkoutId?: number) => Promise<string>;
    emit: (channel: string, payload: unknown) => void;
    env?: () => NodeJS.ProcessEnv;
    platform?: NodeJS.Platform;
    find?: (program: string) => string | undefined;
  }) {}

  private win = (): boolean => (this.deps.platform ?? process.platform) === 'win32';
  private env = (): NodeJS.ProcessEnv => (this.deps.env ? this.deps.env() : process.env);
  private program(id: string): string | undefined {
    return (this.deps.find ?? ((p: string) => findProgram(p, this.env(), this.win())))(AGENTS[id]!.program);
  }

  agents(): AgentInfo[] {
    return Object.entries(AGENTS).map(([id, a]) => ({ id, label: a.label, installed: this.program(id) !== undefined }));
  }

  async start(agent: unknown, projectId: unknown, checkoutId: unknown, cols: unknown, rows: unknown, title?: unknown): Promise<{ id: string }> {
    if (typeof agent !== 'string' || !Object.prototype.hasOwnProperty.call(AGENTS, agent)) throw new Error('That program is not in the list.');
    if (typeof projectId !== 'string' || !projectId || projectId.length > 200) throw new Error('Invalid project.');
    if (checkoutId !== undefined && !Number.isInteger(checkoutId)) throw new Error('Invalid checkout.');
    const program = this.program(agent);
    if (!program) throw new Error(`${AGENTS[agent]!.label} was not found on PATH (looked for "${AGENTS[agent]!.program}").`);
    const folder = await this.deps.folder(projectId, checkoutId as number | undefined);
    if (!isFolder(folder)) throw new Error('There is no folder to work in: the checkout folder does not exist.');
    // The tab reads "<project> / <agent>": the title is the project the renderer is showing, the subtitle the agent.
    const project = typeof title === 'string' && title.trim() ? title.trim().slice(0, 80) : projectId;
    return this.launch(program, [], folder, project, AGENTS[agent]!.label, 'agent', cols, rows);
  }

  /** Start an agent in a workspace folder. The caller has checked the folder is a configured workspace root (it never comes from the renderer unchecked). */
  startIn(agent: unknown, folder: string, title: string, cols?: unknown, rows?: unknown): { id: string } {
    if (typeof agent !== 'string' || !Object.prototype.hasOwnProperty.call(AGENTS, agent)) throw new Error('That program is not in the list.');
    const program = this.program(agent);
    if (!program) throw new Error(`${AGENTS[agent]!.label} was not found on PATH (looked for "${AGENTS[agent]!.program}").`);
    if (!isFolder(folder)) throw new Error('There is no folder to work in: the workspace folder does not exist.');
    return this.launch(program, [], folder, title.trim().slice(0, 80) || folder, AGENTS[agent]!.label, 'agent', cols, rows);
  }

  /** Run a registered program (an application) in a new tab. The caller has already checked the file and folder. */
  openProgram(program: string, args: string[], cwd: string, title: string): { id: string } {
    return this.launch(program, args, cwd, title, 'App', 'app');
  }

  private launch(program: string, args: string[], cwd: string, title: string, subtitle: string, kind: 'agent' | 'app', cols?: unknown, rows?: unknown): { id: string } {
    const c = Math.min(500, Math.max(10, Number.isInteger(cols) ? (cols as number) : 100));
    const r = Math.min(200, Math.max(3, Number.isInteger(rows) ? (rows as number) : 30));
    const viaCmd = this.win() && /\.(cmd|bat)$/i.test(program);
    const file = viaCmd ? (this.env().ComSpec ?? 'cmd.exe') : program;
    const argv = viaCmd ? cmdLine(program, args) : args;
    const pty = this.deps.spawn(file, argv, { name: 'xterm-256color', cols: c, rows: r, cwd, env: cleanEnv(this.env()) });
    const id = `t${(this.seq += 1)}`;
    this.tabs.set(id, { pty });
    pty.onData((data) => this.deps.emit('terminal:data', { id, data }));
    pty.onExit(({ exitCode }) => { this.tabs.delete(id); this.deps.emit('terminal:exit', { id, code: exitCode }); });
    this.deps.emit('terminal:opened', { id, title, subtitle, kind });
    return { id };
  }

  private tab(id: unknown): Tab {
    const t = typeof id === 'string' ? this.tabs.get(id) : undefined;
    if (!t) throw new Error('No such terminal.');
    return t;
  }

  input(id: unknown, data: unknown): void {
    if (typeof data !== 'string' || data.length > 65_536) throw new Error('Invalid input.');
    this.tab(id).pty.write(data);
  }

  resize(id: unknown, cols: unknown, rows: unknown): void {
    if (!Number.isInteger(cols) || !Number.isInteger(rows) || (cols as number) < 10 || (cols as number) > 500 || (rows as number) < 3 || (rows as number) > 200) throw new Error('Invalid size.');
    this.tab(id).pty.resize(cols as number, rows as number);
  }

  close(id: unknown): void {
    const t = this.tab(id);
    this.tabs.delete(id as string);
    kill(t.pty, this.win());
  }

  closeAll(): void {
    for (const t of this.tabs.values()) kill(t.pty, this.win());
    this.tabs.clear();
  }

  get active(): number { return this.tabs.size; }
}

/** A tree kill: a batch-file agent leaves children behind when only the pseudo-terminal is killed. */
function kill(pty: PtyLike, win: boolean): void {
  try {
    if (win && pty.pid) spawnProcess('taskkill', ['/pid', String(pty.pid), '/t', '/f'], { windowsHide: true, stdio: 'ignore' }).on('error', () => pty.kill());
    else pty.kill();
  } catch { try { pty.kill(); } catch { /* already gone */ } }
}
