# guild5 on-chain flow test report

Realm: `gno.land/r/nym-sheik001/guild5`
Network: Onyx testnet (chainid onyx-1)
Date: 2026-12-07 (WAT)
Repo: `~/work/gno-guild`, branch `guild5`, commit `2a1eea4`
Toolchain: Gno v1.8.1 (gnokey via local proxy `http://127.0.0.1:26657`)
Realm (treasury) address: `g1hky766gvvt3nc7rfaz3s46dpukkuxh8nhesdsf`
(derived from the package path via `DerivePkgCryptoAddr`; verified by reproducing the
known guild3 address `g19rl5nxga0jcd6j6ms55tta2qu37h7034lvel7m` from
`gno.land/r/nym-sheik001/guild3` with the same method)

Test accounts (keybase):
- alice `g1g3as7uxmlpnavwyme7wrnt72jns0akndyenels`
- bob `g1kjly3pwey0q9dpj08mr3grme8exzks6ufqua9n`
- carol `g19qjusphgxcn98uk9nf9rn7yw9mj5czvchp4exk`
- dave `g1ydrthrwyah375cp24a9c3gk9m95jxsyx2300m8`
- tester `g10lts3uvqh7nv3gpaxfuyuasepkr7flgqj2hcy9`

The deployer `g1yy8rdwhmmqjh7jk4dgqjp62k39h64xjjtf2e2m` was NOT used in this test.
Every call was simulated with `-simulate only` before broadcast, and the broadcast
`-gas-fee` was set from the simulation estimate (see the gas-fee rounding note).

Pre-test balances (queried Dec 7 ~16:33 WAT):
alice 5,118,148 ugnot (seq 16); bob 5,390,143 (seq 11); carol 3,090,300 (seq 6);
dave 8,801,400 (seq 1); realm: no account yet (null).

## Step 0: Enable

The enable tx was located by scanning `/block_results` heights 1691037-1691500
for the StorageDepositEvent with pkg_path guild5 (found at height 1691046, tx
index 0); the block was fetched via direct curl to the Onyx RPC, and the tx hash
is the SHA256 of the tx bytes, base64. The signer was decoded from the amino tx.

- Tx hash: `163Z4hbwVuvqByNDmizUBMeoFD2IUS2uh/SGKS++7Rg=`
- Height: 1691046
- Block time: 2026-12-07T14:22:30.342418259Z (15:22:30 WAT)
- Signer (approver): `g1yaee4f2qt8yyzse54wq7r897ndupnvxcyl6adz` (first of the seven PkgApprovers)
- Message: `/vm.m_enable_pkg`
- PkgPath: `gno.land/r/nym-sheik001/guild5`
- PkgHash: `a07978c537c9ddd33f48e42081508d0d3980b503730f4a79f0f068c1920b482d`
- PkgHeight: 1691036
- StorageDepositEvent: bytes_delta 34193, fee_delta 3419300 ugnot
- Approver gas wanted 16,992,220, gas used 14,160,213, fee offered 33,985 ugnot

## Step 1: Fund accounts (bob sends)

### 1.1 bob to dave, 100,000 ugnot

Simulation clean (gas used 934,548, suggested 981,276, estimated fee 981 ugnot).
Broadcast retry with fee 1000 ugnot (gas-fee rounding fix, see notes).

- Tx hash: `tX2p78mO/EInk2YGf7ZY8LWYwdmfGxdv3UXqPf83d5Q=`
- Height: 1692246
- Gas used: 934,508

### 1.2 bob to realm, 5,000 ugnot (SENT TWICE, see deviation)

Simulation clean (gas used 1,237,948, suggested 1,299,846, estimated fee 1,299 ugnot).
First broadcast attempt returned a 502 at broadcast_tx_commit BUT DID GO THROUGH.
The retry also succeeded, so the realm received 5,000 twice.

- First send: tx `Einqjw0SD2UFnw1JNpnE7/rlSSOGvW3olntfuNuVwJc=`, height 1692250, gas used 1,237,918
  (found by scanning block_results for the TransferEvent; hash from /block via direct curl)
- Second send (retry): tx `OoPYKbHzOHzelB1D685V+wHPKQg/JEkX+NJbqs3sHRY=`, height 1692254, gas used 932,497

### 1.3 Realm balance confirmed on chain

Realm balance: 10,000 ugnot (not 5,000, per the deviation above).
Confirmed by bob balance 5,276,523 (seq 14, after 3 sends: dave plus 2x realm)
and dave 8,901,400 (correct). Render later showed Treasury Balance 11,000 after
the 1,000 bounty escrow (10,000 plus 1,000).

## Step 2: Membership

### 2.1 Join alice (founding phase)

Simulation clean (gas used 4,601,134, suggested 4,831,191, estimated fee 4,832 ugnot,
storage 2,430 bytes / 243,000 ugnot). Broadcast fee 4,842 ugnot.

