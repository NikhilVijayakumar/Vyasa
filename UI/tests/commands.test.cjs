const assert = require('node:assert/strict');
const load = require('./bundle.cjs');
const { COMMANDS, BadRequest, projectId, scanPayload } = load('src/main/commands.ts');

// every channel maps to one fixed action
assert.deepEqual(Object.fromEntries(Object.entries(COMMANDS).map(([c, v]) => [c, v.action])), {
  'vyasa:version': 'backend.version', 'vyasa:capabilities': 'backend.capabilities', 'vyasa:status': 'index.status',
  'vyasa:workspaces': 'workspace.list', 'vyasa:technologies': 'technology.list', 'vyasa:search': 'project.search',
  'vyasa:project': 'project.get', 'vyasa:context': 'project.context', 'vyasa:report': 'project.report',
  'vyasa:checkouts': 'project.checkouts', 'vyasa:dependencies': 'project.dependencies', 'vyasa:activity': 'project.set_activity', 'vyasa:workspace-name': 'workspace.set_name', 'vyasa:workspace-remove': 'workspace.remove', 'vyasa:workspace-activity-days': 'workspace.set_activity_days',
  'analysis:repos': 'analysis.repos', 'usage:refresh': 'usage.refresh', 'usage:summary': 'usage.summary', 'usage:query': 'usage.query'
});
const refused = (fn) => assert.throws(fn, BadRequest);

// read commands take no input
for (const c of ['vyasa:version', 'vyasa:capabilities', 'vyasa:status', 'vyasa:workspaces', 'vyasa:technologies']) assert.deepEqual(COMMANDS[c].payload('ignored'), {});

// project ids
for (const c of ['vyasa:project', 'vyasa:context', 'vyasa:report', 'vyasa:dependencies', 'vyasa:checkouts']) {
  assert.deepEqual(COMMANDS[c].payload('-opaque'), { project_id: '-opaque' });
  for (const id of ['', 'x'.repeat(201), 'bad\0id', null, 7, {}]) refused(() => COMMANDS[c].payload(id));
}
assert.deepEqual(projectId('p'), { project_id: 'p' });

// search
assert.deepEqual(COMMANDS['vyasa:search'].payload({}), { limit: 50 });
assert.deepEqual(COMMANDS['vyasa:search'].payload({ query: ' api ', technology: 'react', workspace: 'W', activity: 'active', sort: 'workspace', cursor: 'c' }),
  { limit: 50, query: 'api', technology: 'react', workspace: 'W', activity: 'active', sort: 'workspace', cursor: 'c' });
for (const bad of [null, 'text', { query: 1 }, { query: 'x'.repeat(501) }, { activity: 'maybe' }, { sort: 'name' }, { cursor: 'x'.repeat(4001) }]) refused(() => COMMANDS['vyasa:search'].payload(bad));
// nothing outside the whitelist reaches the backend: unknown keys are dropped, not forwarded
assert.deepEqual(COMMANDS['vyasa:search'].payload({ path: 'C:/x', limit: 9999 }), { limit: 50 });
assert.deepEqual(COMMANDS['vyasa:search'].payload({ marker: 'openspec_directory' }), { limit: 50, marker: 'openspec_directory' });
refused(() => COMMANDS['vyasa:search'].payload({ marker: 'readme' }));
assert.deepEqual(COMMANDS['vyasa:search'].payload({ provider: 'github' }), { limit: 50, provider: 'github' });
assert.deepEqual(COMMANDS['vyasa:search'].payload({ provider: 'local' }), { limit: 50, provider: ['local', 'none'] });
refused(() => COMMANDS['vyasa:search'].payload({ provider: 'svn' }));
assert.deepEqual(COMMANDS['vyasa:search'].payload({ has_code: false, has_documentation: true }), { limit: 50, has_code: false, has_documentation: true });
for (const bad of ['yes', 1, null]) { refused(() => COMMANDS['vyasa:search'].payload({ has_code: bad })); refused(() => COMMANDS['vyasa:search'].payload({ has_documentation: bad })); }

// analysis facts
const repos = (i) => COMMANDS['analysis:repos'].payload(i);
assert.deepEqual(repos({}), { limit: 500 });
assert.deepEqual(repos({ cursor: 'c', technology: 'react', provider: 'local', has_code: false, query: ' x ', workspace: 'W', activity: 'inactive' }),
  { limit: 500, cursor: 'c', technology: 'react', provider: ['local', 'none'], has_code: false, query: 'x', workspace: 'W', activity: 'inactive' });
