# guild3 changes from guild2

## Security
- Titles, descriptions, and bounty submissions use a character allowlist. Markup can't reach `Render()`.
- Invisible and bidi-control characters are rejected.
- Length limits on titles, descriptions, and submissions.

## Money
- Treasury balance checked when a payout is proposed and again when it executes.
- Recipients must be valid addresses and can't be the treasury.
- Bounty rewards are checked against the treasury when a payout is requested.

## Membership: vouch-based joining (new)
- Open join only during founding (first three members). After that, `Join` is closed for good.
- Applicants call `Apply`, then need two distinct active members to `Vouch` for them.
- Vouch cap of 5 per member.
- Leave and rejoin. Rejoining needs fresh vouches.

## Tavern bounties (new)
- Post, claim, submit, and reopen or cancel. A poster can't claim their own bounty.
- Payouts go through the same vote, quorum, and execute rules as any other payout.
- Cancelling a bounty proposal before voting returns the bounty to submitted.

## Governance
- Quorum scales with active members (40%, minimum 2).
- Proposal kinds: payout, signal poll, remove member, and bounty.
- Proposers can cancel before any vote.
- Per-member limit of 5 open proposals.

## Observability
- Events emitted for membership, vouching, proposals, votes, and bounties.
- `Render()` shows members, proposals, status and outcome, and bounties.

## Tests
- 31 tests, up from 7. They cover sanitization, limits, leave, cancel, signal polls, remove-member, the proposal limit, vouching, the vouch cap, the bounty lifecycle, and the treasury checks.
- Each test resets state, so results don't depend on order.
- The bounty payout happy path is covered by the live end-to-end test on Onyx, not by unit tests.
