# Guild

An on-chain DAO for builders on gno.land. Members join by vouch, propose payouts and polls, vote, and post tavern bounties. Every rule is code, and every decision is public.

## Status (2026-12-07)

| Component | Realm or path | Status |
|---|---|---|
| Production realm | `gno.land/r/nym-sheik001/guild5` | Deployed on Onyx testnet and enabled 2026-12-07. The website uses it. Enable tx `163Z4hbwVuvqByNDmizUBMeoFD2IUS2uh/SGKS++7Rg=`, height 1691046, approver `g1yaee4f2qt8yyzse54wq7r897ndupnvxcyl6adz`. Full on-chain flow passed (see `guild5/TEST_REPORT.md`). |
| Previous realm | `gno.land/r/nym-sheik001/guild3` | Deployed on Onyx testnet. Superseded by guild5. |
| Governance library | `gno.land/p/nym-sheik001/governance/v1` | Deployed on Onyx testnet (block 1615163). Standalone package. Guild does not depend on it. |
| Previous realm | `gno.land/r/nym-sheik001/guild2` | On-chain for history. Superseded by guild3. |
| guild4 | `gno.land/r/nym-sheik001/guild4` | Parked as inert after an accidental broadcast. The path cannot be reused. Not used. |

## Repository layout
- `guild3/`: previous realm, source and tests
- `guild5/`: production realm, with escrowed bounties, a treasury view, and an activity log. Deployed and enabled on Onyx testnet.
- `guild/`: guild2, kept for history
- `guild4/`: parked realm, kept for the record. See `guild4/DEPLOY.md`.
- `p/governance/v1/`: reusable governance package, deployed
- `examples/governance-example/`: example realm that imports the library. Not deployed.
- `web/`: the website (landing page and app)
- `deploy.sh`: deploys a package directory with gnokey
- `SPEC.md`, `CHANGES.md`: guild5 rules and changes from guild3
- `PLAN.md`, `CHANGES_GUILD5.md`: guild5 plan and changes
- `AGENT_TASKS.md`: step-by-step tasks for the build agent
- `TEST_REPORT.md`: where test output and transaction records go

## Rules (guild5)
- **Founding:** the first three members join directly. Then `Join` closes.
- **Vouching:** after founding, an applicant calls `Apply` and needs two vouches from distinct active members. Each member may vouch at most 5 times.
- **Proposals:** `payout`, `signal`, `remove`, and `bounty` (created from a submitted bounty). Each member may have 5 open proposals at once.
- **Voting:** 1,000 blocks. One vote per member per proposal.
- **Quorum:** the greater of 2 and 40% of active members.
- **Passing:** strictly more yes than no, and quorum met.
- **Execution:** once, by anyone, after voting closes.
- **Bounties:** `PostBounty` sends the reward with the call and the realm escrows it. Cancelling a bounty refunds the poster exactly. Payouts draw from the treasury available balance (balance minus escrow).
- **Input:** text uses a character allowlist. Markup and invisible characters are rejected.

Full rules and known limits: `SPEC.md`.

## Website
- `web/index.html`: landing page
- `web/app.html`: app with pages for Dashboard, Proposals, New proposal, Tavern bounties, Members, Rules & docs, and the Governance Library
- Actions are signed in the browser with the Adena wallet (adena.app). The site never sees private keys.

Run locally:
```bash
cd web && python3 -m http.server 8080
```

## Deploying a realm
```bash
./deploy.sh guild3 <key> onyx-1 https://rpc.onyx.testnets.gno.land:443
```
Simulate before any broadcast. Use `-simulate only` with gnokey. Do not rely on omitting `-broadcast`, because it does not prevent broadcasting in gnokey v1.8.1.

## Transactions
Transaction hashes and results are recorded in `TEST_REPORT.md`. Do not cite a hash that is not recorded there.
