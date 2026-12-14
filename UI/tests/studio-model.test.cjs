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
console.log('studio model tests passed');
