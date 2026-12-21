#!/usr/bin/env bash
# Add the tray number style to an upstream Battery Hub checkout.
#
#   .github/fork/apply-feature.sh <upstream-checkout>
#
# Commits the patch with `git am --3way` (so a small upstream drift still merges), then draws
# the 12,120 digit pictures with scripts/tray-numbers.js and commits them too. The pictures
# are not in the patch: the script draws them byte for byte the same every time, and
# test/tray-numbers.test.js checks that.
#
# On a conflict it stops, prints the files that need a hand, and leaves the `git am` session
# open in the checkout so you can resolve it (see .github/fork/README.md).
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
patch="$here/tray-number-style.patch"
cd "${1:?usage: apply-feature.sh <upstream-checkout>}"

git config user.name >/dev/null || git config user.name "fork-release"
git config user.email >/dev/null || git config user.email "fork-release@users.noreply.github.com"

if ! git am --3way "$patch"; then
  echo "::error::The tray number patch no longer applies to $(git describe --tags --always HEAD)."
  echo "Files that need a hand:"
  git diff --name-only --diff-filter=U | sed 's/^/  /'
  exit 1
fi

node scripts/tray-numbers.js
git add assets/tray/num assets/tray-light/num
git commit -q -m "Tray number pictures (drawn by scripts/tray-numbers.js)"
echo "Applied the tray number style on top of $(git describe --tags --always HEAD~2)."
