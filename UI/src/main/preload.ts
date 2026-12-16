import { contextBridge, ipcRenderer } from 'electron';

const channels = new Set(['vyasa:version', 'vyasa:status', 'vyasa:workspaces', 'vyasa:workspace-name', 'vyasa:workspace-activity-days', 'vyasa:workspace-add', 'vyasa:workspace-profile', 'terminal:start-workspace', 'vyasa:workspace-remove', 'vyasa:skill-list', 'vyasa:skill-get', 'vyasa:skill-save', 'vyasa:skill-delete', 'vyasa:rule-list', 'vyasa:rule-get', 'vyasa:rule-save', 'vyasa:rule-delete', 'vyasa:rule-approve', 'vyasa:rule-author', 'vyasa:rule-plan', 'vyasa:rule-start', 'vyasa:rule-next', 'vyasa:rule-cancel', 'vyasa:rule-runs', 'vyasa:rule-results','vyasa:pick-folder', 'vyasa:capabilities', 'vyasa:activity', 'vyasa:technologies', 'vyasa:search', 'vyasa:project', 'vyasa:context', 'vyasa:report', 'vyasa:dependencies', 'vyasa:scan', 'vyasa:scan-cancel', 'vyasa:project-scan-capability', 'vyasa:project-scan', 'vyasa:select', 'vyasa:select-reset', 'vyasa:backend-info', 'vyasa:checkouts', 'vyasa:delivery-view', 'vyasa:delivery-link', 'vyasa:delivery-time', 'vyasa:product-list', 'vyasa:product-link', 'vyasa:product-approve', 'vyasa:repository-create', 'vyasa:principle-list', 'vyasa:principle-get', 'vyasa:principle-save', 'vyasa:principle-review', 'vyasa:principle-amend', 'vyasa:principle-advisories', 'vyasa:principle-report', 'vyasa:principle-references', 'vyasa:principle-audit', 'vyasa:pick-file', 'usage:refresh', 'usage:summary', 'usage:query', 'analysis:repos', 'process:list', 'process:save', 'process:remove', 'process:start', 'process:stop', 'terminal:agents', 'terminal:start', 'terminal:input', 'terminal:resize', 'terminal:close']);
const events = new Set(['vyasa:scan-progress', 'vyasa:backend-stopped', 'terminal:data', 'terminal:exit', 'terminal:opened', 'process:status']);
contextBridge.exposeInMainWorld('electronAPI', {
  invoke: async (channel: string, ...args: unknown[]) => {
    if (!channels.has(channel)) return Promise.reject(new Error('Unsupported operation'));
    const result = await ipcRenderer.invoke(channel, ...args) as { isError: boolean; statusMessage?: string; data?: unknown };
    if (result.isError) throw new Error(result.statusMessage || 'The operation failed.');
    return result.data;
  },
  send: () => { throw new Error('Unsupported operation'); },
  receive: () => { throw new Error('Unsupported operation'); },
  /** Subscribe to backend events (scan progress, backend stopped); returns the unsubscribe function. */
  on: (event: string, listener: (data: unknown) => void) => {
    if (!events.has(event)) throw new Error('Unsupported operation');
    const handler = (_e: unknown, data: unknown): void => listener(data);
    ipcRenderer.on(event, handler);
    return () => { ipcRenderer.off(event, handler); };
  }
});
