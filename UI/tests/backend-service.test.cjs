// BackendService against the real backend (CLI/venv python) with a disposable workspace and index.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const load = require('./bundle.cjs');
const { BackendService, BackendUnavailable, JobCancelled, failureMessage } = load('src/main/backend.ts');

const cli = path.resolve('..', 'CLI');
const python = path.join(cli, 'venv', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');
if (!fs.existsSync(python)) { console.log('backend service test skipped: CLI/venv is not set up'); process.exit(0); }

const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'vyasa-ui-backend-'));
const home = path.join(temp, 'data');
const roots = ['one', 'two'].map((name) => path.join(temp, name));
fs.mkdirSync(home);
for (const [root, name] of [[roots[0], 'alpha'], [roots[1], 'beta']]) {
  const repo = path.join(root, name);
  fs.mkdirSync(repo, { recursive: true });
  execFileSync('git', ['init', '-q', repo]);
  fs.writeFileSync(path.join(repo, 'package.json'), JSON.stringify({ name }));
}
fs.writeFileSync(path.join(home, 'config.toml'), '[workspace]\nroots = ' + JSON.stringify(roots.map((r) => r.split(path.sep).join('/'))) + '\n');
const spec = () => ({ command: python, args: ['-m', 'vyasa', 'serve', '--persistent'], env: { PYTHONPATH: path.join(cli, 'src'), VYASA_HOME: home, PYTHONIOENCODING: 'utf-8' } });

async function main() {
  // no launcher: a clear, fixed message, and nothing is started
  const missing = new BackendService(() => null);
  await assert.rejects(missing.call('backend.version'), (e) => e instanceof BackendUnavailable && /not found/.test(failureMessage(e)));

  const backend = new BackendService(spec, 100);
  try {
    // handshake happens on first use; one process serves every call
    const version = await backend.call('backend.version');
    assert.equal(version.schema_version, '1');
    assert.match(version.data.version, /^\d+\.\d+\.\d+/);
    assert.equal((await backend.call('workspace.list')).data.workspaces.length, 2);

    // a backend error keeps its code and a message safe to show; a missing index is not a transport failure
    await assert.rejects(backend.call('index.status'), (e) => e.code === 'INDEX_UNAVAILABLE' && /not available/.test(failureMessage(e)));
    await assert.rejects(backend.call('project.get', {}), (e) => e.code === 'ACTION_VALIDATION_FAILED');
    await assert.rejects(backend.call('no.such.action'), (e) => e.code === 'ACTION_NOT_FOUND');

    // a scan is a job: progress per root, then its result
    const progress = [];
    const job = backend.startJob('scan.run', {}, (event) => progress.push(event.data));
    const result = await job.result;
    assert.equal(typeof (await job.jobId), 'string');
    assert.equal(result.scope, 'workspace');
    assert.equal(result.status, 'completed');
    assert.equal(result.roots_done, 2);
    assert.deepEqual(progress.map((p) => p.roots_done), [1, 2]);
    assert.ok(progress.every((p) => p.roots_total === 2));

    // read calls work after the scan, and one workspace can be scanned alone
    const found = await backend.call('project.search', { limit: 50 });
    assert.deepEqual(found.data.projects.map((p) => p.display_name).sort(), ['alpha', 'beta']);
    const one = await backend.startJob('scan.run', { workspace: roots[1] }, () => undefined).result;
    assert.equal(one.roots_total, 1);

    // one project
    const alpha = found.data.projects.find((p) => p.display_name === 'alpha').project_id;
    const single = await backend.startJob('scan.run', { project_id: alpha }, () => undefined).result;
    assert.equal(single.scope, 'project');
    assert.equal(single.project_id, alpha);

    // a job that is cancelled at once ends cancelled (or finished first); either way the service stays usable
    const racing = backend.startJob('scan.run', {}, () => undefined);
    await racing.jobId.then((id) => backend.cancel(id));
    await racing.result.then((r) => assert.equal(r.status, 'completed'), (e) => assert.ok(e instanceof JobCancelled));
    assert.equal((await backend.call('index.status')).schema_version, '1');

    // closing stops the process; the next call starts a fresh one
    await backend.close();
    assert.equal((await backend.call('backend.version')).schema_version, '1');
  } finally { await backend.close(); }
  console.log('backend service checks passed');
}
main().catch((error) => { console.error(error); process.exit(1); });