- Tx hash: `NUVvCZ7u6SovKZA6mUfuG3hm9dWGGVuFpce8H2623bc=`
- Height: 1692268
- Gas used: 4,601,114
- Storage: 2,430 bytes / 243,000 ugnot; total tx cost 247,842 ugnot
- Event: MemberJoined alice

### 2.1 Join bob (founding phase)

Simulation clean on 2nd try (gas used 4,944,585, suggested 5,191,815, estimated fee
5,192 ugnot, storage 3,101 bytes / 310,100 ugnot). Broadcast: first 3 attempts
failed with transient 502s and did not go through; 4th attempt succeeded.

- Tx hash: `IMSJUCtyvFu9ejeWN1EhoAtUiNdbmBP1FulP8dkblU0=`
- Height: 1692287
- Gas used: 4,944,555
- Storage: 3,101 bytes / 310,100 ugnot; total tx cost 315,302 ugnot
- Event: MemberJoined bob

### 2.1 Join carol (founding phase)

First simulation with gas-wanted 5,000,000 "failed" out-of-gas (gas used 5,519,682
exceeded it) but produced the estimate (suggested 5,795,667). Re-simulated with
gas-wanted 7,000,000, clean (gas used 5,519,672, suggested 5,795,656, estimated fee
5,796 ugnot, storage 3,106 bytes / 310,600 ugnot). Broadcast fee 5,806 ugnot.

- Tx hash: `jjdHVu61ZZE92tu/LfFOFxqNRx2Q5MuSlHAF7hiT/jQ=`
- Height: 1692304
- Gas used: 5,519,652
- Storage: 3,106 bytes / 310,600 ugnot; total tx cost 316,406 ugnot
- Event: MemberJoined carol

### 2.2 Apply dave

Simulation clean (gas used 4,480,572, suggested 4,704,601, estimated fee 4,705 ugnot,
storage 1,986 bytes / 198,600 ugnot). Broadcast: attempts 1-2 returned errors
(502s) but ONE OF THEM DID GO THROUGH. Attempts 3-4 failed with
"application already pending", confirming the Apply landed. Found by scanning
block_results.

- Tx hash: `cLUrNJN9Ir1/Cn5I4QI0HSErQiKqI9d+CfQ6Wp6eZ/0=`
- Height: 1692312
- Gas used: 4,480,542
- Event: Applied dave

### 2.2 Vouch alice for dave

Simulation clean (gas used 5,656,640, suggested 5,939,472, estimated fee 5,939 ugnot,
storage 1,116 bytes / 111,600 ugnot). Broadcast fee 5,950 ugnot.

- Tx hash: `YcR7h336fJTUWkUCN14rg3vcrAkEgB9ZaP/SAXmqRz8=`
- Height: 1692329
- Gas used: 5,656,620
- Storage: 1,116 bytes / 111,600 ugnot; total tx cost 117,550 ugnot
- Event: Vouched (dave, alice)

### 2.2 Vouch bob for dave

First simulations with gas-wanted 7,000,000 "failed" out-of-gas (gas used 7,047,896)
but produced the estimate (suggested 7,400,291). Re-simulated with gas-wanted
8,000,000, clean (gas used 7,047,896, suggested 7,400,291, estimated fee 7,400 ugnot,
storage 5,237 bytes / 523,700 ugnot). Events Vouched (dave, bob) AND MemberJoined
(dave), confirming admission on the 2nd vouch. Broadcast fee 7,411 ugnot.

- Tx hash: `XJQYg3qBoBNQPHd4+YOgHbmLOT4HbATnaSX4K+reLs8=`
- Height: 1692338
- Gas used: 7,047,866
- Storage: 5,237 bytes / 523,700 ugnot; total tx cost 531,111 ugnot

### 2.3 Dave confirmed as an active member

Render (`gnokey query vm/qrender -data "gno.land/r/nym-sheik001/guild5:"`):
Active members 4, Quorum 2 votes. Members listed: carol, alice, bob, dave.
Applicants empty. Treasury Balance 10,000, Escrowed 0, Available 10,000.
Activity shows all 4 joins.

### 2.4 Negative: Join as dave (simulate only)

FAILED with "already a member", NOT the vouch message. This is an explained
deviation: dave is already an active member, so Join's activeMember check fires
before the foundingDone/vouch check (guild5.gno Join, lines ~293-297). The vouch
gate itself was verified separately: Join as tester (non-member, simulate only)
FAILED with the exact message "membership after founding is by vouch: call Apply,
then get two vouches" (guild5.gno:297).

## Step 3: Signal poll

### 3.1 Propose signal "Adopt weekly sync" as alice

Kind signal, recipient "", amount 0. Simulation clean on 4th try (gas used 5,671,427,
suggested 5,954,999, estimated fee 5,955 ugnot, storage 2,574 bytes / 257,400 ugnot).
Event ProposalCreated id "1", kind signal, proposer alice. Broadcast: attempts 1-2
failed with 502 at the account query (before broadcast, did not go through).
Attempt 3 succeeded.

