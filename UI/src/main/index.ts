import { app, BrowserWindow, dialog, ipcMain } from 'electron';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { BackendService, JobCancelled, failureMessage } from './backend';
import { BadRequest, COMMANDS, projectId, scanPayload } from './commands';
import { launchSpec } from './launch';
import { TerminalService, type SpawnFn } from './terminal/pty';
import { pickFolder } from './terminal/folder';
import { AppRegistry } from './terminal/processes';
import { parseProjectScan, summarizeScan, supportsProjectScan } from './project-scan';

let activeWindow: BrowserWindow | null = null;
let activeScan: Promise<string> | null = null;

// Inside Chakra this module runs without a window of its own: its page is a Chakra tab and its data is the folder Chakra gives it.
const hosted = Boolean(process.env.CHAKRA_APP_NAME);
if (hosted && process.env.CHAKRA_APP_DATA) process.env.VYASA_HOME ||= process.env.CHAKRA_APP_DATA;

const configPath = (): string => join(app.getPath('userData'), 'vyasa-backend.json');
const launcherName = process.platform === 'win32' ? 'vyasa-cli.cmd' : 'vyasa-cli';

type LauncherSource = 'chosen' | 'environment' | 'installed';
/** The CLI launcher: the one chosen in Settings (manual override), else found automatically: VYASA_CLI (dev, set by run-ui.cmd), then the copy installed beside the application. */
function resolveLauncher(): { path: string; source: LauncherSource } | undefined {
  try {
    const config = JSON.parse(readFileSync(configPath(), 'utf8')) as { launcher?: unknown };
    if (typeof config.launcher === 'string' && config.launcher) return { path: config.launcher, source: 'chosen' };
  } catch { /* nothing chosen: auto-detect */ }
  if (process.env.VYASA_CLI) return { path: process.env.VYASA_CLI, source: 'environment' };
  const bundled = join(hosted ? __dirname : (process.resourcesPath ?? ''), 'Vyasa-CLI', launcherName);
  return (hosted || app.isPackaged) && existsSync(bundled) ? { path: bundled, source: 'installed' } : undefined;
}
const launcher = (): string | undefined => resolveLauncher()?.path;

const backend = new BackendService(() => launchSpec(launcher()));
backend.on('stopped', () => activeWindow?.webContents.send('vyasa:backend-stopped'));

const spawnPty: SpawnFn = (file, args, opts) => (require('node-pty') as typeof import('node-pty')).spawn(file, args, { ...opts, useConpty: true });
const terminals = new TerminalService({
  spawn: spawnPty,
  folder: async (projectId, checkoutId) => pickFolder(await backend.call('project.checkouts', { project_id: projectId }), checkoutId),
  emit: (channel, payload) => {
    if (channel === 'terminal:exit') apps.ended((payload as { id: string }).id, (payload as { code: number }).code);
    activeWindow?.webContents.send(channel, payload);
  }
});
// The owner's registered applications (Apps screen); each starts in a tab of the docked terminal.
const apps = new AppRegistry({
  file: join(app.getPath('userData'), 'processes.json'),
  open: (program, args, cwd, title) => terminals.openProgram(program, args, cwd, title),
  close: (tabId) => terminals.close(tabId),
  emit: (channel, payload) => activeWindow?.webContents.send(channel, payload)
});

function response(data: unknown): object {
  return { isSuccess: true, isError: false, status: 200, statusMessage: '', data };
}
function failure(message: string): object {
  return { isSuccess: false, isError: true, status: 500, statusMessage: message };
}
/** Run one handler; a bad request or a backend failure becomes a failure response, never an exception in the renderer. */
async function guarded(run: () => Promise<unknown>): Promise<object> {
  // Chakra's bridge carries the data or the error itself; this app's own preload reads the response shape.
  try { const data = await run(); return (hosted ? data : response(data)) as object; }
  catch (error) {
    const message = error instanceof BadRequest || error instanceof JobCancelled ? error.message : failureMessage(error);
    if (hosted) throw new Error(message);
    return failure(message);
  }
}

function sendProgress(data: unknown): void {
  activeWindow?.webContents.send('vyasa:scan-progress', data);
}

