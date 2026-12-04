# Guild4 Deployment

## Status: PARKED as inert — NOT live

Guild4 was submitted on 2026-12-04 ~09:36 WAT (tx
`37TQ1BrtbZi0O3ZQqg8gGHEDIc06JoD9gh10ilrSmm0=`, block 1615532,
`success:true`, gas used 62,619,112). It is **not deployed live**. The Onyx
chain's `CodeSubmissionPolicy` had changed from `"permissionless"` to
`"inert"` before the submission, so the package was accepted but stored as a
parked (inert) package, awaiting a package approver's `MsgEnablePackage`.

Verified (2026-12-04): `qpkgmeta_json` returns
`{"status":"inert","creator":"g1yy8rdwhmmqjh7jk4dgqjp62k39h64xjjtf2e2m","height":1615532,"max_deposit":"100000000ugnot","reason":"waiting for a package approver to enable it","pending":true}`.
`qfile` and `qrender` correctly report it absent from the active store — that
is expected for an inert package, not a failure.

**Do not re-submit with `addpkg`.** The path is occupied by the parked
package. The path forward is activation via `enablepkg` (see below), not a
fresh deployment.

Do not run any activation command without explicit approval from Daud.

## How the accidental broadcast happened (do not repeat)

The earlier version of this file said to run the deployment command
"without `-broadcast`" to simulate. **That instruction was wrong and caused
an accidental broadcast.** In gnokey v1.8.1, `-broadcast` defaults to
**true**. Omitting `-broadcast` does **not** prevent broadcasting — the
command simulates and then broadcasts if the simulation succeeds.

> **WARNING: omitting `-broadcast` does NOT prevent broadcasting.**
> The only dry-run that does not broadcast is `-simulate only`.

## Dry-run (simulation) — the correct procedure

Always use `-simulate only`. Never rely on omitting `-broadcast`.

```sh
export GNOROOT=/home/hatch/.gno/src
~/work/gno-run-onyx.sh /home/hatch/.gno/bin/gnokey maketx <subcommand> \
  ... \
  -simulate only \
  -chainid onyx-1 \
  -remote https://rpc.onyx.testnets.gno.land:443 \
  -insecure-password-stdin <key> \
  < <(cat ~/.gnokey-pass; head -1 ~/.gnokey-pass)
```

`-simulate only` performs a dry run and does not broadcast. The simulation
returns `GAS USED` and `OK!` if it would succeed. A simulation does not
deploy anything and does not spend funds.

`-simulate test` (the default) simulates and then broadcasts if the
simulation succeeds. `-simulate skip` skips simulation and broadcasts.

## Fee mechanism — read this before setting -gas-fee

`-gas-fee` is a **flat fee deducted in full** by the ante handler. It is not
`gas_used × gas_price`. The gas used only matters for the out-of-gas check.

The guild4 submission specified `-gas-fee 1000000ugnot` and exactly
1,000,000 ugnot was deducted, even though only 62,619,112 gas was used.
There is no refund of the unused portion. Set `-gas-fee` close to the
expected cost, not 1,000,000, to avoid overpaying. (The earlier version of
this file claimed the fee was `gas_used × ~0.001 ugnot/gas` — that was
wrong.)

The inert submission charge on Onyx is empty (off). The storage deposit is
**not** charged at submit under the inert policy; it is charged at enable.

## Funding status

The deployer address `g1yy8rdwhmmqjh7jk4dgqjp62k39h64xjjtf2e2m` holds
**247,443 ugnot** (verified 2026-12-04 from the chain's ante-handler error
message; it was 1,247,443 before the accidental broadcast, which cost
exactly 1,000,000 ugnot in gas fees).

The storage deposit is charged to the **creator (deployer)** at enable time,
computed as (realm storage bytes created) × 100 ugnot/byte (the Onyx
`StoragePrice`), capped by the stamped `max_deposit` of 100,000,000 ugnot.
Guild4's `init()` creates no realm state, so the expected deposit is
~200,000–500,000 ugnot (a comparable sample package needed 210,200 ugnot),
but the exact figure is only known once `init()` runs.

