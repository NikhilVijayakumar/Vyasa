const assert = require('node:assert/strict');
const load = require('./bundle.cjs');
const { COMMANDS, BadRequest, projectId, scanPayload } = load('src/main/commands.ts');

// every channel maps to one fixed action
assert.deepEqual(Object.fromEntries(Object.entries(COMMANDS).map(([c, v]) => [c, v.action])), {
  'vyasa:version': 'backend.version', 'vyasa:capabilities': 'backend.capabilities', 'vyasa:status': 'index.status',
  'vyasa:workspaces': 'workspace.list', 'vyasa:technologies': 'technology.list', 'vyasa:search': 'project.search',
  'vyasa:project': 'project.get', 'vyasa:context': 'project.context', 'vyasa:report': 'project.report',
  'vyasa:checkouts': 'project.checkouts', 'vyasa:dependencies': 'project.dependencies', 'vyasa:activity': 'project.set_activity', 'vyasa:workspace-name': 'workspace.set_name'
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

// activity and workspace name
assert.deepEqual(COMMANDS['vyasa:activity'].payload({ id: 'p', activity: 'inactive' }), { project_id: 'p', activity: 'inactive' });
for (const bad of [null, { id: 'p', activity: 'unknown' }, { id: '', activity: 'active' }]) refused(() => COMMANDS['vyasa:activity'].payload(bad));
assert.deepEqual(COMMANDS['vyasa:workspace-name'].payload({ root: 'C:/w', name: 'Work' }), { root: 'C:/w', name: 'Work' });
for (const bad of [null, { root: '', name: 'x' }, { root: 'C:/w', name: '  ' }, { root: 'C:/w', name: 'x'.repeat(101) }, { root: 'x'.repeat(501), name: 'x' }]) refused(() => COMMANDS['vyasa:workspace-name'].payload(bad));

// scan scope
assert.deepEqual(scanPayload(undefined), {});
assert.deepEqual(scanPayload('C:/w'), { workspace: 'C:/w' });
for (const bad of ['', null, 5, 'x'.repeat(501)]) refused(() => scanPayload(bad));
console.log('command allowlist checks passed');