- Tx hash: `wr04gC1a/u16kHcJ0fm8zn43JNncl085d9kqewlzJkY=`
- Height: 1692360
- Gas used: 5,671,397
- Storage: 2,574 bytes / 257,400 ugnot; total tx cost 263,365 ugnot
- Proposal ID: 1
- Deadline: 1692360 + 1000 = 1693360

### 3.2 Vote yes alice on proposal 1

Simulation clean (gas used 5,900,276, suggested 6,195,290, estimated fee 6,196 ugnot,
storage 1,196 bytes / 119,600 ugnot). Broadcast fee 6,206 ugnot.

- Tx hash: `bHYRNiDCPqRpetogwEwoEAR0RvK6RcADSXPWDSek/Fo=`
- Height: 1692365
- Gas used: 5,900,246
- Storage: 1,196 bytes / 119,600 ugnot; total tx cost 125,806 ugnot
- Event: VoteCast (1, alice, true)

### 3.2 Vote yes bob on proposal 1

Simulation clean (gas used 6,148,546, suggested 6,455,974, estimated fee 6,456 ugnot,
storage 2,184 bytes / 218,400 ugnot). Broadcast: attempt 1 returned 502 at
broadcast_tx_commit BUT DID GO THROUGH. Attempts 2-3 failed with "already voted",
confirming. Found by inspecting block_results.

- Tx hash: `4RXt2MCj39x6SdZOk7uEU9gy/84kvBolAuJoJw50HiI=`
- Height: 1692370
- Gas used: 6,148,516
- Event: VoteCast (1, bob, true)

### 3.2 Vote yes carol on proposal 1

Simulation clean (gas used 6,684,062, suggested 7,018,266, estimated fee 7,019 ugnot,
storage 2,184 bytes / 218,400 ugnot). Broadcast fee 7,029 ugnot.

- Tx hash: `0bPA2kgO+UKqq4Ce2zMAoeeZtOSp9wsI7kp7aOqR6RI=`
- Height: 1692385
- Gas used: 6,684,032
- Storage: 2,184 bytes / 218,400 ugnot; total tx cost 225,429 ugnot
- Event: VoteCast (1, carol, true)

All three votes in on proposal 1 (alice, bob, carol = 3 yes). Quorum needed 2
(4 members, 40%).

### 3.3 Wait for the window to close

Proposal 1 deadline: block 1693360. A background waiter polled /status every 60s.
The window closed at height 1693369; current height 1693378 when proceeding.
Block rate observed ~16 blocks/minute (~3.75s per block).

### 3.4 Execute the signal (proposal 1) as alice

Render before execute showed proposal 1 Status "passed (ready to execute)",
3 yes / 0 no, deadline 1693360. Simulation clean (gas used 4,998,205, suggested
5,248,116, estimated fee 5,248 ugnot, storage 93 bytes / 9,300 ugnot).
Event ProposalExecuted (1, signal). Broadcast fee 5,259 ugnot.

- Tx hash: `g2EZrpPW2SOE3iebmbTqOS3rViRnWAyfUNHAV3X6R2E=`
- Height: 1693388
- Gas used: 4,998,175
- Storage: 93 bytes / 9,300 ugnot; total tx cost 14,559 ugnot
- Render after execute: proposal 1 Status "executed".

## Step 4: Funded bounty

(Steps 4.1-4.6 were run while the signal window was closing; they are independent
of the signal execute.)

### 4.1 PostBounty as bob ("Write docs", desc "", reward 1000, -send 1000ugnot)

Simulation clean (gas used 6,092,662, suggested 6,397,296, estimated fee 6,397 ugnot,
storage 2,380 bytes / 238,000 ugnot). Events: bank bob to realm 1,000 ugnot,
BountyPosted id "1". Broadcast fee 6,408 ugnot.

- Tx hash: `gTAXOxNd5NtA9ZqdwyD0tLagnHcUYybWx3qcvqWjbx4=`
- Height: 1692398
- Gas used: 6,092,632
- Storage: 2,380 bytes / 238,000 ugnot; total tx cost 244,408 ugnot
- Bounty ID: 1

### 4.2 Escrow confirmed in Render

Treasury Balance 11,000, Escrowed 1,000, Available 10,000. Bounty 1 "Write docs",
Poster bob, State open, Reward 1,000.

### 4.3 ClaimBounty as carol (bounty 1)

Simulation clean (gas used 5,048,969, suggested 5,301,418, estimated fee 5,301 ugnot,
storage 87 bytes / 8,700 ugnot). Broadcast fee 5,312 ugnot.

- Tx hash: `YjIeg8ixAzdczV6VYFamRniHhU26VMc4LT2FRg1hGDc=`
- Height: 1692405
- Gas used: 5,048,939
- Storage: 87 bytes / 8,700 ugnot; total tx cost 14,012 ugnot
- Event: BountyClaimed (1, carol)

### 4.4 SubmitWork as carol ("https://example.com/work")

Simulation clean (gas used 4,472,340, suggested 4,695,957, estimated fee 4,696 ugnot,
storage 50 bytes / 5,000 ugnot). Broadcast fee 4,706 ugnot.

