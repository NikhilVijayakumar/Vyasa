// package.json "build" plus the backend: VYASA_CLI_BUNDLE is the Vyasa-CLI build folder (set by scripts/build.py).
// Without it the app is UI only. data\ (the index) and config\.env never go into the installer.
const { build } = require('./package.json');
const cli = process.env.VYASA_CLI_BUNDLE;
module.exports = {
  ...build,
  extraResources: [...build.extraResources, ...(cli ? [{ from: cli, to: 'Vyasa-CLI', filter: ['**/*', '!data/**', '!config/.env', '!**/__pycache__/**'] }] : [])]
};
