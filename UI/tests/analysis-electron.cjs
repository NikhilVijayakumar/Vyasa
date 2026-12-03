// Disposable desktop journey for the usage analysis view: refresh, perspectives, repository detail, filters (apply, save, clear).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { launch } = require('./electron-harness.cjs');
const { cliLauncher, runCli } = require('./cli-launcher.cjs');
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'vyasa-ui-analysis-'));
const home = path.join(temp, 'data');
const root = path.join(temp, 'workspace');
const repo = path.join(root, 'appfixture');
fs.mkdirSync(home, { recursive: true });
fs.mkdirSync(path.join(repo, '.git'), { recursive: true });
fs.writeFileSync(path.join(repo, '.git', 'HEAD'), 'ref: refs/heads/main\n');
fs.writeFileSync(path.join(repo, 'README.md'), 'isolated fixture');
fs.writeFileSync(path.join(home, 'config.toml'), `[workspace]\nroots = ["${root.split(path.sep).join('/')}"]\n`);
const logs = path.join(temp, 'claude', 'p');
fs.mkdirSync(logs, { recursive: true });
const line = (id, ts, cwd) => JSON.stringify({ type: 'assistant', sessionId: 's1', cwd, requestId: 'r' + id, timestamp: ts, message: { id: 'm' + id, model: 'claude-sonnet-5-5', usage: { input_tokens: 1000, output_tokens: 500, cache_read_input_tokens: 2000, cache_creation_input_tokens: 100 } } });
fs.writeFileSync(path.join(logs, 'a.jsonl'), [line(1, '2026-12-01T10:00:00Z', repo), line(2, '2026-12-02T10:00:00Z', repo), line(3, '2026-12-02T11:00:00Z', path.join(temp, 'elsewhere'))].join('\n') + '\n');
const binary = cliLauncher();
const env = { ...process.env, VYASA_HOME: home, VYASA_CLI: binary, VYASA_CLAUDE_DIR: path.join(temp, 'claude'), VYASA_CODEX_DIR: path.join(temp, 'none'), VYASA_OPENCODE_DB: path.join(temp, 'none.db') };
runCli(binary, ['scan'], env);
const click = (text, scope = 'document') => `(() => { const e = [...${scope}.querySelectorAll('button,[role=tab],[role=button]')].find(x => x.textContent.trim() === ${JSON.stringify(text)}); e.click(); return true; })()`;
const text = "document.body.textContent";
async function main() {
  const { evaluate, until, close } = await launch({ env, profile: path.join(temp, 'profile') });
  try {
    await until("[...document.querySelectorAll('[role=button]')].some(e => e.textContent.trim() === 'Analysis')");
    await evaluate(click('Analysis'));
    await until("[...document.querySelectorAll('[role=tab]')].some(e => e.textContent === 'Usage')");
    await evaluate(click('Usage'));
    await until(`${text}.includes('Usage has not been read yet')`);          // never refreshed: no invented numbers
    assert.equal(await evaluate("![...document.querySelectorAll('[role=tab]')].some(t => t.textContent === 'By repo')"), true);   // no usage perspectives yet
    await evaluate(click('Refresh usage'));
    await until(`${text}.includes('Last refreshed')`);
    await until(`!![...document.querySelectorAll('[role=tab]')].find(t => t.textContent === 'By repo')`);
    assert.equal(await evaluate(`${text}.includes('Est. cost')`), true);         // overview agent table
    assert.equal(await evaluate(`${text}.includes('claude: ') || !${text}.includes('Not available')`), true);
    await evaluate(click('By repo'));
    await until(`${text}.includes('appfixture') && ${text}.includes('unmapped')`);   // the repo and the unmapped group
    await evaluate("[...document.querySelectorAll('tr')].find(r => r.textContent.includes('appfixture')).click()");
    await until(`${text}.includes('Tokens per day') && ${text}.includes('Back')`);
    await evaluate(click('Back'));
    await evaluate(click('By agent')); await until(`${text}.includes('Tokens by agent')`);
    assert.equal(await evaluate("document.querySelectorAll('svg').length > 1 && !!document.querySelector('[aria-hidden=true] svg')"), true);   // a chart is drawn and hidden from assistive technology; the table is its alternative
    await evaluate(click('By model')); await until(`${text}.includes('claude-sonnet-5-5')`);
    await evaluate(click('By time')); await until(`${text}.includes('2026-12-02')`);
    await evaluate(click('By workspace')); await until(`${text}.includes('Tokens by workspace')`);

    // filters: closed by default, keyboard-attributes set, apply -> chip, no match -> empty message, clear -> back
    assert.equal(await evaluate("document.querySelector('[aria-controls=analysis-filters]').getAttribute('aria-expanded')"), 'false');
    await evaluate(click('Filters'));
    await until("document.querySelector('[aria-controls=analysis-filters]').getAttribute('aria-expanded') === 'true' && !!document.querySelector('#analysis-filters')");
    await evaluate(`(() => { const i = [...document.querySelectorAll('#analysis-filters input')].find(x => x.closest('.MuiFormControl-root').textContent.startsWith('Search projects')); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(i, 'zzz-nothing'); i.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
    await evaluate(click('Apply', "document.querySelector('#analysis-filters')"));
    await until(`${text}.includes('No usage matches these filters')`);
    assert.equal(await evaluate(`${text}.includes('Search projects: zzz-nothing')`), true);
    await evaluate(click('Save', "document.querySelector('#analysis-filters')"));
    assert.equal(await evaluate("JSON.parse(localStorage.getItem('vyasa.analysis.filters')).filters.query"), 'zzz-nothing');
    await evaluate(click('Clear', "document.querySelector('#analysis-filters')"));
    await until(`${text}.includes('Tokens by workspace') && !${text}.includes('Search projects: zzz-nothing')`);
    assert.notEqual(await evaluate("localStorage.getItem('vyasa.analysis.filters')"), null);   // Clear does not change the saved set
    console.log(`usage analysis Electron journey passed; fixture: ${temp}`);
  } finally {
    close();
  }
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
