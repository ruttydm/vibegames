#!/usr/bin/env bash
# Release the checked-out commit to https://games.gingermedia.biz from an operator box.
# See DEPLOYMENT.md. Usage: infra/release.sh [--no-live]
set -Eeuo pipefail
umask 077

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
STORE="${GINGER_INFRA:-$HOME/Projects/ginger-infra}/.secrets/platform.env"
REPOSITORY=ruttydm/vibegames
JOB=vibegames-production
FILE=infra/production.nomad.hcl
SITE=https://games.gingermedia.biz
nomad() { ginger-nomad --operator "$@"; }
fail() { printf 'error: %s\n' "$*" >&2; exit 1; }

cd "$ROOT"
git fetch --quiet origin main
commit="$(git rev-parse HEAD)"
[[ -z "$(git status --porcelain)" ]] || fail 'the working tree has changes'
[[ "$commit" == "$(git rev-parse origin/main)" ]] || fail 'check out origin/main first'
[[ "$(gh api "repos/$REPOSITORY/commits/$commit/check-runs" --jq 'any(.check_runs[]; .name == "verify" and .conclusion == "success")')" == true ]] ||
  fail "the check 'verify' has not passed on $commit"

value() { sed -n "s/^$1=//p" "$STORE" | tr -d "\"'"; }
registry="$(value REGISTRY_HOST)"
login="$(mktemp -d)"
trap 'rm -rf "$login"' EXIT
value REGISTRY_PASSWORD | docker --config "$login" login "$registry" --username "$(value REGISTRY_USERNAME)" --password-stdin >/dev/null 2>&1 ||
  fail "could not log in to $registry"

tag="$registry/apps/vibegames:$commit"
docker build --platform linux/amd64 --build-arg "VERSION=$commit" --tag "$tag" .
docker --config "$login" push --quiet "$tag" >/dev/null
image="$(docker image inspect --format '{{range .RepoDigests}}{{println .}}{{end}}' "$tag" | grep -m1 "^$registry/apps/vibegames@sha256:")"
printf 'Image %s\n' "$image"

# `job plan` exits with 1 when there is something to change.
plan="$(nomad job plan -var "image=$image" "$FILE")" || [[ $? == 1 ]] || fail "the plan failed: $plan"
printf '%s\n' "$plan"
grep -qiE 'WARNING: Failed to place|Job Warnings' <<<"$plan" && fail 'the plan has warnings; nothing was changed'
index="$(sed -n 's/^Job Modify Index: //p' <<<"$plan")"
nomad job run -check-index "$index" -var "image=$image" "$FILE"

if [[ "${1:-}" != --no-live ]]; then
  for path in /up / /games /multiplayer /api/next /api/matches; do
    curl --fail --silent --show-error --retry 10 --retry-all-errors --retry-delay 3 --max-time 20 --output /dev/null "$SITE$path"
    printf 'ok %s\n' "$SITE$path"
  done
fi
printf 'Released %s\n' "$commit"
