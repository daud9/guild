# Guild: a minimal DAO realm for gno.land

A members-only guild realm. Members join, propose payouts from the realm treasury, vote yes or no, and anyone can execute a passed proposal after voting closes.

## Rules
- Anyone can join (open join). Only members can propose and vote.
- One vote per member per proposal.
- Voting is open for `votingPeriodBlocks` (1000) blocks after a proposal is created.
- A proposal passes with a strict yes majority and at least `quorumVotes` (2) total votes.
- Execution sends the payout once, after the deadline.

## Layout
- `guild/gnomod.toml`: package metadata (set your namespace)
- `guild/guild.gno`: realm logic and `Render` output
- `guild/guild_test.gno`: unit tests
- `deploy.sh`: gnokey deployment script

## API
| Function | Who | Purpose |
|---|---|---|
| `Join()` | anyone | become a member |
| `Propose(title, desc, recipient, amount)` | members | create a payout proposal, returns ID |
| `Vote(id, yes)` | members | vote once before the deadline |
| `Execute(id)` | anyone | pay out a passed proposal after the deadline |
| `Render(path)` | anyone | Markdown view of members and proposals |

## Status
- Code reviewed against Gno docs for: `std.GetOrigCaller`, `std.GetHeight`, `std.GetBanker(BankerTypeRealmSend)`, `SendCoins`, `avl.Tree` (`Get`, `Set`, `Iterate`), and the `std` testing helpers (`TestSetOrigCaller`, `TestSkipHeights`, `TestIssueCoins`).
- **Live on Onyx testnet.** The realm is deployed, the site is deployed, and the full wallet flow (Connect, Join, Propose, Vote) was tested end-to-end in a real browser with Adena. See [Live deployment](#live-deployment) and [Wallet-flow test transactions](#wallet-flow-test-transactions).

## Live deployment
- **Site:** https://guild-cyan.vercel.app (Vercel project `guild`, production deployment `dpl_BuQ9NBWEN1omawr6E6CDZHwtbUgM`, commit `17ffcdd`)
- **Realm:** `gno.land/r/nym-sheik001/guild2` on Onyx testnet (chain ID `onyx-1`, RPC `https://rpc.onyx.testnets.gno.land:443`)
- **Treasury:** 999,000 ugnot after proposal 1 paid 1,000 ugnot to carol.
- **Members (5):** tester, carol, alice, bob, and the deployer (joined from the production site, step 8).
- `guild2` is the live realm. A future `guild3` redeploy will add the security fixes (notably sanitizing `Render()` output, which currently writes member-supplied titles and descriptions unsanitized). The first `guild` realm remains on-chain with uncallable non-crossing functions and is superseded.

## Wallet-flow test transactions
Tested 2026-12-04 in a real browser with Adena 1.23.0 (built from source) on the Onyx testnet. Hashes are base64 as returned by the chain; hex equivalents are shown for convenience.

| Action | Account | Height | Tx hash (base64) |
|---|---|---|---|
| Join | tester | 1607976 | `NDc2nqPyjoKxg3h9/5raLPSn/CQnS8R9D985BuDlDJU=` |
| Propose "Test payout" (proposal 2, 1000 ugnot to carol) | tester | 1607998 | `cCRMmpwwcCkRKQ0EJCGNpUQRCZr1HwlRpWllqcFuKjk=` |
| Vote yes (proposal 2) | alice | 1608050 | `x8BkebVeePA6meVyz686Jeh3RIb/6rnKM8SXZ+wPS/w=` |
| Join (from the production site) | deployer | 1612162 | `uwKLc5VgsKBlSAZgx38EPCrKHK9E6NA1hkWfWj8Zh2c=` |

- **Execute (proposal 2) was not demonstrated:** the proposal received only 1 vote (alice yes) against a quorum of 2, so Adena's pre-simulation showed "ERROR: quorum not reached" and the transaction was never broadcast. Proposal 2 is closed, 1 yes / 0 no, not executed. A successful Execute needs a new proposal with 2 votes before its deadline.
- Proposal 1 ("Payout to carol") was executed in v1 (2 yes / 0 no, carol +1,000 ugnot). Its execute tx hash is unrecoverable — the Onyx RPC has tx search disabled.
- Validation checks (all errored with no transaction and no Adena popup): recipient "abc", amount "0", amount "-5", vote/execute id "abc". An empty title is blocked by the browser's native `required` validation before the site's own check runs.
- Adena quirks observed: the approval popup renders the realm path and string arguments reversed; the site-passed `gasFee`/`gasWanted` do not match the storage deposit and network fee Adena displays; Adena simulates every transaction before approval and a simulation failure blocks the broadcast (no gas spent).

## Using the site
1. Install [Adena](https://adena.app) and switch it to the **Onyx** testnet (Testnet Mode toggle, then the Onyx row).
2. Open https://guild-cyan.vercel.app and click **Connect Adena**. Approve the establish request in the Adena popup.
3. **Join the guild** to become a member (anyone can join; it costs a small storage deposit plus a network fee, roughly 0.29 GNOT).
4. **Propose** a payout: title, description, recipient `g1…` address, amount in whole ugnot. The proposal ID is returned on-chain; the dashboard lists it.
5. **Vote** yes or no on a proposal ID before its deadline (1000 blocks after creation).
6. **Execute** a passed proposal after the deadline (strict yes majority, at least 2 total votes). Execution sends the payout once.
- The dashboard reads live realm state from the Onyx RPC. If the RPC is unreachable it says so and shows no proposals rather than sample numbers.
- Note: reloading the page can drop the wallet connection; click **Connect Adena** again if the button reverts to "Connect Adena".

## Known limits
- Open join: anyone can become a member, so there is no Sybil resistance.
- No treasury balance check before proposing; execution fails at the banker call if funds are short.
- Proposals cannot be cancelled or amended.
- Fixed voting period and quorum; not configurable after deployment.
- No delegation or token-weighted voting.

## Checklist before submission
- [x] `gno test ./guild` passes
- [x] Set `<your-namespace>` in `guild/gnomod.toml` (`gno.land/r/nym-sheik001/guild2`)
- [x] Confirm `gnokey maketx addpkg` flags with `--help`
- [x] Deploy to testnet and record the realm address
- [x] Run join, propose, vote, and execute end-to-end with three accounts (join/propose/vote verified; execute blocked by quorum on proposal 2 — see above)
- [ ] Record a 2–3 minute demo video
- [x] Add the realm link and video link here (realm link added; video pending)

## Website

The landing page and dashboard live in `web/`. They're static files with no build step.

- `web/index.html`: landing page, feature menu, rules, dashboard, and docs
- `web/styles.css`: design system (ink, parchment, ember, and brass palette; Fraunces and Manrope type)
- `web/app.js`: mobile menu and dashboard rendering
- `web/wallet.js`: Adena wallet actions (Connect, Join, Propose, Vote, Execute) via `window.adena`
- `web/config.js`: realm path (`gno.land/r/nym-sheik001/guild2`) and RPC URL. `useSampleData` is `false`, so the dashboard shows live realm data only.

### Preview locally
```bash
cd web && python3 -m http.server 8080
# open http://localhost:8080
```

### Deploy to GitHub and Vercel
The repo is live at https://github.com/daud9/guild and the Vercel project `guild` is linked to it — pushes to `main` auto-deploy to production (https://guild-cyan.vercel.app). `vercel.json` points the output directory at `web/`, so no build settings are needed. The site is served with a strict Content-Security-Policy (see `vercel.json`); `script-src` includes `'wasm-unsafe-eval'` because Adena's injected script compiles a WebAssembly module.

### Before going live
- Replace the placeholder copy in `web/index.html` with your guild's name and details.
- Check the `gnokey maketx call` examples in the Docs section against your gnokey version.
- Test the menu on a phone-sized screen.
