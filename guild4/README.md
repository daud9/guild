# Guild4

Guild4 is the second version of the Guild realm, at
`gno.land/r/nym-sheik001/guild4`. It is built from the guild3 source as the
functional baseline, with one deliberate change: its quorum, outcome, and
status calculations delegate to the deployed Governance Library
(`gno.land/p/nym-sheik001/governance/v1`) instead of duplicating the logic
locally.

## Status: NOT deployed

Guild4 is built and tested locally. It has **not** been deployed to Onyx and
the production frontend still points at guild3. Do not deploy guild4 or
switch the frontend without explicit approval. See `DEPLOY.md` for the
deployment procedure and the funding blocker.

## What changed from guild3

| Area | guild3 | guild4 |
|---|---|---|
| Module path | `gno.land/r/nym-sheik001/guild3` | `gno.land/r/nym-sheik001/guild4` |
| Package name | `guild3` | `guild4` |
| Quorum calculation | Local formula | `governance.QuorumNeeded()` |
| Proposal status | Local switch | `governance.Status()` |
| Execute outcome check | Local comparisons | `governance.Outcome()` (reason mapped to guild3's panic messages) |
| Config validation | None | `governance.ValidateConfig()` in `init()` |
| Membership, voting, treasury, bounties, authorization | — | Unchanged |

## Governance Library integration

The library is imported as:

```go
governance "gno.land/p/nym-sheik001/governance/v1"
```

Call sites (all in `guild4.gno`):

1. **`init()`** — `governance.ValidateConfig(quorumPercent, minQuorum,
   votingPeriodBlocks)`. Validates the hardcoded config at deployment. If the
   constants were ever edited to an invalid value, deployment fails loudly
   instead of governing with a broken rule.
2. **`quorumNeeded()`** — `governance.QuorumNeeded(memberCount,
   quorumPercent, minQuorum)`. The library's formula is identical to guild3's
   local formula: `max(minQuorum, ceil(memberCount*percent/100))`. The library
   adds panics for invalid inputs, which cannot occur here (memberCount is
   never negative, percent and minimum are validated constants).
3. **`statusOf()`** — `governance.Status(p.Cancelled, p.Executed, p.Deadline,
   runtime.ChainHeight(), p.YesVotes, p.NoVotes, quorumNeeded())`. The
   library uses the same check order and the same status strings as guild3:
   "cancelled", "executed", "open", "failed (quorum not reached)", "failed
   (rejected)", "passed (ready to execute)".
4. **`Execute()`** — `governance.Outcome(p.YesVotes, p.NoVotes,
   quorumNeeded())`. The library returns `(passed, reason)` where reason is
   "passed", "quorum not reached", or "rejected". Guild4 maps the reason to
   guild3's exact panic messages: "quorum not reached" is identical, and
   "rejected" (quorum met, yes does not exceed no) maps to "proposal did not
   pass". The condition is the same; only the library's word differs, so it
   is translated here rather than changing the on-chain error. This preserves
   the exact error strings the tests assert.

### Semantic comparison (verified)

Before replacing any logic, the library semantics were compared with guild3's
implementation:

- **Quorum rounding**: identical. Both use `(n*p + 99)/100` (ceiling division
  for non-negative integers) with a floor at `minQuorum`.
- **Minimum quorum**: identical. Both enforce `minQuorum` as a floor.
- **Strict majority and tied votes**: identical. Both require yes to strictly
  exceed no; tied votes reject.
- **Voting deadlines and chain-height comparisons**: identical. Both treat
  `height <= deadline` as "open" and `height > deadline` as closed.
- **Cancelled and executed proposals**: identical. Both check cancelled first,
  then executed, before the deadline.
- **Invalid configuration**: the library panics on invalid config; guild3 had
  no runtime validation. Guild4 adds the `ValidateConfig` call in `init()` so
  invalid config fails at deployment, not at runtime.

No semantic mismatch was found. If one had been found, that replacement would
have been stopped and documented rather than silently changing behavior.

### What the library does NOT do

The library calculates outcomes; it does not authorize or execute
transactions. Guild4 keeps all of its own authorization checks (direct caller
verification, membership checks, proposer checks), treasury checks (balance
validation before payout), and execution rules (mark executed before transfer).
The library is a calculator, not a gatekeeper.

## Tests

Guild4 has 34 tests (31 ported from guild3, unchanged in behavior, plus 3
new library-integration tests):

- `TestLibraryQuorumMatchesGuild3` — quorum via the library matches guild3's
  formula for 0, 1, 2, 3, 5, 10, and 25 members.
- `TestLibraryStatusStrings` — status via the library returns all six status
  strings with the correct check order.
- `TestExecutePreservesGuild3Messages` — Execute still panics with guild3's
  exact messages ("quorum not reached", "proposal did not pass") even though
  the outcome is evaluated by the library.

Run all tests from the repo root:

```sh
export GNOROOT=/home/hatch/.gno/src
gno test ./guild4 ./guild3 ./p/governance/v1 ./examples/governance-example ./guild
```

Expected: guild4 34 pass, guild3 31 pass, library 16 pass, example 5 pass,
guild (v2) pass. `gno lint ./guild4` is clean.

## Migration

See `MIGRATION.md`. In short: guild4 starts empty. Guild3's state does not
transfer automatically. Membership is re-established by the same people
repeating the same actions (Join, Apply, Vouch). Open proposals and bounties
in guild3 must be resolved before cutover. Treasury funds move only through a
passed guild3 payout proposal. The frontend stays on guild3 until every
verification check passes.

## Deployment

See `DEPLOY.md`. Do not deploy without explicit approval. There is a funding
blocker: the deployer balance (1,247,443 ugnot) is likely insufficient for the
estimated deployment cost (see DEPLOY.md for the estimate).