for (const bad of [null, 'x', { cursor: 5 }, { cursor: 'x'.repeat(4001) }, { has_documentation: 'no' }, { provider: 'svn' }, { activity: 'maybe' }, { query: 'x'.repeat(501) }]) refused(() => repos(bad));
assert.deepEqual(repos({ limit: 9999, action: 'scan.run', group_by: 'day' }), { limit: 500 });

// usage
for (const c of ['usage:refresh', 'usage:summary']) assert.deepEqual(COMMANDS[c].payload('ignored'), {});
const usage = (i) => COMMANDS['usage:query'].payload(i);
assert.deepEqual(usage({ group_by: 'day' }), { group_by: 'day', limit: 200 });
assert.deepEqual(usage({ group_by: 'project', from: '2026-12-01', to: '2026-12-31', agent: 'claude', technology: 'react', provider: 'local', has_code: true, activity: 'active', query: ' x ', workspace: 'W' }),
  { group_by: 'project', limit: 200, from: '2026-12-01', to: '2026-12-31', agent: 'claude', technology: 'react', provider: ['local', 'none'], has_code: true, activity: 'active', query: 'x', workspace: 'W' });
for (const bad of [null, {}, { group_by: 'technology' }, { group_by: 'day', from: '2026-13-45' }, { group_by: 'day', to: 5 }, { group_by: 'day', agent: 'agy' }, { group_by: 'day', has_code: 'yes' }, { group_by: 'day', provider: 'svn' }, { group_by: 'day', activity: 'maybe' }]) refused(() => usage(bad));
// nothing else reaches the backend
assert.deepEqual(usage({ group_by: 'day', limit: 9999, action: 'scan.run', cursor: 'c' }), { group_by: 'day', limit: 200 });

// activity and workspace name
assert.deepEqual(COMMANDS['vyasa:activity'].payload({ id: 'p', activity: 'inactive' }), { project_id: 'p', activity: 'inactive' });
assert.deepEqual(COMMANDS['vyasa:activity'].payload({ id: 'p', activity: 'auto' }), { project_id: 'p', activity: 'auto' });   // clears the mark
for (const bad of [null, { id: 'p', activity: 'unknown' }, { id: 'p', activity: 'maybe' }, { id: '', activity: 'active' }]) refused(() => COMMANDS['vyasa:activity'].payload(bad));

// the activity window of a workspace
assert.deepEqual(COMMANDS['vyasa:workspace-activity-days'].payload({ root: 'C:/w', days: 14 }), { root: 'C:/w', days: 14 });
assert.deepEqual(COMMANDS['vyasa:workspace-activity-days'].payload({ root: 'C:/w', days: 3650, extra: 1 }), { root: 'C:/w', days: 3650 });
for (const bad of [null, {}, { root: '', days: 14 }, { root: 'x'.repeat(501), days: 14 }, { root: 'C:/w', days: 0 }, { root: 'C:/w', days: 3651 }, { root: 'C:/w', days: 1.5 }, { root: 'C:/w', days: '14' }, { root: 'C:/w', days: NaN }, { root: 'C:/w', days: true }, { root: 5, days: 14 }]) refused(() => COMMANDS['vyasa:workspace-activity-days'].payload(bad));
assert.deepEqual(COMMANDS['vyasa:workspace-remove'].payload({ root: 'C:/w', extra: 1 }), { root: 'C:/w' });
for (const bad of [null, {}, { root: '' }, { root: 5 }, { root: 'x'.repeat(501) }]) refused(() => COMMANDS['vyasa:workspace-remove'].payload(bad));
assert.deepEqual(COMMANDS['vyasa:workspace-name'].payload({ root: 'C:/w', name: 'Work' }), { root: 'C:/w', name: 'Work' });
for (const bad of [null, { root: '', name: 'x' }, { root: 'C:/w', name: '  ' }, { root: 'C:/w', name: 'x'.repeat(101) }, { root: 'x'.repeat(501), name: 'x' }]) refused(() => COMMANDS['vyasa:workspace-name'].payload(bad));

// scan scope
assert.deepEqual(scanPayload(undefined), {});
assert.deepEqual(scanPayload('C:/w'), { workspace: 'C:/w' });
for (const bad of ['', null, 5, 'x'.repeat(501)]) refused(() => scanPayload(bad));
console.log('command allowlist checks passed');
