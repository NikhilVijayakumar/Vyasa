// "Run all": runs every ready task, one after the other, until none is left. The loop lives here, not in a screen, so leaving the page does not stop it.
// ponytail: it stops when the app closes; an unattended run needs a runner in the Chakra CLI.
import { useSyncExternalStore } from 'react';
import { studio } from './api';

export interface Choice { harness: string; model: string; reviewHarness: string; reviewModel: string }
export interface Run { running: boolean; steps: number; message: string; stopping: boolean }
const IDLE: Run = { running: false, steps: 0, message: '', stopping: false };
const runs = new Map<string, Run>();
const listeners = new Set<() => void>();
const get = (id: string): Run => runs.get(id) ?? IDLE;
const set = (id: string, patch: Partial<Run>): void => { runs.set(id, { ...get(id), ...patch }); listeners.forEach((f) => f()); };
export const useRun = (id: string): Run => useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f); }; }, () => get(id));
export const stopRun = (id: string): void => set(id, { stopping: true });
const MAX_TRIES = 3; // of one task in one run
const MAX_BAD = 3;   // steps in a row that did not finish: the harness is likely down

interface Step { ran: { taskId: string; status: string }[]; waiting: string[]; failed: string[]; failedIds: string[]; stoppedBy: string }

export async function runAll(projectId: string, choice: Choice, after: () => void): Promise<void> {
  if (get(projectId).running) return;
  set(projectId, { ...IDLE, running: true });
  const skip: string[] = [];
  const problems: string[] = [];
  const tries = new Map<string, number>();
  let bad = 0;
  try {
    await studio('sprintLimits', { projectId, ...choice });
    while (!get(projectId).stopping && bad < MAX_BAD) {
      const r = await studio<Step>('sprintRun', { projectId, max: 1, skip });
      problems.push(...r.failed);
      skip.push(...r.failedIds);
      if (!r.ran.length) { problems.push(...r.waiting, ...(r.stoppedBy ? [`limit reached: ${r.stoppedBy}`] : [])); break; }
      for (const x of r.ran) {
        tries.set(x.taskId, (tries.get(x.taskId) ?? 0) + 1);
        if (x.status === 'blocked') problems.push(`${x.taskId}: blocked and waiting for you.`);
        if (tries.get(x.taskId)! >= MAX_TRIES) skip.push(x.taskId);
        bad = x.status === 'done' ? 0 : bad + 1;
      }
      set(projectId, { steps: get(projectId).steps + r.ran.length });
      after();
    }
    set(projectId, { running: false, message: problems.join('\n') });
  } catch (e) { set(projectId, { running: false, message: [...problems, (e as Error).message].join('\n') }); }
  after();
}

/** One task, on the harness chosen for it. */
export async function runTask(projectId: string, taskId: string, use: { harness: string; model: string }, after: () => void): Promise<void> {
  if (get(projectId).running) return;
  set(projectId, { ...IDLE, running: true });
  try {
    const out = await studio<{ status: string; findings: string[] }>('taskRun', { projectId, taskId, ...use });
    set(projectId, { running: false, message: out.status === 'done' ? '' : `${taskId}: ${out.findings.join('; ') || out.status}` });
  } catch (e) { set(projectId, { running: false, message: (e as Error).message }); }
  after();
}
