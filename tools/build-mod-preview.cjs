// Builds web-ext-artifacts/larpy-party-<version>-modpreview.xpi: a copy of the extension where anyone can open the
// mod dashboard ([ mod ]) with sample data, for trying it without a staff account. In that build api.js sends nothing
// to /api/mod/, not even for real staff. The repo itself is not changed: the copy is made in a temp folder.
//
//   node tools/build-mod-preview.cjs
//
// The .xpi is unsigned: load it in Firefox from about:debugging → This Firefox → Load Temporary Add-on.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execSync } = require('child_process');

const root = path.join(__dirname, '..');
const artifacts = path.join(root, 'web-ext-artifacts');
const skip = new Set(['.git', '.github', 'node_modules', 'web-ext-artifacts', 'tools', '_metadata']);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'larpy-modpreview-'));
const src = path.join(tmp, 'ext');

try {
  fs.cpSync(root, src, { recursive: true, filter: p => !skip.has(path.relative(root, p).split(path.sep)[0]) });

  const flags = path.join(src, 'src', 'core', 'build.js');
  const before = fs.readFileSync(flags, 'utf8');
  const after = before.replace('modPreview: false', 'modPreview: true');
  if (after === before) throw new Error('src/core/build.js has no "modPreview: false" to switch on');
  fs.writeFileSync(flags, after);

  // a clearly named build that never updates itself to a release (which would drop the preview)
  const manifestPath = path.join(src, 'manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  manifest.name += ' (mod preview)';
  const gecko = manifest.browser_specific_settings && manifest.browser_specific_settings.gecko;
  if (gecko) delete gecko.update_url;
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');

  const file = 'larpy-party-' + manifest.version + '-modpreview.xpi';
  execSync(
    'npx --no-install web-ext build --source-dir "' + src + '" --artifacts-dir "' + artifacts + '" --filename "' + file + '" --overwrite-dest',
    { cwd: root, stdio: 'inherit' }
  );
  console.log('\nMod preview build: web-ext-artifacts/' + file);
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
