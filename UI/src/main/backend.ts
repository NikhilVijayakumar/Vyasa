import { EventEmitter } from 'node:events';
import { Bridge, BridgeError } from '@nikhilvijayakumar/adhara-bridge';
import type { ProtocolEvent } from '@nikhilvijayakumar/adhara-bridge';
import type { LaunchSpec } from './launch';

export class BackendUnavailable extends Error {}

const TERMINAL = new Set(['succeeded', 'failed', 'cancelled', 'interrupted']);
const sleep = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));

/** The message the user sees for a failed call. Backend error text is already safe to show; transport failures get a fixed one. */
export function failureMessage(error: unknown): string {
  if (error instanceof BackendUnavailable) return error.message;
  if (error instanceof BridgeError) {
    // Transport failures are labelled BRIDGE_*; every other code is the backend's own, and its message is safe to show.
    if (error.code.startsWith('BRIDGE_')) return 'The Vyasa backend could not be reached. Retry, or check the selected CLI in Settings.';
    return error.message || 'The backend request failed.';
  }
  return 'The Vyasa backend could not be reached. Retry, or check the selected CLI in Settings.';
}

export interface JobHandle {
  jobId: Promise<string>;
  result: Promise<unknown>;
}

/** One persistent backend process, started on first use and restarted on the next call after it stops. */
export class BackendService extends EventEmitter {
  #bridge: Bridge | null = null;
  #starting: Promise<Bridge> | null = null;

  constructor(private readonly resolve: () => LaunchSpec | null, private readonly pollMs = 400) { super(); }

  async #ensure(): Promise<Bridge> {
    if (this.#bridge?.started) return this.#bridge;
    this.#starting ??= (async () => {
      const spec = this.resolve();
      if (!spec) throw new BackendUnavailable('Vyasa CLI was not found. Select its launcher in Settings.');
      const bridge = new Bridge({ command: spec.command, args: spec.args, env: spec.env, defaultTimeoutMs: 30_000 });
      bridge.on('stderr', () => { /* structured diagnostics: not shown, never forwarded to the renderer */ });
      bridge.on('processError', () => { this.#bridge = null; });
      bridge.on('exit', (info) => { if (this.#bridge === bridge) this.#bridge = null; if (!info.expected) this.emit('stopped', info); });
      try { await bridge.start({ timeoutMs: 30_000 }); }
      catch (error) { await bridge.close().catch(() => undefined); throw error; }
      this.#bridge = bridge;
      return bridge;
    })().finally(() => { this.#starting = null; });
    return this.#starting;
  }

  /** Run one action and return its result (the backend's envelope). */
  async call(action: string, payload: Record<string, unknown> = {}): Promise<any> {
    return (await this.#ensure()).request(action, payload);
  }

  /** Start a job action, report its progress events, and resolve with the job's result when it ends. */
  startJob(action: string, payload: Record<string, unknown>, onProgress: (event: ProtocolEvent) => void): JobHandle {
    let announce: (id: string) => void = () => undefined;
    const jobId = new Promise<string>((done) => { announce = done; });
    const result = (async () => {
      const bridge = await this.#ensure();
      const seen: ProtocolEvent[] = [];
      let id: string | null = null;
      const listener = (event: ProtocolEvent): void => {
        if (id === null) seen.push(event);
        else if (event.job_id === id) onProgress(event);
      };
      bridge.on('event', listener);
      try {
        const started = await bridge.request<{ data: { job_id: string } }>(action, payload);
        id = started.data.job_id;
        announce(id);
        seen.filter((event) => event.job_id === id).forEach(onProgress);
        for (;;) {
          const { status } = await bridge.jobStatus(id);
          if (status && TERMINAL.has(status.state)) {
            if (status.state === 'succeeded') return status.result;
            if (status.state === 'cancelled') throw new JobCancelled();
            throw new Error(status.error?.message || 'The backend job failed.');
          }
          await sleep(this.pollMs);
        }
      } finally { bridge.off('event', listener); }
    })();
    result.catch(() => undefined);
    return { jobId, result };
  }

  async cancel(jobId: string): Promise<void> {
    if (this.#bridge?.started) await this.#bridge.cancel(jobId);
  }

  async close(): Promise<void> {
    const bridge = this.#bridge;
    this.#bridge = null;
    if (bridge) await bridge.close().catch(() => undefined);
  }
}

export class JobCancelled extends Error {
  constructor() { super('The scan was cancelled. Roots that were not reached have not been scanned.'); }
}
