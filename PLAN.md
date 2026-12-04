# Guild: plan to the December 18 deadline

## Decisions
- **New realm: guild5** at `gno.land/r/nym-sheik001/guild5`. guild4's path is occupied by a parked package and cannot be redeployed. guild5 is not an upgrade of guild4.
- **Governance library: bypassed in the realm.** guild5 copies the quorum and outcome logic, so it doesn't depend on an approver. The library stays live as a standalone package. Keep it as a showcase, not a dependency. If an approver is found later, guild5 can switch to it in a future version.
- **Production stays on guild3** until guild5 passes the full flow on Onyx.

## Built in guild5 (contract)
| Feature | Status | Notes |
|---|---|---|
| Escrowed bounty rewards | Written, not compiled | Reward is sent with PostBounty and held until paid or refunded. Cancelling refunds the poster. |
| Payouts exclude escrow | Written, not compiled | Fixes a real flaw in guild3: payouts could spend escrowed funds. |
| Treasury view | Written, in Render | Balance, escrowed amount, available amount. |
| Activity log | Written, in Render | Last 20 events: joins, proposals, votes, executions, bounty actions. Replaces the "Event Explorer." |
| Quorum and outcome logic | Copied into the realm | No library import. |

## Dropped (say so in the submission)
- **Connected Realms, Realm Explorer, Cross-realm workspace:** too large for 13 days, and none is needed for a working governance app. Remove the "SOON" items from the sidebar.
- **Event Explorer:** replaced by the activity log in Render.
- **Treasury & Escrow:** replaced by the treasury section, plus a site page.

## Open verification items (marked VERIFY in code)
1. `runtime.OriginSend()` returns ugnot sent with a call.
2. `testing.SetOriginSend` exists for unit tests.
3. `runtime.CurrentRealm().Address()` works in Render.
4. `banker.NewBanker` and `SendCoins` as used in guild3.

## Schedule (13 days)
- **Dec 5–7:** compile and test guild5. Fix errors. Report the `gno test` output.
- **Dec 8:** fund the deployer, run `gnokey maketx addpkg -simulate only` for guild5, then deploy. Verify the realm on the explorer.
- **Dec 9–11:** site work: treasury and activity pages, escrow display on bounties, membership-aware buttons, execution label fix, transaction feedback, reconnect handling. Remove "SOON" items and the guild4 selector.
- **Dec 12:** Adena tests. Include the argument-order check: a payout with a distinct recipient and amount, compared with the explorer.
- **Dec 13:** full flow on guild5 (apply, vouch, propose, vote, execute, post with escrow, claim, submit, request, execute, cancel with refund). Record hashes.
- **Dec 14:** responsive and accessibility pass. Fix layout issues at 390px.
- **Dec 15:** update README and SPEC to match the deployed state.
- **Dec 16:** freeze code. Only fix blocking bugs.
- **Dec 17:** record the demo video and prepare the submission.
- **Dec 18:** deadline (around 10 AM KST).

## Deployment requirements
- Fund the deployer first. The current balance is about 1.25 GNOT, which probably isn't enough.
- guild5 imports nothing from the parked governance package, so it needs no approver.
- Simulate with `-simulate only` before any broadcast. Never omit `-broadcast` and assume it's a dry run.
