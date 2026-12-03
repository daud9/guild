#!/usr/bin/env bash
# Deploys the guild realm with gnokey.
# Usage: ./deploy.sh <key-name> <chain-id> <remote-rpc-url>
# Flags are based on gnokey's documented maketx addpkg options; run
# `gnokey maketx addpkg --help` on your version to confirm before deploying.
set -euo pipefail

KEY="${1:?usage: ./deploy.sh <key-name> <chain-id> <remote-rpc-url>}"
CHAIN_ID="${2:?chain id required}"
REMOTE="${3:?rpc url required}"

# Read the package path from gnomod.toml (module = "gno.land/r/<ns>/guild").
PKG_PATH=$(sed -n 's/^module *= *"\(.*\)"/\1/p' guild/gnomod.toml)
if [[ "$PKG_PATH" == *"<your-namespace>"* ]]; then
  echo "Set your namespace in guild/gnomod.toml first." >&2
  exit 1
fi

gnokey maketx addpkg \
  -pkgdir ./guild \
  -pkgpath "$PKG_PATH" \
  -gas-fee 1000000ugnot \
  -gas-wanted 60000000 \
  -insecure-password-stdin \
  -broadcast \
  -chainid "$CHAIN_ID" \
  -remote "$REMOTE" \
  "$KEY"
