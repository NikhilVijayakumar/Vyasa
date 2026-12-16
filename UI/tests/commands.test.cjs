const assert = require('node:assert/strict');
const load = require('./bundle.cjs');
const { COMMANDS, BadRequest, projectId, scanPayload } = load('src/main/commands.ts');

// every channel maps to one fixed action
assert.deepEqual(Object.fromEntries(Object.entries(COMMANDS).map(([c, v]) => [c, v.action])), {
  'vyasa:version': 'backend.version', 'vyasa:capabilities': 'backend.capabilities', 'vyasa:status': 'index.status',
  'vyasa:workspaces': 'workspace.list', 'vyasa:technologies': 'technology.list', 'vyasa:search': 'project.search',
  'vyasa:project': 'project.get', 'vyasa:context': 'project.context', 'vyasa:report': 'project.report',
  'vyasa:checkouts': 'project.checkouts', 'vyasa:dependencies': 'project.dependencies', 'vyasa:activity': 'project.set_activity', 'vyasa:workspace-name': 'workspace.set_name', 'vyasa:workspace-remove': 'workspace.remove', 'vyasa:skill-list': 'skill.list', 'vyasa:skill-get': 'skill.get', 'vyasa:skill-save': 'skill.save', 'vyasa:skill-delete': 'skill.delete', 'vyasa:workspace-profile': 'workspace.set_profile', 'vyasa:rule-list': 'rule.list', 'vyasa:rule-get': 'rule.get', 'vyasa:rule-save': 'rule.save', 'vyasa:rule-delete': 'rule.delete', 'vyasa:rule-approve': 'rule.approve', 'vyasa:rule-author': 'rule.author.start', 'vyasa:rule-plan': 'rule.run.plan', 'vyasa:rule-start': 'rule.run.start', 'vyasa:rule-next': 'rule.run.next', 'vyasa:rule-cancel': 'rule.run.cancel', 'vyasa:rule-runs': 'rule.run.list', 'vyasa:rule-results': 'rule.results', 'vyasa:workspace-activity-days': 'workspace.set_activity_days',
  'analysis:repos': 'analysis.repos', 'usage:refresh': 'usage.refresh', 'usage:summary': 'usage.summary', 'usage:query': 'usage.query',
  'vyasa:delivery-view': 'delivery.view', 'vyasa:delivery-link': 'delivery.link', 'vyasa:delivery-time': 'delivery.add_time', 'vyasa:repository-create': 'delivery.create_repository', 'vyasa:product-list': 'product.list', 'vyasa:product-link': 'product.link', 'vyasa:principle-list': 'principle.list', 'vyasa:principle-get': 'principle.get', 'vyasa:principle-save': 'principle.save', 'vyasa:principle-review': 'principle.review', 'vyasa:principle-amend': 'principle.amend', 'vyasa:principle-advisories': 'principle.advisories', 'vyasa:principle-report': 'principle.report', 'vyasa:principle-references': 'principle.references', 'vyasa:principle-audit': 'principle.audit',
    'vyasa:product-approve': 'product.approve',
  'vyasa:workforce-scope-list': 'workforce.scope.list', 'vyasa:workforce-scope-get': 'workforce.scope.get', 'vyasa:workforce-scope-save': 'workforce.scope.save',
  'vyasa:workforce-workflow-list': 'workforce.workflow.list', 'vyasa:workforce-workflow-approve': 'workforce.workflow.approve',
  'vyasa:workforce-employee-list': 'workforce.employee.list', 'vyasa:workforce-employee-save': 'workforce.employee.save', 'vyasa:workforce-employee-retire': 'workforce.employee.retire',
  'vyasa:workforce-project-plan': 'workforce.project.plan', 'vyasa:workforce-project-start': 'workforce.project.start', 'vyasa:workforce-project-list': 'workforce.project.list',
  'vyasa:workforce-task-list': 'workforce.task.list', 'vyasa:workforce-task-brief': 'workforce.task.brief',
  'vyasa:workforce-sprint-list': 'workforce.sprint.list', 'vyasa:workforce-sprint-create': 'workforce.sprint.create', 'vyasa:workforce-sprint-start': 'workforce.sprint.start', 'vyasa:workforce-sprint-close': 'workforce.sprint.close',
  'vyasa:workforce-run-start': 'workforce.run.start', 'vyasa:workforce-run-submit': 'workforce.run.submit', 'vyasa:workforce-run-cancel': 'workforce.run.cancel', 'vyasa:workforce-run-list': 'workforce.run.list',
  'vyasa:workforce-report-timesheet': 'workforce.report.timesheet', 'vyasa:workforce-portfolio-list': 'workforce.portfolio.list', 'vyasa:workforce-portfolio-get': 'workforce.portfolio.get',
  'vyasa:workforce-bundle-export': 'workforce.bundle.export', 'vyasa:workforce-bundle-import': 'workforce.bundle.import',
  'vyasa:workforce-chakra-status': 'workforce.chakra.status', 'vyasa:workforce-chakra-push': 'workforce.chakra.push', 'vyasa:workforce-chakra-pull': 'workforce.chakra.pull'
});
const refused = (fn) => assert.throws(fn, BadRequest);

