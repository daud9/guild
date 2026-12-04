#!/usr/bin/env bash
# Deploys a realm package with gnokey.
# Usage: ./deploy.sh <package-dir> <key-name> <chain-id> <rpc-url>
# Example: ./deploy.sh guild3 mykey onyx-1 https://rpc.onyx.testnets.gno.land:443
# Confirm flags with `gnokey maketx addpkg --help` on your version first.
set -euo pipefail

DIR="${1:?usage: ./deploy.sh <package-dir> <key> <chain-id> <rpc>}"
KEY="${2:?key name required}"
CHAIN_ID="${3:?chain id required}"
REMOTE="${4:?rpc url required}"

PKG_PATH=$(sed -n 's/^module *= *"\(.*\)"/\1/p' "$DIR/gnomod.toml")
if [[ "$PKG_PATH" == *"<your-namespace>"* ]]; then
  echo "Set your namespace in $DIR/gnomod.toml first." >&2
  exit 1
fi

gnokey maketx addpkg \
  -pkgdir "./$DIR" \
  -pkgpath "$PKG_PATH" \
  -gas-fee 1000000ugnot \
  -gas-wanted 60000000 \
  -broadcast \
  -chainid "$CHAIN_ID" \
  -remote "$REMOTE" \
  "$KEY"
