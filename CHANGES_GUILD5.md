# guild5 changes from guild3

- **Escrow:** bounty rewards are sent with `PostBounty` and held in escrow. Payouts and executions use only the available treasury (balance minus escrow). Cancelling a bounty refunds the poster.
- **Bug fix:** guild3 let payout proposals spend the whole treasury, including funds that would back bounties. guild5 excludes escrow from every payout check.
- **Treasury view:** Render shows balance, escrowed amount, and available amount.
- **Activity log:** Render shows the latest 20 events with block heights.
- **Library:** quorum and outcome logic are copied into the realm. No import of the governance package.
- **Unchanged:** the rules (40% quorum, minimum 2, 1000-block voting, strict majority, execute once, vouching, the 5-proposal limit, the vouch cap).
- **Known limits:** the activity log grows with every event and is never pruned. The open-proposal check still scans all proposals, so gas rises with the proposal count.
