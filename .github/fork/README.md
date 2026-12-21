# This fork: Battery Hub + "Tray icon style: Number"

This fork follows [battery-hub/battery-hub](https://github.com/battery-hub/battery-hub). It publishes a personal build of each stable upstream release, with one feature added: **Settings › System tray › Tray icon style: Number**. With it, the tray icon shows the battery level as digits (upstream issue [#567](https://github.com/battery-hub/battery-hub/issues/567)).

Everything the fork adds lives in `.github/fork/` and `.github/workflows/fork-release.yml`. Upstream never touches those paths, so the fork's `main` can take upstream's changes without conflicts.

## How it works

`.github/workflows/fork-release.yml` runs every day at 05:41 UTC. You can also start it from the Actions tab.

1. It finds upstream's newest stable tag, such as `v2.1.2`. It skips pre-releases such as `v3.0.0-beta.2`, which come from the Rust port.
2. It stops if this fork already has the release `v2.1.2-tray`.
3. It runs `check-upstream-support.js` on that tag. If upstream seems to show numbers in the tray itself, it builds nothing and tells you. Its signals are: a `trayStyle` setting, number pictures under `assets/tray*/`, "tray" near "percent", "numeric" or "digits" in `src/`, `#567` in the CHANGELOG, or #567 closed as completed.
4. Otherwise `apply-feature.sh` commits `tray-number-style.patch` on top of the tag and draws the 12,120 digit pictures (digits alone, and under each device type) with `scripts/tray-numbers.js`. It runs `npm test` and builds the installer, with the auto-updater pointed at **this fork** (`use-fork-updates.js`). Then it publishes the release `v2.1.2-tray`.
5. It merges upstream `main` into the fork's `main`. This is best effort; if it fails, use **Sync fork** on GitHub.

The build keeps upstream's version number, for example 2.1.2. A personal build updates itself to the next `-tray` release from this fork, never to the official one, so the feature doesn't disappear on update. To go back to the official app, install it from upstream's releases.

A rebuild of the same upstream version (after the patch changed, run with **force**) keeps the same version number, so installed builds don't update to it by themselves. Install it once from the release's installer.

When something needs you, the workflow opens an issue in this fork. If issues are turned off, the run fails instead, and GitHub emails you. That happens in two cases:

- **The patch conflicts** with a new upstream release (see below).
- **Upstream may have the feature.** If it's real, switch to the official app and disable this workflow. If it's a false alarm, run the workflow by hand with **force** ticked.

## Refreshing the patch after a conflict

```bash
git clone https://github.com/battery-hub/battery-hub.git upstream && cd upstream
git checkout vX.Y.Z                       # the tag the workflow named
bash ../battery-hub/.github/fork/apply-feature.sh .
# fix the conflicted files, then:
git add -A && git am --continue
node scripts/tray-numbers.js && npm ci --ignore-scripts && npm test
```

Then write the new patch from the feature commit. Leave out the pictures, which are drawn in CI, and the CHANGELOG, which would conflict on every release:

```bash
git format-patch -1 HEAD --stdout -- . ':(exclude)assets/tray/num' ':(exclude)assets/tray-light/num' ':(exclude)CHANGELOG.md' > ../battery-hub/.github/fork/tray-number-style.patch
```

Commit the patch to the fork's `main`, then run the workflow. If `vX.Y.Z-tray` already exists, tick **force**.

`HEAD` above must be the feature commit. If `apply-feature.sh` got as far as the picture commit, use `HEAD~1`.

## Notes

- Not tested on a real Windows taskbar yet, especially at 125 % scaling.
- Upstream's own workflows (`release.yml`, `store.yml`, `triage.yml`) are also in this fork. Disable them in the Actions tab: they're meant for upstream's releases, Microsoft Store listing and issue triage.
- Releases made by this workflow don't trigger other workflows, because GitHub doesn't start workflows from events made with the workflow's own token.
