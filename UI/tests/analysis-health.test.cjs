const assert = require('node:assert/strict');
const load = require('./bundle.cjs');
const h = load('src/renderer/analysis/health.ts');

const NOW = new Date('2026-12-10T00:00:00Z');
const ctx = { now: NOW, ...h.DEFAULTS };
const ago = (days) => new Date(NOW.getTime() - days * 86_400_000).toISOString();
const markers = (over = {}) => ({ readme: true, docs: true, agent_instructions: true, openspec_directory: true, openspec_config: true, openspec_specs: true, openspec_changes: true, tests: true, knowledge: true, ...over });
const row = (over = {}) => ({
  project_id: 'p', display_name: 'p', state: 'active', activity: 'active', identity_status: 'ok', has_open_candidates: false, workspace: 'W', provider: 'github', host: 'github.com',
  organization: 'acme', repo_name: 'p', checkouts_active: 1, counts: { code: 10, documentation: 5, other: 1, status: 'complete' }, languages: ['Python'], technologies: ['django'],
  markers: markers(), last_commit_at: ago(2), last_activity_at: ago(1), git_status: 'observed', has_report: false, has_profile: false, ...over,
});
const verdict = (id, over) => h.evaluate(row(over), ctx)[id];

// a healthy repository passes everything
assert.deepEqual(Object.values(h.evaluate(row(), ctx)).filter((v) => v !== 'pass' && v !== 'na'), ['pass'].slice(1));
assert.equal(h.score(h.evaluate(row(), ctx)).percent, 100);

// empty repository
assert.equal(verdict('empty-repo', { counts: { code: 0, documentation: 0, other: 0, status: 'complete' } }), 'fail');
assert.equal(verdict('empty-repo', { counts: { code: 0, documentation: 0, other: 0, status: 'partial' } }), 'unknown');
assert.equal(verdict('empty-repo', { counts: { code: null, documentation: null, other: null, status: 'unknown' } }), 'unknown');
assert.equal(verdict('empty-repo', { checkouts_active: 0 }), 'na');
// unavailable checkout, identity, scan
assert.equal(verdict('checkout-unavailable', { state: 'missing' }), 'fail'); assert.equal(verdict('checkout-unavailable', { state: 'inaccessible' }), 'fail'); assert.equal(verdict('checkout-unavailable', {}), 'pass');
assert.equal(verdict('identity-review', { has_open_candidates: true }), 'fail');
assert.equal(verdict('scan-incomplete', { counts: { code: 1, documentation: 0, other: 0, status: 'partial' } }), 'fail');
assert.equal(verdict('scan-incomplete', { counts: { code: null, documentation: null, other: null, status: 'failed' } }), 'fail');
assert.equal(verdict('scan-incomplete', { counts: { code: null, documentation: null, other: null, status: 'unknown' } }), 'unknown');
// code without documentation / tests: not applicable without code, unknown when the count is unknown or partial
assert.equal(verdict('code-no-docs', { counts: { code: 5, documentation: 0, other: 0, status: 'complete' } }), 'fail');
assert.equal(verdict('code-no-docs', { counts: { code: 0, documentation: 0, other: 0, status: 'complete' } }), 'na');
assert.equal(verdict('code-no-docs', { counts: { code: 5, documentation: 0, other: 0, status: 'partial' } }), 'unknown');
assert.equal(verdict('code-no-docs', { counts: { code: null, documentation: null, other: null, status: 'unknown' } }), 'unknown');
assert.equal(verdict('code-no-tests', { markers: markers({ tests: false }) }), 'fail');
assert.equal(verdict('code-no-tests', { markers: markers({ tests: null }) }), 'unknown');
assert.equal(verdict('code-no-tests', { markers: markers({ tests: false }), counts: { code: 0, documentation: 3, other: 0, status: 'complete' } }), 'na');
assert.equal(verdict('code-no-tests', { markers: markers({ tests: true }), counts: { code: 5, documentation: 0, other: 0, status: 'partial' } }), 'pass');
// practices
for (const [id, marker] of [['no-readme', 'readme'], ['no-agent-instructions', 'agent_instructions'], ['no-openspec', 'openspec_directory'], ['no-knowledge', 'knowledge']]) {
  assert.equal(verdict(id, { markers: markers({ [marker]: false }) }), 'fail'); assert.equal(verdict(id, { markers: markers({ [marker]: null }) }), 'unknown'); assert.equal(verdict(id, { checkouts_active: 0 }), 'na');
}
// origin, mark
assert.equal(verdict('local-only', { provider: 'none' }), 'fail'); assert.equal(verdict('local-only', { checkouts_active: 0, provider: null }), 'na');
assert.equal(verdict('unmarked', { activity: 'unknown' }), 'fail'); assert.equal(verdict('unmarked', {}), 'pass');
// idle and recent, at their boundaries
assert.equal(verdict('active-idle', { last_commit_at: ago(90) }), 'pass'); assert.equal(verdict('active-idle', { last_commit_at: ago(91) }), 'fail');
assert.equal(verdict('active-idle', { last_commit_at: null, last_activity_at: ago(120) }), 'fail');   // falls back to activity
assert.equal(verdict('active-idle', { git_status: 'unknown', last_commit_at: null, last_activity_at: null }), 'unknown');
assert.equal(verdict('active-idle', { git_status: 'none', last_commit_at: null, last_activity_at: null }), 'unknown');
assert.equal(verdict('active-idle', { activity: 'inactive' }), 'na');
assert.equal(verdict('inactive-recent', { activity: 'inactive', last_commit_at: ago(30) }), 'fail'); assert.equal(verdict('inactive-recent', { activity: 'inactive', last_commit_at: ago(31) }), 'pass');
assert.equal(verdict('inactive-recent', { activity: 'inactive', git_status: 'unknown', last_commit_at: null, last_activity_at: null }), 'unknown');
assert.equal(verdict('inactive-recent', { activity: 'active' }), 'na');
// documentation only
assert.equal(verdict('docs-only', { counts: { code: 0, documentation: 4, other: 0, status: 'complete' } }), 'fail');
assert.equal(verdict('docs-only', { counts: { code: 0, documentation: 4, other: 0, status: 'partial' } }), 'unknown');

