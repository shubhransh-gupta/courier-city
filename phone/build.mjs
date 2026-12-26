// The normal production build never reads or ships the optional adapter.
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const sdk = process.argv[2];
if (!sdk) throw new Error('Usage: npm run build:phone -- ../sdk');
const pin = 'ae799eefe9eb24729b8b618383e7f55287abbe8f'; // v0.40.2
const git = (...args) => execFileSync('git', ['-C', sdk, ...args]);
if (git('rev-parse', 'HEAD').toString().trim() !== pin) throw new Error('Expected Controller+ SDK v0.40.2');

// Read blobs from the pinned tree, never run SDK build scripts or copy working changes.
mkdirSync('dist/phone/sdk/src', { recursive: true });
const files = git('ls-tree', '--name-only', '-r', pin, 'src').toString().split('\n');
for (const file of ['LICENSE.md', ...files.filter(name => name.endsWith('.mjs'))]) {
  writeFileSync('dist/phone/sdk/' + file, git('cat-file', 'blob', pin + ':' + file));
}
for (const file of ['pair.js', 'controls.js', 'phone.css']) copyFileSync('phone/' + file, 'dist/phone/' + file);
const html = readFileSync('dist/index.html', 'utf8');
writeFileSync('dist/index.html', html.replace('</head>', `  <link rel="stylesheet" href="./phone/phone.css">
  <script type="module" src="./phone/pair.js"></script>
</head>`));
