# Guild realm spec (guild5)

## Roles
- **Founder:** one of the first three members, who joined directly with `Join`.
- **Member:** an active member, admitted by founding or by vouch. Members can propose, vote, post and claim bounties, vouch for applicants, and leave.
- **Applicant:** anyone who has called `Apply` and is waiting for vouches.
- **Non-member:** can call `Execute` on a passed proposal and read the realm.
- **Admin:** none. There is no owner, pause, or upgrade path. Governance is the only way to change membership or spend the treasury.

## Membership
- **Founding phase:** until the third member joins, anyone can call `Join`. After that, `Join` is closed for good, even if members later leave.
- **After founding:** an applicant calls `Apply`. Two distinct active members must call `Vouch` for them. The second vouch admits them.
- **Vouch limit:** each member may vouch at most 5 times in total.
- **Leave:** deactivates the caller. Past votes still count. A former member rejoins by applying again, which needs fresh vouches.

## Proposal kinds
| Kind | Purpose | Funds move? |
|---|---|---|
| `payout` | Pays ugnot from the treasury to a recipient | Yes, once |
| `signal` | Non-binding poll | No |
| `remove` | Deactivates one active member | No |
| `bounty` | Pays a bounty's reward to its claimer, created by `RequestBountyPayout` | Yes, once |

## Tavern bounties
Bounty states: `open` → `claimed` → `submitted` → `payout-pending` → `paid`.
- **PostBounty:** a member posts a title, description, and reward, and sends exactly the reward in ugnot with the call. The realm escrows the reward, so the funds are held from posting until payout or cancellation. A PostBounty that sends no funds, or the wrong amount, is rejected.
- **ClaimBounty:** another member claims an open bounty. The poster cannot claim their own.
- **SubmitWork:** the claimer submits a link or note, within the same character rules as other text.
- **RequestBountyPayout:** any member turns a submitted bounty into a payout proposal. The reward is already escrowed, so the payout draws on the escrowed amount.
- **Vote and execute:** the bounty pays out through the same vote, quorum, and execute rules as any payout.
- **Escape hatches:** the poster can cancel an unclaimed bounty, or reopen a claimed or submitted one if the claimer stops responding. Cancelling a bounty refunds the poster exactly the escrowed reward. Cancelling a bounty proposal before any vote returns the bounty to `submitted`.

## Treasury
The realm holds the treasury at its own address. Render reports three figures:
- **Balance:** total ugnot held by the realm.
- **Escrowed for open bounties:** the sum of the rewards of all open, claimed, submitted, and payout-pending bounties. This amount is locked and cannot be spent on other payouts.
- **Available for payouts:** balance minus escrowed. This is what a payout proposal may spend.
- A payout (including a bounty payout) must not exceed the available balance when proposed and again when executed.

## Activity log
Render lists the latest 20 activity events (joins, applications, vouches, proposals, votes, executions, bounty posts, claims, submissions, cancellations, refunds). Older events scroll off the list; the on-chain transaction records remain the source of truth.

## Rules
- **Voting window:** 1,000 blocks from creation.
- **Quorum:** `max(2, ceil(40% of active members))`.
- **Passing:** strictly more yes than no, and quorum met.
- **Execution:** after the window closes, once, by anyone. Failed or cancelled proposals cannot execute.
- **Cancel:** the proposer only, before the window closes and before any vote.
- **Open proposals:** each member may have at most 5 open proposals at once.

## Input rules
- **Titles and descriptions:** titles 1–120 bytes, descriptions 0–500 bytes.
- **Submissions:** 1–300 bytes.
- **Allowed characters:** ASCII letters, digits, space, and `. , ! ? ' " ( ) - : & / + @ % $ ; =`. Non-ASCII letters are allowed. Markdown and HTML characters are rejected, as are invisible and bidi-control characters.
- **Limitation:** submission links cannot contain underscores (`_`) or `#`. Use a URL shortener if needed.
- **Payout recipient:** a `g1…` address, not the treasury itself.
- **Payout amount:** positive, and no more than the treasury available balance (balance minus escrow) when proposed and again when executed.

## Events
`MemberJoined`, `MemberLeft`, `Applied`, `Vouched`, `ProposalCreated`, `ProposalCancelled`, `VoteCast`, `ProposalExecuted`, `BountyPosted`, `BountyClaimed`, `WorkSubmitted`, `BountyReopened`, `BountyCancelled`, `BountyPayoutRequested`.

## Known limits
- Vouching limits sybil attacks but does not stop a determined group of members from vouching in friends. The vouch cap and the quorum rule are the only checks.
- Quorum is a percentage of active members at execution time, so a proposal can pass or fail depending on who has joined or left by then.
- A remove proposal can target a member who then votes on it; the removal still counts.
- No vote weighting and no delegation.
- Bounty rewards are escrowed at posting, so the reward is held while the bounty is open, but the payout still needs a vote, so a bounty's claimer depends on members voting in favour.
- Realm `guild3` keeps its unescrowed bounties and its own rules. It is the previous realm, kept for history. Realm `guild2` keeps its unsanitized titles and fixed rules. It is kept for history only.

## Verification status
- guild5 is the production realm and is deployed on Onyx testnet.
- Test results are recorded in TEST_REPORT.md. Do not treat any claim here as verified until that file contains the `gno test` output.
