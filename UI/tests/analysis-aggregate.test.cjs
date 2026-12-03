const assert = require('node:assert/strict');
const load = require('./bundle.cjs');
const a = load('src/renderer/analysis/aggregate.ts');
const r = load('src/renderer/analysis/rows.ts');

const NOW = new Date('2026-12-10T00:00:00Z');
const ago = (d) => new Date(NOW.getTime() - d * 86_400_000).toISOString();
const m = (o = {}) => ({ readme: true, docs: false, agent_instructions: null, openspec_directory: false, openspec_config: false, openspec_specs: false, openspec_changes: false, tests: true, knowledge: null, ...o });
const row = (id, o = {}) => ({ project_id: id, display_name: id, state: 'active', activity: 'active', identity_status: 'ok', has_open_candidates: false, workspace: 'W1', provider: 'github', host: 'github.com',
  organization: 'acme', repo_name: id, checkouts_active: 1, counts: { code: 10, documentation: 1, other: 0, status: 'complete' }, languages: ['Python'], technologies: ['django', 'react'], markers: m(),
  last_commit_at: ago(5), last_activity_at: ago(5), git_status: 'observed', has_report: false, has_profile: false, ...o });
const health = new Map([['a', 100], ['b', 50], ['c', null]]);

// groups: a row is in every group of its technologies; none detected; ordering; averages skip unknown
const rows = [row('a'), row('b', { technologies: ['react'], activity: 'inactive', counts: { code: 4, documentation: 0, other: 0, status: 'complete' } }), row('c', { technologies: [], languages: [], provider: 'none', host: null, organization: null, workspace: null, checkouts_active: 0, counts: { code: null, documentation: null, other: null, status: 'unknown' } })];
const tech = a.groupBy(rows, a.byTechnology, health);
assert.deepEqual(tech.map((g) => [g.key, g.ids]), [['react', ['a', 'b']], ['django', ['a']], ['none detected', ['c']]]);
assert.deepEqual([tech[0].active, tech[0].code, tech[0].health, tech[2].health], [1, 14, 75, null]);
assert.deepEqual(a.groupBy(rows, a.byLanguage, health).map((g) => g.key), ['Python', 'none detected']);
assert.deepEqual(a.groupBy(rows, a.byProvider, health).map((g) => g.key), ['github', 'none']);
assert.deepEqual(a.groupBy(rows, a.byHost, health).map((g) => g.key), ['github.com', 'no remote']);
assert.deepEqual(a.groupBy(rows, a.byOrganization, health).map((g) => g.key), ['acme', 'no organization']);
assert.deepEqual(a.groupBy(rows, a.byWorkspace, health).map((g) => g.key), ['W1', 'no checkout']);
assert.deepEqual(a.groupBy(rows, () => ['x', 'x'], health)[0].ids, ['a', 'b', 'c']);   // a repeated key counts a row once
assert.deepEqual(a.groupBy([], a.byTechnology, health), []);

// practices: unknown is not absent; a repository with no active checkout is unknown
const p = Object.fromEntries(a.practices(rows).map((x) => [x.marker, x]));
assert.deepEqual([p.readme.present, p.readme.absent, p.readme.unknown], [['a', 'b'], [], ['c']]);
assert.deepEqual([p.knowledge.present.length, p.knowledge.absent.length, p.knowledge.unknown.length], [0, 0, 3]);
assert.equal(a.adoption(p.readme), 100); assert.equal(a.adoption(p.knowledge), null); assert.equal(a.adoption(p.docs), 0);

// activity buckets and edges
const at = (days, o = {}) => row('x', { last_commit_at: ago(days), last_activity_at: ago(days), ...o });
assert.equal(a.bucketOf(at(29), NOW), '< 30 days'); assert.equal(a.bucketOf(at(30), NOW), '30-90 days'); assert.equal(a.bucketOf(at(89), NOW), '30-90 days');
assert.equal(a.bucketOf(at(90), NOW), '90-180 days'); assert.equal(a.bucketOf(at(180), NOW), '> 180 days');
assert.equal(a.bucketOf(row('x', { git_status: 'none', last_commit_at: null, last_activity_at: null }), NOW), 'no git history');
assert.equal(a.bucketOf(row('x', { git_status: 'unknown', last_commit_at: null, last_activity_at: null }), NOW), 'unknown');
assert.equal(a.bucketOf(row('x', { git_status: 'unavailable', last_commit_at: null, last_activity_at: null }), NOW), 'unknown');
assert.equal(a.bucketOf(row('x', { last_commit_at: null, last_activity_at: ago(40) }), NOW), '30-90 days');   // a clone: activity only
const matrix = a.activityMatrix([at(5, { project_id: 'p1' }), at(200, { project_id: 'p2', activity: 'inactive' }), row('p3', { activity: 'unknown', git_status: 'unknown', last_commit_at: null, last_activity_at: null })], NOW);
assert.deepEqual(matrix.active['< 30 days'], ['x'].length ? [matrix.active['< 30 days'][0]] : []);
assert.equal(matrix.inactive['> 180 days'].length, 1); assert.equal(matrix.unknown.unknown.length, 1);

// rescan hint counts only repositories with an active checkout
const hint = a.needsRescan([row('a', { git_status: 'unknown', markers: m({ knowledge: true }) }), row('b'), row('c', { checkouts_active: 0, git_status: 'unknown' }), row('d', { git_status: 'observed', markers: m({ knowledge: false }) })]);
assert.deepEqual(hint, { git: 1, knowledge: 1, any: 2 });

// loader: pages, cap, error keeps rows read so far
(async () => {
  const pages = [[{ project_id: '1' }, { project_id: '2' }], [{ project_id: '3' }]];
  let calls = []; const invoke = async (_c, payload) => { calls.push(payload); const i = calls.length - 1; return { isSuccess: true, data: { data: { repos: pages[i], page: { next_cursor: i < pages.length - 1 ? 'c' + i : null } } } }; };
  const ok = await r.loadRows(invoke, { technology: 't' });
  assert.deepEqual([ok.rows.length, ok.truncated, ok.error], [3, false, '']); assert.deepEqual(calls, [{ technology: 't' }, { technology: 't', cursor: 'c0' }]);
  const endless = async () => ({ isSuccess: true, data: { data: { repos: [{ project_id: 'x' }], page: { next_cursor: 'more' } } } });
  const capped = await r.loadRows(endless, {}, 3); assert.deepEqual([capped.rows.length, capped.truncated], [3, true]);
  let n = 0; const failing = async () => (++n === 1 ? { isSuccess: true, data: { data: { repos: [{ project_id: 'a' }], page: { next_cursor: 'c' } } } } : { isSuccess: false, statusMessage: 'boom' });
  const partial = await r.loadRows(failing, {}); assert.deepEqual([partial.rows.length, partial.error], [1, 'boom']);
  console.log('analysis aggregate checks passed');
})().catch((e) => { console.error(e); process.exit(1); });