// read commands take no input
assert.deepEqual(COMMANDS['vyasa:delivery-view'].payload({ id: 'p1', user: 'LOCAL', path: '/etc' }), { project_id: 'p1', user: 'LOCAL' });
assert.deepEqual(COMMANDS['vyasa:delivery-time'].payload({ id: 'p1', user: 'LOCAL', seconds: 15 }), { project_id: 'p1', user: 'LOCAL', seconds: 15 });
assert.deepEqual(COMMANDS['vyasa:product-link'].payload({ product: 'chakra', id: 'p1', name: 'Chakra', path: '/etc' }), { product: 'chakra', project_id: 'p1', name: 'Chakra' });
assert.deepEqual(COMMANDS['vyasa:product-approve'].payload({ product: 'chakra', id: 'p1', stacks: ['Python CLI'], employees: ['Ada'], user: 'LOCAL', x: 1 }), { product: 'chakra', project_id: 'p1', stacks: ['Python CLI'], employees: ['Ada'], user: 'LOCAL' });
refused(() => COMMANDS['vyasa:product-approve'].payload({ product: 'chakra', id: 'p1', stacks: 'Python CLI', employees: [], user: 'LOCAL' }));
refused(() => COMMANDS['vyasa:product-link'].payload({ product: '', id: 'p1', name: 'x' }));
for (const bad of [null, { id: '', user: 'u' }, { id: 'p1', user: 'u', add: 'Python CLI' }]) refused(() => COMMANDS['vyasa:delivery-view'].payload(bad));
refused(() => COMMANDS['vyasa:repository-create'].payload({ root: '/w', name: 'x', stacks: 'Python CLI' }));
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

// workspace rules: validated payloads, nothing but the named fields reaches the backend
const R = (c) => COMMANDS['vyasa:rule-' + c];
assert.equal(R('list').action, 'rule.list');
assert.deepEqual(R('list').payload({ root: 'C:/w', extra: 1 }), { root: 'C:/w' });
for (const c of ['next', 'cancel', 'results']) assert.deepEqual(R(c).payload({ root: 'C:/w' }), { root: 'C:/w' });
assert.deepEqual(R('get').payload({ root: 'C:/w', id: 'docs' }), { root: 'C:/w', id: 'docs' });
assert.deepEqual(R('approve').payload({ root: 'C:/w', id: 'docs', hash: 'abc' }), { root: 'C:/w', id: 'docs', hash: 'abc' });
assert.deepEqual(R('plan').payload({ root: 'C:/w', rule_ids: ['a'], agent: 'claude' }), { root: 'C:/w', rule_ids: ['a'], agent: 'claude' });
assert.deepEqual(R('plan').payload({ root: 'C:/w', rule_ids: ['a'], agent: 'claude', project_ids: ['p1'] }), { root: 'C:/w', rule_ids: ['a'], agent: 'claude', project_ids: ['p1'] });
assert.deepEqual(R('runs').payload({ root: 'C:/w' }), { root: 'C:/w', limit: 100 });
assert.deepEqual(R('author').payload({ root: 'C:/w', description: 'check docs', agent: 'codex' }), { root: 'C:/w', description: 'check docs', agent: 'codex' });
assert.deepEqual(COMMANDS['vyasa:rule-start'].payload({ plan_id: 'abc' }), { plan_id: 'abc' });
for (const [c, bad] of [['list', null], ['list', {}], ['list', { root: '' }], ['get', { root: 'C:/w' }], ['get', { root: 'C:/w', id: 'x'.repeat(65) }], ['approve', { root: 'C:/w', id: 'a' }],
  ['save', { root: 'C:/w', rule: 'text' }], ['save', { root: 'C:/w', rule: [] }], ['plan', { root: 'C:/w', rule_ids: [], agent: 'claude' }], ['plan', { root: 'C:/w', rule_ids: ['a'], agent: 'Bad Agent' }],
  ['plan', { root: 'C:/w', rule_ids: ['a'], agent: 'claude', project_ids: [] }], ['author', { root: 'C:/w', description: '' }], ['author', { root: 'C:/w', description: 'x'.repeat(2001) }],
  ['runs', { root: 'C:/w', limit: 0 }], ['runs', { root: 'C:/w', limit: 501 }]]) refused(() => R(c).payload(bad));
