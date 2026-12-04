package example

import (
	"testing"

	"gno.land/p/nt/uassert/v0"
)

// These tests prove the example realm can import and call the governance
// library. They run locally against the library source in this repo;
// they are not tests against a deployed package (the package is not
// published yet).
func TestExampleQuorum(t *testing.T) {
	uassert.Equal(t, int64(2), Quorum())
}

func TestExampleDecide(t *testing.T) {
	passed, reason := Decide(3, 0)
	uassert.True(t, passed)
	uassert.Equal(t, "passed", reason)

	passed, reason = Decide(1, 1)
	uassert.False(t, passed)
	uassert.Equal(t, "rejected", reason)

	passed, reason = Decide(1, 0)
	uassert.False(t, passed)
	uassert.Equal(t, "quorum not reached", reason)
}

func TestExampleProposalStatus(t *testing.T) {
	uassert.Equal(t, "open", ProposalStatus(false, false, 100, 50, 0, 0))
	uassert.Equal(t, "passed (ready to execute)", ProposalStatus(false, false, 100, 101, 3, 0))
	uassert.Equal(t, "failed (quorum not reached)", ProposalStatus(false, false, 100, 101, 1, 0))
}

func TestExampleConfigOK(t *testing.T) {
	uassert.True(t, ConfigOK())
}

func TestExampleRender(t *testing.T) {
	out := Render("")
	uassert.Equal(t, "# Governance example\n\nQuorum: 2 votes (members: 5, percent: 40, minimum: 2).\n", out)
}
