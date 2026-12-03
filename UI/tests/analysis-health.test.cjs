const assert = require('node:assert/strict');
const load = require('./bundle.cjs');
const h = load('src/renderer/analysis/health.ts');

const NOW = new Date('2026-12-10T00:00:00Z');
const ctx = { now: NOW, ui: new Set(['electron', 'react']) };
const ago = (days) => new Date(NOW.getTime() - days * 86_400_000).toISOString();
const markers = (over = {}) => ({ readme: true, docs: true, agent_instructions: true, openspec_directory: true, openspec_config: true, openspec_specs: true, openspec_changes: true, tests: true, knowledge: true, e2e_tests: true, ui_mockups: true, ...over });
const row = (over = {}) => ({
  project_id: 'p', display_name: 'p', state: 'active', activity: 'active', activity_mark: null, activity_source: 'evidence', activity_days: 14, last_change_at: null, identity_status: 'ok', has_open_candidates: false, workspace: 'W', provider: 'github', host: 'github.com',
  organization: 'acme', repo_name: 'p', primary_language: 'Python', components: [], checkouts_active: 1, counts: { code: 10, documentation: 5, other: 1, status: 'complete' }, languages: ['Python'], technologies: ['django'],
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
// idle and recent compare the owner's mark with the evidence, using the window of the repository's workspace
const marked = (mark, over = {}) => ({ activity: mark, activity_mark: mark, activity_source: 'mark', ...over });
assert.equal(verdict('active-idle', marked('active', { last_commit_at: ago(14), last_change_at: null })), 'pass'); assert.equal(verdict('active-idle', marked('active', { last_commit_at: ago(15) })), 'fail');
assert.equal(verdict('active-idle', marked('active', { last_commit_at: ago(40), last_change_at: ago(2) })), 'pass');          // a recent file change counts as activity
assert.equal(verdict('active-idle', marked('active', { last_commit_at: null, last_activity_at: ago(120) })), 'fail');          // the reflog is the last resort
assert.equal(verdict('active-idle', marked('active', { last_commit_at: null, last_change_at: null, last_activity_at: null })), 'unknown');
assert.equal(verdict('active-idle', marked('active', { last_commit_at: ago(40), activity_days: 60 })), 'pass');                // a longer window
assert.equal(verdict('active-idle', marked('active', { last_commit_at: ago(20), activity_days: 7 })), 'fail');                 // a shorter one
assert.equal(verdict('active-idle', { activity_mark: null, activity: 'inactive', last_commit_at: ago(90) }), 'na');             // not marked: nothing to compare
assert.equal(verdict('active-idle', marked('inactive')), 'na');
assert.equal(verdict('inactive-recent', marked('inactive', { last_commit_at: ago(14) })), 'fail'); assert.equal(verdict('inactive-recent', marked('inactive', { last_commit_at: ago(15) })), 'pass');
assert.equal(verdict('inactive-recent', marked('inactive', { last_commit_at: null, last_change_at: ago(3) })), 'fail');
assert.equal(verdict('inactive-recent', marked('inactive', { last_commit_at: null, last_change_at: null, last_activity_at: null })), 'unknown');
assert.equal(verdict('inactive-recent', marked('active')), 'na');
// an older backend: `activity` is the mark and there is no window or change time
const legacy = row({ activity: 'active', last_commit_at: ago(40) }); delete legacy.activity_mark; delete legacy.activity_days; delete legacy.last_change_at;
assert.equal(h.evaluate(legacy, ctx)['active-idle'], 'fail'); assert.equal(h.markOf(legacy), 'active'); assert.equal(h.windowOf(legacy), 14);
const legacyUnmarked = row({ activity: 'unknown' }); delete legacyUnmarked.activity_mark; assert.equal(h.markOf(legacyUnmarked), null);

// documentation only
assert.equal(verdict('docs-only', { counts: { code: 0, documentation: 4, other: 0, status: 'complete' } }), 'fail');
assert.equal(verdict('docs-only', { counts: { code: 0, documentation: 4, other: 0, status: 'partial' } }), 'unknown');

// score: 8 known applicable action and attention rules, 6 passed -> 75; info rules and unknown do not count
const results = Object.fromEntries(h.RULES.map((r) => [r.id, 'na']));
for (const [id, v] of Object.entries({ 'empty-repo': 'pass', 'checkout-unavailable': 'pass', 'identity-review': 'pass', 'scan-incomplete': 'pass', 'no-readme': 'pass', 'local-only': 'pass', 'code-no-tests': 'fail', 'active-idle': 'fail', 'no-openspec': 'fail', 'code-no-docs': 'unknown' })) results[id] = v;
const s = h.score(results);
assert.deepEqual([s.percent, s.passed, s.failed, s.failing], [75, 6, 2, ['code-no-tests', 'active-idle']]);
assert.equal(h.score(Object.fromEntries(h.RULES.map((r) => [r.id, 'unknown']))).percent, null);

// summarize: counts per rule, needs-action list, average health
const rows = [row({ project_id: 'a' }), row({ project_id: 'b', counts: { code: 0, documentation: 0, other: 0, status: 'complete' } }), row({ project_id: 'c', provider: 'none', activity: 'unknown' })];
const sum = h.summarize(rows, ctx);
const rule = (id) => sum.perRule.find((x) => x.rule.id === id);
assert.deepEqual(rule('empty-repo').failIds, ['b']); assert.equal(rule('empty-repo').pass, 2);
assert.deepEqual(rule('local-only').failIds, ['c']); assert.deepEqual(sum.needsAction, ['b']);
assert.equal(sum.scores.get('a'), 100); assert.ok(sum.averageHealth < 100 && sum.averageHealth > 0);
assert.equal(h.summarize([], ctx).averageHealth, null);

// the new rules: end-to-end tests and UI mockups
assert.equal(verdict('no-e2e', { markers: markers({ e2e_tests: false }) }), 'fail'); assert.equal(verdict('no-e2e', { markers: markers({ e2e_tests: null }) }), 'unknown');
assert.equal(verdict('no-e2e', { markers: markers({ e2e_tests: false }), counts: { code: 0, documentation: 2, other: 0, status: 'complete' } }), 'na');
assert.equal(verdict('ui-no-mockups', { technologies: ['react'], markers: markers({ ui_mockups: false }) }), 'fail');
assert.equal(verdict('ui-no-mockups', { technologies: ['electron'], markers: markers({ ui_mockups: null }) }), 'unknown');
assert.equal(verdict('ui-no-mockups', { technologies: ['react'] }), 'pass');
assert.equal(verdict('ui-no-mockups', { technologies: ['fastapi'], markers: markers({ ui_mockups: false }) }), 'na');          // not a UI repository
assert.equal(verdict('ui-no-mockups', { technologies: [], markers: markers({ ui_mockups: false }) }), 'na');
// facts from an older backend lack the new markers: unknown, never absent
const old = row({ technologies: ['react'] }); delete old.markers.e2e_tests; delete old.markers.ui_mockups;
assert.equal(h.evaluate(old, ctx)['no-e2e'], 'unknown'); assert.equal(h.evaluate(old, ctx)['ui-no-mockups'], 'unknown');
// activity is decided by evidence now: there is no rule about it being undecided, and an unknown activity never lowers health
assert.equal(h.RULES.find((r) => r.id === 'unmarked'), undefined);
assert.equal(h.score(h.evaluate(row({ activity: 'unknown', last_commit_at: null, last_change_at: null, last_activity_at: null }), ctx)).percent, 100);
assert.equal(h.makeContext(NOW, [{ key: 'electron', category: 'desktop-framework' }, { key: 'react', category: 'ui-framework' }, { key: 'expo', category: 'mobile-framework' }, { key: 'fastapi', category: 'web-framework' }, { key: 'x' }]).ui.size, 3);

// why: a sentence for failures and unknowns, nothing otherwise
const why = (id, over, v) => h.RULES.find((r) => r.id === id).why(row(over), ctx, v);
assert.equal(why('active-idle', marked('active', { last_commit_at: ago(214) }), 'fail'), 'no commit or file change for 214 days (window 14)');
assert.equal(why('active-idle', marked('active', { last_commit_at: ago(214), activity_days: 30 }), 'fail'), 'no commit or file change for 214 days (window 30)');
assert.match(why('active-idle', marked('active', { last_commit_at: null, last_change_at: null, last_activity_at: null }), 'unknown'), /scan to read it/);
assert.equal(why('inactive-recent', marked('inactive', { last_commit_at: ago(3) }), 'fail'), 'last commit 3 days ago (window 14)');
assert.equal(why('inactive-recent', marked('inactive', { last_commit_at: ago(40), last_change_at: ago(2) }), 'fail'), 'last file change 2 days ago (window 14)');
assert.equal(why('empty-repo', {}, 'fail'), 'no code and no documentation files');
assert.equal(why('code-no-docs', { counts: { code: 7, documentation: 0, other: 0, status: 'complete' } }, 'fail'), '7 code files and no documentation files');
assert.equal(why('code-no-tests', {}, 'fail'), 'no tests folder or test files found');
assert.match(why('no-readme', {}, 'unknown'), /not read yet/);
assert.equal(why('checkout-unavailable', { state: 'missing' }, 'fail'), 'the checkout is missing');
assert.equal(why('local-only', {}, 'fail'), 'no git remote is configured');
const sum2 = h.summarize([row({ project_id: 'x', ...marked('active'), last_commit_at: ago(214) }), row({ project_id: 'y' })], ctx);
assert.equal(sum2.why('x', 'active-idle'), 'no commit or file change for 214 days (window 14)'); assert.equal(sum2.why('y', 'active-idle'), ''); assert.equal(sum2.why('nobody', 'active-idle'), '');

// evidence: the newest of commit and file change, the reflog last, nothing otherwise
const ev = (over) => h.evidenceOf(row(over));
assert.equal(ev({ last_commit_at: ago(10), last_change_at: ago(2) }).kind, 'file change'); assert.equal(ev({ last_commit_at: ago(2), last_change_at: ago(10) }).kind, 'commit');
assert.equal(ev({ last_commit_at: null, last_change_at: ago(5) }).kind, 'file change'); assert.equal(ev({ last_commit_at: ago(5), last_change_at: null }).kind, 'commit');
assert.equal(ev({ last_commit_at: null, last_change_at: null, last_activity_at: ago(5) }).kind, 'git activity');
assert.equal(ev({ last_commit_at: null, last_change_at: null, last_activity_at: null }), null);
assert.equal(h.ageDays(row({ last_commit_at: ago(3) }), ctx), 3); assert.equal(h.ageDays(row({ last_commit_at: null, last_change_at: null, last_activity_at: null }), ctx), null);
assert.equal(h.activityText(row({ last_commit_at: ago(3) }), ctx), 'active: last commit 3 days ago (window 14)');
assert.equal(h.activityText(row({ ...marked('inactive'), last_commit_at: ago(3) }), ctx), 'inactive (your mark); last commit 3 days ago');
assert.equal(h.activityText(row({ activity: 'unknown', last_commit_at: null, last_change_at: null, last_activity_at: null }), ctx), 'unknown: no commit or file change recorded');
console.log('analysis health checks passed');
