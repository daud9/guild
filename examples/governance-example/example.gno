// Package example is a minimal realm that shows how a separate Gno realm
// imports and uses the governance library
// (gno.land/p/nym-sheik001/governance/v1). It keeps its own configuration
// and proposal state; the library only does the deterministic math.
//
// This realm is a local demonstration. It is not deployed to Onyx: it
// exists so `gno test` can prove the import resolves and the library
// calls behave as documented. After the library is published, any realm
// can import it the same way by its on-chain path.
package example

import (
	"strconv"

	"gno.land/p/nym-sheik001/governance/v1"
)

// The realm's own governance configuration. These live in realm state;
// the library never sees them except as arguments.
var (
	memberCount  int64 = 5
	percent      int64 = 40
	minQuorum    int64 = 2
	votingPeriod int64 = 1000
)

// Quorum returns the number of votes required, using the library.
func Quorum() int64 {
	return governance.QuorumNeeded(memberCount, percent, minQuorum)
}

// Decide reports whether a proposal with the given tallies passes.
func Decide(yes, no int64) (bool, string) {
	return governance.Outcome(yes, no, Quorum())
}

// ProposalStatus reports the status of a proposal from explicit inputs.
func ProposalStatus(cancelled, executed bool, deadline, height, yes, no int64) string {
	return governance.Status(cancelled, executed, deadline, height, yes, no, Quorum())
}

// ConfigOK reports whether the realm's configuration is valid.
func ConfigOK() bool {
	governance.ValidateConfig(percent, minQuorum, votingPeriod)
	return true
}

// Render returns a short description of this example realm.
func Render(path string) string {
	return "# Governance example\n\n" +
		"Quorum: " + strconv.FormatInt(Quorum(), 10) + " votes " +
		"(members: " + strconv.FormatInt(memberCount, 10) +
		", percent: " + strconv.FormatInt(percent, 10) +
		", minimum: " + strconv.FormatInt(minQuorum, 10) + ").\n"
}
