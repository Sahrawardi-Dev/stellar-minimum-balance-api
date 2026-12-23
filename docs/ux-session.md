# UX session notes: using Wasit from the first run to the result

Dates: 2026-12-21 to 2026-12-23 (UTC). Machine: Windows 11 Pro, Windows PowerShell 5.1, Node 24.22.0, git 2.56.1.
Wasit 0.8.0 (npm). No key is shown here: addresses starting with `G` and transaction hashes are public.

I was new to Stellar and x402, and worked with an AI coding assistant (Claude Code). It wrote the code and ran steps 1, 2
and 5. I created the accounts, handled every key, and ran the paid testnet run (step 6) and the mainnet run (step 8) in my
own terminal.

## 1. Install the starter

```powershell
git clone https://github.com/wasit-labs/wasit-starter
cd wasit-starter
npm ci
npm test
```

29 tests pass, on Windows too.

## 2. Replace the example route

`POST /paid` now returns the minimum XLM balance of a Stellar account. The request body and the `reject` case in
`wasit.config.json` and the tests changed with it: 37 tests pass.

## 3. Create two testnet accounts

A payer and a receiver, made and funded with test XLM in Stellar Lab, each with a trustline to the testnet USDC.

## 4. Get test USDC for the payer: the slowest step

- `faucet.circle.com` is blocked by my internet provider, so I needed a VPN to open it.
- The faucet said "Tokens sent", but about 15 minutes after the trustline was added the balance was still 0. A second request
  was refused: one request every 2 hours.
- 20 test USDC did arrive, 19 minutes after the trustline. I had also tried the Fund button in Stellar Lab, so I cannot tell
  which of the two requests sent it.
- Meanwhile I had prepared a way around it, and ran it too: a payment on Stellar's test exchange that swaps 10 test XLM for
  about 21 test USDC, at once.

## 5. Free checks on testnet

```powershell
npx -y @wasit-dev/cli@0.8.0 run --read-only --start
```

X402-01 to X402-05 pass, `Result: 1 graded (exit 0)`. The whole command took 15 seconds.

## 6. Paid checks on testnet (2026-12-22, 09:44 UTC)

The payer's key was typed at a hidden prompt and removed from the shell after the run.

```powershell
npx -y @wasit-dev/cli@0.8.0 run --start 2>&1 | Tee-Object testnet-run.txt
```

```text
[service] seller: facilitator x402.org (public, testnet only, no key), https://www.x402.org/facilitator: 
stellar:testnet exact, x402 v2, fees sponsored: yes
[service] seller ready on http://127.0.0.1:4413/paid (POST, $0.01, stellar:testnet, lifetime 60 s); payTo 
GCVBNWUCJROKIHNANMO7K7DN6IQAZYHZ22LBT6CEICNAJS5ZWOE2ZGN2 (pinned in wasit.config.json: testnet)
Payment tier on stellar:testnet (test network): test funds. Payer GCOPG3MQXKYU5M3LF2A7TKBN3GPLGDBJCPB5CHDTPP2ZZSZR7T37NUTZ; at most $1.00 per payment; this run could spend up to $0.045 of the $5.00 cap.
Caps: $1.00 a payment, $5.00 this run.
Pinned: payTo GCVBNWUCJROKIHNANMO7K7DN6IQAZYHZ22LBT6CEICNAJS5ZWOE2ZGN2, asset CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA.
  paid: pays "GCVBNWUCJROKIHNANMO7K7DN6IQAZYHZ22LBT6CEICNAJS5ZWOE2ZGN2" in "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA", up to $0.045
    X402-06 100000, X402-07 100000, X402-09 50000, X402-10 100000, X402-11 100000 (base units)
Worst case: $0.045 of $5.00.
X402-11: the payment was sent with the request the service must refuse (HTTP 400); reading the chain once a ledger until its authorization expires at ledger 6381805, for at most 360 s.
Environment testnet: http://127.0.0.1:4413
Network: stellar:testnet (test network)
Endpoints: 1
  paid  x402  POST /paid
Tier: payment on stellar:testnet. The run charged $0.045 of the $5.00 cap, at most $1.00 a payment; every signature is counted as if it settled.

paid  x402  POST /paid: conformant
  PASS  X402-01  402 Response Status
        Server responded with 402 as required.
  PASS  X402-02  Payment Header Present
        Payment header found.
  PASS  X402-03  Header Payload Decodable
        Header decoded to valid JSON.
  PASS  X402-04  Required Fields Present
        All required v2 fields present.
  PASS  X402-05  Network Identifier Valid
        Network identifier "stellar:testnet" is valid.
  PASS  X402-06  Signature Resubmit Accepted
        Valid payment accepted (HTTP 200) and settled on-chain for exactly the advertised 100000 base units of CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA to GCVBNWUCJROKIHNANMO7K7DN6IQAZYHZ22LBT6CEICNAJS5ZWOE2ZGN2, verified from the transfer event (tx f33d473b667ae789b851d213183106c4b2af32a7023cd1541303ae3ae5b10750).
  PASS  X402-07  Invalid Signature Rejected
        Payment with a corrupted authorization signature correctly rejected (HTTP 402: invalid_exact_stellar_payload_simulation_failed).
  PASS  X402-08  Payment Replay Rejected
        The same payment, sent again, was refused (HTTP 402: invalid_exact_stellar_payload_simulation_failed).
  PASS  X402-09  Underpayment Rejected
        A validly signed payment for 50000 of the advertised 100000 base units was refused (HTTP 402: invalid_exact_stellar_payload_wrong_amount).
  PASS  X402-10  Expired Authorization Rejected
        A payment whose authorization had expired was refused (HTTP 402: invalid_exact_stellar_payload_simulation_failed).
  PASS  X402-11  Rejected Request Not Settled
        The request the config declares invalid was refused (HTTP 400: trustlines, offers, signers and dataEntries are required whole numbers >= 0 (sponsoring and sponsored are optional)), and the payment was not taken: its authorization expired at ledger 6381805 unused (read at ledger 6381806, in the same read that found X402-06's used authorization); no transfer of it to payTo was recorded, and the payer's balance did not fall by it.

Summary: 1 graded.
Result: 1 graded (exit 0).
```

