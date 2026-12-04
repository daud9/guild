# governance/v1

A small, stateless library of deterministic governance calculations for
Gno realms. It holds no state, imports no realm, and makes no assumption
about the caller, the treasury, or membership. Any realm can import it
and call its functions with explicit inputs; the realm keeps its own
storage, authorization, and payout logic.

## Package path

```
gno.land/p/nym-sheik001/governance/v1
```

Package name: `governance`. The `/v1` suffix is the version. The path
is immutable once published; breaking changes go in a new versioned
path (for example, `.../governance/v2`). See [Versioning](#versioning).

## Why /p/

A `/p/` package is a pure, stateless library: it cannot hold state
between calls and cannot be called directly by users. That is exactly
what deterministic governance math needs — the same inputs always give
the same answer, in any realm, with no storage to keep in sync.
Persistent application state (members, proposals, votes, treasury)
belongs in a `/r/` realm, which owns its storage and authorization.
The library computes; the realm decides and stores.

## API

All functions take explicit inputs and panic on invalid input with a
message naming the bad input. There are no error returns: a realm
should validate its configuration once (with `ValidateConfig`) and
treat a panic as a bug, not a user error.

### QuorumNeeded(memberCount, percent, minQuorum int64) int64

Returns the number of votes required for a proposal to reach quorum:
`max(minQuorum, ceil(memberCount*percent/100))`.

- `QuorumNeeded(5, 40, 2)` → `2`
- `QuorumNeeded(10, 40, 2)` → `4`
- `QuorumNeeded(6, 40, 2)` → `3` (2.4 rounds up)
- `QuorumNeeded(1, 40, 2)` → `2` (the minimum applies)

Panics if `memberCount` is negative, `percent` is outside 1..100, or
`minQuorum` is below 1.

### Outcome(yes, no, quorum int64) (passed bool, reason string)

Reports whether a proposal passes, given the yes/no tallies and the
quorum that was required. Returns `(true, "passed")` only when quorum
is met and yes strictly exceeds no. Otherwise returns `false` with a
reason:

- `"quorum not reached"`: `yes+no` is below quorum.
- `"rejected"`: quorum is met but yes does not exceed no. Tied votes
  and fewer yes than no both reject.

Panics if `yes` or `no` is negative, or if `quorum` is below 1.

### Status(cancelled, executed bool, deadline, height, yes, no, quorum int64) string

Returns the human-readable status of a proposal from explicit inputs,
using the same rules as the Guild realm:

- `"cancelled"`: the proposal was cancelled.
- `"executed"`: the proposal was already executed.
- `"open"`: the current height is at or before the voting deadline.
- `"failed (quorum not reached)"`: voting closed with fewer total
  votes than quorum.
- `"failed (rejected)"`: voting closed with quorum met but yes not
  exceeding no.
- `"passed (ready to execute)"`: voting closed, quorum met, and yes
  strictly exceeds no.

Panics if `deadline` or `height` is negative, if `yes` or `no` is
negative, or if `quorum` is below 1.

### ValidateConfig(percent, minQuorum, votingPeriod int64)

Panics if a governance configuration is invalid, so a realm can check
its parameters once (for example, at deployment) and fail loudly
instead of governing with a broken rule:

- `percent` must be between 1 and 100.
- `minQuorum` must be at least 1.
- `votingPeriod` must be positive (in blocks).

## Import example

```go
package myrealm

import (
	"gno.land/p/nym-sheik001/governance/v1"
)

var (
	memberCount  int64 = 5
	percent      int64 = 40
	minQuorum    int64 = 2
	votingPeriod int64 = 1000
)

func Quorum() int64 {
	return governance.QuorumNeeded(memberCount, percent, minQuorum)
}

func Decide(yes, no int64) (bool, string) {
	return governance.Outcome(yes, no, Quorum())
}

func ProposalStatus(cancelled, executed bool, deadline, height, yes, no int64) string {
	return governance.Status(cancelled, executed, deadline, height, yes, no, Quorum())
}
```

A complete working example is in `examples/governance-example/` in the
Guild repository. It is a local demonstration only and is not deployed.

## Tests

Run from this directory:

```bash
gno test .
```

16 tests, 0 failures. Coverage: normal approval and rejection,
quorum reached and not reached, threshold boundaries, tied votes,
zero participation, invalid configuration, expired and active voting
periods, integer and rounding edge cases, and cross-function
consistency (the three functions agree with each other).

The example realm has 5 tests of its own (`gno test` in
`examples/governance-example/`). Those tests run locally against the
library source in this repo via the workspace `gnowork.toml`; they
are not tests against a deployed package.

## Deployment status

**Deployed on Onyx testnet, 2026-12-04.** Transaction
`qkswRK+IJ8FtQPV0N858JOkzuK2CTcFSbtxVfyahcFo=`, block 1615163, gas
used 20,857,813. The package resolves on-chain and its functions
return correct results when queried (`QuorumNeeded(5, 40, 2)` → `2`,
`Outcome(3, 0, 2)` → `true`, `Status(false, false, 100, 101, 3, 0, 2)`
→ `"passed (ready to execute)"`, `Outcome(1, 1, 2)` → `false`).

Actual cost: 1,495,200 ugnot total (gas fee ~20,858 ugnot plus a
storage deposit of ~1,474,342 ugnot for the package files). Deployer
balance went from 2,742,643 to 1,247,443 ugnot.

The package is immutable now. Any change goes in a new versioned
path (`.../governance/v2`). Guild integration (replacing
`quorumNeeded()` and `statusOf()` with library calls) is the next
step; see `INTEGRATION.md`.

## Versioning

- `v1` is the first published version. It is frozen once deployed.
- A breaking change (a removed or redefined function, a changed
  return value, a new panic case) goes in `v2` under a new path.
- A backwards-compatible addition (a new function that does not
  change existing behavior) may be added to `v1` only before
  publication. After publication, additions go in a new version.
- Consumers pin the version in their import path, so `v1` keeps
  working exactly as published even after `v2` exists.

## Security and compatibility

- The library has no state, no caller identity, and no authorization
  assumptions. It cannot move funds, change membership, or execute a
  proposal. The calling realm owns all of those decisions.
- It accepts no executable policy code and no callbacks.
- All inputs are validated by panicking on out-of-range values, so a
  realm cannot silently govern with a broken configuration.
- The functions are pure and deterministic: the same inputs always
  give the same output, so results are reproducible in tests and in
  any realm that imports the library.
- Compatible with Gno v1.8.1 (language version `0.9`). The library
  uses only the standard library and no realm imports, so it can be
  imported by any realm or pure package.
