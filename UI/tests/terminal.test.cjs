const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const load = require('./bundle.cjs');
const { TerminalService, AGENTS, cleanEnv } = load('src/main/terminal/pty.ts');

const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'vyasa-term-'));
const calls = [];
const events = [];
const fake = () => {
  let data, exit;
  return { pid: 0, onData: (cb) => { data = cb; }, onExit: (cb) => { exit = cb; }, write: (d) => calls.push(['write', d]), resize: (c, r) => calls.push(['resize', c, r]), kill: () => calls.push(['kill']), emit: (d) => data(d), end: (code) => exit({ exitCode: code }) };
};
let last;
const make = (over = {}) => new TerminalService({
  spawn: (file, args, opts) => { calls.push(['spawn', file, args, opts.cwd]); last = fake(); return last; },
  folder: async (id) => { if (id === 'none') throw new Error('no checkout'); return id === 'gone' ? path.join(folder, 'missing') : folder; },
  emit: (channel, payload) => events.push([channel, payload]),
  env: () => ({ PATH: folder, PATHEXT: '.EXE', VYASA_CLI: 'x', KEEP: '1', ComSpec: 'cmd.exe' }),
  platform: 'linux',
  find: (p) => (p === 'claude' || p === 'codex' ? `/bin/${p}` : undefined),
  ...over
});
(async () => {
  const t = make();
  assert.deepEqual(t.agents().map((a) => [a.id, a.installed]), [['claude', true], ['codex', true], ['opencode', false], ['agy', false]]);
  await assert.rejects(t.start('rm', 'p', undefined), /not in the list/);
  await assert.rejects(t.start('opencode', 'p', undefined), /not found on PATH/);
  await assert.rejects(t.start('claude', 'gone', undefined), /no folder/);
  await assert.rejects(t.start('claude', 'none', undefined), /no checkout/);
  assert.equal(calls.length, 0, 'nothing spawned on any failure');
  const a = await t.start('claude', 'p', undefined, 120, 40);
  assert.deepEqual(calls[0], ['spawn', '/bin/claude', [], folder], 'bare: no arguments, in the checkout folder');
  const b = await t.start('claude', 'p', undefined);
  assert.notEqual(a.id, b.id, 'a second start is a second tab');
  last.emit('hi'); assert.deepEqual(events.at(-1), ['terminal:data', { id: b.id, data: 'hi' }]);
  t.input(a.id, 'ls\r'); assert.deepEqual(calls.at(-1), ['write', 'ls\r']);
  assert.throws(() => t.input(a.id, 'x'.repeat(70000)), /Invalid input/);
  assert.throws(() => t.resize(a.id, 5, 5), /Invalid size/);
  last.end(3); assert.deepEqual(events.at(-1), ['terminal:exit', { id: b.id, code: 3 }]);
  assert.equal(t.active, 1);
  t.close(a.id); assert.equal(t.active, 0);
  assert.throws(() => t.close('t99'), /No such terminal/);
  // an agent at a workspace folder: same list, same checks, the folder given by the caller
  calls.length = 0;
  assert.throws(() => t.startIn('rm', folder, 'w'), /not in the list/);
  assert.throws(() => t.startIn('opencode', folder, 'w'), /not found on PATH/);
  assert.throws(() => t.startIn('claude', path.join(folder, 'missing'), 'w'), /no folder/);
  assert.equal(calls.length, 0, 'nothing spawned on any failure');
  const w = t.startIn('claude', folder, 'Tools');
  assert.deepEqual(calls[0], ['spawn', '/bin/claude', [], folder], 'bare, in the workspace folder');
  assert.deepEqual(events.at(-1), ['terminal:opened', { id: w.id, title: 'Tools', subtitle: 'Claude Code', kind: 'agent' }]);
  t.close(w.id);
  const viaCmd = make({ platform: 'win32', find: () => 'C:\\x\\claude.cmd' });
  await viaCmd.start('claude', 'p', undefined);
  assert.deepEqual(calls.at(-1).slice(1, 3), ['cmd.exe', '/d /s /c ""C:\\x\\claude.cmd""'], 'a .cmd goes through cmd as one raw, doubly-quoted line');
  const { cmdLine } = load('src/main/terminal/pty.ts');
  assert.equal(cmdLine('C:\\My App\\run.cmd', ['--port', '8188', 'a b', 'x&y']), '/d /s /c ""C:\\My App\\run.cmd" --port 8188 "a b" "x&y""');
  assert.deepEqual(Object.keys(cleanEnv({ VYASA_CLI: '1', KEEP: '2', ELECTRON_RUN_AS_NODE: '1' })), ['KEEP']);
  assert.deepEqual(Object.keys(AGENTS), ['claude', 'codex', 'opencode', 'agy']);
  console.log('terminal ok');
})().catch((e) => { console.error(e); process.exit(1); });
const { pickFolder } = load('src/main/terminal/folder.ts');
const co = (...c) => ({ data: { checkouts: c.map(([checkout_id, state, p]) => ({ checkout_id, state, path: p })) } });
assert.equal(pickFolder(co([1, 'active', 'A'])), 'A');
assert.equal(pickFolder(co([1, 'missing', 'A'], [2, 'active', 'B'])), 'B', 'only the active one is picked');
assert.throws(() => pickFolder(co([1, 'active', 'A'], [2, 'active', 'B'])), /several checkouts/);
assert.equal(pickFolder(co([1, 'active', 'A'], [2, 'active', 'B']), 2), 'B');
assert.throws(() => pickFolder(co([1, 'missing', 'A'])), /no active checkout/);
assert.throws(() => pickFolder(co(), undefined), /no active checkout/);
console.log('folder ok');
// tabs are labelled by what they are: "<project> / <agent>" and "<app name> / App"
(async () => {
  const labelled = [];
  const t = new TerminalService({
    spawn: () => fake(), folder: async () => folder, emit: (c, p) => { if (c === 'terminal:opened') labelled.push(p); },
    env: () => ({ PATH: folder }), platform: 'linux', find: (p) => `/bin/${p}`
  });
  await t.start('codex', 'p', undefined, 100, 30, 'My project');
  t.openProgram('/x/run', [], folder, 'ComfyUI');
  assert.deepEqual(labelled.map((l) => [l.kind, l.title, l.subtitle]), [['agent', 'My project', 'Codex CLI'], ['app', 'ComfyUI', 'App']]);
  console.log('labels ok');
})();
