# Governance example realm

A minimal realm that shows how a separate Gno realm imports and uses
the governance library (`gno.land/p/nym-sheik001/governance/v1`). It
keeps its own configuration and proposal state; the library only does
the deterministic math.

## What it does

- `Quorum()` — the number of votes required, via `governance.QuorumNeeded`.
- `Decide(yes, no)` — whether a proposal passes, via `governance.Outcome`.
- `ProposalStatus(...)` — the proposal status string, via `governance.Status`.
- `ConfigOK()` — validates the realm's configuration via `governance.ValidateConfig`.
- `Render(path)` — a short description showing the current quorum.

## How it resolves the import locally

The realm imports the library by its on-chain path
(`gno.land/p/nym-sheik001/governance/v1`). During local development
the import resolves from this repository, not from the chain, because
the repo root carries a `gnowork.toml` workspace file. After the
library is published, the same import resolves from the chain and no
workspace file is needed.

## Tests

```bash
gno test .
```

5 tests, 0 failures. They run locally against the library source in
this repo. They are not tests against a deployed package — the library
is not published yet.

## Deployment

This realm is a local demonstration only. It is not deployed to Onyx
and is not meant to be. It exists to prove the import works and to
show other developers the exact import pattern.