// score: 8 known applicable action and attention rules, 6 passed -> 75; info rules and unknown do not count
const results = Object.fromEntries(h.RULES.map((r) => [r.id, 'na']));
for (const [id, v] of Object.entries({ 'empty-repo': 'pass', 'checkout-unavailable': 'pass', 'identity-review': 'pass', 'scan-incomplete': 'pass', 'no-readme': 'pass', 'local-only': 'pass', 'code-no-tests': 'fail', unmarked: 'fail', 'no-openspec': 'fail', 'code-no-docs': 'unknown' })) results[id] = v;
const s = h.score(results);
assert.deepEqual([s.percent, s.passed, s.failed, s.failing], [75, 6, 2, ['code-no-tests', 'unmarked']]);
assert.equal(h.score(Object.fromEntries(h.RULES.map((r) => [r.id, 'unknown']))).percent, null);

// summarize: counts per rule, needs-action list, average health
const rows = [row({ project_id: 'a' }), row({ project_id: 'b', counts: { code: 0, documentation: 0, other: 0, status: 'complete' } }), row({ project_id: 'c', provider: 'none', activity: 'unknown' })];
const sum = h.summarize(rows, ctx);
const rule = (id) => sum.perRule.find((x) => x.rule.id === id);
assert.deepEqual(rule('empty-repo').failIds, ['b']); assert.equal(rule('empty-repo').pass, 2);
assert.deepEqual(rule('local-only').failIds, ['c']); assert.deepEqual(sum.needsAction, ['b']);
assert.equal(sum.scores.get('a'), 100); assert.ok(sum.averageHealth < 100 && sum.averageHealth > 0);
assert.equal(h.summarize([], ctx).averageHealth, null);
console.log('analysis health checks passed');
