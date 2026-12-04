# Agent tasks: Guild, December 4 to December 18

Work in the repository root. Report after each step with exact command output or the exact error. Do not skip steps. Do not invent values. If a step fails twice, stop and report.

## Rules
- Production is guild3. Do not change guild3's rules or redeploy it.
- Never reuse the path `gno.land/r/nym-sheik001/guild4`. It is occupied.
- Never run `enablepkg`, and never activate anything without explicit approval.
- Never broadcast a deployment without first running it with `-simulate only`.
- Never commit secrets: keys, mnemonics, or password files.
- Never push `web/` changes to `main` that point at a realm not yet deployed.
- Every claim in the README, SPEC, and site must match `TEST_REPORT.md`.

## 1. Compile and test
1. `gno test ./guild3 -v`, `gno test ./guild5 -v`, `gno test ./p/governance/v1 -v`
2. `gno lint` on each package.
3. Fix compile errors only where the code uses an API marked `VERIFY`. Report each fix.
4. Paste all output into `TEST_REPORT.md`.

## 2. Deploy guild5 (after funding)
1. Confirm the deployer balance is enough. Report the balance.
2. `./deploy.sh guild5 <deployer> onyx-1 https://rpc.onyx.testnets.gno.land:443` with `-simulate only` first.
3. Only after the simulation succeeds, broadcast. Record the hash and block in `TEST_REPORT.md`.

## 3. Full flow on guild5
Run each step with gnokey and record the hash and result:
join, apply, vouch twice, signal proposal, vote, post a funded bounty, claim, submit, request payout, vote, execute, execute again (must fail), cancel an open bounty (must refund).

## 4. Website
1. Point `web/config.js` at guild5 only after step 3 passes. Otherwise leave it on guild3.
2. Test in Chrome with Adena at 1440px, 900px, and 390px. Check the console for errors and CSP violations.
3. Run an Adena transaction with a distinct recipient and amount. Compare the popup with the explorer and record the result.

## 5. Publish
1. Work on a branch, push, and deploy a Vercel preview.
2. Merge to `main` only after steps 1 to 4 pass and `TEST_REPORT.md` is complete.

## Report back
Send: test output, deployment hashes, the full-flow table, the Adena check result, and the Vercel preview and production URLs.