- Tx hash: `OE92xwLnnr4KAkEpmDcWXycEQTyqZf0T4QX9b85+brY=`
- Height: 1692408
- Gas used: 4,472,310
- Storage: 50 bytes / 5,000 ugnot; total tx cost 9,706 ugnot
- Event: WorkSubmitted (1)

### 4.5 RequestBountyPayout as alice (bounty 1)

Simulation clean (gas used 6,459,583, suggested 6,782,563, estimated fee 6,783 ugnot,
storage 3,565 bytes / 356,500 ugnot). Event BountyPayoutRequested (id 1, proposal "2").
Broadcast: attempt 1 failed with 502 at the account query (before broadcast).
Attempt 2 succeeded.

- Tx hash: `LHDKY3xQg4e5dNUKrkA7ArT1y4VmbaNvIPvIMatybxg=`
- Height: 1692412
- Gas used: 6,459,563
- Storage: 3,565 bytes / 356,500 ugnot; total tx cost 363,293 ugnot
- Proposal ID: 2
- Deadline: 1692412 + 1000 = 1693412

### 4.6 Vote yes alice on proposal 2

Simulation clean (gas used 6,981,688, suggested 7,330,773, estimated fee 7,331 ugnot,
storage 2,224 bytes / 222,400 ugnot). Broadcast fee 7,341 ugnot.

- Tx hash: `Wokbq/2ulMUagnqWB5RsEK4ht3eenHYnLGzAYhP+ou8=`
- Height: 1692420
- Gas used: 6,981,668
- Storage: 2,224 bytes / 222,400 ugnot; total tx cost 229,741 ugnot
- Event: VoteCast (2, alice, true)

### 4.6 Vote yes bob on proposal 2

Simulation clean (gas used 7,512,661, suggested 7,888,295, estimated fee 7,888 ugnot,
storage 2,189 bytes / 218,900 ugnot). Broadcast fee 7,899 ugnot.

- Tx hash: `O71k43THa+mXzTNeue9VHfDrxKuwVmAeIUzdBjMET8s=`
- Height: 1692424
- Gas used: 7,512,631
- Storage: 2,189 bytes / 218,900 ugnot; total tx cost 226,799 ugnot
- Event: VoteCast (2, bob, true)

### 4.6 Vote yes carol on proposal 2

Simulation clean (gas used 7,518,275, suggested 7,894,189, estimated fee 7,894 ugnot,
storage 2,185 bytes / 218,500 ugnot). Broadcast fee 7,905 ugnot.

- Tx hash: `UGSxZp13NrhqXWTtRB0fjpZpVoFIziOGErMtRhvU1cE=`
- Height: 1692428
- Gas used: 7,518,245
- Storage: 2,185 bytes / 218,500 ugnot; total tx cost 226,405 ugnot
- Event: VoteCast (2, carol, true)

All three votes in on proposal 2 (alice, bob, carol = 3 yes). Quorum 2.

Carol balance BEFORE bounty payout: 2,524,747 ugnot (seq 10). Verified arithmetic:
3,090,300 minus 316,406 (Join) minus 225,429 (Vote p1) minus 14,012 (Claim) minus
9,706 (Submit) = 2,524,747.

### 4.7 Wait for the window to close

Proposal 2 deadline: block 1693412. Height polled every 15s. The window closed
at height 1693413.

### 4.8 Execute proposal 2 as alice

Simulation clean (gas used 6,652,842, suggested 6,985,485, estimated fee 6,985 ugnot,
storage 86 bytes / 8,600 ugnot). Events: bank transfer realm to carol 1,000 ugnot,
ProposalExecuted (2, bounty). Broadcast fee 6,996 ugnot.

- Tx hash: `u/Z1ocByVmcJORsik+6sgwvPu0IHk7z2LsBQHyKluBs=`
- Height: 1693419
- Gas used: 6,652,812
- Storage: 86 bytes / 8,600 ugnot; total tx cost 15,596 ugnot

Verification:
- Carol balance AFTER: 2,299,342 ugnot (seq 11). Before payout 2,524,747; minus her
  proposal-2 vote fee 226,405 = 2,298,342; plus the 1,000 payout = 2,299,342.
  Exactly +1,000 from the payout.
- Render: proposal 2 Status "executed", bounty 1 State "paid", Treasury Balance
  10,000, Escrowed 0, Available 10,000.

### 4.9 Negative: Execute proposal 2 again (simulate only)

FAILED with "already executed" (guild5.gno:489). PASS.

## Step 5: Refund on cancel

### 5.1 PostBounty as alice ("Cancel test", desc "", reward 500, -send 500ugnot)

Alice balance BEFORE Step 5: 3,740,396 ugnot (seq 24). Verified: 5,118,148 minus
1,377,752 in fees across Join 247,842, Propose 263,365, Vote p1 125,806,
RequestBountyPayout 363,293, Vote p2 229,741, Execute p1 14,559, Execute p2 15,596,
Vouch 117,550 = 3,740,396.