async function runScan(payload: Record<string, unknown>): Promise<unknown> {
  if (activeScan) throw new BadRequest('A scan is already running.');
  const job = backend.startJob('scan.run', payload, (event) => sendProgress(event.data));
  activeScan = job.jobId;
  try { return await job.result; } finally { activeScan = null; }
}

function registerHandlers(): void {
  for (const [channel, command] of Object.entries(COMMANDS)) {
    ipcMain.handle(channel, (_event, input: unknown) => guarded(async () => backend.call(command.action, command.payload(input))));
  }
  ipcMain.handle('vyasa:project-scan-capability', () => guarded(async () => supportsProjectScan(await backend.call('backend.capabilities'))));
  ipcMain.handle('vyasa:project-scan', (_event, id: unknown) => guarded(async () => {
    const payload = projectId(id);
    if (!supportsProjectScan(await backend.call('backend.capabilities'))) throw new BadRequest('Project-specific scanning is unavailable in the selected backend.');
    return parseProjectScan(await runScan(payload), id as string);
  }));
  ipcMain.handle('vyasa:scan', (_event, workspace: unknown) => guarded(async () => summarizeScan(await runScan(scanPayload(workspace)))));
  ipcMain.handle('vyasa:scan-cancel', () => guarded(async () => {
    if (activeScan) await backend.cancel(await activeScan);
    return { requested: activeScan !== null };
  }));
  ipcMain.handle('vyasa:pick-folder', () => guarded(async () => {
    if (!activeWindow) throw new BadRequest('No application window is available.');
    const picked = await dialog.showOpenDialog(activeWindow, { title: 'Select a workspace folder', properties: ['openDirectory'] });
    return { path: picked.canceled || !picked.filePaths[0] ? null : picked.filePaths[0] };
  }));
  // Add a workspace folder, then give it a name when one was typed. The folder is checked by the backend (absolute, accessible, no overlap).
  ipcMain.handle('vyasa:workspace-add', (_event, input: unknown) => guarded(async () => {
    const { root, name } = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
    if (typeof root !== 'string' || !root.trim() || root.length > 500) throw new BadRequest('Enter the folder of the workspace.');
    if (name !== undefined && (typeof name !== 'string' || name.trim().length > 100)) throw new BadRequest('A workspace name has at most 100 characters.');
    const added = await backend.call('workspace.add', { root: root.trim() });
    const configured = added?.data?.root ?? root.trim();
    if (typeof name === 'string' && name.trim()) {
      try { await backend.call('workspace.set_name', { root: configured, name: name.trim() }); }
      catch (error) { throw new BadRequest(`The workspace was added, but its name was not saved: ${failureMessage(error)}`); }
    }
    return { root: configured };
  }));
  ipcMain.handle('vyasa:pick-file', (_e, folder: unknown) => guarded(async () => {
    if (!activeWindow) throw new BadRequest('No application window is available.');
    const picked = await dialog.showOpenDialog(activeWindow, {
      title: 'Select the executable', properties: ['openFile'], defaultPath: typeof folder === 'string' && folder.length < 500 ? folder : undefined,
      filters: process.platform === 'win32' ? [{ name: 'Programs', extensions: ['exe', 'cmd', 'bat', 'com'] }, { name: 'All files', extensions: ['*'] }] : undefined
    });
    return { path: picked.canceled || !picked.filePaths[0] ? null : picked.filePaths[0] };
  }));
  ipcMain.handle('process:list', () => guarded(async () => apps.list()));
  ipcMain.handle('process:save', (_e, input: unknown) => guarded(async () => { try { return apps.save(input); } catch (error) { throw new BadRequest((error as Error).message); } }));
  ipcMain.handle('process:remove', (_e, id: unknown) => guarded(async () => { try { apps.remove(id); return {}; } catch (error) { throw new BadRequest((error as Error).message); } }));
  ipcMain.handle('process:start', (_e, id: unknown) => guarded(async () => { try { return apps.start(id); } catch (error) { throw new BadRequest((error as Error).message); } }));
  ipcMain.handle('process:stop', (_e, id: unknown) => guarded(async () => { apps.stop(id); return {}; }));
  ipcMain.handle('terminal:agents', () => guarded(async () => terminals.agents()));
  ipcMain.handle('terminal:start', (_e, input: unknown) => guarded(async () => {
    const { agent, projectId, checkoutId, cols, rows, title } = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
    return terminals.start(agent, projectId, checkoutId, cols, rows, title);
  }));
  // An agent at a workspace folder (to talk through rules and workflows). The folder must be one the backend lists as a configured root.
  ipcMain.handle('terminal:start-workspace', (_e, input: unknown) => guarded(async () => {
    const { agent, root, title } = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
    if (typeof root !== 'string' || !root || root.length > 500) throw new BadRequest('Invalid workspace.');
    const listed = await backend.call('workspace.list');
    const found = (listed?.data?.workspaces ?? []).find((w: { root?: string }) => w.root === root);
    if (!found) throw new BadRequest('The workspace is not a configured root.');
    return terminals.startIn(agent, found.root, typeof title === 'string' && title.trim() ? title : found.name || found.root);
  }));
  ipcMain.handle('terminal:input', (_e, input: unknown) => guarded(async () => { const { id, data } = (input ?? {}) as Record<string, unknown>; terminals.input(id, data); return {}; }));
  ipcMain.handle('terminal:resize', (_e, input: unknown) => guarded(async () => { const { id, cols, rows } = (input ?? {}) as Record<string, unknown>; terminals.resize(id, cols, rows); return {}; }));
  ipcMain.handle('terminal:close', (_e, id: unknown) => guarded(async () => { terminals.close(id); return {}; }));
  ipcMain.handle('vyasa:backend-info', () => guarded(async () => {
    const found = resolveLauncher();
    return { path: found?.path ?? '', source: found?.source ?? 'none', exists: found ? existsSync(found.path) : false };
  }));
  ipcMain.handle('vyasa:select-reset', () => guarded(async () => {
    rmSync(configPath(), { force: true });
    await backend.close(); // the next call starts the automatic build
    return { canceled: false };
  }));
  ipcMain.handle('vyasa:select', () => guarded(async () => {
    if (!activeWindow) throw new BadRequest('No application window is available.');
    const picked = await dialog.showOpenDialog(activeWindow, { title: 'Select the Vyasa CLI launcher', properties: ['openFile'] });
    if (picked.canceled || !picked.filePaths[0]) return { canceled: true };
    writeFileSync(configPath(), JSON.stringify({ launcher: picked.filePaths[0] }), 'utf8');
    await backend.close(); // the next call starts the chosen build
    return { canceled: false };
  }));
}

