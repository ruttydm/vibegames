#!/usr/bin/env bash
set -euo pipefail

tools="$RUNNER_TEMP/vibegames-tools"
rustup_version=1.29.3
rustup_sha256=b1c8cb14e30889e7e2999e6b69e62d9e9b9ffc0f4df8180564d306d9680e6c55

mkdir -p "$tools"
if ! command -v rustup >/dev/null; then
    curl -fsSL --retry 3 -o "$tools/rustup-init" \
        "https://static.rust-lang.org/rustup/archive/$rustup_version/x86_64-unknown-linux-gnu/rustup-init"
    echo "$rustup_sha256  $tools/rustup-init" | sha256sum -c
    chmod +x "$tools/rustup-init"
    "$tools/rustup-init" -y --no-modify-path --profile minimal --default-toolchain none
    echo "$HOME/.cargo/bin" >> "$GITHUB_PATH"
    export PATH="$HOME/.cargo/bin:$PATH"
fi
(cd app/games/liquidwar/rust && cargo --version)
