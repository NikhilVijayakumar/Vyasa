const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const load = require('./bundle.cjs');
const { AppRegistry, splitArgs, resolveExecutable } = load('src/main/terminal/processes.ts');

assert.deepEqual(splitArgs('--port 8188 --listen "C:/my dir/x" '), ['--port', '8188', '--listen', 'C:/my dir/x']);
assert.deepEqual(splitArgs(''), []);

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'vyasa-apps-'));
const folder = path.join(root, 'My App');
fs.mkdirSync(folder);
fs.writeFileSync(path.join(folder, 'run.cmd'), '@echo hi');
fs.writeFileSync(path.join(folder, 'notes.txt'), 'x');
const events = []; const opened = []; const closed = [];
const make = () => new AppRegistry({
  file: path.join(root, 'processes.json'), win: true,
  open: (program, args, cwd, title) => { opened.push([program, args, cwd, title]); return { id: 't' + opened.length }; },
  close: (id) => closed.push(id),
  emit: (c, p) => events.push([c, p])
});
const apps = make();
assert.deepEqual(apps.list(), [], 'nothing is built in');

const bad = (input, re) => assert.throws(() => apps.save(input), re);
bad({ name: '', folder, executable: 'run.cmd' }, /name/);
bad({ name: 'A', folder: 'relative', executable: 'run.cmd' }, /full path/);
bad({ name: 'A', folder, executable: '' }, /executable/);
bad({ name: 'A', folder: path.join(root, 'nope'), executable: 'run.cmd' }, /folder does not exist/);
bad({ name: 'A', folder, executable: 'missing.cmd' }, /executable does not exist/);
bad({ name: 'A', folder, executable: 'notes.txt' }, /\.exe, \.cmd/);

const saved = apps.save({ name: 'Comfy', folder, executable: 'run.cmd', args: '--port 8188' });
assert.ok(saved.id);
assert.equal(make().list().length, 1, 'kept after a restart');
assert.equal(apps.list()[0].running, false);
assert.equal(apps.list()[0].problem, null);

assert.throws(() => apps.start('unknown'), /No such application/);
const first = apps.start(saved.id);
assert.deepEqual(opened[0], [path.join(folder, 'run.cmd'), ['--port', '8188'], folder, 'Comfy'], 'folder is the working folder, args are an array');
assert.equal(first.already, false);
assert.deepEqual(events.at(-1), ['process:status', { id: saved.id, running: true, tab: 't1' }]);
assert.equal(apps.list()[0].running, true);
const again = apps.start(saved.id);
assert.deepEqual([again.id, again.already, opened.length], ['t1', true, 1], 'no second process while running');
assert.throws(() => apps.remove(saved.id), /Stop the application/);

apps.stop(saved.id);
assert.deepEqual(closed, ['t1']);
apps.ended('t1', 0);
assert.deepEqual(events.at(-1), ['process:status', { id: saved.id, running: false, code: 0 }]);
assert.equal(apps.active, 0);

const edited = apps.save({ id: saved.id, name: 'ComfyUI', folder, executable: 'run.cmd', args: '' });
assert.equal(apps.list()[0].name, 'ComfyUI');
assert.equal(edited.id, saved.id);
assert.throws(() => apps.save({ id: 'ghost', name: 'x', folder, executable: 'run.cmd' }), /No such application/);

fs.rmSync(path.join(folder, 'run.cmd'));
assert.equal(apps.list()[0].problem, 'The executable does not exist.', 'a missing file is marked');
assert.throws(() => apps.start(saved.id), /executable does not exist/);
apps.remove(saved.id);
assert.deepEqual(apps.list(), []);
assert.equal(resolveExecutable('C:/a', 'D:/x.exe'), 'D:/x.exe');
console.log('apps ok');