function createWindow(): void {
  activeWindow = new BrowserWindow({
    width: 1280, height: 820, minWidth: 800, minHeight: 600, title: 'Vyasa UI',
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, preload: join(__dirname, '../preload/index.js') }
  });
  if (hosted) return; // Chakra's stand-in window: `webContents.send` reaches the app's tab
  activeWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  activeWindow.webContents.on('will-navigate', (event) => event.preventDefault());
  activeWindow.on('closed', () => { activeWindow = null; });
  if (!app.isPackaged && process.env.ELECTRON_RENDERER_URL) void activeWindow.loadURL(process.env.ELECTRON_RENDERER_URL);
  else void activeWindow.loadFile(join(__dirname, '../renderer/index.html'));
}

void app.whenReady().then(() => {
  registerHandlers();
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
let quitting = false;
app.on('before-quit', (event) => {
  if (!quitting && apps.active > 0) {
    event.preventDefault();
    const choice = dialog.showMessageBoxSync({ type: 'question', buttons: ['Stop them and quit', 'Cancel'], defaultId: 1, cancelId: 1, message: `${apps.active} application(s) started from Vyasa are still running.`, detail: 'Quitting stops them.' });
    if (choice !== 0) return;
    quitting = true;
    app.quit();
    return;
  }
  terminals.closeAll(); void backend.close();
});
/** Chakra calls this when the tab closes. */
export function dispose(): void { terminals.closeAll(); void backend.close(); }
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
