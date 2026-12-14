/**
 * Teams, workflows and projects live in Chakra's studio (the data Samanvaya and Yojana show), so these screens call Chakra's own
 * operations. The host adds this app's id and the signed-in person; outside Chakra there is no bridge.
 */
import { useCallback, useEffect, useState } from 'react';
import { IpcService } from '@nikhilvijayakumar/astra';

interface Envelope<T> { ok: boolean; data?: T; error?: { message: string } }
type Bridge = { call: (op: string, payload?: Record<string, unknown>) => Promise<Envelope<unknown>> };
const bridge = (): Bridge | undefined => (window as unknown as { chakra?: Bridge }).chakra;

export const hosted = (): boolean => Boolean(bridge());

export async function studio<T>(op: string, payload: Record<string, unknown> = {}): Promise<T> {
  const chakra = bridge();
  if (!chakra) throw new Error('Open Vyasa inside Chakra.');
  const reply = await chakra.call(`studio.${op}`, payload);
  if (!reply.ok) throw new Error(reply.error?.message ?? 'Request failed');
  return reply.data as T;
}

/** Load once, and again on `reload`. A late answer for an earlier request is dropped. */
export function useLoad<T>(load: () => Promise<T>, deps: unknown[]): { data: T | null; error: string; loading: boolean; reload: () => void } {
  const [state, setState] = useState<{ data: T | null; error: string; loading: boolean }>({ data: null, error: '', loading: true });
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    let current = true;
    setState((old) => ({ ...old, loading: true, error: '' }));
    load().then(
      (data) => { if (current) setState({ data, error: '', loading: false }); },
      (error: Error) => { if (current) setState({ data: null, error: error.message, loading: false }); }
    );
    return () => { current = false; };
  }, [...deps, turn]); // eslint-disable-line react-hooks/exhaustive-deps -- `load` is described by `deps`
  return { ...state, reload: useCallback(() => setTurn((n) => n + 1), []) };
}

const ipc = new IpcService();

/** One of this app's own backend actions. */
export async function backend<T>(channel: string, input: unknown): Promise<T> {
  const reply = await ipc.invoke<T>(channel, input);
  if (reply.isError || !reply.data) throw new Error(reply.statusMessage || 'Request failed');
  return reply.data;
}

/** The signed-in person; "local" outside Chakra or with sign-in off and no name. */
export async function currentUser(): Promise<string> {
  const session = await (window as unknown as { chakra?: { session?: () => Promise<{ user?: { id?: string } | null }> } }).chakra?.session?.();
  return session?.user?.id || 'local';
}
