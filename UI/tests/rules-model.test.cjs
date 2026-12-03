const assert = require('node:assert/strict');
const load = require('./bundle.cjs');
const m = load('src/renderer/rules/model.ts');

const good = { id: 'docs-accurate', title: 'Docs match', severity: 'attention', applies_to: ['electron'],
  agents: [{ id: 'agent-1', role: 'Reader', goal: 'Understand the docs', backstory: '' }, { id: 'agent-2', role: 'Checker', goal: 'Find disagreements', backstory: 'Careful' }],
  tasks: [{ title: 'Read', description: 'Read the README', agent: 'agent-1' }, { title: 'Compare', description: 'Compare with the code', agent: 'agent-2' }] };
assert.equal(m.ruleProblem(good), '');
assert.equal(m.ruleProblem({ ...good, applies_to: [] }), '', 'empty applies_to means every repository');
assert.match(m.ruleProblem({ ...good, title: ' ' }), /title/);
assert.match(m.ruleProblem({ ...good, id: 'Bad Id' }), /id/);
assert.match(m.ruleProblem({ ...good, applies_to: ['Not OK!'] }), /Applies to/);
assert.match(m.ruleProblem({ ...good, applies_to: Array(13).fill('python') }), /Applies to/);
assert.equal(m.ruleProblem({ ...good, applies_to: ['c++', 'c#', 'gdscript'] }), '');
assert.match(m.ruleProblem({ ...good, agents: [] }), /1 to 6 agents/);
assert.match(m.ruleProblem({ ...good, agents: Array(7).fill(good.agents[0]) }), /1 to 6 agents/);
assert.match(m.ruleProblem({ ...good, agents: [{ ...good.agents[0], role: '' }, good.agents[1]] }), /Agent 1 needs a role/);
assert.match(m.ruleProblem({ ...good, agents: [good.agents[0], { ...good.agents[1], goal: ' ' }] }), /Agent 2 needs a goal/);
assert.match(m.ruleProblem({ ...good, tasks: [] }), /1 to 12 tasks/);
assert.match(m.ruleProblem({ ...good, tasks: Array(13).fill(good.tasks[0]) }), /1 to 12 tasks/);
assert.match(m.ruleProblem({ ...good, tasks: [{ ...good.tasks[0], title: '' }] }), /Task 1 needs a title/);
assert.match(m.ruleProblem({ ...good, tasks: [{ ...good.tasks[0], description: '' }] }), /Task 1 needs a description/);
assert.match(m.ruleProblem({ ...good, tasks: [{ ...good.tasks[0], agent: 'nobody' }] }), /Task 1 needs an agent/);
assert.equal(m.ruleProblem({ ...m.blankRule(), title: 'x', id: 'x' }).startsWith('Agent 1 needs a role'), true, 'a blank rule asks for the persona first');
assert.equal(m.roleOf(good, 'agent-2'), 'Checker');
const extra = m.blankAgent(good.agents);
assert.equal(extra.id, 'agent-3', 'a new persona never reuses an id');
assert.equal(m.blankAgent([{ id: 'agent-1' }, { id: 'agent-3' }]).id, 'agent-2');
assert.equal(m.slug('  Docs: match the CODE!  '), 'docs-match-the-code');
assert.equal(m.slug('x'.repeat(100)).length, 64);

assert.equal(m.agentLine('C:/x/vyasa.exe', 'abc', 'evaluate').includes('rule task abc'), true);
assert.match(m.agentLine('C:/Program Files/v.exe', 'abc', 'author'), /"C:\/Program Files\/v\.exe" rule submit abc/);

