// Disposable desktop journey for the Analysis dashboard: scan a fixture workspace, then Overview, Health, Technology, Origin, Practices, Activity, filters and drill-down.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { launch } = require('./electron-harness.cjs');
const { cliLauncher, runCli } = require('./cli-launcher.cjs');
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'vyasa-ui-dashboard-'));
const home = path.join(temp, 'data');
const root = path.join(temp, 'workspace');
const write = (file, text = 'x') => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text); };
const repo = (name) => { const dir = path.join(root, name); fs.mkdirSync(path.join(dir, '.git'), { recursive: true }); write(path.join(dir, '.git', 'HEAD'), 'ref: refs/heads/main\n'); return dir; };
fs.mkdirSync(home, { recursive: true });
repo('emptyrepo');                                                                              // no code, no documentation
write(path.join(repo('nodocs'), 'app.py'), 'print(1)');                                          // code only
const healthy = repo('healthy');
for (const f of ['app.py', 'tests/test_app.py', 'e2e/login.e2e.ts', 'mockups/home.fig', 'README.md', 'docs/guide.md', 'AGENTS.md', 'knowledge/profile.json', 'openspec/config.yaml']) write(path.join(healthy, f));
write(path.join(healthy, 'package.json'), JSON.stringify({ name: 'healthy', dependencies: { electron: '1' } }));
write(path.join(healthy, '.git', 'config'), '[remote "origin"]\n\turl = https://github.com/acme/healthy.git\n');
const Z = '0'.repeat(40);
write(path.join(healthy, '.git', 'logs', 'HEAD'), `${Z} ${Z} A <a@b.c> ${Math.floor(Date.now() / 1000) - 86400} +0000\tcommit: recent\n`);
const docs = repo('docsonly'); write(path.join(docs, 'README.md')); write(path.join(docs, 'docs', 'guide.md'));
write(path.join(home, 'config.toml'), `[workspace]\nroots = ["${root.split(path.sep).join('/')}"]\n`);
const binary = cliLauncher();
const env = { ...process.env, VYASA_HOME: home, VYASA_CLI: binary, VYASA_CLAUDE_DIR: path.join(temp, 'none'), VYASA_CODEX_DIR: path.join(temp, 'none'), VYASA_OPENCODE_DB: path.join(temp, 'none.db') };
runCli(binary, ['scan'], env);

