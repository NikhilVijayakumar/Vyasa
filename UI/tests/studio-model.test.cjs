const assert = require('node:assert/strict');
const load = require('./bundle.cjs');
const m = load('src/renderer/studio/model.ts');

const flow = { steps: [{ roleTemplateId: 'RT1', role: 'Developer' }, { roleTemplateId: 'RT2', role: 'QA Tester' }, { roleTemplateId: 'RT1', role: 'Developer' }] };
const people = [{ id: 'a', name: 'Asha', role_template_id: 'RT1' }, { id: 'b', name: 'Bela', role_template_id: 'RT2' }, { id: 'c', name: 'Cara', role_template_id: 'RT9' }];
assert.deepEqual(m.teamOf(flow, people), [{ name: 'Asha', role: 'Developer' }, { name: 'Bela', role: 'QA Tester' }], 'each role once, others left out');
assert.deepEqual(m.teamOf(undefined, people), []);
assert.deepEqual(m.progress([{ status: 'done' }, { status: 'todo' }, { status: 'blocked' }, { status: 'done' }]), { done: 2, total: 4, blocked: 1, percent: 50 });
assert.deepEqual(m.progress([]), { done: 0, total: 0, blocked: 0, percent: 0 });
assert.deepEqual(m.spent([{ duration_s: '12.5', tokens: '100' }, { duration_s: '', tokens: '' }]), { seconds: 13, tokens: 100 });
assert.deepEqual([m.duration(5), m.duration(600), m.duration(3720)], ['5s', '10m', '1h 2m']);
const ts = [{ id: 'a', status: 'done', depends_on: '' }, { id: 'b', status: 'todo', depends_on: 'a' }, { id: 'c', status: 'todo', depends_on: 'a;b' }, { id: 'd', status: 'blocked', depends_on: '' }];
assert.deepEqual(ts.map((k) => m.runnable(k, ts)), [false, true, false, false], 'ready only when todo and every dependency is done');
assert.deepEqual(['plan_x', 'qa_check', 'audit_report', 'fix', 'write', undefined].map((k) => m.groupOf(k)), ['plan', 'qa', 'audit', 'audit', 'work', 'work']);
console.log('studio model tests passed');

const owners = [{ id: 'o1', name: 'Gita', role_template_id: 'R1', section: 'Product', role_name: 'General Product Owner' }, { id: 'o2', name: 'Hari', role_template_id: 'R2', section: 'Product', role_name: 'Chakra Product Owner' },
  { id: 'o3', name: 'Ila', role_template_id: 'R3', section: 'Product', role_name: 'Dhi Product Owner' }, { id: 'e1', name: 'Asha', role_template_id: 'RT1', section: 'Engineering', role_name: 'Developer' }];
assert.deepEqual(m.productOwners(owners, 'chakra').map((o) => o.id), ['o2', 'o3', 'o1'], 'the fitting product first, general last, engineers left out');
assert.deepEqual(m.productOwners(owners, 'some-poc').map((o) => o.id), ['o2', 'o3', 'o1']);

assert.deepEqual(m.standing([{ id: '1', status: 'done', review_status: 'approved' }, { id: '2', status: 'done', review_status: 'pending' }, { id: '3', status: 'doing' }, { id: '4', status: 'todo' }, { id: '5', status: 'blocked' }]),
  { completed: 2, pending: 2, blocked: 1, tested: 1 }, 'completed, pending, blocked and tested');

const states = [['todo', ''], ['doing', ''], ['blocked', ''], ['waiting_on_human', ''], ['done', 'approved'], ['done', 'declined']].map(([status, output_ref]) => m.proposalState({ id: '1', status, output_ref }));
assert.deepEqual(states, ['discussing', 'discussing', 'held', 'awaiting', 'approved', 'declined'], 'proposal states');
assert.deepEqual(m.proposals([{ id: '1', status: 'todo', kind: 'proposal' }, { id: '2', status: 'todo', kind: 'work' }]).map((t) => t.id), ['1']);
