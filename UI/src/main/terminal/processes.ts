// The applications the owner registers (name, folder, executable, optional arguments) and runs from the Apps screen, each in a tab of the docked terminal.
// The registry is a file in the application's own settings; nothing is built in. The renderer starts an entry by its id only.
import { randomUUID } from 'node:crypto';
import { readFileSync, statSync, writeFileSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';

export interface AppEntry { id: string; name: string; folder: string; executable: string; args: string }
export interface AppInfo extends AppEntry { running: boolean; problem: string | null }

const WIN_EXEC = /\.(exe|cmd|bat|com)$/i;
const isDir = (p: string): boolean => { try { return statSync(p).isDirectory(); } catch { return false; } };
const isFile = (p: string): boolean => { try { return statSync(p).isFile(); } catch { return false; } };

/** Split an argument line into an array: whitespace separates, double quotes group. Never given to a shell. */
export function splitArgs(line: string): string[] {
  const out: string[] = [];
  const re = /"([^"]*)"|(\S+)/g;
  for (let m = re.exec(line); m; m = re.exec(line)) out.push(m[1] ?? m[2]!);
  return out;
}

/** The executable's full path: absolute as given, or relative to the working folder. */
export const resolveExecutable = (folder: string, executable: string): string => (isAbsolute(executable) ? executable : join(folder, executable));

/** Why an entry cannot be started, or null. */
export function problemOf(entry: AppEntry, win: boolean = process.platform === 'win32'): string | null {
  if (!isDir(entry.folder)) return 'The folder does not exist.';
  const file = resolveExecutable(entry.folder, entry.executable);
  if (!isFile(file)) return 'The executable does not exist.';
  if (win && !WIN_EXEC.test(file)) return 'On Windows the executable must be an .exe, .cmd, .bat or .com file.';
  return null;
}

type Deps = {
  file: string;
  open: (program: string, args: string[], cwd: string, title: string) => { id: string };
  close: (tabId: string) => void;
  emit: (channel: string, payload: unknown) => void;
  win?: boolean;
};

export class AppRegistry {
  private running = new Map<string, string>(); // app id -> terminal tab id
  constructor(private readonly deps: Deps) {}

  private read(): AppEntry[] {
    try {
      const data = JSON.parse(readFileSync(this.deps.file, 'utf8')) as unknown;
      return Array.isArray(data) ? (data as AppEntry[]).filter((e) => e && typeof e.id === 'string' && typeof e.name === 'string' && typeof e.folder === 'string' && typeof e.executable === 'string') : [];
    } catch { return []; }
  }
  private write(entries: AppEntry[]): void { writeFileSync(this.deps.file, JSON.stringify(entries, null, 2), 'utf8'); }
  private win = (): boolean => this.deps.win ?? process.platform === 'win32';

  list(): AppInfo[] {
    return this.read().map((e) => ({ ...e, running: this.running.has(e.id), problem: problemOf(e, this.win()) }));
  }

  /** Add (no id) or edit (with id). The folder and the executable must exist now, so a typo is caught here, not at Start. */
  save(input: unknown): AppEntry {
    const o = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
    const text = (v: unknown, max: number): string => (typeof v === 'string' && v.trim().length <= max ? v.trim() : '');
    const entry: AppEntry = { id: typeof o.id === 'string' && o.id ? o.id : '', name: text(o.name, 60), folder: text(o.folder, 500), executable: text(o.executable, 500), args: text(o.args, 500) };
    if (!entry.name) throw new Error('Give the application a name (at most 60 characters).');
    if (!entry.folder || !isAbsolute(entry.folder)) throw new Error('Enter the full path of the application folder.');
    if (!entry.executable) throw new Error('Enter or choose the executable.');
    const problem = problemOf(entry, this.win());
    if (problem) throw new Error(problem);
    const all = this.read();
    if (entry.id) {
      const i = all.findIndex((e) => e.id === entry.id);
      if (i < 0) throw new Error('No such application.');
      all[i] = entry;
    } else { entry.id = randomUUID(); all.push(entry); }
    this.write(all);
    return entry;
  }

  remove(id: unknown): void {
    const entry = this.find(id);
    if (this.running.has(entry.id)) throw new Error('Stop the application before removing it.');
    this.write(this.read().filter((e) => e.id !== entry.id));
  }

  private find(id: unknown): AppEntry {
    const entry = typeof id === 'string' ? this.read().find((e) => e.id === id) : undefined;
    if (!entry) throw new Error('No such application.');
    return entry;
  }

  /** Start by id. A running application is not started twice: its tab is reported instead. */
  start(id: unknown): { id: string; already: boolean } {
    const entry = this.find(id);
    const existing = this.running.get(entry.id);
    if (existing) return { id: existing, already: true };
    const problem = problemOf(entry, this.win());
    if (problem) throw new Error(problem);
    const tab = this.deps.open(resolveExecutable(entry.folder, entry.executable), splitArgs(entry.args), entry.folder, entry.name);
    this.running.set(entry.id, tab.id);
    this.deps.emit('process:status', { id: entry.id, running: true, tab: tab.id });
    return { id: tab.id, already: false };
  }

  stop(id: unknown): void {
    const entry = this.find(id);
    const tab = this.running.get(entry.id);
    if (tab) { try { this.deps.close(tab); } catch { this.ended(tab); } } // the exit event of the tab then clears the status
  }

  /** A terminal tab ended (stopped, exited or closed): clear the status of the application that owned it. */
  ended(tabId: string, code?: number): void {
    for (const [app, tab] of this.running) {
      if (tab === tabId) { this.running.delete(app); this.deps.emit('process:status', { id: app, running: false, code }); }
    }
  }

  get active(): number { return this.running.size; }
  stopAll(): void { for (const tab of this.running.values()) this.deps.close(tab); }
}
