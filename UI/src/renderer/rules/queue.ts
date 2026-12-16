// Drives agent runs of workspace rules. The backend queues the runs; this opens the coding agent in each repository's folder (the window
// moves to Work, where the terminal is), types one line pointing the agent at the Vyasa command line, and moves on when the run is
// submitted or cancelled. One run at a time; Cancel stops the queue and closes the session.
import { useCallback, useEffect, useRef, useState } from 'react';
import { IpcService } from '@nikhilvijayakumar/astra';
import { on } from '../terminal';
import { agentLine, type RuleRun } from './model';

const ipc = new IpcService();
type Env<T> = { data: T };
export interface QueueState { label: string; left: number | null; message: string }

/** Wait for the first output of a freshly opened session (the agent is up), then type the line. */
export function typeWhenReady(termId: string, line: string): void {
  let off = (): void => undefined;
  const timer = setTimeout(() => { off(); void ipc.invoke('terminal:input', { id: termId, data: line + '\r' }); }, 15000);
  off = on('terminal:data', (m) => {
    if ((m as { id: string }).id !== termId) return;
    off(); clearTimeout(timer);
    setTimeout(() => { void ipc.invoke('terminal:input', { id: termId, data: line + '\r' }); }, 1500);
  });
}

export function useRuleQueue(onSettled: () => void): { state: QueueState | null; startQueue: (root: string, label: string, agent: string) => void; watchAuthor: (root: string, runId: string, projectId: string, agent: string) => Promise<string>; cancel: () => void } {
  const [state, setState] = useState<QueueState | null>(null);
  const job = useRef<{ root: string; agent: string; kind: 'evaluate' | 'author'; current?: { runId: string; term: string }; busy: boolean } | null>(null);
  const settled = useRef(onSettled);
  settled.current = onSettled;

  const stop = useCallback((message = ''): void => { job.current = null; setState(message ? { label: '', left: null, message } : null); }, []);
  const closeTerm = (term?: string): void => { if (term) void ipc.invoke('terminal:close', term); };

  const tick = useCallback(async (): Promise<void> => {
    const j = job.current;
    if (!j || j.busy) return;
    j.busy = true;
    try {
      const runs = (await ipc.invoke<Env<{ runs: RuleRun[] }>>('vyasa:rule-runs', { root: j.root, limit: 500 })).data?.data?.runs ?? [];
      const left = runs.filter((r) => r.kind === 'evaluate' && r.state === 'queued').length;
      if (j.current) {
        const mine = runs.find((r) => r.run_id === j.current!.runId);
        if (mine && (mine.state === 'running' || mine.state === 'queued')) { setState((s) => (s ? { ...s, left } : s)); return; }
        closeTerm(j.current.term); j.current = undefined; settled.current();
        if (j.kind === 'author') { stop('Rule drafted: review it in the rules list.'); return; }
      }
      const next = (await ipc.invoke<Env<{ run: (RuleRun & { checkout_folder: string }) | null }>>('vyasa:rule-next', { root: j.root })).data?.data?.run;
      if (!next) { stop('All runs finished.'); settled.current(); return; }
      const opened = await ipc.invoke<{ id: string }>('terminal:start', { agent: j.agent, projectId: next.project_id, title: next.display_name ?? next.project_id ?? 'repository' });
      if (!opened.isSuccess || !opened.data) { await ipc.invoke('vyasa:rule-cancel', { root: j.root }); stop(opened.statusMessage || 'The agent could not be started; the queue was cancelled.'); return; }
      j.current = { runId: next.run_id, term: opened.data.id };
      setState((s) => (s ? { ...s, left: Math.max(0, left - 1), message: `Judging ${next.display_name ?? next.project_id}` } : s));
      const launcher = ((await ipc.invoke<{ path: string }>('vyasa:backend-info')).data?.path) || 'vyasa';
      typeWhenReady(opened.data.id, agentLine(launcher, next.run_id, 'evaluate'));
    } finally { if (job.current) job.current.busy = false; }
  }, [stop]);

  useEffect(() => {
    if (!state || !job.current) return undefined;
    const timer = setInterval(() => { void tick(); }, 2500);
    return () => clearInterval(timer);
  }, [Boolean(state && job.current), tick]);

  const startQueue = useCallback((root: string, label: string, agent: string): void => {
    job.current = { root, agent, kind: 'evaluate', busy: false };
    setState({ label, left: null, message: 'Starting…' });
    void tick();
  }, [tick]);

  /** An author run: open the agent in a repository of the workspace and wait until it hands the draft back. Returns an error text or ''. */
  const watchAuthor = useCallback(async (root: string, runId: string, projectId: string, agent: string): Promise<string> => {
    const opened = await ipc.invoke<{ id: string }>('terminal:start', { agent, projectId, title: 'Draft a rule' });
    if (!opened.isSuccess || !opened.data) return opened.statusMessage || 'The agent could not be started.';
    job.current = { root, agent, kind: 'author', current: { runId, term: opened.data.id }, busy: false };
    setState({ label: 'Drafting a rule', left: null, message: 'The agent is drafting the rule' });
    const launcher = ((await ipc.invoke<{ path: string }>('vyasa:backend-info')).data?.path) || 'vyasa';
    typeWhenReady(opened.data.id, agentLine(launcher, runId, 'author'));
    return '';
  }, []);

  const cancel = useCallback((): void => {
    const j = job.current;
    if (!j) return;
    closeTerm(j.current?.term);
    void ipc.invoke('vyasa:rule-cancel', { root: j.root }).then(() => settled.current());
    stop('Cancelled.');
  }, [stop]);

  return { state, startQueue, watchAuthor, cancel };
}
