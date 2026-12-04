# Guild4 Deployment

## Status: NOT deployed

Do not run the deployment command without explicit approval from Daud.

## Funding blocker (read first)

The deployer address `g1yy8rdwhmmqjh7jk4dgqjp62k39h64xjjtf2e2m` has
**1,247,443 ugnot** (last verified 2026-12-04 ~09:15 WAT, after the Governance
Library deployment). The estimated guild4 deployment cost is likely **higher**
than this balance. **Fund the deployer before deploying.**

Estimated cost (from dry-run simulation, 2026-12-04):

| Item | Estimate |
|---|---|
| Gas used (simulation) | 62,619,112 |
| Gas fee (at ~0.001 ugnot/gas, as observed in the B1 deploy) | ~62,619 ugnot |
| Storage deposit | Unknown; scales with package size. The Governance Library (5 files) cost ~1,474,342 ugnot in storage deposit. Guild4 is larger (guild4.gno ~18 KB + guild4_test.gno ~17 KB), so the deposit is likely larger. |
| **Total** | **Likely > 1,500,000 ugnot, possibly several million** |

The exact storage deposit is only known after a real broadcast. Do not assume
the deployer balance is sufficient. **Verify the deployer balance immediately
before deploying, and fund it via the Onyx faucet if needed.**

The Onyx faucet is at https://faucet.onyx.testnets.gno.land/ (or the testnet
faucet documented in the Gno docs). Fund the deployer address
`g1yy8rdwhmmqjh7jk4dgqjp62k39h64xjjtf2e2m`.

## Prerequisites

- Gno v1.8.1, Go 1.25.9. `GNOROOT=/home/hatch/.gno/src` exported.
- The Onyx RPC must be reachable. Direct gnokey to the RPC URL fails (TLS
  handshake); use the wrapper `~/work/gno-run-onyx.sh` which bind-mounts a
  hosts file mapping the RPC host to the local socat tunnel (127.0.0.1:443).
  The socat tunnels must be running (see `/tmp/start-tunnels.sh`).
- The deployer key must exist in the gnokey keybase (`~/.config/gno`) and the
  password must be in `~/.gnokey-pass` (mode 600, never print).
- The namespace `nym-sheik001` must be authorized for the deployer. It is
  (verified on-chain during Stage B1: `r/sys/names.IsAuthorizedAddressForNamespace`
  returns true for the deployer).
- The path `gno.land/r/nym-sheik001/guild4` must be free. Verify with `qfile`
  before deploying; it should return `InvalidPackageError` (not found).
- All tests pass: `gno test ./guild4` (34 tests), `gno lint ./guild4` clean.

## Deployment command

Run from the repo root (`~/work/gno-guild`):

```sh
export GNOROOT=/home/hatch/.gno/src
~/work/gno-run-onyx.sh /home/hatch/.gno/bin/gnokey maketx addpkg \
  -pkgdir ./guild4 \
  -pkgpath gno.land/r/nym-sheik001/guild4 \
  -gas-fee 1000000ugnot \
  -gas-wanted 70000000 \
  -broadcast \
  -chainid onyx-1 \
  -remote https://rpc.onyx.testnets.gno.land:443 \
  -insecure-password-stdin deployer \
  < <(cat ~/.gnokey-pass; head -1 ~/.gnokey-pass)
```

Notes:
- `-gas-wanted 70000000` is set above the simulated gas used (62,619,112)
  with headroom. The B1 library deploy used 30,000,000; guild4 needs more
  because it is a larger package. Do not use 30,000,000 — the simulation
  fails with "out of gas" at that level.
- `-gas-fee 1000000ugnot` is the maximum fee. The actual fee charged is
  gas_used × gas_price (observed ~0.001 ugnot/gas on Onyx).
- The password is piped as two lines (`cat` + `head -1`) because some gnokey
  commands consume the password twice.
- `deploy.sh` as shipped in the repo does **not** work for this (it prompts
  for a password with no TTY). Use the command above.

## Dry-run (simulation)

Before broadcasting, run the same command **without** `-broadcast` to
simulate. The simulation returns `GAS USED` and `OK!` if it would succeed.
A simulation does not deploy anything and does not spend funds.

Simulated 2026-12-04: `GAS USED: 62,619,112`, `OK!`, suggested gas-wanted
65,750,079. The command above uses 70,000,000 for headroom.

## Verification after deployment

1. **Package is queryable**: `qfile` on `gno.land/r/nym-sheik001/guild4`
   should list `gnomod.toml`, `guild4.gno`, `guild4_test.gno`. Note: right
   after broadcast, queries may return "package not found" for a few blocks.
   This is a propagation delay, not a failure. Wait and retry.
2. **Render works**: `qrender` on the realm should return the empty-guild
   template ("Active members: 0. Quorum: 2 votes.").
3. **Library is linked**: `qfile` on `guild4.gno` should contain the import
   `gno.land/p/nym-sheik001/governance/v1`.
4. **Config is valid**: the deployment succeeded, which means `init()` ran
   and `ValidateConfig` passed (an invalid config would have failed the
   deployment).
5. **Record the transaction**: note the tx hash, block height, gas used, and
   actual total cost (gas fee + storage deposit) from the deployer balance
   before and after.

## After deployment

Do **not** switch the frontend to guild4. The frontend stays on guild3 until
the migration steps in `MIGRATION.md` are completed and verified. The realm
selector in the app (if implemented) allows previewing guild4, but production
remains guild3.