**Fund the deployer to at least 1,000,000 ugnot before any enable is
attempted** (add the shortfall via the Onyx faucet at
https://faucet.onyx.testnets.gno.land/). If the deployer's balance is below
the required deposit, the enable fails and the package stays parked and
retryable — but the approver's gas fee for the failed attempt is still spent.

## Activation (enablepkg) — the path forward

Guild4 is activated by a package approver, not by the deployer. The
approver must be one of the seven `PkgApprovers` (set by GovDAO Prop #38):

1. `g1yaee4f2qt8yyzse54wq7r897ndupnvxcyl6adz`
2. `g1m0rgan0rla00ygmdmp55f5m0unvsvknluyg2a4`
3. `g1manfred47kzduec920z88wfr64ylksmdcedlf5`
4. `g1ecsuj0q572jr0dhu29q9njtnmw03hyu7tyyvv6`
5. `g19p3yzr3cuhzqa02j0ce6kzvyjqfzwemw3vam0x`
6. `g1xnv893735y5ef0we0e8w3empa55lnvkfcmn3qs`
7. `g1lnkytfqcjwllws63gvf0mv9yt04aswy4y9amhm`

### Approval snapshot

The approver must hash a local copy of the reviewed source with `-pkgdir`.
**Use the four-file approval snapshot, not the `guild4/` source directory.**
The `guild4/` directory also contains `README.md` and `DEPLOY.md`, which are
`.md` files included in the hash — pointing `-pkgdir` at it produces a
different hash and the enable fails.

- Snapshot: `~/workspace/your_files/guild4-approval-snapshot/` (exactly
  `guild4.gno`, `guild4_test.gno`, `gnomod.toml`, `MIGRATION.md`; read-only)
- Package hash (PkgHash): `60bd6b583a855808cef67c4a4fc2457505dc58026c4824f545d9231125d432e4`
- The snapshot's files are byte-identical to commit `59e77d8` and to the
  files embedded in the submission transaction.
- Approval brief: `~/workspace/your_files/guild4-approval-brief.md`

### Activation command

Dry-run first (no broadcast):

```sh
export GNOROOT=/home/hatch/.gno/src
~/work/gno-run-onyx.sh /home/hatch/.gno/bin/gnokey maketx enablepkg \
  -pkgpath gno.land/r/nym-sheik001/guild4 \
  -pkgdir ~/workspace/your_files/guild4-approval-snapshot \
  -pkg-height 1615532 \
  -gas-fee 200000ugnot \
  -gas-wanted 30000000 \
  -chainid onyx-1 \
  -remote https://rpc.onyx.testnets.gno.land:443 \
  -simulate only \
  -insecure-password-stdin <approver key> \
  < <(cat ~/.gnokey-pass; head -1 ~/.gnokey-pass)
```

If the dry-run succeeds, broadcast the same command with `-broadcast`
(omit `-simulate only`).

Notes:
- The signer **must** be a `PkgApprover`. The deployer cannot enable it.
- `-pkgdir` hashes the reviewed source. `-pkg-height 1615532` pins the
  submission block so a re-submission invalidates the approval.
- `-gas-fee 200000ugnot` is the approver's own transaction fee (flat,
  deducted in full). The approver does **not** pay the storage deposit.
- Enable runs the typechecker, then `init()` (which only calls
  `governance.ValidateConfig(40, 2, 1000)` — no fund movement, no state
  creation), then charges the storage deposit to the creator.
- If any step fails, the package stays parked and retryable. Guild3 is
  untouched.

## Prerequisites (for any future addpkg — not the guild4 path)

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
- All tests pass: `gno test ./guild4` (34 tests), `gno lint ./guild4` clean.
- `deploy.sh` as shipped in the repo does **not** work (it prompts for a
  password with no TTY). Use the command above.

## Verification after activation

1. **Package is live**: `qpkgmeta_json` on
   `gno.land/r/nym-sheik001/guild4` should return `"status":"live"`.
2. **Package is queryable**: `qfile` on `gno.land/r/nym-sheik001/guild4`
   should list `gnomod.toml`, `guild4.gno`, `guild4_test.gno`. Note: right
   after activation, queries may return "package not found" for a few
   blocks. This is a propagation delay, not a failure. Wait and retry.
3. **Render works**: `qrender` on the realm should return the empty-guild
   template ("Active members: 0. Quorum: 2 votes.").
4. **Library is linked**: `qfile` on `guild4.gno` should contain the import
   `gno.land/p/nym-sheik001/governance/v1`.
5. **Config is valid**: activation succeeded, which means `init()` ran and
   `ValidateConfig` passed (an invalid config would have failed the
   activation).
6. **Record the transaction**: note the tx hash, block height, gas used, and
   actual storage deposit charged (from the deployer balance before and
   after).

## After activation

Do **not** switch the frontend to guild4. The frontend stays on guild3 until
the migration steps in `MIGRATION.md` are completed and verified. The realm
selector in the app (if implemented) allows previewing guild4, but production
remains guild3.
