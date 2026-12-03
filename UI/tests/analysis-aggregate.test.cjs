const assert = require('node:assert/strict');
const load = require('./bundle.cjs');
const a = load('src/renderer/analysis/aggregate.ts');
const r = load('src/renderer/analysis/rows.ts');

const NOW = new Date('2026-12-10T00:00:00Z');
const ago = (d) => new Date(NOW.getTime() - d * 86_400_000).toISOString();
const m = (o = {}) => ({ readme: true, docs: false, agent_instructions: null, openspec_directory: false, openspec_config: false, openspec_specs: false, openspec_changes: false, tests: true, knowledge: null, e2e_tests: false, ui_mockups: null, ...o });
const row = (id, o = {}) => ({ project_id: id, display_name: id, state: 'active', activity: 'active', identity_status: 'ok', has_open_candidates: false, workspace: 'W1', provider: 'github', host: 'github.com',
  organization: 'acme', repo_name: id, primary_language: 'Python', components: [], activity_mark: null, activity_source: 'evidence', activity_days: 14, last_change_at: null, checkouts_active: 1, counts: { code: 10, documentation: 1, other: 0, status: 'complete' }, languages: ['Python'], technologies: ['django', 'react'], markers: m(),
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

// activity buckets by the newest evidence (commit or file change)
const at = (days, o = {}) => row('x', { last_commit_at: ago(days), last_activity_at: ago(days), last_change_at: null, ...o });
assert.equal(a.bucketOf(at(6), NOW), '< 1 week'); assert.equal(a.bucketOf(at(7), NOW), '1-4 weeks'); assert.equal(a.bucketOf(at(27), NOW), '1-4 weeks');
assert.equal(a.bucketOf(at(28), NOW), '1-3 months'); assert.equal(a.bucketOf(at(90), NOW), '1-3 months'); assert.equal(a.bucketOf(at(91), NOW), '3-6 months');
assert.equal(a.bucketOf(at(181), NOW), '3-6 months'); assert.equal(a.bucketOf(at(182), NOW), '> 6 months');
assert.equal(a.bucketOf(at(200, { last_change_at: ago(2) }), NOW), '< 1 week');                                            // a recent file change wins over an old commit
assert.equal(a.bucketOf(at(0, { last_commit_at: null, last_activity_at: null, last_change_at: ago(40) }), NOW), '1-3 months');   // no git at all: file changes carry it
assert.equal(a.bucketOf(row('x', { git_status: 'none', last_commit_at: null, last_activity_at: null, last_change_at: null }), NOW), 'no evidence');
assert.equal(a.bucketOf(row('x', { git_status: 'unknown', last_commit_at: null, last_activity_at: null, last_change_at: null }), NOW), 'no evidence');
assert.equal(a.bucketOf(row('x', { last_commit_at: null, last_change_at: null, last_activity_at: ago(40) }), NOW), '1-3 months');  // a clone: the reflog is the last resort
const matrix = a.activityMatrix([at(2, { project_id: 'p1' }), at(200, { project_id: 'p2', activity: 'inactive' }), row('p3', { activity: 'unknown', last_commit_at: null, last_activity_at: null, last_change_at: null })], NOW);
assert.equal(matrix.active['< 1 week'].length, 1); assert.equal(matrix.inactive['> 6 months'].length, 1); assert.equal(matrix.unknown['no evidence'].length, 1);

// practices now include e2e tests and UI mockups; mockups are not applicable to a repository without a UI
assert.deepEqual(a.PRACTICES, ['readme', 'docs', 'tests', 'e2e_tests', 'agent_instructions', 'openspec_directory', 'knowledge', 'ui_mockups']);
const uiRows = [row('u', { technologies: ['react'], markers: m({ ui_mockups: true }) }), row('v', { technologies: ['react'], markers: m({ ui_mockups: false }) }), row('w', { technologies: ['fastapi'], markers: m({ ui_mockups: false }) }), row('x', { technologies: ['react'], markers: m({ ui_mockups: null }) })];
const isUi = (r) => r.technologies.includes('react');
const mock = a.practices(uiRows, isUi).find((x) => x.marker === 'ui_mockups');
assert.deepEqual([mock.present, mock.absent, mock.unknown, mock.na], [['u'], ['v'], ['x'], ['w']]); assert.equal(a.adoption(mock), 50);
const e2e = a.practices(uiRows).find((x) => x.marker === 'e2e_tests'); assert.deepEqual([e2e.present.length, e2e.absent.length, e2e.na.length], [0, 4, 0]);
const legacy = row('l'); delete legacy.markers.e2e_tests; assert.equal(a.practices([legacy]).find((x) => x.marker === 'e2e_tests').unknown.length, 1);   // an older backend: unknown, never absent

// stack: frameworks and engines first, else the main language, else nothing; libraries and tools apart
const meta = new Map([['react', { key: 'react', name: 'React', category: 'ui-framework', stack: true }], ['electron', { key: 'electron', name: 'Electron', category: 'desktop-framework', stack: true }], ['godot', { key: 'godot', name: 'Godot', category: 'game-engine', stack: true }],
  ['vite', { key: 'vite', name: 'Vite', category: 'build-tool', stack: false }], ['pydantic', { key: 'pydantic', name: 'Pydantic', category: 'data-validation', stack: false }]]);
const stackRows = [row('a', { technologies: ['react', 'vite', 'electron'] }), row('b', { technologies: ['pydantic'], primary_language: 'Python' }), row('c', { technologies: ['godot'] }), row('d', { technologies: [], primary_language: null, languages: [] })];
const sv = a.stackView(meta);
const stack = a.groupBy(stackRows, sv.keys, health);
assert.deepEqual(stack.map((g) => [g.key, g.ids]), [['Electron', ['a']], ['Godot', ['c']], ['none detected', ['d']], ['Python', ['b']], ['React', ['a']]]);
assert.deepEqual([sv.kinds.get('React'), sv.kinds.get('Electron'), sv.kinds.get('Godot'), sv.kinds.get('Python'), sv.kinds.get('none detected')], ['framework', 'framework', 'engine', 'language', 'none']);
const lv = a.libraryView(meta); const libs = a.groupBy(stackRows, lv.keys, health);
assert.deepEqual(libs.map((g) => [g.key, g.ids]), [['none detected', ['c', 'd']], ['Pydantic', ['b']], ['Vite', ['a']]]); assert.equal(lv.kinds.get('Vite'), 'library');
const gv = a.languageView(); assert.deepEqual(a.groupBy(stackRows, gv.keys, health).map((g) => g.key), ['Python', 'none detected']); assert.equal(gv.kinds.get('Python'), 'language');
assert.equal(a.stackKnown(meta), true); assert.equal(a.stackKnown(new Map([['react', { key: 'react', name: 'React' }]])), false);
const legacyStack = a.stackView(new Map([['react', { key: 'react', name: 'React' }]]));   // an older backend: no stack flags, so the language is the stack
assert.deepEqual(a.groupBy([row('z', { technologies: ['react'], primary_language: 'TypeScript' })], legacyStack.keys, health).map((g) => g.key), ['TypeScript']);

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