The receiver's balance went from 0 to 0.01 USDC:
[the transaction](https://stellar.expert/explorer/testnet/tx/f33d473b667ae789b851d213183106c4b2af32a7023cd1541303ae3ae5b10750).

Windows PowerShell 5.1 first printed a red `NativeCommandError` block. It is only npm's notice on stderr; the run continued.
That block and npm's notices are left out of the outputs here.

## 7. Wasit in GitHub Actions

- [A pull request](https://github.com/Sahrawardi-Dev/stellar-minimum-balance-api/pull/1): X402-01 to X402-05 pass, and Wasit comments the result.
- [Payment checks on testnet](https://github.com/Sahrawardi-Dev/stellar-minimum-balance-api/actions/runs/51274760413/job/158387826166), on the push to `main`: X402-01 to X402-11 pass.
- [Read-only checks on mainnet](https://github.com/Sahrawardi-Dev/stellar-minimum-balance-api/actions/runs/51274760413/job/158387826773), same push: X402-01 to X402-05 pass.

## 8. Free checks on mainnet (2026-12-23, 07:30 UTC)

First terminal: the seller, with the mainnet facilitator key typed at a hidden prompt and `X402_NETWORK` set to
`stellar:pubnet`, then `npm start`. Second terminal:

```powershell
npx -y @wasit-dev/cli@0.8.0 run --read-only --env mainnet 2>&1 | Tee-Object mainnet-read-only.txt
```

```text
Environment mainnet: http://127.0.0.1:4414
Network: stellar:pubnet (mainnet)
RPC: https://mainnet.sorobanrpc.com (origin only)
Per-run cap: $1
Endpoints: 1
  paid  x402  POST /paid
Tier: read-only. The payment checks were not run, and nothing was signed.

paid  x402  POST /paid: conformant
  PASS  X402-01  402 Response Status
        Server responded with 402 as required.
  PASS  X402-02  Payment Header Present
        Payment header found.
  PASS  X402-03  Header Payload Decodable
        Header decoded to valid JSON.
  PASS  X402-04  Required Fields Present
        All required v2 fields present.
  PASS  X402-05  Network Identifier Valid
        Network identifier "stellar:pubnet" is valid.
  SKIP  X402-06, X402-07, X402-08, X402-09, X402-10, X402-11
        Skipped: the read-only tier makes no payment and signs nothing; this check needs a payer key and the payment tier

Summary: 1 graded.
Result: 1 graded (exit 0).
```
