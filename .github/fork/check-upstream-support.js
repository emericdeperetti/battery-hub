#!/usr/bin/env node
// Does an upstream Battery Hub checkout already show battery levels as numbers in the tray?
//
//   node .github/fork/check-upstream-support.js <upstream-checkout> [--issue]
//
// Looks for signs that upstream shipped the feature itself (issue #567), so the fork can stop
// adding its own patch. Any signal counts: a false alarm only means a run that asks you to
// check, while a miss would stack two versions of the feature. --issue also asks the GitHub
// API whether #567 was closed as completed (uses GH_TOKEN when set; the repo is public).
//
// Prints one line per signal. With GITHUB_OUTPUT set, writes supported=true|false and
// signals=<one line summary> to it. Exit code is 0 either way; 2 means bad usage.

'use strict';

const fs = require('fs');
const path = require('path');

const UPSTREAM = 'battery-hub/battery-hub';
const ISSUE = 567;

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

// Words that would describe a numeric tray icon, near the word "tray", on one line. Not
// "number": tray.js already talks about each icon's number (its Windows id).
const NUMBER_WORDS = '(?:percent(?:age)?|numeric|digits?)';
const NEAR_TRAY = new RegExp(
  `\\btray\\w*\\b.{0,60}\\b${NUMBER_WORDS}\\b|\\b${NUMBER_WORDS}\\b.{0,60}\\btray`, 'i');

function scanSource(root) {
  const signals = [];
  const files = walk(path.join(root, 'src')).filter((f) => /\.(js|html|json)$/.test(f));
  for (const file of files) {
    const rel = path.relative(root, file).split(path.sep).join('/');
    const lines = fs.readFileSync(file, 'utf8').split('\n');
    lines.forEach((line, i) => {
      if (/\btrayStyle\b/.test(line)) signals.push(`${rel}:${i + 1} uses the trayStyle setting`);
      else if (NEAR_TRAY.test(line) && line.length < 400) {
        signals.push(`${rel}:${i + 1} mentions numbers in the tray: ${line.trim().slice(0, 120)}`);
      }
    });
  }
  for (const base of ['assets/tray', 'assets/tray-light']) {
    const dir = path.join(root, base);
    if (!fs.existsSync(dir)) continue;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory() && /^(num|nums|number|numbers|percent|digits?)$/i.test(entry.name)) {
        signals.push(`${base}/${entry.name}/ holds number pictures`);
      }
    }
  }
  const changelog = path.join(root, 'CHANGELOG.md');
  if (fs.existsSync(changelog) && new RegExp(`#${ISSUE}\\b`).test(fs.readFileSync(changelog, 'utf8'))) {
    signals.push(`CHANGELOG.md mentions #${ISSUE}`);
  }
  return signals;
}

async function issueSignal() {
  const url = `https://api.github.com/repos/${UPSTREAM}/issues/${ISSUE}`;
  const headers = { accept: 'application/vnd.github+json', 'user-agent': 'fork-release-check' };
  try {
    let res = process.env.GH_TOKEN
      ? await fetch(url, { headers: { ...headers, authorization: `Bearer ${process.env.GH_TOKEN}` } })
      : null;
    // The repo is public: if the token is refused, ask without it.
    if (!res || res.status === 401 || res.status === 403) res = await fetch(url, { headers });
    if (!res.ok) return { note: `could not read #${ISSUE} (HTTP ${res.status})` };
    const issue = await res.json();
    if (issue.state === 'closed' && issue.state_reason === 'completed') {
      return { signal: `upstream issue #${ISSUE} was closed as completed` };
    }
    return { note: `upstream issue #${ISSUE} is ${issue.state}${issue.state_reason ? ` (${issue.state_reason})` : ''}` };
  } catch (e) {
    return { note: `could not read #${ISSUE}: ${e.message}` };
  }
}

async function main() {
  const args = process.argv.slice(2);
  const root = args.find((a) => !a.startsWith('--'));
  if (!root || !fs.existsSync(path.join(root, 'package.json'))) {
    console.error('usage: check-upstream-support.js <upstream-checkout> [--issue]');
    process.exit(2);
  }
  const signals = scanSource(root);
  if (args.includes('--issue')) {
    const r = await issueSignal();
    if (r.signal) signals.push(r.signal);
    if (r.note) console.log(`note: ${r.note}`);
  }
  const supported = signals.length > 0;
  for (const s of signals) console.log(`signal: ${s}`);
  console.log(supported ? 'Upstream seems to support numbers in the tray.' : 'No sign of numbers in the tray upstream.');
  if (process.env.GITHUB_OUTPUT) {
    fs.appendFileSync(process.env.GITHUB_OUTPUT,
      `supported=${supported}\nsignals=${signals.join(' | ').replace(/\n/g, ' ')}\n`);
  }
}

main();
