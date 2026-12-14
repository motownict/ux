#!/bin/bash
# Pushes each package named in splitsh.json to its read-only repository, motownict/<name>, the way symfony/ux is split
# (https://github.com/symfony/ux/blob/3.x/splitsh.json, https://github.com/splitsh/lite).
#   bin/split.sh                 the current branch to each package's main
#   bin/split.sh --tag v0.1.0    that tag, split and pushed to each package as the same tag
#   bin/split.sh ux-dropdown     one package only (may be combined with --tag)
# Credentials: SSH keys that can push to the package repositories. In CI each one is a deploy key named
# SPLIT_KEY_<NAME> (ux-dropdown: SPLIT_KEY_UX_DROPDOWN), exported by the workflow as an environment variable.
set -euo pipefail
cd "$(dirname "$0")/.."

tag=""
only=""
while [ $# -gt 0 ]; do
    case "$1" in
        --tag) tag="$2"; shift 2 ;;
        *) only="$1"; shift ;;
    esac
done

ref="${tag:-HEAD}"
php -r '
    foreach (json_decode(file_get_contents("splitsh.json"), true, flags: JSON_THROW_ON_ERROR)["subtrees"] as $name => $prefix) {
        echo $name, " ", $prefix, "\n";
    }
' | while read -r name prefix; do
    [ -n "$only" ] && [ "$only" != "$name" ] && continue
    [ -d "$prefix" ] || { echo "$prefix: no such folder" >&2; exit 1; }

    key_var="SPLIT_KEY_$(echo "$name" | tr '[:lower:]-' '[:upper:]_')"
    if [ -n "${!key_var:-}" ]; then
        key_file="$(mktemp)"
        printf '%s\n' "${!key_var}" > "$key_file"
        export GIT_SSH_COMMAND="ssh -i $key_file -o IdentitiesOnly=yes -o StrictHostKeyChecking=accept-new"
    fi

    sha="$(git subtree split --prefix="$prefix" "$ref")"
    remote="git@github.com:motownict/$name.git"
    if [ -n "$tag" ]; then
        git push "$remote" "$sha:refs/tags/$tag"
    else
        git push "$remote" "$sha:refs/heads/main"
    fi
    echo "$name ← $sha${tag:+ ($tag)}"

    [ -n "${key_file:-}" ] && rm -f "$key_file" && unset key_file GIT_SSH_COMMAND
done