const rule = { ...good, status: 'approved' };
const res = (over) => ({ rule_id: 'docs-accurate', project_id: 'p1', verdict: 'fail', score: 10, findings: [{ severity: 'info', title: 'Stale README' }], source: 'agent', rule_hash: 'h', submitted_at: '2026-12-01T00:00:00Z', agent: 'claude', stale: false, outdated: false, ...over });
const [hr] = m.toHealthRules('C:/ws', [rule, { ...good, id: 'draft', status: 'draft' }], [res(), res({ project_id: 'pX' })]);
assert.equal(m.toHealthRules('C:/ws', [{ ...good, status: 'draft' }], []).length, 0, 'drafts are not rules in the dashboard');
const row = (over) => ({ project_id: 'p1', workspace: 'C:/ws', ...over });
assert.equal(hr.evaluate(row(), {}), 'fail');
assert.equal(hr.why(row(), {}, 'fail'), 'Stale README');
assert.equal(hr.evaluate(row({ workspace: 'D:/other' }), {}), 'na');
assert.equal(hr.evaluate(row({ project_id: 'p2' }), {}), 'na', 'no result row: the backend lists rows only where the rule applies, so not applicable');
assert.equal(hr.evaluate(row({ project_id: 'pX' }), {}), 'fail');
for (const over of [{ stale: true }, { outdated: true }]) {
  const [x] = m.toHealthRules('C:/ws', [rule], [res({ verdict: 'pass', ...over })]);
  assert.equal(x.evaluate(row(), {}), 'unknown', 'a stale or outdated pass is not a pass');
}
const [never] = m.toHealthRules('C:/ws', [rule], [res({ verdict: 'unknown', submitted_at: null })]);
assert.match(never.why(row(), {}, 'unknown'), /not evaluated/);
// skills: instructions plus attached files within the backend's limits
const skill = { id: 'design-system', title: 'Design system', description: 'Check tokens', instructions: 'Compare with tokens.json', resources: [{ name: 'tokens.json', content: '{}' }, { name: 'check.py', content: 'print(1)' }] };
assert.equal(m.skillProblem(skill), '');
assert.equal(m.skillProblem({ ...skill, resources: [] }), '', 'files are optional');
assert.match(m.skillProblem({ ...skill, title: ' ' }), /title/);
assert.match(m.skillProblem({ ...skill, id: 'Bad Id' }), /id/);
assert.match(m.skillProblem({ ...skill, instructions: ' ' }), /instructions/);
assert.match(m.skillProblem({ ...skill, instructions: 'x'.repeat(8001) }), /at most 8000/);
assert.match(m.skillProblem({ ...skill, resources: [{ name: 'a/b.json', content: '' }] }), /File 1/);
assert.match(m.skillProblem({ ...skill, resources: [{ name: '..', content: '' }] }), /File 1/);
assert.match(m.skillProblem({ ...skill, resources: [{ name: 'a.json', content: '' }, { name: 'a.json', content: '' }] }), /appears twice/);
assert.match(m.skillProblem({ ...skill, resources: Array.from({ length: 9 }, (_x, i) => ({ name: `f${i}.txt`, content: '' })) }), /at most 8 files/);
assert.match(m.skillProblem({ ...skill, resources: [{ name: 'big.txt', content: 'x'.repeat(16 * 1024 + 1) }] }), /16 KiB/);
assert.match(m.skillProblem({ ...skill, resources: Array.from({ length: 5 }, (_x, i) => ({ name: `p${i}.txt`, content: 'y'.repeat(15000) })) }), /in all/);
assert.equal(m.skillProblem({ ...skill, resources: [{ name: 'é.txt', content: '' }] }).startsWith('File 1'), true, 'file names are plain');
assert.equal(m.skillProblem({ ...skill, resources: [{ name: 'u.txt', content: 'é'.repeat(8193) }] }).includes('16 KiB'), true, 'size is counted in bytes, not characters');
// how far a rule is verified: stale, outdated and never-run results are not judged
const rr = (project, over) => ({ rule_id: 'r', project_id: project, verdict: 'pass', score: null, findings: [], source: 'agent', rule_hash: 'h', submitted_at: '2026-12-01T00:00:00Z', agent: 'claude', stale: false, outdated: false, ...over });
const cov = m.coverage('r', [rr('a'), rr('b'), rr('c', { verdict: 'fail' }), rr('d', { stale: true }), rr('e', { outdated: true }), rr('f', { submitted_at: null, verdict: 'unknown' }), rr('g', { verdict: 'unknown' }), rr('x', { rule_id: 'other' })]);
assert.deepEqual(cov, { repositories: 7, skipped: 0, judged: 4, pass: 2, fail: 1, unknown: 1, stale: 1, outdated: 1, notRun: 1, applied: 67 });
assert.equal(m.coverage('r', [rr('a', { verdict: 'unknown' })]).applied, null, 'nothing decided: no percentage');
assert.equal(m.coverage('none', []).repositories, 0);
// an agent's skip means the rule does not apply there: not judged, not counted, not a pass or unknown
const withSkip = m.coverage('r', [rr('a'), rr('b', { verdict: 'skipped' }), rr('c', { verdict: 'skipped', outdated: true })]);
assert.deepEqual([withSkip.repositories, withSkip.skipped, withSkip.judged, withSkip.pass], [2, 1, 1, 1], 'an outdated skip is asked again');
const [sk] = m.toHealthRules('C:/ws', [rule], [res({ verdict: 'skipped' })]);
assert.equal(sk.evaluate(row(), {}), 'na');
const [skOld] = m.toHealthRules('C:/ws', [rule], [res({ verdict: 'skipped', outdated: true })]);
assert.equal(skOld.evaluate(row(), {}), 'unknown');
// briefing an agent opened at the workspace: one line, with the context and the save command
const line = m.briefLine('C:/Program Files/v.exe', 'C:/ws', { focus: 'Internal\ntools', look_for: 'Docs,\nbecause they ship' });
assert.equal(line.includes('\n'), false, 'one line only: a newline would submit early');
assert.match(line, /Focus of this workspace: Internal tools\./); assert.match(line, /applies_to/); assert.match(line, /component by component/); assert.match(line, /What to look at, and why: Docs, because they ship\./);
assert.match(line, /"C:\/Program Files\/v\.exe" rule save --root "C:\/ws" --file -/); assert.match(line, /Never approve/);
assert.equal(m.briefLine('v', 'C:/ws', { focus: '', look_for: '' }).includes('Focus of this workspace'), false);
const ags = [{ id: 'claude', installed: false }, { id: 'codex', installed: true }, { id: 'opencode', installed: true }];
assert.equal(m.pickAgent(ags, ['claude', 'opencode']), 'opencode', 'the first preferred agent that is installed');
assert.equal(m.pickAgent(ags, ['claude']), 'codex', 'else the first installed');
assert.equal(m.pickAgent([{ id: 'claude', installed: false }], []), '');
// the dashboard rolls a workspace rule up like a built-in one, and an unrun repository is unknown, not a pass
const health = load('src/renderer/analysis/health.ts');
const base = { project_id: 'p1', display_name: 'one', state: 'active', activity: 'active', activity_mark: null, activity_source: 'evidence', activity_days: 14, last_change_at: null, identity_status: 'ok', has_open_candidates: false, workspace: 'C:/ws', provider: 'github', host: null, organization: 'o', repo_name: 'one', primary_language: 'Python', components: [], checkouts_active: 1,
  counts: { code: 10, documentation: 5, other: 1, status: 'complete' }, languages: [], technologies: [], markers: {}, last_commit_at: null, last_activity_at: null, git_status: 'observed', has_report: false, has_profile: false };
const rows = [base, { ...base, project_id: 'p2', display_name: 'two' }];
const ctx = health.makeContext(new Date('2026-12-10T00:00:00Z'), []);
const summary = health.summarize(rows, ctx, [hr]);
const mine = summary.perRule.find((s) => s.rule.id === hr.id);
assert.deepEqual([mine.fail, mine.pass, mine.unknown, mine.na], [1, 0, 0, 1]);
assert.deepEqual(mine.failIds, ['p1']);
assert.equal(summary.why('p1', hr.id), 'Stale README');
assert.equal(health.summarize(rows, ctx).perRule.length, health.RULES.length, 'no extra rules, no change');
console.log('rules model ok');
