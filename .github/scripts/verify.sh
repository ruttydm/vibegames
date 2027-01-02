#!/usr/bin/env bash
# Everything that has to be right before a merge, side by side. Each part shows its own log when it is done.
set -Eeuo pipefail

logs="$(mktemp -d)"
wars=(./tests/overthetop.test.ts ./tests/promptwars.test.ts)
others() { for file in ./tests/*.test.ts; do [[ " ${wars[*]} " == *" $file "* ]] || echo "$file"; done; }

# The types and the build both write .nuxt, so they take turns.
site() {
  bun run typecheck
  bun run build
  HOST=127.0.0.1 PORT=3000 node .output/server/index.mjs &
  servers=($!)
  env -u DATABASE_URL HOST=127.0.0.1 PORT=3001 node .output/server/index.mjs &
  servers+=($!)
  trap 'kill "${servers[@]}"' EXIT
  for port in 3000 3001; do curl --retry 10 --retry-connrefused --retry-delay 1 -fsS -o /dev/null "http://127.0.0.1:$port/games/snake"; done
  node tests/smoke.mjs http://127.0.0.1:3000
  bun run ratings
  # The site has to run without a database too.
  for path in rating me; do [[ "$(curl -fsS "http://127.0.0.1:3001/api/$path" | tr -d ' ')" == '{"open":false}' ]]; done
}

declare -A running
start() {
  local name="$1"
  shift
  ( set -Eeuo pipefail; SECONDS=0; "$@"; echo "done in $SECONDS seconds" ) >"$logs/$name" 2>&1 &
  running["$name"]=$!
}
start lint bun run lint
start guards bash -c 'bun run guards && bun run secrets && bun run unused && bun run clones'
start site site
# Whole wars take as long as all other tests together. A busy runner is slow, so a test may take longer than bun's five seconds.
start wars bun test --timeout 30000 "${wars[@]}"
mapfile -t rest < <(others)
start tests bun test --timeout 30000 "${rest[@]}"

failed=()
for name in lint guards tests wars site; do
  wait "${running[$name]}" && result=passed || { result=FAILED; failed+=("$name"); }
  echo "::group::$name $result"
  cat "$logs/$name"
  echo '::endgroup::'
done
[[ ${#failed[@]} == 0 ]] || { echo "::error::failed: ${failed[*]}"; exit 1; }
