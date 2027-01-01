#!/usr/bin/env bash
# All tests, in two halves at the same time: whole wars take as long as everything else together.
set -Eeuo pipefail

wars=(./tests/overthetop.test.ts ./tests/promptwars.test.ts)
rest=()
for file in ./tests/*.test.ts; do [[ " ${wars[*]} " == *" $file "* ]] || rest+=("$file"); done

log="$(mktemp)"
bun test "${wars[@]}" >"$log" 2>&1 &
half=$!
failed=0
bun test "${rest[@]}" || failed=1
wait "$half" || failed=1
cat "$log"
exit "$failed"
