// The built Vyasa CLI the Electron tests run the app against: VYASA_TEST_CLI, or one built once into a temporary folder.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const windows = process.platform === 'win32';
function cliLauncher() {
  if (process.env.VYASA_TEST_CLI) return process.env.VYASA_TEST_CLI;
  const target = fs.mkdtempSync(path.join(os.tmpdir(), 'vyasa-ui-cli-'));
  const python = path.resolve('..', 'CLI', 'venv', windows ? 'Scripts/python.exe' : 'bin/python');
  execFileSync(fs.existsSync(python) ? python : 'python', [path.resolve('..', 'scripts', 'build.py'), '--target', target, '--only', 'cli'], { stdio: 'inherit' });
  return path.join(target, 'Vyasa', 'Vyasa-CLI', windows ? 'vyasa-cli.cmd' : 'vyasa-cli');
}
/** Run the launcher with arguments (a .cmd file needs a shell on Windows). */
function runCli(launcher, args, env) {
  return execFileSync(launcher, args, { env, shell: windows, encoding: 'utf8', timeout: 300_000 });
}
module.exports = { cliLauncher, runCli };