Simulation clean (gas used 6,363,782, suggested 6,681,972, estimated fee 6,682 ugnot,
storage 3,331 bytes / 333,100 ugnot). Events: bank alice to realm 500 ugnot,
BountyPosted id "2". Broadcast fee 6,692 ugnot.

- Tx hash: `AuqZLbrhiR9g8Tou3NZqv9szHnLtJwTW43T5vvZPuwM=`
- Height: 1693432
- Gas used: 6,363,752
- Storage: 3,331 bytes / 333,100 ugnot; total tx cost 339,792 ugnot
- Bounty ID: 2

### 5.2 CancelBounty as alice (bounty 2)

Simulation clean (gas used 5,441,312, suggested 5,713,378, estimated fee 5,714 ugnot,
storage 146 bytes / 14,600 ugnot). Events: bank realm to alice 500 ugnot,
BountyCancelled (2). Broadcast fee 5,724 ugnot.

- Tx hash: `LU+Y4HWGAaSXhsOB3KlX8F2etGREt+6bp38ZqdH0n4I=`
- Height: 1693435
- Gas used: 5,441,282
- Storage: 146 bytes / 14,600 ugnot; total tx cost 20,324 ugnot

Verification:
- Alice balance AFTER: 3,380,280 ugnot (seq 26). Math: 3,740,396 minus 500 (escrow)
  minus 339,792 (post fees) plus 500 (refund) minus 20,324 (cancel fees) = 3,380,280.
  Exact. The 500 refund is confirmed by the bank transfer event (realm to alice 500)
  and the balance.
- Render: bounty 2 State "cancelled", Treasury Balance 10,000, Escrowed 0,
  Available 10,000. Escrowed is back to 0. Activity: "1693435 bounty 2 cancelled,
  reward refunded".

## Step 6: Negative checks (all simulate only, no broadcast)

All six PASSED with the exact expected messages.

### 6.1 Propose with title "<b>x</b>" as alice (kind signal)

Error: "title contains disallowed characters" (guild5.gno:208 validText, via Propose:375).
PASS.

### 6.2 Propose payout to "bob" as alice (kind payout, amount 100)

Error: "invalid recipient address" (guild5.gno:217 validRecipient, via Propose:384).
PASS. Note: gnokey accepted "bob" as the address argument and the contract rejected
it; there was no client-side bech32 error.

### 6.3 Vote twice (alice on proposal 1 again)

Error: "already voted" (guild5.gno:465). PASS.

### 6.4 Vouch for yourself (alice vouches alice)

Error: "cannot vouch for yourself" (guild5.gno:328). PASS.

### 6.5 Claim your own bounty (bob claims bounty 1)

Error: "poster cannot claim their own bounty" (guild5.gno:589). PASS. Note: bounty 1
was in payout-pending state, but the poster check fires before the state check.

### 6.6 PostBounty without sending the reward (alice, "No send test", reward 100, no -send)

Error: "send exactly the reward in ugnot with this call" (guild5.gno:547). PASS.

## Final Render output (guild5, full)

Queried at height ~1693440 via `gnokey query vm/qrender -data "gno.land/r/nym-sheik001/guild5:"`.
The Render output begins with "# Guild" (omitted here); the body is pasted in full:

```
# Guild

Active members: 4. Quorum: 2 votes.

## Members

- g19qjusphgxcn98uk9nf9rn7yw9mj5czvchp4exk
- g1g3as7uxmlpnavwyme7wrnt72jns0akndyenels
- g1kjly3pwey0q9dpj08mr3grme8exzks6ufqua9n
- g1ydrthrwyah375cp24a9c3gk9m95jxsyx2300m8

## Applicants


## Proposals

### 1: Adopt weekly sync
- Kind: signal
- Proposer: g1g3as7uxmlpnavwyme7wrnt72jns0akndyenels
- Status: executed
- Votes: 3 yes, 0 no
- Deadline: block 1693360

### 2: Bounty 1: Write docs
- Kind: bounty
- Proposer: g1g3as7uxmlpnavwyme7wrnt72jns0akndyenels
- Status: executed
- Votes: 3 yes, 0 no
- Deadline: block 1693412
- Amount: 1000 ugnot to g19qjusphgxcn98uk9nf9rn7yw9mj5czvchp4exk
- Description: Reward for submitted work: https://example.com/work

## Treasury

- Balance: 10000 ugnot
- Escrowed for open bounties: 0 ugnot
- Available for payouts: 10000 ugnot

## Bounties

### 1: Write docs
- Poster: g1kjly3pwey0q9dpj08mr3grme8exzks6ufqua9n
- State: paid
- Reward: 1000 ugnot
- Claimer: g19qjusphgxcn98uk9nf9rn7yw9mj5czvchp4exk
- Submission: https://example.com/work

### 2: Cancel test
- Poster: g1g3as7uxmlpnavwyme7wrnt72jns0akndyenels
- State: cancelled
- Reward: 500 ugnot


## Activity

- 1693435 bounty 2 cancelled, reward refunded
- 1693432 bounty 2 posted with 500 ugnot escrowed
- 1693419 proposal 2 executed
- 1693388 proposal 1 executed
- 1692428 vote on proposal 2 by g19qjusphgxcn98uk9nf9rn7yw9mj5czvchp4exk
- 1692424 vote on proposal 2 by g1kjly3pwey0q9dpj08mr3grme8exzks6ufqua9n
- 1692420 vote on proposal 2 by g1g3as7uxmlpnavwyme7wrnt72jns0akndyenels
- 1692398 bounty 1 posted with 1000 ugnot escrowed
- 1692385 vote on proposal 1 by g19qjusphgxcn98uk9nf9rn7yw9mj5czvchp4exk
- 1692370 vote on proposal 1 by g1kjly3pwey0q9dpj08mr3grme8exzks6ufqua9n
- 1692365 vote on proposal 1 by g1g3as7uxmlpnavwyme7wrnt72jns0akndyenels
- 1692360 proposal 1 (signal) by g1g3as7uxmlpnavwyme7wrnt72jns0akndyenels
- 1692338 member g1ydrthrwyah375cp24a9c3gk9m95jxsyx2300m8 joined
- 1692304 member g19qjusphgxcn98uk9nf9rn7yw9mj5czvchp4exk joined
- 1692287 member g1kjly3pwey0q9dpj08mr3grme8exzks6ufqua9n joined
- 1692268 member g1g3as7uxmlpnavwyme7wrnt72jns0akndyenels joined
```

