// Bundles a main-process TypeScript module (with the bridge package) to a temporary CommonJS file and loads it.
const esbuild = require('esbuild');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

module.exports = function load(entry) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vyasa-ui-test-'));
  const outfile = path.join(dir, path.basename(entry, '.ts') + '.cjs');
  esbuild.buildSync({ entryPoints: [path.resolve(entry)], bundle: true, platform: 'node', format: 'cjs', outfile, external: ['electron'], logLevel: 'error' });
  return require(outfile);
};
