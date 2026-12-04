# Guild: a minimal DAO realm for gno.land

A members-only guild realm. Members join by vouch, propose payouts, signal polls, and member removals from the realm treasury, vote yes or no, and anyone can execute a passed proposal after voting closes. Members can also post, claim, and complete bounties in the Tavern.

## Current realm: guild3

`gno.land/r/nym-sheik001/guild3` is the current realm (deployed 2026-12-04, see [Live deployment](#live-deployment)). `guild/` (`guild2`) is kept on-chain and in this repo for history; it is not the live realm. The rules below describe guild3. Full specification: `SPEC.md`. Changes from guild2: `CHANGES.md`.

## Rules
- **Founding:** the first three members join directly with `Join`. After that, `Join` is closed for good.
- **Joining after founding:** an applicant calls `Apply`, then needs vouches from two distinct active members (`Vouch`). Each member may vouch at most 5 times in total.
- **Proposals:** kinds are `payout`, `signal`, `remove`, and `bounty` (bounty payouts are created with `RequestBountyPayout`). Each member may have at most 5 open proposals at once.
- **Voting:** open for 1000 blocks after a proposal is created. One vote per member per proposal.
- **Quorum:** `max(2, ceil(40% of active members))`.
- **Passing:** strictly more yes than no, and quorum met.
- **Execution:** after the voting window closes, once, by anyone. Failed or cancelled proposals cannot execute.
- **Cancel:** the proposer only, before the window closes and before any vote.
- **Tavern bounties:** states `open` → `claimed` → `submitted` → `payout-pending` → `paid`. The poster cannot claim their own bounty. Payouts go through the same vote, quorum, and execute rules as any payout.
- **Input:** titles, descriptions, and submissions use a character allowlist; markup, invisible, and bidi-control characters are rejected. Recipients must be valid `g1…` addresses and cannot be the treasury. Payout amounts and bounty rewards are checked against the treasury balance.

## Layout
- `guild3/gnomod.toml`: package metadata (`gno.land/r/nym-sheik001/guild3`)
- `guild3/guild3.gno`: realm logic and `Render` output
- `guild3/guild3_test.gno`: unit tests (31 tests)
- `guild4/`: the next realm version (Stage B1.5, NOT deployed) — `guild4.gno`, `guild4_test.gno` (34 tests), `gnomod.toml` (`gno.land/r/nym-sheik001/guild4`), `README.md`, `MIGRATION.md`, `DEPLOY.md`. Imports and uses the Governance Library. See [Guild4](#guild4-stage-b15) below.
- `guild/gnomod.toml`, `guild/guild.gno`, `guild/guild_test.gno`: the previous realm (guild2), kept for history
- `p/governance/v1/`: the reusable governance library (Stage B1, deployed) — `governance.gno`, `governance_test.gno` (16 tests), `README.md`, `INTEGRATION.md`, `DEPLOY.md`
- `examples/governance-example/`: a minimal realm showing how to import the library (local demonstration only, not deployed)
- `gnowork.toml`: workspace file so `gno test` resolves the library locally during development
- `deploy.sh`: gnokey deployment script (`./deploy.sh <package-dir> <key> <chain-id> <rpc>`)
- `SPEC.md`, `CHANGES.md`: the guild3 specification and the changes from guild2

## API
| Function | Who | Purpose |
|---|---|---|
| `Join()` | anyone, founding only | become a member (first three) |
| `Apply()` | anyone, after founding | apply for membership |
| `Vouch(applicant)` | members | vouch for an applicant (two admit) |
| `Leave()` | members | deactivate yourself |
| `Propose(kind, title, desc, recipient, amount)` | members | create a proposal, returns ID |
| `Vote(id, yes)` | members | vote once before the deadline |
| `Cancel(id)` | proposer, before any vote | cancel an open proposal |
| `Execute(id)` | anyone | pay out a passed proposal after the deadline, once |
| `PostBounty(title, desc, reward)` | members | post a bounty, returns ID |
| `ClaimBounty(id)` | members (not the poster) | claim an open bounty |
| `SubmitWork(id, submission)` | claimer | submit work for a claimed bounty |
| `RequestBountyPayout(id)` | members | turn a submitted bounty into a payout proposal |
| `CancelBounty(id)` | poster | cancel an unclaimed bounty |
| `ReopenBounty(id)` | poster | reopen a claimed or submitted bounty |
| `Render(path)` | anyone | Markdown view of members, applicants, proposals, and bounties |

## Status
- **Live on Onyx testnet.** guild3 is deployed, the v4 site is deployed, and the full flow (Join, Apply, Vouch, Propose, Vote, Post bounty, Claim, Submit work, Request payout) was tested end-to-end with gnokey and in a real browser with Adena. See [Live deployment](#live-deployment) and [Test transactions](#test-transactions).
- `gno test ./guild3` passes (31 tests). `gno lint ./guild3` is clean.
- **Stage A deployed** (2026-12-04): membership-aware UI, proposal Execute labels, wallet in-flight guard. Production deployment `dpl_u46KgksQHQAMDnAuxW5M4gysLsrd`, main `4e7b569`.
- **Stage B1 (Governance Library) — deployed on Onyx testnet 2026-12-04.** Transaction `qkswRK+IJ8FtQPV0N858JOkzuK2CTcFSbtxVfyahcFo=`, block 1615163, gas used 20,857,813. Actual cost 1,495,200 ugnot (gas fee ~20,858 + storage deposit ~1,474,342); deployer balance 2,742,643 → 1,247,443 ugnot. Verified live: `QuorumNeeded(5, 40, 2)` → `2`, `Outcome(3, 0, 2)` → `true`, `Status(false, false, 100, 101, 3, 0, 2)` → `"passed (ready to execute)"`, `Outcome(1, 1, 2)` → `false`. See [Governance Library](#governance-library-stage-b1).
- **Stage B1.5 (Guild4) — built and tested locally, NOT deployed.** Guild4 (`gno.land/r/nym-sheik001/guild4`) is a new realm built from the guild3 source, importing and using the Governance Library. 34 tests pass (31 ported + 3 new library-integration tests). Dry-run simulation succeeds (gas used 62,619,112). **Deployment is blocked on funding**: the deployer balance (1,247,443 ugnot) is likely insufficient for the estimated cost. Production stays on guild3. See [Guild4](#guild4-stage-b15) and `guild4/DEPLOY.md`.

## Governance Library (Stage B1)

A small, stateless library of deterministic governance calculations for
Gno realms, under `p/governance/v1/`. It holds no state, imports no
realm, and makes no assumption about the caller, the treasury, or
membership. Any realm can import it and call its functions with
explicit inputs; the realm keeps its own storage, authorization, and
payout logic.

- **Package path (published):** `gno.land/p/nym-sheik001/governance/v1` (package name `governance`, version `v1`). Deployed 2026-12-04, transaction `qkswRK+IJ8FtQPV0N858JOkzuK2CTcFSbtxVfyahcFo=`, block 1615163.
- **Exported functions:** `QuorumNeeded`, `Outcome`, `Status`, `ValidateConfig`. Full API reference, import example, versioning, and security notes: `p/governance/v1/README.md`.
- **Tests:** 16 library tests, 0 failures (`gno test ./p/governance/v1`). 5 example-realm tests, 0 failures (`gno test ./examples/governance-example`), proving a separate realm can import and call the library locally.
- **Guild integration:** applied in guild4 (Stage B1.5, not deployed). Guild4
  (`gno.land/r/nym-sheik001/guild4`) imports the library and delegates
  `quorumNeeded()` to `governance.QuorumNeeded()`, `statusOf()` to
  `governance.Status()`, the Execute outcome check to `governance.Outcome()`
  (with the reason mapped to guild3's exact panic messages), and validates its
  config with `governance.ValidateConfig()` in `init()`. Guild3 itself does
  not import the library (its path is immutable). See `guild4/README.md` and
  `p/governance/v1/INTEGRATION.md`.
- **Namespace verified:** the deployer (`g1yy8rdwhmmqjh7jk4dgqjp62k39h64xjjtf2e2m`) is authorized for `nym-sheik001` on Onyx (confirmed on-chain via `r/sys/names.IsAuthorizedAddressForNamespace`), and the exact path was confirmed free before publication.
- **App page:** the Governance Library is in the side menu under "Gno Infrastructure" (`#/governance`), with its package path, API, import example, test status, and deployment status. The page now says "Deployed" with the transaction hash.

### Why /p/ for the library and /r/ for the realm

A `/p/` package is a pure, stateless library: it cannot hold state
between calls and cannot be called directly by users. That is exactly
what deterministic governance math needs — the same inputs always
give the same answer, in any realm, with no storage to keep in sync.
Persistent application state (members, proposals, votes, treasury)
belongs in a `/r/` realm, which owns its storage and authorization.
The library computes; the realm decides and stores.

## Guild4 (Stage B1.5)

Guild4 is the next version of the Guild realm, at
`gno.land/r/nym-sheik001/guild4`. It is built from the guild3 source as the
functional baseline and imports the Governance Library. **It is NOT deployed,
and the production frontend still points at guild3.**

- **What changed:** `quorumNeeded()` delegates to `governance.QuorumNeeded()`,
  `statusOf()` delegates to `governance.Status()`, the Execute outcome check
  uses `governance.Outcome()` (reason mapped to guild3's exact panic messages),
  and `init()` validates the config with `governance.ValidateConfig()`.
  Membership, voting, treasury, bounty, and authorization rules are unchanged.
  Full details: `guild4/README.md`.
- **Tests:** 34 tests pass (31 ported from guild3 + 3 new library-integration
  tests). All other suites still pass: guild3 31, library 16, example 5.
  `gno lint ./guild4` is clean.
- **Migration:** guild4 starts empty. Guild3's state does not transfer
  automatically. See `guild4/MIGRATION.md` for the plan, the current guild3
  state snapshot, what can be reconstructed, what requires explicit migration,
  and the verification checklist before any frontend cutover.
- **Deployment:** see `guild4/DEPLOY.md`. Dry-run simulation succeeds (gas
  used 62,619,112, gas-wanted 70,000,000). **Blocked on funding**: the deployer
  balance (1,247,443 ugnot) is likely insufficient for the estimated total
  cost. Fund the deployer via the Onyx faucet before deploying.
- **Frontend:** the app has a realm selector (guild3 production / guild4
  preview) so guild4 can be previewed when it exists. Production defaults to
  guild3 and `web/config.js` is unchanged.

## Live deployment
- **Site:** https://guild-cyan.vercel.app (Vercel project `guild`; production deployment `dpl_u46KgksQHQAMDnAuxW5M4gysLsrd`, main `4e7b569`)
- **Realm:** `gno.land/r/nym-sheik001/guild3` on Onyx testnet (chain ID `onyx-1`, RPC `https://rpc.onyx.testnets.gno.land:443`)
- **Realm address (treasury):** `g19rl5nxga0jcd6j6ms55tta2qu37h7034lvel7m`
- **Deploy transaction:** `HRK45jR1QzgAndKscCH32PFanB8cCnqECopHTAO97YE=` at block 1613035 (gas used 51,497,277).
- **Treasury:** funded with 10,000 ugnot (`XpsIC3ibDUwD/VkxMIMmVLWidiYm+aU9/kaSY5desTQ=`, block 1613096). After proposal 2 executed, 9,000 ugnot remain (1,000 paid to carol).
- **Members (5):** alice, bob, carol (founders), dave (vouched in), tester (applied and vouched in during the UI test).
- `guild2` (`gno.land/r/nym-sheik001/guild2`) stays on-chain for history. Its rules are documented in `guild/`. The first `guild` realm remains on-chain with uncallable non-crossing functions and is superseded.

## Test transactions
Tested 2026-12-04 with gnokey on the Onyx testnet (chain `onyx-1`). Hashes are base64 as returned by the chain. Gas-wanted was raised to 10,000,000 for guild3 calls (they use up to ~8.6M gas; the 3,000,000 used for guild2 runs out of gas).

| Action | Account | Height | Tx hash (base64) |
|---|---|---|---|
| Deploy guild3 | deployer | 1613035 | `HRK45jR1QzgAndKscCH32PFanB8cCnqECopHTAO97YE=` |
| Fund dave (10 GNOT) | deployer | 1613055 | `/SwAq+71a99E4cwPf9ZeQ92ByxZA4GN9WjOVsbsVkGk=` |
| Join (founder 1) | alice | 1613059 | `itzoYkKIX7c2KQB7dpTgdqLcHGVTj90InzqjrcH0RHY=` |
| Join (founder 2) | bob | 1613061 | `FESNDtAhqMvApi8FP4XN/YowYp4vTswAJzawx5fvvo8=` |
| Join (founder 3) | carol | 1613062 | `x/gdhq6zmb0Mp+VaslJcHgWU8tbn7oe7R2NgT5/bOEI=` |
| Apply | dave | 1613064 | `avGcB6OgxxHqR6jP0yLJoVW71XtGfKtHLTTKNPbHKKE=` |
| Vouch for dave (1st) | alice | 1613065 | `Ng+N9oFo6rNLuCIXyfnHcFuLZv8WA3n47DIjRIA0g+k=` |
| Vouch for dave (2nd, admits dave) | bob | 1613069 | `dr+xjeI6q1cCTULfXj2AbDi/bmkLiRPNRhbeNhLLGic=` |
| Propose signal "Adopt weekly sync" (proposal 1) | alice | 1613072 | `Cl640CYAmIrp7N1amRH0ixelrF6V6oBKrEYVWm6T1ag=` |
| Vote yes (proposal 1) | alice | 1613074 | `dWHVuyoMcTT0tK6rtS9C5bjhwxNSWQ2o9nhgwhU9Bn0=` |
| Vote yes (proposal 1) | bob | 1613076 | `7Wy/NkmbZkujHnRBLmeZmcDVOxgmTbCLPD9RUtbMM0s=` |
| Vote yes (proposal 1) | carol | 1613077 | `Hxo0P6CMD6zwqPx5dSEhDI7xZ58d8U7sXaFcS4yvXPU=` |
| Post bounty "Write docs" (bounty 1, 1000 ugnot) | bob | 1613079 | `qGklgB9C4x7coLpR5po3nO9iBZpE2DOB57mrh6FFH2E=` |
| Claim bounty 1 | carol | 1613080 | `sY5fMy/1HucxPNsy4sUnVooG6j31QR9Vj0cl6w4MTyI=` |
| Submit work (bounty 1) | carol | 1613082 | `OPAACLtFX6wS115RYsFo4i58H7M88cYpeBH3n+nHOMo=` |
| Fund treasury (10,000 ugnot) | deployer | 1613096 | `XpsIC3ibDUwD/VkxMIMmVLWidiYm+aU9/kaSY5desTQ=` |
| Request bounty payout (proposal 2) | alice | 1613098 | `0ylaTHJ9/HlNDRleHsi/8+oFhSN7xf6HcaxAzqsM3D4=` |
| Vote yes (proposal 2) | bob | 1613101 | `bRn+v3V+Ol68x6c+/pdoOEAryTGR8XCMPLzaFA6McZ8=` |
| Vote yes (proposal 2) | carol | 1613102 | `YboVEjbrfYxLncSNTTHWTkuMWYruQWAh5Cewslm1tMY=` |
| Vote yes (proposal 2) | alice | 1613106 | `NQr0wuS6vna6GYJBn8+A0DNzviDbqAox5jgMzeZeA+g=` |
| Execute proposal 1 (signal) | deployer | 1614112 | `J4zBTG6H0Iij/uDyPS/5x110/I2NcVqo3M/tQ75Wesk=` |
| Execute proposal 2 (bounty payout) | deployer | 1614113 | `dS1Xp2q80Mn2RRLuXkR0X8Ctbm6TuD+DAe6W0p/b8fc=` |
| Vouch for tester (2nd, admits tester) | bob | 1613365 | `uNR3R8kqe5RZRg5lEuUJXdq8bLnJD2TFEbyWJQsxha0=` |

- **Request bounty payout with an empty treasury fails as expected:** before the treasury was funded, `RequestBountyPayout` as alice aborted with `reward exceeds treasury balance` (no transaction hash; the call was rejected in simulation).
- **Execute (proposals 1 and 2):** both received 3 yes / 0 no (quorum 2) and were executed by the deployer after their voting windows closed (proposal 1 at block 1614112, proposal 2 at block 1614113). Proposal 2 paid 1,000 ugnot from the realm treasury to carol (treasury 10,000 → 9,000 ugnot; carol's balance 3,090,300 ugnot). Bounty 1's state is `paid` in `Render`. Re-executing either proposal fails with `already executed`.
- **Negative tests (all failed with the exact contract message, no state change):**
  - Propose title `"<b>x</b>"` → `title contains disallowed characters`
  - Propose payout recipient `"bob"` → `invalid recipient address`
  - Vote twice on proposal 1 as alice → `already voted`
  - Join after founding as a non-member → `membership after founding is by vouch: call Apply, then get two vouches`
  - Vouch for yourself as alice → `cannot vouch for yourself`
  - Claim your own bounty as bob (bounty 1) → `poster cannot claim their own bounty`
- **UI test (Adena 1.23.0, local site):** Propose (proposal 3 "UI signal test"), Vote yes on proposal 3, Post bounty (bounty 2 "UI bounty test", 500 ugnot), Apply as tester, Vouch for tester as alice, Claim bounty 2 as tester, Submit work as tester, and Request bounty payout (proposal 4) were all run from the app and verified on-chain by `Render`. The UI Propose transaction hash is `KmeX82Nd3+xaur0hs9TWbTulRwTgpN/kmu/mDy+rNeM=` (block 1613189). The other UI transaction hashes were not recovered from the chain (Onyx has no tx search); the actions are verified by the on-chain state they produced.
- **UI validation (all errored with no transaction and no Adena popup):** markup in a title, an invalid recipient, a zero amount. A non-numeric proposal ID shows "Proposal #abc was not found."
- **Adena notes:** the approval popup renders the realm path and string arguments reversed; the site-passed `gasFee`/`gasWanted` do not match the storage deposit and network fee Adena displays; Adena simulates every transaction before approval and a simulation failure blocks the broadcast (no gas spent). Switching accounts in Adena invalidates the site's establish; reload the page and reconnect. The site's connection can also go stale after a transaction; reload and reconnect if an action fails with "A connection has not been established."

## Using the app
The app lives at `web/app.html` (the landing page is `web/index.html`). It has six pages:

1. **Dashboard** — active members, quorum, open proposals, total paid out, your membership status, and recent proposals.
2. **Proposals** — all proposals with filters (all, open, passed, failed, executed, cancelled). Click a proposal for its detail: votes, quorum, deadline, proposer, amount, and the Vote / Cancel / Execute actions. The Execute button reads "Execute payout" for treasury payouts and "Execute proposal" for other kinds, and is disabled until the proposal has passed.
3. **New proposal** — create a proposal. Switch between the three types: Signal poll (no funds), Payout from treasury (recipient + amount), and Remove a member (pick a member).
4. **Tavern bounties** — post a bounty (title, description, reward), and the bounty list with Claim / Cancel / Reopen / Submit work / Request payout actions depending on state and who you are.
5. **Members** — the member list, pending applicants with their vouch counts and a Vouch button, and membership actions that match your state: Join during founding, Apply after founding, your pending-application status with its vouch count, or Leave if you are a member. Disconnected wallets see a connect prompt instead of actions.
6. **Rules & docs** — the rules in brief and the gnokey command-line equivalent.

To use it:
1. Install [Adena](https://adena.app) and switch it to the **Onyx** testnet (Testnet Mode toggle, then the Onyx row).
2. Open the site and click **Connect Adena**. Approve the establish request in the Adena popup.
3. **Apply for membership** (Members page), then get two existing members to **Vouch** for you. Founders joined directly during the founding phase, which is now closed.
4. **Propose**, **Vote**, **Execute**, and use the **Tavern bounties** as above. Every action is a transaction you approve in Adena.
- The app reads live realm state from the Onyx RPC. If the RPC is unreachable it says so and shows no proposals rather than sample numbers.
- Note: reloading the page can drop the wallet connection; click **Connect Adena** again if the button reverts to "Connect Adena".

## Known limits
- No delegation or token-weighted voting.
- Fixed voting period and quorum formula; not configurable after deployment.
- The treasury holds only what is sent to the realm address; bounties are not escrowed at posting (a bounty payout is checked against the treasury when requested and again at execution).
- The `isId` helper in `web/app.js` is defined but unused (the app uses route-based proposal IDs).

## Checklist before submission
- [x] `gno test ./guild3` passes (31 tests)
- [x] `gno lint ./guild3` is clean
- [x] Set the namespace in `guild3/gnomod.toml` (`gno.land/r/nym-sheik001/guild3`)
- [x] Confirm `gnokey maketx addpkg` flags with `--help`
- [x] Deploy guild3 to testnet and record the realm address and deploy hash
- [x] Run the full flow end-to-end with gnokey (join, apply, vouch, propose, vote, bounty, submit, request payout) and the negative tests
- [x] Test the v4 site locally in Chrome with Adena (all pages, all actions, validation, responsive widths)
- [ ] Record a 2–3 minute demo video
- [x] Add the realm link and the live site link here

## Website

The landing page and app live in `web/`. They're static files with no build step.

- `web/index.html`: landing page
- `web/app.html`: the app shell (sidebar + hash-routed pages)
- `web/app.js`: routing, live realm data (parses `Render`), views, and form validation
- `web/wallet.js`: Adena wallet actions (Connect, Join, Apply, Vouch, Propose, Vote, Execute, bounties) via `window.adena`
- `web/config.js`: realm path (`gno.land/r/nym-sheik001/guild3`) and RPC URL. `useSampleData` is `false`, so the app shows live realm data only.
- `web/styles.css`: design system (ink, parchment, ember, and brass palette; Fraunces and Manrope type)

### Preview locally
```bash
cd web && python3 -m http.server 8080
# open http://localhost:8080 (landing) and http://localhost:8080/app.html (app)
```

### Deploy to GitHub and Vercel
The repo is live at https://github.com/daud9/guild and the Vercel project `guild` is linked to it — pushes to `main` auto-deploy to production (https://guild-cyan.vercel.app). `vercel.json` points the output directory at `web/`, so no build settings are needed. The site is served with a strict Content-Security-Policy (see `vercel.json`); `script-src` includes `'wasm-unsafe-eval'` because Adena's injected script compiles a WebAssembly module.

### Before going live
- Test the menu on a phone-sized screen.
- Check the `gnokey maketx call` examples in the Rules & docs page against your gnokey version.