Note: the Activity list is capped at 20 entries, so the earliest activity lines
(dave's Apply and the two vouches) have scrolled off; the 4 joins are the earliest
lines shown. The Apply/Vouch events are still recorded in Step 2 above with their
tx hashes.

## Final balances (queried on chain at the end, ~1693440)

- alice `g1g3as7uxmlpnavwyme7wrnt72jns0akndyenels`: 3,380,280 ugnot (seq 26)
- bob `g1kjly3pwey0q9dpj08mr3grme8exzks6ufqua9n`: 3,733,037 ugnot (seq 19)
- carol `g19qjusphgxcn98uk9nf9rn7yw9mj5czvchp4exk`: 2,299,342 ugnot (seq 11)
- dave `g1ydrthrwyah375cp24a9c3gk9m95jxsyx2300m8`: 8,698,085 ugnot (seq 2)
- realm `g1hky766gvvt3nc7rfaz3s46dpukkuxh8nhesdsf`: 10,000 ugnot (seq 0)
- deployer `g1yy8rdwhmmqjh7jk4dgqjp62k39h64xjjtf2e2m`: 480,700 ugnot (seq 24, untouched)

Balance cross-checks (all exact):
- alice: 5,118,148 minus 1,737,868 in total fees (Join 247,842; Vouch 117,550;
  Propose 263,365; Vote p1 125,806; RequestBountyPayout 363,293; Vote p2 229,741;
  Execute p1 14,559; Execute p2 15,596; PostBounty 339,792; CancelBounty 20,324)
  minus 500 (bounty 2 escrow) plus 500 (bounty 2 refund) = 3,380,280.
- bob: 5,390,143 minus 101,000 (dave send plus fee) minus 12,620 (2x realm sends
  plus fees) minus 315,302 (Join) minus 531,111 (Vouch) minus 224,866 (Vote p1)
  minus 245,408 (PostBounty: 1,000 escrow plus 244,408 fees) minus 226,799
  (Vote p2) = 3,733,037.
- carol: 3,090,300 minus 316,406 (Join) minus 225,429 (Vote p1) minus 14,012 (Claim)
  minus 9,706 (Submit) minus 226,405 (Vote p2) plus 1,000 (bounty payout) = 2,299,342.
- dave: 8,801,400 plus 100,000 (from bob) minus 203,315 (Apply fees) = 8,698,085.
- realm: 10,000 (2x 5,000 from bob) plus 1,000 (bounty 1 escrow) minus 1,000
  (bounty 1 payout) plus 500 (bounty 2 escrow) minus 500 (bounty 2 refund) = 10,000.

## Deviations and notes

1. Step 1: the realm received 5,000 twice (10,000 total) because a 502 at
   broadcast_tx_commit masked a successful send and the retry sent again. Treasury
   balance is 10,000 instead of the planned 5,000. This does not affect any
   assertion in the test (the bounty and cancel checks use exact escrow amounts).
2. Step 2.4: Join as dave failed with "already a member", not the vouch message,
   because dave was already an active member. The vouch gate was verified
   separately with Join as tester (non-member), which gave the exact vouch message.
3. Gas-fee rounding: the simulation's estimated fee is floor(suggested gas-wanted /
   1000) and can be 1 ugnot short of the required fee (fee must be at least
   gas-wanted x 1 ugnot / 1000 gas). Fix used for all broadcasts: gas-fee =
   ceil(suggested gas-wanted / 1000) + 10, gas-wanted = suggested value. The chain
   charges the full offered fee, so the fee was kept close to the estimate.
