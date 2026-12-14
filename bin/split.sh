#!/bin/bash
# Pushes each package's history to its own repository, so it can be installed under its own Composer name.
#   bin/split.sh            every package
#   bin/split.sh Dropdown   one package
# The package repository is git@github.com:motownict/ux-<name>.git; its main branch is rewritten from src/<Name>.
set -euo pipefail
cd "$(dirname "$0")/.."
for dir in ${1:+src/$1} $([ $# -eq 0 ] && echo src/*/); do
    dir="${dir%/}"
    name="$(basename "$dir" | tr '[:upper:]' '[:lower:]')"
    sha="$(git subtree split --prefix="$dir" HEAD)"
    git push "git@github.com:motownict/ux-$name.git" "$sha:refs/heads/main"
    echo "ux-$name ← $sha"
done
