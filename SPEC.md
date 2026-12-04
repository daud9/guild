# Guild realm spec (guild3)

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
- **PostBounty:** a member posts a title, description, and reward. No funds are locked at posting, so a bounty can be posted before the treasury is funded.
- **ClaimBounty:** another member claims an open bounty. The poster cannot claim their own.
- **SubmitWork:** the claimer submits a link or note, within the same character rules as other text.
- **RequestBountyPayout:** any member turns a submitted bounty into a payout proposal. The reward must be covered by the treasury.
- **Vote and execute:** the bounty pays out through the same vote, quorum, and execute rules as any payout.
- **Escape hatches:** the poster can cancel an unclaimed bounty, or reopen a claimed or submitted one if the claimer stops responding. Cancelling a bounty proposal before any vote returns the bounty to `submitted`.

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
- **Payout amount:** positive, and no more than the treasury balance when proposed and again when executed.

## Events
`MemberJoined`, `MemberLeft`, `Applied`, `Vouched`, `ProposalCreated`, `ProposalCancelled`, `VoteCast`, `ProposalExecuted`, `BountyPosted`, `BountyClaimed`, `WorkSubmitted`, `BountyReopened`, `BountyCancelled`, `BountyPayoutRequested`.

## Known limits
- Vouching limits sybil attacks but does not stop a determined group of members from vouching in friends. The vouch cap and the quorum rule are the only checks.
- Quorum is a percentage of active members at execution time, so a proposal can pass or fail depending on who has joined or left by then.
- A remove proposal can target a member who then votes on it; the removal still counts.
- No vote weighting and no delegation.
- Bounty rewards are approved by vote, not automatically, so a bounty's claimer depends on members voting in favour.
- Realm `guild2` keeps its unsanitized titles and fixed rules. It is kept for history only.

## Verification status
- Written against the APIs used by the deployed `guild2`: `realm` and `cross`, `cur.Previous()`, `banker.NewBanker`, `avl.Tree`, `runtime.ChainHeight`, and the `uassert` and `testing` helpers.
- **Compiled and tested 2026-12-04 on the Onyx toolchain (Gno v1.8.1, Go 1.25.9):** `gno test ./guild3` passes (31 tests), `gno lint ./guild3` is clean. Deployed to Onyx testnet the same day (tx `HRK45jR1QzgAndKscCH32PFanB8cCnqECopHTAO97YE=`, block 1613035); the full flow was verified on-chain with gnokey and in a real browser with Adena (see README.md "Test transactions").
- **Guild4 (Stage B1.5, 2026-12-04):** a new realm version built from the guild3
  source, importing the Governance Library. `gno test ./guild4` passes (34
  tests: 31 ported + 3 library-integration tests), `gno lint ./guild4` is clean.
  Guild4 is **not deployed**; the production realm remains guild3. The rules in
  this spec describe both guild3 and guild4 (they are identical except that
  guild4's quorum, status, and outcome calculations delegate to the library).
  See `guild4/README.md`, `guild4/MIGRATION.md`, and `guild4/DEPLOY.md`.
- Items checked during that work, all confirmed:
  - `chain.Emit` signature matches `Emit(typ string, attrs...string)`; the code calls `chain.Emit(evt, kv...)`.
  - `banker.BankerTypeReadonly` and its `GetCoins` method both exist. One fix was needed: `treasuryUgnot` used `banker.NewBanker(banker.BankerTypeReadonly)`, but v1.8.1 `NewBanker` takes `(BankerType, realm)` and panics on Readonly, so it now uses `banker.NewReadonlyBanker()`. `Execute` already used `NewBanker(BankerTypeRealmSend, cur)` correctly.
  - `strconv.FormatBool` exists.
  - `avl.Tree{}` zero value works for resetting state in tests.
  - `string(rune(...))` works in `TestVouchLimitPerMember`.
  - `unsafe.CurrentRealm()` exists (used in the final test to capture the realm address).