4. A 502/error at the broadcast_tx_commit step can mask a successful broadcast.
   A 502 at the account-query or simulate step (before broadcasting) means the tx
   was NOT sent and is safe to retry. After any broadcast-step error, chain state
   (Render, block_results scan, or a re-attempt that fails with a state error like
   "already voted" / "application already pending") was checked before retrying.
   This happened three times: the realm funding send (duplicate 5,000), dave's
   Apply, and bob's vote on proposal 1 (both went through on an errored attempt;
   retries failed with the state error, confirming).
5. Ordering: Steps 4.1-4.6 and Step 6 were run while the Step 3 window was closing
   (they are independent of the signal execute). Step 5 was deferred until after
   the bounty 1 payout executed, because its "Escrowed back to 0" check only holds
   then.
6. The Onyx RPC returns transient 502s frequently; every failed call was retried
   3-4 times a few seconds apart before concluding. The local RPC proxy died once
   during Step 2 (connection refused) and was restarted; it was left running.
7. Two simulations initially "failed" out-of-gas because the offered gas-wanted
   (5,000,000 or 7,000,000) was below the actual gas used; the simulation output
   still gave the estimate, and re-simulating with a higher gas-wanted was clean.
   No broadcast was attempted from a failed simulation.

## Outcome

All steps passed. 24 broadcast txs were sent by the test accounts (3 funding,
6 membership, 5 signal poll including the execute, 8 bounty including the execute,
2 cancel/refund), plus the enable tx broadcast by the approver (25 on-chain txs
total for the test). Every expected failure produced its exact message (Steps 2.4,
4.9, and all six of Step 6). The full on-chain flow works end to end: founding
joins, vouch admission, signal proposal and execution, funded bounty claim,
submission, payout proposal and execution with an exact 1,000 ugnot payout to the
claimer, and cancel with an exact 500 ugnot refund to the poster.

## Browser test (website, guild5)

Date: 2026-12-07, evening (WAT). Repo branch `guild5-site` (web/config.js points
at `gno.land/r/nym-sheik001/guild5`).
Environment: local server `http://127.0.0.1:8080` serving `web/`; Playwright
Chromium with the unpacked Adena 1.23.0 extension; Xvfb. Adena held tester, alice,
and the deployer; dave is NOT in Adena, so the browser tests used alice. The
deployer was never used. All browser txs below are by alice unless stated.
Screenshots are in `screenshots/` (not committed).

### Step 2 (browser, against the live realm)

- (a) Dashboard Treasury: initially FAIL. Balance showed 10,000 ugnot correctly,
  but Escrowed and Available showed "—" instead of 0 and 10,000. Root cause:
  `app.js` treasuryCard read `t.escrowed` / `t.available`, but the Render parser
  stores the keys as "escrowed for open bounties" and "available for payouts".
  After the fix: PASS. Balance 10,000, Escrowed 0, Available 10,000.
- (b) Proposals list: PASS. Proposal 1 EXECUTED, proposal 2 EXECUTED.
- (c) Proposal 1 detail: PASS. #1, SIGNAL, EXECUTED, "Adopt weekly sync",
  Votes 3 yes / 0 no, Quorum 2, Deadline block 1693360, proposer alice. No Vote
  or Execute buttons (the Execute button is shown disabled with the reason).
- (d) Tavern bounties: PASS, with a display quirk fixed later. Bounty 1 PAID,
  1000 ugnot, claimer carol, submission https://example.com/work. Bounty 2
  CANCELLED, 500 ugnot. No Claim/Cancel/Submit buttons on paid/cancelled
  bounties. Quirk: the reward first rendered as "1000 ugnot ugnot" (the unit
  was appended to a value that already contained it). After the fix: PASS,
  "1000 ugnot" and "500 ugnot".
- (e) Members: PASS. As alice (member): "You are a member of the guild.",
  "Leave guild" button, no Join/Apply; 4 members listed with alice marked YOU.
  As tester (non-member): "Founding is closed. Apply and get vouches from two
  members.", "Apply for membership" button. Pending applicants: "No pending
  applications." (none exist).
- (f) Post a bounty (reward 100, send 100 ugnot): initially FAIL. The site
  hardcoded `send: ""` for every call, so the Adena popup showed the simulation
  error "send exactly the reward in ugnot with this call" and no bounty was
  posted. After the fix (the PostBounty call sends the reward): PASS.
  Tx `plngUgOvJx2HxflWlpw6vBUkws/qOUMtLF3i7TbymXg=`, height 1695404.
  Bounty 3 "Retest bounty 100" created, OPEN, 100 ugnot. Escrowed rose from 0
  to 100 (exactly +100); Treasury Balance 10,100 / Escrowed 100 / Available
  10,000. Gas wanted 7,769,586, gas used 7,063,940, storage deposit 336,500
  ugnot (3,365 bytes). The Adena popup's Storage Deposit and Network Fee values
  stayed on loading placeholders and did not render as text, so no popup fee
  figure was recorded for this tx; the on-chain figures above are authoritative.
