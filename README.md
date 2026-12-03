# Guild: a minimal DAO realm for gno.land

A members-only guild realm. Members join, propose payouts from the realm treasury, vote yes or no, and anyone can execute a passed proposal after voting closes.

## Rules
- Anyone can join (open join). Only members can propose and vote.
- One vote per member per proposal.
- Voting is open for `votingPeriodBlocks` (1000) blocks after a proposal is created.
- A proposal passes with a strict yes majority and at least `quorumVotes` (2) total votes.
- Execution sends the payout once, after the deadline.

## Layout
- `guild/gnomod.toml`: package metadata (set your namespace)
- `guild/guild.gno`: realm logic and `Render` output
- `guild/guild_test.gno`: unit tests
- `deploy.sh`: gnokey deployment script

## API
| Function | Who | Purpose |
|---|---|---|
| `Join()` | anyone | become a member |
| `Propose(title, desc, recipient, amount)` | members | create a payout proposal, returns ID |
| `Vote(id, yes)` | members | vote once before the deadline |
| `Execute(id)` | anyone | pay out a passed proposal after the deadline |
| `Render(path)` | anyone | Markdown view of members and proposals |

## Status
- Code reviewed against Gno docs for: `std.GetOrigCaller`, `std.GetHeight`, `std.GetBanker(BankerTypeRealmSend)`, `SendCoins`, `avl.Tree` (`Get`, `Set`, `Iterate`), and the `std` testing helpers (`TestSetOrigCaller`, `TestSkipHeights`, `TestIssueCoins`).
- **Not yet compiled, tested, or deployed.** Run `gno test ./guild` first.

## Known limits
- Open join: anyone can become a member, so there is no Sybil resistance.
- No treasury balance check before proposing; execution fails at the banker call if funds are short.
- Proposals cannot be cancelled or amended.
- Fixed voting period and quorum; not configurable after deployment.
- No delegation or token-weighted voting.

## Checklist before submission
- [ ] `gno test ./guild` passes
- [ ] Set `<your-namespace>` in `guild/gnomod.toml`
- [ ] Confirm `gnokey maketx addpkg` flags with `--help`
- [ ] Deploy to testnet and record the realm address
- [ ] Run join, propose, vote, and execute end-to-end with three accounts
- [ ] Record a 2–3 minute demo video
- [ ] Add the realm link and video link here

## Website

The landing page and dashboard live in `web/`. They're static files with no build step.

- `web/index.html`: landing page, feature menu, rules, dashboard, and docs
- `web/styles.css`: design system (ink, parchment, ember, and brass palette; Fraunces and Manrope type)
- `web/app.js`: mobile menu and dashboard rendering
- `web/config.js`: realm path. Until you set it, the dashboard shows labeled sample data, never live numbers.

### Preview locally
```bash
cd web && python3 -m http.server 8080
# open http://localhost:8080
```

### Deploy to GitHub and Vercel
1. Create a GitHub repo and push the project (the included `.gitignore` excludes local artifacts):
   ```bash
   git init && git add . && git commit -m "Guild realm and landing page"
   git branch -M main
   git remote add origin https://github.com/<you>/guild.git
   git push -u origin main
   ```
2. In Vercel, click **Add New → Project**, import the repo, and deploy. `vercel.json` already points the output directory at `web/`, so no build settings are needed.
3. After the realm is deployed, set `realmPath` in `web/config.js` and set `useSampleData` to `false`. Then wire the live-data stub in `web/app.js` to your RPC endpoint. The stub is intentional: the site won't show unverified numbers.

### Before going live
- Replace the placeholder copy in `web/index.html` with your guild's name and details.
- Check the `gnokey maketx call` examples in the Docs section against your gnokey version.
- Test the menu on a phone-sized screen.
