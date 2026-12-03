export interface ProjectScanResult {
  project_id: string;
  run_id: string;
  status: 'completed' | 'partial' | 'failed';
  checkouts: { checkout_id: number; status: 'completed' | 'failed'; reason: string | null }[];
}
export function validProjectId(id: unknown): id is string {
  return typeof id === 'string' && id.length > 0 && Array.from(id).length <= 200 && !id.includes('\0');
}
/** The `backend.capabilities` result: true when the backend can scan one project. */
export function supportsProjectScan(value: any): boolean {
  return value?.schema_version === '1' && value?.data?.capabilities?.project_scan === 1;
}
/** Check the result of a project scan job and return it; a result that does not add up is refused. */
export function parseProjectScan(data: any, projectId: string): ProjectScanResult {
  const invalid = (): never => { throw new Error('The backend returned an invalid project scan response.'); };
  if (!data || data.scope !== 'project' || data.project_id !== projectId || typeof data.run_id !== 'string' || !data.run_id || !Array.isArray(data.checkouts)) return invalid();
  let completed = 0; let failed = 0;
  for (const checkout of data.checkouts) {
    if (!Number.isSafeInteger(checkout?.checkout_id) || checkout.checkout_id <= 0) return invalid();
    if (checkout.status === 'completed' && checkout.reason === null) completed++;
    else if (checkout.status === 'failed' && typeof checkout.reason === 'string' && checkout.reason) failed++;
    else return invalid();
  }
  const expected = completed === 0 ? 'failed' : failed ? 'partial' : 'completed';
  if (data.status !== expected) return invalid();
  const { scope: _scope, ...result } = data;
  return result as ProjectScanResult;
}
/** The summary the renderer shows for a workspace scan job result. */
export function summarizeScan(data: any): { status: 'completed' | 'partial'; output: string; warning: string } {
  if (!data || data.scope !== 'workspace' || !Array.isArray(data.roots)) throw new Error('The backend returned an invalid scan response.');
  const lines = data.roots.map((root: any) => `${root.root}: ${root.status} - ${root.repositories} repositories`);
  const output = [`${data.roots_done} of ${data.roots_total} workspace roots scanned`, ...lines].join('\n');
  return { status: data.status === 'completed' ? 'completed' : 'partial', output, warning: '' };
}
