// The fact rows of analysis.repos and how they are loaded. Facts that are not known are null, never guessed.
export type Marker = 'readme' | 'docs' | 'agent_instructions' | 'openspec_directory' | 'openspec_config' | 'openspec_specs' | 'openspec_changes' | 'tests' | 'knowledge' | 'e2e_tests' | 'ui_mockups';
export interface Counts { code: number | null; documentation: number | null; other: number | null; status: 'complete' | 'partial' | 'failed' | 'unknown' }
export interface Row {
  project_id: string; display_name: string; state: string; identity_status: string;
  /** The effective activity: the owner's mark, else derived from the newest commit or file change against the workspace window. */
  activity: 'active' | 'inactive' | 'unknown';
  /** The owner's mark, and where the effective answer came from. Absent from an older backend, where `activity` is the mark. */
  activity_mark?: 'active' | 'inactive' | null; activity_source?: 'mark' | 'evidence' | 'none'; activity_days?: number; last_change_at?: string | null;

  has_open_candidates: boolean; workspace: string | null; provider: string | null; host: string | null; organization: string | null; repo_name: string | null;
  checkouts_active: number; counts: Counts; languages: string[]; technologies: string[]; markers: Record<Marker, boolean | null>;
  primary_language: string | null; components: { path: string; ecosystems: string[] }[];
  last_commit_at: string | null; last_activity_at: string | null; git_status: 'observed' | 'none' | 'unavailable' | 'unknown'; has_report: boolean; has_profile: boolean;
}

export const MAX_PAGES = 20;
type Reply = { isSuccess?: boolean; statusMessage?: string; data?: { data?: { repos?: Row[]; page?: { next_cursor?: string | null; has_more?: boolean } } } | null };
export type Invoke = (channel: string, payload: Record<string, unknown>) => Promise<Reply>;
export interface Loaded { rows: Row[]; truncated: boolean; error: string }

/** Every page of facts under the given filters. A failure after some pages keeps what was read and reports the error. */
export async function loadRows(invoke: Invoke, filters: Record<string, unknown>, maxPages = MAX_PAGES): Promise<Loaded> {
  const rows: Row[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < maxPages; page++) {
    const reply = await invoke('analysis:repos', cursor ? { ...filters, cursor } : filters);
    const data = reply.data?.data;
    if (!reply.isSuccess || !data?.repos) return { rows, truncated: false, error: reply.statusMessage || 'error' };
    rows.push(...data.repos);
    cursor = data.page?.next_cursor || undefined;
    if (!cursor) return { rows, truncated: false, error: '' };
  }
  return { rows, truncated: true, error: '' };
}
