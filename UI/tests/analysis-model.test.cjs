const assert = require('node:assert/strict');
const load = require('./bundle.cjs');
const m = load('src/renderer/analysis/model.ts');

assert.deepEqual(m.filterPayload(m.NO_FILTERS), {});
assert.deepEqual(m.filterPayload({ workspace: 'W', query: ' a ', technology: 'react', activity: 'active', origin: 'local', code: 'no', docs: 'yes' }),
  { workspace: 'W', query: 'a', technology: 'react', activity: 'active', provider: 'local', has_code: false, has_documentation: true });

const now = new Date('2026-12-10T15:00:00Z');
assert.deepEqual(m.rangeDates('all', '', '', now), {});
assert.deepEqual(m.rangeDates('7', '', '', now), { from: '2026-12-04', to: '2026-12-10' });
assert.deepEqual(m.rangeDates('30', '', '', now), { from: '2026-11-11', to: '2026-12-10' });
assert.deepEqual(m.rangeDates('custom', '2026-01-01', '', now), { from: '2026-01-01' });
assert.deepEqual(m.usageRequest('day', { ...m.NO_FILTERS, technology: 't' }, '7', '', '', { agent: 'codex' }, now), { group_by: 'day', technology: 't', from: '2026-12-04', to: '2026-12-10', agent: 'codex' });

// saved filters: round trip, empty removes, damaged data and a failing store are harmless
const mem = () => { const d = {}; return { getItem: (k) => d[k] ?? null, setItem: (k, v) => { d[k] = v; }, removeItem: (k) => { delete d[k]; }, d }; };
const s = mem();
const f = { ...m.NO_FILTERS, technology: 'react', code: 'yes' };
assert.equal(m.saveFilters(f, s), true);
assert.deepEqual(m.loadSaved(s), f);
assert.equal(m.saveFilters(m.NO_FILTERS, s), true);
assert.deepEqual(m.loadSaved(s), m.NO_FILTERS);
assert.equal(s.getItem(m.SAVED_KEY), null);
s.setItem(m.SAVED_KEY, '{not json'); assert.deepEqual(m.loadSaved(s), m.NO_FILTERS);
s.setItem(m.SAVED_KEY, JSON.stringify({ v: 2, filters: { query: 'x' } })); assert.deepEqual(m.loadSaved(s), m.NO_FILTERS);
s.setItem(m.SAVED_KEY, JSON.stringify({ v: 1, filters: { query: 5, technology: 'ok', extra: 'x' } })); assert.deepEqual(m.loadSaved(s), { ...m.NO_FILTERS, technology: 'ok' });
const broken = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); }, removeItem() { throw new Error('x'); } };
assert.deepEqual(m.loadSaved(broken), m.NO_FILTERS); assert.equal(m.saveFilters(f, broken), false); assert.equal(m.saveFilters(f, undefined), false);
assert.equal(m.sameFilters(f, { ...f }), true); assert.equal(m.sameFilters(f, m.NO_FILTERS), false); assert.equal(m.isEmpty(m.NO_FILTERS), true);

assert.equal(m.formatTokens(999), '999'); assert.equal(m.formatTokens(1500), '1.5K'); assert.equal(m.formatTokens(2_500_000), '2.50M'); assert.equal(m.formatTokens(3e9), '3.00B');
assert.equal(m.formatCost(null), '—'); assert.equal(m.formatCost(1.234), '$1.23'); assert.equal(m.formatCost(1384.5), '$1385');

const g = (key, total, cost) => ({ key, label: key, input: 0, output: 0, cache_read: 0, cache_write: 0, total, sessions: 1, est_cost: cost, unpriced_tokens: cost === null ? total : 0, last_used: '' });
const rows = [g('2026-12-02', 5, 1), g('2026-12-01', 3, null)];
assert.deepEqual(m.byDay(rows).map((r) => r.key), ['2026-12-01', '2026-12-02']);
assert.deepEqual(m.sum(rows), { total: 8, est_cost: 1, sessions: 2, unpriced: 3 });
assert.equal(m.sum([g('a', 1, null)]).est_cost, null);
assert.equal(m.top(rows, 1).length, 1);
console.log('analysis model checks passed');