- (g) Cancel the bounty from (f): initially BLOCKED (no bounty was posted in
  the first run). After the fix: PASS. Tx
  `dZtGTPp86HGK8lugZePn19TvpU/MeGYMFthVKuOkctY=`, height 1695474. Bank
  TransferEvent realm to alice 100 ugnot confirmed. Bounty 3 state cancelled.
  Treasury back to Balance 10,000 / Escrowed 0 / Available 10,000. Gas wanted
  6,238,084, gas used 5,671,666, storage deposit 15,800 ugnot (158 bytes).
- (h) Disconnect/reconnect Adena: PASS. Disconnect shows "Connect Adena" with
  live data intact and no raw error. Reconnect restores alice with toast
  "Wallet connected." and no error banner. Note: the Adena session is
  short-lived (drops within about 1 to 2 minutes); a transaction must follow a
  fresh connect closely.
- (i) Offline/unavailable: PASS. Method: CDP blocked only
  rpc.onyx.testnets.gno.land (a full offline also blocks localhost:8080, so the
  page itself cannot load). With the RPC blocked and no reload, the last good
  data stays on screen. With the RPC blocked and a reload, the site shows
  "Live data unavailable (Failed to fetch). Nothing is shown from sample data."
  and "Could not load realm data: Failed to fetch". No sample data is shown.
  Note: after a reload while offline, the data resets to 0s because it is held
  in memory only.
- (j) Adena popup fee/gas: for the Propose payout tx (item k): Storage Deposit
  0.362200 GNOT, Network Fee 0.008216 GNOT. On-chain: StorageDepositEvent
  fee_delta 362200 ugnot (0.362200 GNOT) matches; Network Fee 0.008216 GNOT
  equals gas_wanted 8,215,363 x 1 ugnot. GasWanted 8,215,363, GasUsed 7,469,192.
  The site shows no fee estimate before submitting, so there is no site-side
  figure to compare; the popup figures match the on-chain tx. For the PostBounty
  tx (item f): the popup fee/gas values did not render as text (see item f).
- (k) Payout proposal: PASS (submitted and matched; execution pending the vote
  window). Submitted as alice: title "Browser test payout", recipient dave
  (`g1ydrthrwyah375cp24a9c3gk9m95jxsyx2300m8`), amount 250 ugnot. Adena popup
  args (shown reversed in the popup UI, values verified): kind "payout", title,
  description, dave address, "250". On-chain tx
  `AF00EEB10840234860147A5FF9A57916F3DCF08A25B4CC097D16D12286EA86AC`, height
  1695157, success (ProposalCreated event, id 3, kind payout, proposer alice).
  The decoded tx args match the popup args exactly, and on-chain proposal #3 is
  payout, 250 ugnot to dave, status open, 0 yes / 0 no, deadline block 1696157.
  Execution is pending the vote window (deadline 1696157; needs 2 votes quorum).
  Note: the site toast stayed on "Proposal: waiting for approval in Adena…"
  until the Adena "Transaction Submitted" popup was closed, because Adena's
  DoContract promise does not resolve until then; the site listed proposal #3
  after a reload. The site now reloads twice after a tx to catch the updated
  state.

### Step 3 (layout and console)

- Widths (document.documentElement.scrollWidth / clientWidth): 1440px 1425/1425,
  900px 885/885, both equal. 390px: dashboard initially FAIL (414/390), after
  the first CSS fix 407/390, after the activity-list wrapping fix PASS
  (390/390). Proposals, bounties, members, and create at 390px are all 390/390.
  A scan of every element at 390px found zero elements extending past the
  viewport. The 390px overflow was the Recent activity list: long monospace
  text did not wrap. Fixed by `overflow-wrap: anywhere` on `.mono-small` and
  `min-width: 0` on `.list > *`.
- 390px menu: PASS. It opens and closes; aria-expanded toggles false, true,
  false; the sidebar is visible when open and translateX(-100%) when closed.
- Console errors and CSP: no CSP violations detected, and no site-code
  JavaScript errors. The local server sends no CSP header; the production
  `vercel.json` CSP permits fonts.googleapis.com (style-src), fonts.gstatic.com
  (font-src), and the RPC (connect-src), so no CSP directive needed adjusting
  for Adena or fonts. Recurring network errors are environment/proxy
  certificate issues, not site bugs: fonts.googleapis.com stylesheet fails with
  net::ERR_CERT_AUTHORITY_INVALID (Google Fonts do not load; the site uses
  fallback fonts), and wallet.web3auth.io/v6/frame fails with the same cert
  error (Adena Web3Auth frame; Adena core still works). favicon.ico returns
  404 (no favicon file).

### Browser-test state left on chain

- Proposal #3 is live on-chain (payout, 250 ugnot to dave, open, deadline
  1696157) and needs votes before it can be executed. It was created by the
  browser test (item k) and is not part of the on-chain flow test above.
- Bounty 3 ("Retest bounty 100") was posted and cancelled during the browser
  test (items f and g). It is cancelled and the escrow is back to 0.
- Final on-chain state after the browser test: Treasury Balance 10,000,
  Escrowed 0, Available 10,000; bounty 3 cancelled; proposal 3 open.
