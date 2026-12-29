// Joins all our small packages into one folder, release/, which is what goes to npm.
// Run with: npm run release
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { rolldown } from 'rolldown';

const root = path.join(import.meta.dirname, '..');
const release = path.join(root, 'release');
const cli = path.join(root, 'packages/cli');
const readJson = (file) => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));

// 1. Build the dashboard page
execSync('npm run build', { cwd: root, stdio: 'inherit' });

// 2. Start with an empty release folder
fs.rmSync(release, { recursive: true, force: true });
fs.mkdirSync(release);

// 3. Join our code: bin/ is the command, src/index.js is what require('backend-flow') gives. These packages stay outside: npm installs them for the user.
const external = ['express', '@babel/parser'];
const bundle = await rolldown({
  input: { 'bin/backend-flow': path.join(cli, 'bin/backend-flow.js'), 'src/index': path.join(cli, 'src/index.js') },
  platform: 'node',
  external,
});
await bundle.write({ dir: release, format: 'cjs', entryFileNames: '[name].js', chunkFileNames: 'src/[name].js' });
await bundle.close();
fs.chmodSync(path.join(release, 'bin/backend-flow.js'), 0o755);

// 4. Add the page, the README and the licenses
fs.cpSync(path.join(root, 'packages/documentation-ui/dist'), path.join(release, 'ui'), { recursive: true });
fs.renameSync(path.join(release, 'ui/licenses.md'), path.join(release, 'THIRD_PARTY_LICENSES.md'));
fs.copyFileSync(path.join(root, 'README.md'), path.join(release, 'README.md'));
if (fs.existsSync(path.join(root, 'LICENSE'))) fs.copyFileSync(path.join(root, 'LICENSE'), path.join(release, 'LICENSE'));

// 5. Write the package.json that npm users get
const info = readJson('packages/cli/package.json');
info.dependencies = {
  '@babel/parser': readJson('packages/code-reader/package.json').dependencies['@babel/parser'],
  express: info.dependencies.express,
};
fs.writeFileSync(path.join(release, 'package.json'), JSON.stringify(info, null, 2) + '\n');

console.log(`\nReady: release/ (${info.name} ${info.version})`);
