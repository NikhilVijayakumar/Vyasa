const assert = require('node:assert/strict');
const load = require('./bundle.cjs');
const { supportsProjectScan, parseProjectScan, summarizeScan, validProjectId } = load('src/main/project-scan.ts');

for (const id of ['-opaque', 'プロジェクト', 'x'.repeat(200), '😀'.repeat(200)]) assert.equal(validProjectId(id), true);
for (const id of ['', 'x'.repeat(201), 'bad\0id', null]) assert.equal(validProjectId(id), false);

assert.equal(supportsProjectScan({ schema_version: '1', data: { capabilities: { project_scan: 1 } } }), true);
for (const value of [{}, null, { schema_version: '2', data: { capabilities: { project_scan: 1 } } }, { schema_version: '1', data: { capabilities: { project_scan: '1' } } }]) assert.equal(supportsProjectScan(value), false);

const result = (status, checkouts) => ({ scope: 'project', project_id: 'project', run_id: 'run', status, checkouts });
const ok = { checkout_id: 1, status: 'completed', reason: null };
const bad = { checkout_id: 2, status: 'failed', reason: 'MISSING' };
assert.equal(parseProjectScan(result('partial', [ok, bad]), 'project').status, 'partial');
assert.equal(parseProjectScan(result('failed', []), 'project').status, 'failed');
const done = parseProjectScan(result('completed', [ok]), 'project');
assert.equal(done.status, 'completed');
assert.equal('scope' in done, false);
for (const [data, id] of [[result('partial', [ok]), 'project'], [result('failed', [bad]), 'other'], [{}, 'project'], [null, 'project'], [{ ...result('completed', [ok]), scope: 'workspace' }, 'project']]) assert.throws(() => parseProjectScan(data, id));

const summary = summarizeScan({ scope: 'workspace', status: 'partial', roots_done: 1, roots_total: 2, roots: [{ root: 'C:/a', status: 'completed', repositories: 3 }] });
assert.equal(summary.status, 'partial');
assert.match(summary.output, /1 of 2 workspace roots scanned/);
assert.match(summary.output, /C:\/a: completed - 3 repositories/);
assert.equal(summarizeScan({ scope: 'workspace', status: 'completed', roots_done: 0, roots_total: 0, roots: [] }).status, 'completed');
assert.throws(() => summarizeScan({ scope: 'project' }));
console.log('project scan contract fixtures passed');