const text = 'document.body.textContent';
const click = (label, scope = 'document') => `(() => { const e = [...${scope}.querySelectorAll('button,[role=tab],[role=button]')].find(x => x.textContent.trim() === ${JSON.stringify(label)}); e.click(); return true; })()`;
const tile = (label) => `(document.querySelector('[aria-label^="${label}:"]') || {}).getAttribute && document.querySelector('[aria-label^="${label}:"]').getAttribute('aria-label')`;
async function main() {
  const { evaluate, until, close } = await launch({ env, profile: path.join(temp, 'profile') });
  try {
    await until("[...document.querySelectorAll('[role=button]')].some(e => e.textContent.trim() === 'Analysis')");
    assert.equal(await evaluate("[...document.querySelectorAll('[role=button]')].some(e => /Technologies|Spec-driven|Token usage|Usage analysis/.test(e.textContent))"), false);   // the old entries are gone
    await evaluate(click('Analysis'));
    await until(`${tile('Repositories')} === 'Repositories: 4'`);
    assert.equal(await evaluate(tile('Need action')), 'Need action: 1');                       // the empty repository
    assert.equal(await evaluate(`${text}.includes('Some facts are not read yet')`), false);   // the scan already read git and knowledge
    await evaluate("document.querySelector('[aria-label^=\"Need action:\"]').click()");
    await until(`!!document.querySelector('[role=region]') && document.querySelector('[role=region]').textContent.includes('emptyrepo')`);
    assert.equal(await evaluate("document.querySelector('[role=region]').textContent.includes('Empty repository')"), true);   // the facts that explain why
    await evaluate(click('Close'));

    await evaluate(click('Health'));
    await until(`${text}.includes('Health rules') && ${text}.includes('Code without documentation')`);
    await evaluate("[...document.querySelectorAll('tr')].find(r => r.textContent.startsWith('Needs actionEmpty repository')).click()");   // anywhere on the row
    await until(`document.querySelector('[role=region]').getAttribute('aria-label') === 'Fail: Empty repository'`);
    assert.equal(await evaluate("document.querySelector('[role=region]').textContent.includes('no code and no documentation files')"), true);   // why it is listed
    await evaluate("[...document.querySelectorAll('tr')].find(r => r.textContent.includes('Code without documentation')).click()");
    await until(`document.querySelector('[role=region]').textContent.includes('nodocs') && document.querySelector('[role=region]').textContent.includes('1 code files and no documentation files')`);

    await evaluate(click('Stack'));
    await until(`${text}.includes('Frameworks and engines') && ${text}.includes('Electron')`);
    assert.equal(await evaluate("[...document.querySelectorAll('table[aria-label=\"Frameworks and engines\"] tr')].some(r => r.textContent.startsWith('ElectronFramework'))"), true);   // the stack, with its kind
    assert.equal(await evaluate("[...document.querySelectorAll('table[aria-label=\"Frameworks and engines\"] tr')].some(r => r.textContent.startsWith('PythonLanguage'))"), true);  // no framework: the main language
    await evaluate(click('Libraries and tools'));
    await until(`${text}.includes('none detected')`);
    await evaluate(click('Languages'));
    await until(`${text}.includes('Python')`);

    await evaluate(click('Origin'));
    await until(`${text}.includes('github') && ${text}.includes('Local only (no remote) (3)')`);
    await evaluate(click('Organization'));
    await until(`${text}.includes('acme')`);

    await evaluate(click('Practices'));
    await until("!!document.querySelector('table[aria-label=\"Practices by repository\"]')");
    assert.equal(await evaluate("[...document.querySelectorAll('tr')].find(r => r.textContent.startsWith('healthy') && r.closest('table').getAttribute('aria-label') === 'Practices by repository').textContent.replace('healthy','')"), 'YesYesYesYesYesYesYesYes');
    assert.equal(await evaluate(`${text}.includes('E2E tests') && ${text}.includes('UI mockups')`), true);
    assert.equal(await evaluate("[...document.querySelectorAll('tr')].find(r => r.textContent.startsWith('nodocs') && r.closest('table').getAttribute('aria-label') === 'Practices by repository').textContent.endsWith('N/A')"), true);   // no UI: mockups not applicable
    await evaluate("[...document.querySelectorAll('[role=button]')].find(e => e.textContent === 'Knowledge bundle').click()");
    await until(`document.querySelector('[role=region]').getAttribute('aria-label') === 'Lacking: Knowledge bundle' && document.querySelector('[role=region]').textContent.includes('nodocs')`);

    await evaluate(click('Activity'));
    await until(`${text}.includes('no git history') && ${text}.includes('< 30 days')`);
    assert.equal(await evaluate("document.querySelector('[role=region][aria-label=\"Decide: active or inactive\"]').textContent.includes('Active: last commit 1 days ago')"), true);   // a suggestion with its reason
    assert.equal(await evaluate("document.querySelector('[role=region][aria-label=\"Decide: active or inactive\"] h6 .MuiChip-label').textContent"), '4');
    await evaluate(click('Apply suggestions (1)'));
    await until(`${text}.includes('Mark 1 repositories as suggested?')`);
    await evaluate(click('Confirm'));
    await until("document.querySelector('[role=region][aria-label=\"Decide: active or inactive\"] h6 .MuiChip-label').textContent === '3'");   // marked, and the list shrank
    await evaluate("[...document.querySelectorAll('[role=region][aria-label=\"Decide: active or inactive\"] tr')].find(r => r.textContent.startsWith('nodocs')).querySelector('button:nth-of-type(2)').click()");
    await until("document.querySelector('[role=region][aria-label=\"Decide: active or inactive\"] h6 .MuiChip-label').textContent === '2'");
    await evaluate(click('Overview'));
    await until(`${tile('Active')} === 'Active: 1' && ${tile('Inactive')} === 'Inactive: 1' && ${tile('Not marked')} === 'Not marked: 2'`);
    assert.equal(await evaluate(tile('Need action')), 'Need action: 1');   // marking changed no health figure

    // filters: apply narrows every tab, a chip names it, clear restores
    await evaluate(click('Overview'));
    await evaluate(click('Filters'));
    await until("!!document.querySelector('#analysis-filters')");
    await evaluate(`(() => { const i = [...document.querySelectorAll('#analysis-filters input')].find(x => x.closest('.MuiFormControl-root').textContent.startsWith('Search projects')); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(i, 'healthy'); i.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
    await evaluate(click('Apply', "document.querySelector('#analysis-filters')"));
    await until(`${tile('Repositories')} === 'Repositories: 1' && ${text}.includes('Search projects: healthy')`);
    await evaluate(click('Clear', "document.querySelector('#analysis-filters')"));
    await until(`${tile('Repositories')} === 'Repositories: 4'`);

    await evaluate(click('Usage'));
    await until(`${text}.includes('Usage has not been read yet')`);
    console.log(`analysis dashboard Electron journey passed; fixture: ${temp}`);
  } finally {
    close();
  }
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
