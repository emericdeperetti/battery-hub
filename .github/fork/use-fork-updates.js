#!/usr/bin/env node
// Point a Battery Hub checkout's auto-updater at this fork's releases.
//
//   node .github/fork/use-fork-updates.js <checkout> <owner/repo>
//
// electron-builder bakes package.json "build.publish" into app-update.yml. Left as
// battery-hub/battery-hub, a custom build would update itself to the official release
// and lose the fork's feature, so the fork's builds must update from the fork.

'use strict';

const fs = require('fs');
const path = require('path');

const [root, repo] = process.argv.slice(2);
if (!root || !/^[\w.-]+\/[\w.-]+$/.test(repo || '')) {
  console.error('usage: use-fork-updates.js <checkout> <owner/repo>');
  process.exit(2);
}
const [owner, name] = repo.split('/');
const file = path.join(root, 'package.json');
const pkg = JSON.parse(fs.readFileSync(file, 'utf8'));
pkg.build = pkg.build || {};
pkg.build.publish = [{ provider: 'github', owner, repo: name }];
fs.writeFileSync(file, `${JSON.stringify(pkg, null, 2)}\n`);
console.log(`Updates will come from github.com/${owner}/${name}/releases (version ${pkg.version}).`);