refused(() => COMMANDS['vyasa:rule-start'].payload({}));
const profile = { root: 'C:/w', focus: 'Tools', look_for: 'Docs, because they ship', agents: ['claude', 'codex'] };
assert.deepEqual(COMMANDS['vyasa:workspace-profile'].payload({ ...profile, extra: 1 }), profile);
assert.deepEqual(COMMANDS['vyasa:workspace-profile'].payload({ ...profile, focus: '', look_for: '', agents: [] }), { ...profile, focus: '', look_for: '', agents: [] });
for (const bad of [null, {}, { ...profile, root: '' }, { ...profile, focus: 'x'.repeat(1001) }, { ...profile, look_for: 'x'.repeat(2001) }, { ...profile, agents: 'claude' }, { ...profile, agents: ['Bad Agent'] }, { ...profile, agents: Array(9).fill('a') }, { ...profile, focus: 5 }]) refused(() => COMMANDS['vyasa:workspace-profile'].payload(bad));
// each command must send every field its backend action requires (a missing root once made every rule call fail validation)
const REQUIRED = { 'skill.list': ['root'], 'skill.get': ['root', 'id'], 'skill.save': ['root', 'skill'], 'skill.delete': ['root', 'id'], 'rule.list': ['root'], 'rule.get': ['root', 'id'], 'rule.save': ['root', 'rule'], 'rule.delete': ['root', 'id'], 'rule.approve': ['root', 'id', 'hash'], 'rule.author.start': ['root', 'description'],
  'rule.run.plan': ['root', 'rule_ids', 'agent'], 'rule.run.start': ['plan_id'], 'rule.run.next': ['root'], 'rule.run.cancel': ['root'], 'rule.run.list': ['root'], 'rule.results': ['root'], 'workspace.set_profile': ['root', 'focus', 'look_for', 'agents'] };
const sample = { skill: {}, root: 'C:/w', id: 'a', hash: 'h', rule: {}, description: 'd', rule_ids: ['a'], agent: 'claude', plan_id: 'p', focus: '', look_for: '', agents: [] };
for (const [channel, command] of Object.entries(COMMANDS)) {
  if (!REQUIRED[command.action]) continue;
  const sent = command.payload(sample);
  for (const field of REQUIRED[command.action]) assert.ok(field in sent, `${channel} must send ${field}`);
}
// skills: validated payloads with the workspace root
const K = (c) => COMMANDS['vyasa:skill-' + c];
assert.deepEqual(K('list').payload({ root: 'C:/w', extra: 1 }), { root: 'C:/w' });
assert.deepEqual(K('get').payload({ root: 'C:/w', id: 'design-system' }), { root: 'C:/w', id: 'design-system' });
assert.deepEqual(K('save').payload({ root: 'C:/w', skill: { id: 'a' }, extra: 1 }), { root: 'C:/w', skill: { id: 'a' } });
for (const [c, bad] of [['list', null], ['list', { root: '' }], ['get', { root: 'C:/w' }], ['get', { root: 'C:/w', id: 'x'.repeat(65) }], ['save', { root: 'C:/w', skill: 'text' }], ['save', { root: 'C:/w', skill: [] }], ['save', { root: 'C:/w' }], ['delete', { root: 'C:/w' }]]) refused(() => K(c).payload(bad));

// workforce (Riddhi-in-Vyasa): validated payloads with workspace root
assert.deepEqual(COMMANDS['vyasa:workforce-scope-list'].payload({ root: 'C:/w', extra: 1 }), { root: 'C:/w' });
assert.deepEqual(COMMANDS['vyasa:workforce-portfolio-get'].payload({ root: 'C:/w', scope_id: 'desktop-1' }), { root: 'C:/w', scope_id: 'desktop-1' });
assert.deepEqual(COMMANDS['vyasa:workforce-project-start'].payload({ plan_id: 'p1' }), { plan_id: 'p1' });
assert.deepEqual(COMMANDS['vyasa:workforce-chakra-push'].payload({ root: 'C:/w', scope_id: 's1', app_id: 'vyasa' }), { root: 'C:/w', scope_id: 's1', app_id: 'vyasa' });
for (const [ch, bad] of [
  ['vyasa:workforce-scope-list', {}],
  ['vyasa:workforce-scope-get', { root: 'C:/w' }],
  ['vyasa:workforce-workflow-approve', { root: 'C:/w', id: 'w1' }],
  ['vyasa:workforce-employee-list', { root: 'C:/w' }],
  ['vyasa:workforce-project-start', {}],
  ['vyasa:workforce-run-submit', { run_id: 'r1' }],
  ['vyasa:workforce-chakra-push', { root: 'C:/w', scope_id: 's1' }],
]) refused(() => COMMANDS[ch].payload(bad));
