import { app, BrowserWindow, dialog, ipcMain } from 'electron';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { BackendService, JobCancelled, failureMessage } from './backend';
import { BadRequest, COMMANDS, projectId, scanPayload } from './commands';
import { launchSpec } from './launch';
import { parseProjectScan, summarizeScan, supportsProjectScan } from './project-scan';

let activeWindow: BrowserWindow | null = null;
let activeScan: Promise<string> | null = null;

const configPath = (): string => join(app.getPath('userData'), 'vyasa-backend.json');
const launcherName = process.platform === 'win32' ? 'vyasa-cli.cmd' : 'vyasa-cli';

/** The CLI launcher: the one chosen in Settings, then VYASA_CLI, then the copy installed beside the application. */
function launcher(): string | undefined {
  try {
    const config = JSON.parse(readFileSync(configPath(), 'utf8')) as { launcher?: unknown };
    if (typeof config.launcher === 'string' && config.launcher) return config.launcher;
  } catch { /* nothing chosen yet */ }
  if (process.env.VYASA_CLI) return process.env.VYASA_CLI;
  const bundled = join(process.resourcesPath ?? '', 'Vyasa-CLI', launcherName);
  return app.isPackaged && existsSync(bundled) ? bundled : undefined;
}

const backend = new BackendService(() => launchSpec(launcher()));
backend.on('stopped', () => activeWindow?.webContents.send('vyasa:backend-stopped'));

function response(data: unknown): object {
  return { isSuccess: true, isError: false, status: 200, statusMessage: '', data };
}
function failure(message: string): object {
  return { isSuccess: false, isError: true, status: 500, statusMessage: message };
}
/** Run one handler; a bad request or a backend failure becomes a failure response, never an exception in the renderer. */
async function guarded(run: () => Promise<unknown>): Promise<object> {
  try { return response(await run()); }
  catch (error) { return failure(error instanceof BadRequest || error instanceof JobCancelled ? error.message : failureMessage(error)); }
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
  ipcMain.handle('vyasa:workspace-add', () => guarded(async () => {
    if (!activeWindow) throw new BadRequest('No application window is available.');
    const picked = await dialog.showOpenDialog(activeWindow, { title: 'Select a workspace folder', properties: ['openDirectory'] });
    if (picked.canceled || !picked.filePaths[0]) return { canceled: true };
    return backend.call('workspace.add', { root: picked.filePaths[0] });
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
app.on('before-quit', () => { void backend.close(); });
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
