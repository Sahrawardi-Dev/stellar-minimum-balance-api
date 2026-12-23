# Stellar Minimum Balance API

A pay-per-call x402 service on Stellar that answers one question: **how much XLM must this account hold?**

Every Stellar account must keep a minimum balance: two base reserves for the account itself, plus one for each
subentry it holds (trustline, offer, signer, data entry), adjusted for sponsorship. One base reserve is 0.5 XLM. An AI agent or a bot
that creates accounts, adds trustlines or places offers needs this number before it sends a transaction, or the
network refuses it for being below the reserve (for example `CHANGE_TRUST_LOW_RESERVE`). This service gives the number, with the formula, for $0.01 in USDC per
call, paid over [x402](https://www.x402.org). It holds no Stellar secret key.

Built from the [Wasit starter](https://github.com/wasit-labs/wasit-starter) for the *Workshop and Build a Mini Agent*
(Wasit Labs, Stellar Indonesia), and checked with [Wasit](https://github.com/wasit-labs/wasit).

## API

`POST /paid` (JSON body, $0.01 a call). Without a payment it answers `402` with an x402 v2 `PAYMENT-REQUIRED` header.

| Field | Required | Meaning |
| --- | --- | --- |
| `trustlines` | yes | Trustlines the account holds (count a liquidity-pool share trustline as 2) |
| `offers` | yes | Open offers on the DEX |
| `signers` | yes | Additional signers |
| `dataEntries` | yes | Data entries (`manageData`) |
| `sponsoring` | no | Reserves this account pays for others (default 0) |
| `sponsored` | no | Reserves of this account paid by a sponsor, its own 2 included (default 0) |

Each field is a whole number from 0. Example request and answer:

```json
{ "trustlines": 3, "offers": 2, "signers": 1, "dataEntries": 1 }
```

```json
{
  "subentries": 7,
  "reserves": 9,
  "baseReserveXlm": "0.5",
  "minimumBalanceXlm": "4.5",
  "formula": "(2 + 7 + 0 - 0) x 0.5 XLM",
  "network": "stellar:testnet"
}
```

Formula, from the Stellar docs: `(2 + subentries + sponsoring - sponsored) x base reserve`.

A request the service refuses gets `400` and **is not charged**: a missing or negative count, a fraction, a number sent
as a string, more than 1000 subentries (Stellar's limit), or `sponsored` above `2 + subentries`.

Limits: the base reserve is fixed at 0.5 XLM (its value on testnet and mainnet since protocol 10). Selling liabilities
(XLM locked in sell offers) are not included.

`GET /health` is free.

What is inside:

| File | What it does |
| --- | --- |
| `server.mjs` | Creates the Express app and starts the seller. Listens on `127.0.0.1:4413` on testnet and `127.0.0.1:4414` on mainnet. |
| `src/routes.mjs` | The routes, as an Express router with the `@x402` payment middleware: `/health`, and the paid `POST /paid` (the calculator). |
| `src/settings.mjs` | Reads the network, the facilitator key and your receiving address. |
| `wasit.config.json` | Wasit's config: a `testnet` and a `mainnet` environment, the route, and a `reject` case for X402-11. |
| `.github/workflows/wasit.yml` | Runs Wasit in GitHub Actions: the free checks on every pull request; on a push to `main` the testnet payment checks and the read-only checks on mainnet; the paid checks on mainnet by hand only (Steps 5 to 7). |
| `test/` | Offline tests: `npm test`. |

## The folder, before and after

**After you clone it and run `npm ci`** (Step 1):

```
wasit-starter/
├── .github/workflows/wasit.yml   runs Wasit in CI (Step 5)
├── src/
│   ├── routes.mjs                the paid route: the minimum balance calculator
│   └── settings.mjs              reads the network and your receiving address
├── test/                         offline tests: npm test (EDIT test/routes.test.mjs when you change the route)
├── server.mjs                    starts the seller
├── wasit.config.json             your receiving address (Step 2), a valid and a refused request
├── package.json, package-lock.json, .npmrc, .gitignore, LICENSE, README.md
└── node_modules/                 made by npm ci, not in git
```

**After the runs** (Steps 3 to 7), these appear next to them, made by Wasit and by the `tee` in the commands:

```
├── ledgers/                      wasit-ledger-<time>.json, one per paid mainnet run (Step 7)
├── testnet-run.txt               the output of Step 4
├── mainnet-read-only.txt         the output of Step 6
└── mainnet-run.txt               the output of Step 7
```

You only change three files: `src/routes.mjs`, `wasit.config.json` and `test/routes.test.mjs`. Leave `server.mjs`,
`src/settings.mjs` and `package.json` alone. The `ledgers/` folder and the `.txt` files are not in `.gitignore`, so do not
run `git add .` after a run: add the files you mean to, and paste the `.txt` into your Wasit report issue.

How it pays and gets paid:

- The facilitator is the Built on Stellar x402 facilitator (OpenZeppelin Channels). It verifies and settles each
  payment and pays the network fee, so **the seller holds no Stellar secret key**: only your receiving address and an
  API key for the facilitator.
- `X402_NETWORK` picks the network: `stellar:testnet` (the default) or `stellar:pubnet` (mainnet).
- Your receiving address is read from `wasit.config.json` (`pinned.payTo` of the environment on that network). The
  seller and Wasit read the same value, so they always agree.
- On testnet without `OZ_API_KEY`, the seller uses the public facilitator at `https://www.x402.org/facilitator`
  (testnet only, no key). That is what happens in CI, where a pull request has no secrets.

Commands are shown for macOS and Linux shells (bash or zsh); PowerShell lines follow where they differ. Run on Windows so
far: `npm ci`, `npm test` and the free checks (Step 3) on a `windows-latest` runner, in Windows PowerShell 5.1 and PowerShell 7.
The paid steps (4 and 7) have run in PowerShell 7 on macOS, not yet on Windows.

## Before you start

- Node 22 or later, and git.
- A public GitHub repository of your own, with GitHub Actions turned on.
- Two Stellar **testnet** accounts, each with test XLM and a trustline to USDC
  (`USDC:GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5`): one that pays (Wasit signs with it) and one that
  receives (`payTo`). [Stellar Lab](https://lab.stellar.org) can create them, fund them with Friendbot and add the
  trustline (a Change Trust operation). Then get test USDC for the payer at
  [faucet.circle.com](https://faucet.circle.com) (Stellar testnet).
- A testnet API key for the facilitator. It needs no login:

  ```sh
  curl https://channels.openzeppelin.com/testnet/gen
  ```

  It prints the key: do not run it while you record your screen. Keep the key in your shell. Never put it in a file
  in your repository.

## Step 1: install and test

Clone this repository, then:

```sh
npm ci
npm test
```

## Step 2: put your receiving address in the config

Open `wasit.config.json` and replace the placeholder `GAAAA…WHF` in `environments.testnet.pinned.payTo` with your
testnet receiving address (not the payer's).

The receiving address needs its own setup, or the paid checks end with `no-verdict`: it must exist on testnet (XLM from
Friendbot) and hold a trustline to the testnet USDC (see "Before you start"). It needs no USDC balance. You can check
it with `npx -y @wasit-dev/cli@0.8.0 wallet status --role x402` when `STELLAR_PRIVATE_KEY` holds that account's key, or
look the address up in [Stellar Lab](https://lab.stellar.org).

Until you do, the seller refuses to start and says why. That includes the first workflow run on GitHub, right after
you create your repository: it fails until this step is pushed.

## Step 3: the free checks (no payment)

```sh
printf 'OZ testnet key: '; read -rs OZ_API_KEY; echo; export OZ_API_KEY
npx -y @wasit-dev/cli@0.8.0 run --read-only --start
```

`--start` makes Wasit start the seller (`npm start`), wait for `http://127.0.0.1:4413/health`, run the checks and
stop the seller. Expect `PASS` for X402-01 to X402-05 and `Result: 1 graded (exit 0)`.

## Step 4: the paid checks on testnet (11 passes)

Give Wasit the payer's testnet secret key in your shell (a key made only for testing: see the warning under
[Keys](#keys)), then run without `--read-only`:

```sh
printf 'Testnet payer secret: '; read -rs STELLAR_PRIVATE_KEY; echo; export STELLAR_PRIVATE_KEY
npx -y @wasit-dev/cli@0.8.0 run --start 2>&1 | tee testnet-run.txt
unset STELLAR_PRIVATE_KEY
```

Wasit keeps `STELLAR_PRIVATE_KEY` away from the seller it starts; `OZ_API_KEY` reaches the seller. Expect `PASS` for
X402-01 to X402-11. The run takes about two minutes: X402-11 waits until the authorization it signed has expired, to
prove the refused request was not charged. X402-06 makes the one payment that settles ($0.01); its line ends with the
transaction hash.

Keep `testnet-run.txt`. The `tee` in the command writes it for you as the run prints; you do not create it by hand. It holds
public keys and transaction hashes only, never a secret key. Paste its contents into your Wasit report issue.

### On Windows (PowerShell)

The `printf`, `read -rs`, `export`, `unset` and `tee` lines above are bash. In PowerShell, the same steps are:

```powershell
# Step 3
$env:OZ_API_KEY = [System.Net.NetworkCredential]::new('', (Read-Host 'OZ testnet key' -AsSecureString)).Password
npx -y @wasit-dev/cli@0.8.0 run --read-only --start

# Step 4
$env:STELLAR_PRIVATE_KEY = [System.Net.NetworkCredential]::new('', (Read-Host 'Testnet payer secret' -AsSecureString)).Password
npx -y @wasit-dev/cli@0.8.0 run --start 2>&1 | Tee-Object testnet-run.txt
Remove-Item Env:STELLAR_PRIVATE_KEY
```

`Read-Host` hides what you type; paste the key and check that `*` characters appear before you press Enter (an empty
answer leaves the variable unset, and Wasit says `STELLAR_PRIVATE_KEY is not set`). In `cmd`, use `set NAME=value`
instead (the value stays visible). In Windows PowerShell 5.1, `2>&1` can print npm's warnings as red errors; the run
continues. The first run can take a few minutes before the seller is ready.

Two accounts are needed, and both need a trustline to the testnet USDC: the payer (which also needs test USDC from the
faucet) and the receiving address in `wasit.config.json`. Without the receiver's trustline the run ends with
`no-verdict` and `Stellar trustline is missing for account G...`; without USDC in the payer, with
`This run's payer holds less of ... USDC`.

## Step 5: the checks in CI

Commit and push. The workflow in `.github/workflows/wasit.yml` has three jobs, each with the Wasit Action pinned to
the commit of the Wasit v0.8.0 release (`45e6802`). Keep it pinned to a commit.

**Wasit (testnet).** On every pull request it runs Wasit's free checks (X402-01 to X402-05) on Stellar testnet: it
starts the seller, runs the checks, and writes a check named "Wasit conformance" and a comment on the pull request.
It needs no secret and makes no payment.

On a push to `main`, and when you start it by hand (Actions, Wasit, Run workflow, `testnet-full`), it also runs the
payment checks on testnet (X402-06 to X402-11, test USDC only) if your repository has the secret
`WASIT_TESTNET_PAYER`: the secret key of your testnet payer from Step 4, an account made only for testing (see
[Keys](#keys)). Add it in Settings, Secrets and variables, Actions, New repository secret. Without it, this job runs
the free checks. The key is never given to a pull request run.

**Wasit (mainnet, read-only)** and **Wasit (mainnet, paid, by hand)**: Steps 6 and 7.

## Step 6: the free checks on mainnet (no payment)

The same free checks (X402-01 to X402-05), on Stellar mainnet. They pay nothing and sign nothing, and need no Stellar
secret key. You need:

1. **A mainnet API key** for the facilitator. It needs a GitHub login at `https://channels.openzeppelin.com/gen`. A
   testnet key does not work on mainnet, and the reverse.
2. **Your mainnet receiving address** in `environments.mainnet.pinned.payTo` of `wasit.config.json` (not the payer's).
   It needs XLM and a trustline to Circle's USDC before it can receive a payment (Step 7).

**Terminal 1**, the seller on mainnet:

```sh
printf 'OZ mainnet key: '; read -rs OZ_API_KEY; echo; export OZ_API_KEY
X402_NETWORK=stellar:pubnet npm start
```

It prints `seller ready on http://127.0.0.1:4414/paid (POST, $0.01, stellar:pubnet, …)`. The mainnet seller listens
on 4414 and the testnet one on 4413, so a seller left running on one network is never the one a run on the other
reaches.

**Terminal 2**, in the same folder, without `--start` (Wasit reads the seller of Terminal 1):

```sh
npx -y @wasit-dev/cli@0.8.0 run --read-only --env mainnet 2>&1 | tee mainnet-read-only.txt
```

Expect `PASS` for X402-01 to X402-05. Stop the seller in Terminal 1 with Ctrl+C.

**In PowerShell**, the same two terminals. Terminal 1, in the starter folder (a variable in front of a command is bash
only, so it is set first):

```powershell
$env:OZ_API_KEY = [System.Net.NetworkCredential]::new('', (Read-Host 'OZ mainnet key' -AsSecureString)).Password
$env:X402_NETWORK = 'stellar:pubnet'
npm start
```

Terminal 2:

```powershell
npx -y @wasit-dev/cli@0.8.0 run --read-only --env mainnet 2>&1 | Tee-Object mainnet-read-only.txt
```

After Ctrl+C in Terminal 1, clear the variables: `Remove-Item Env:OZ_API_KEY; Remove-Item Env:X402_NETWORK`.

**In CI.** Add your mainnet API key as the repository secret `OZ_MAINNET_API_KEY`. The job "Wasit (mainnet,
read-only)" then runs on every push to `main`, and by hand (`mainnet-read-only`): it starts the seller on mainnet in
the job, with that key, and runs the free checks against it. It never runs on a pull request, so the key never
reaches code under review. Without the secret, the job says so and runs nothing.

## Step 7 (optional): the paid checks on mainnet

This pays real USDC from the payer account. Only for x402 on `stellar:pubnet`.

**In the Wasit workshop, this step is only for the best builders.** The Wasit Labs team sends them the funds for the
run. Before the run, post this comment on your report issue, as your written agreement to be a mainnet tester:
"I agree to be a mainnet tester: I run Wasit's paid check on my own service, with my own key, using the funds the
Wasit Labs team sends."

You need, besides Step 6:

1. **Two mainnet accounts**, each with XLM for its minimum balance and a trustline to Circle's USDC
   (`USDC:GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN`): a payer, and a different receiving address. Use
   a payer account made for this run only. It must hold at least the price plus the highest price again ($0.02 at
   $0.01 a call) and at most $10 in USDC: Wasit refuses to start otherwise.
2. **The RPC.** Mainnet has no default RPC. The config names `https://mainnet.sorobanrpc.com`; you can choose another
   from [the list of providers](https://developers.stellar.org/docs/data/apis/rpc/providers) and put it in `rpcUrl`.

The config caps the mainnet run at $1 (`maxRunUsd`); Wasit itself signs at most $1 a payment and $5 a run. With the
$0.01 price the run plans at most $0.045 and settles one payment of $0.01.

### From your terminal

**Terminal 1**: the seller on mainnet, as in Step 6.

**Terminal 2**, in the same folder. First the plan, which reads no key and signs nothing:

```sh
npx -y @wasit-dev/cli@0.8.0 run --dry-run --env mainnet
```

Then the run. `read -rs` takes the key without showing it, so it never appears on screen or in your shell history:

```sh
printf 'Mainnet payer secret: '; read -rs WASIT_MAINNET_PAYER_SECRET; echo; export WASIT_MAINNET_PAYER_SECRET
npx -y @wasit-dev/cli@0.8.0 run --mainnet --env mainnet --ledger-dir ./ledgers 2>&1 | tee mainnet-run.txt
unset WASIT_MAINNET_PAYER_SECRET
```

`wasit run --mainnet` reads the key from `WASIT_MAINNET_PAYER_SECRET` only, and does not read `.env`. It prints
`MAINNET RUN` first, writes every signature to a run ledger in `./ledgers` before the key signs, waits until every
authorization it signed has expired, then compares the payer's balances with the ledger. Keep:

- `mainnet-run.txt`, from the `MAINNET RUN` line to the `Result` line;
- the ledger file in `./ledgers` (`wasit-ledger-<time>.json`);
- the transaction hash at the end of the X402-06 line.

Stop the seller in Terminal 1 with Ctrl+C.

**In PowerShell**, Terminal 1 as in Step 6 (above). Terminal 2, first the plan, then the run:

```powershell
npx -y @wasit-dev/cli@0.8.0 run --dry-run --env mainnet
$env:WASIT_MAINNET_PAYER_SECRET = [System.Net.NetworkCredential]::new('', (Read-Host 'Mainnet payer secret' -AsSecureString)).Password
npx -y @wasit-dev/cli@0.8.0 run --mainnet --env mainnet --ledger-dir ./ledgers 2>&1 | Tee-Object mainnet-run.txt
Remove-Item Env:WASIT_MAINNET_PAYER_SECRET
```

Check the plan before you type the key: `Refused` or `ECONNREFUSED` there means the seller in Terminal 1 is not running.

### From GitHub Actions, by hand

The Action runs the paid checks on mainnet only when you start the job by hand on `main`, and only against a deployed
seller (an `https://` address): it starts no service on mainnet.

1. **Deploy the seller on mainnet** (see [Deploying](#make-it-yours) and [On Vercel](#make-it-yours)), with
   `X402_NETWORK=stellar:pubnet` and your `OZ_API_KEY` in your host's secret settings.
2. **Add its environment** to `wasit.config.json`, next to `mainnet`, with your seller's address and the same
   `payTo` as `mainnet`:

   ```json
   "mainnet-deployed": {
     "baseUrl": "https://your-seller.example.com",
     "network": "stellar:pubnet",
     "operatedByMe": true,
     "rpcUrl": "https://mainnet.sorobanrpc.com",
     "maxRunUsd": 1,
     "pinned": {
       "payTo": "the same address as environments.mainnet",
       "asset": "CCW67TSZV3SSS2HXMBQ5JFGCKJNXKZM7UQUWUZPUTHXSTZLEO7SJMI75"
     }
   }
   ```

3. **Create the GitHub environment `wasit-mainnet`** (Settings, Environments, New environment): deployment branches
   `main` only, yourself as a required reviewer, and the environment secret `WASIT_MAINNET_PAYER_SECRET` (the payer
   of item 1). Never put this key in a repository secret.
4. **Warm up the seller** with one request, so a cold start does not make the job stop at "Invalid payment required response":
   `curl -s -X POST -H 'content-type: application/json' -d '{"trustlines":1,"offers":0,"signers":0,"dataEntries":0}' https://your-seller.example.com/paid` must answer 402.
   Then **run it**: Actions, Wasit, Run workflow, branch `main`, `mainnet-paid` (and the environment name, if not
   `mainnet-deployed`). Approve the job when GitHub asks. The run ledger is uploaded as the artifact
   `wasit-mainnet-ledger`: it holds no key, and it holds the payer's address and balances.

The mainnet opt-in and its rules: [the Wasit guide](https://www.usewasit.dev/docs/guides/mainnet-opt-in).

## Without OpenZeppelin

Wasit does not depend on the facilitator: it reads what settled on the chain itself. This starter uses OpenZeppelin on
mainnet, and refuses to start there without `OZ_API_KEY`. The public facilitator at `https://www.x402.org/facilitator`
is testnet only. To run on mainnet without OpenZeppelin's hosted facilitator, your service needs another facilitator
that settles on `stellar:pubnet`, for example:

- **Run the facilitator yourself** with the OpenZeppelin Relayer and its
  [x402 facilitator plugin](https://github.com/OpenZeppelin/relayer-plugin-x402-facilitator)
  ([guide](https://docs.openzeppelin.com/relayer/1.4.x/guides/stellar-x402-facilitator-guide)), then point the
  facilitator client in `server.mjs` at it.
- **Verify and settle inside your service** with the facilitator side of the x402 packages (`x402Facilitator` from
  `@x402/core/facilitator` with the scheme from `@x402/stellar/exact/facilitator`). Your server then holds a Stellar
  secret key that signs the transactions and pays their fee: keep it in your host's secret settings, in an account
  made for this that holds only the XLM it needs.

Either way, run the same Wasit checks: the testnet run first, then the mainnet run.

## Make it yours

- **The route.** Change `ROUTE`, the handler and its answer in `src/routes.mjs`, then the endpoint in
  `wasit.config.json` (`path`, `method`, `body`) and the tests in `test/routes.test.mjs` to match.
- **The reject case.** X402-11 sends a valid payment with the request in `reject` and expects your route to refuse
  it without charging it. Refuse with a 4xx or 5xx answer: the payment middleware settles every answer below 400,
  redirects included. Check the request in the handler, after the payment middleware, as `src/routes.mjs` does: a route
  that refuses the request before it asks for payment gives X402-11 nothing to watch, and the check is skipped.
  Without a `reject` case it is skipped too.
- **The price and the lifetime.** `PRICE` in `src/routes.mjs`: keep it low, on mainnet you pay it yourself.
  `LIFETIME_SECONDS` stays between 30 and 300, or X402-11 is skipped.
- **Deploying.** `HOST` and `PORT` set where the seller listens (default `127.0.0.1`, and 4413 or 4414 by network).
  For a deployed service, add an environment with its `https://` address as `baseUrl`, on the same network and with
  the same `pinned.payTo` as the local one.
- **On Vercel.** The seller deploys as an Express app, with `server.mjs` as the entrypoint (Vercel requires the
  entrypoint to import `express`, which is why `server.mjs` creates the app). In the project's settings, our
  deployment set `HOST=0.0.0.0`, and for mainnet `X402_NETWORK=stellar:pubnet` and `OZ_API_KEY`. Turn off Vercel
  Authentication (Deployment Protection) for the address Wasit reads, or Wasit gets Vercel's login page instead of
  your seller.

## Keys

| Variable | Who reads it | Where it lives |
| --- | --- | --- |
| `OZ_API_KEY` | the seller | your shell, or your host's secret settings |
| `STELLAR_PRIVATE_KEY` | Wasit (testnet payer) | your shell, for one run |
| `WASIT_TESTNET_PAYER` | the workflow (testnet payer, on a push to `main` or by hand) | a repository secret: a testnet key made only for testing |
| `OZ_MAINNET_API_KEY` | the workflow (the seller on mainnet, read-only job) | a repository secret |
| `WASIT_MAINNET_PAYER_SECRET` | Wasit (mainnet payer) | your shell, for one run; or the secret of the GitHub environment `wasit-mainnet`, never a repository secret |

Never commit, paste or share a key, and never show one on screen in a demo video. `.gitignore` keeps `.env` out of
git, and `wasit.config.json` refuses any value shaped like a Stellar secret key. Run Wasit only against a service you
operate.

> [!WARNING]
> **Use test-only keys for the testnet runs, and keep mainnet funds away from them.**
>
> - The testnet payer (`STELLAR_PRIVATE_KEY`) must be a key made only for testing, from an account that holds test
>   funds and nothing else. Never use an address that holds a mainnet balance.
> - A Stellar secret key is not tied to a network: the same key also controls that address on mainnet. If you put the
>   key of an account with mainnet funds into a testnet run or a GitHub secret, whoever can read it controls those funds.
> - Make a new key for the test: `npx -y @wasit-dev/cli@0.8.0 wallet create --role x402 --fund` makes one and funds it on
>   testnet. Check that the account holds nothing on mainnet before you use it.
> - The full x402 payment checks (Step 4) must only ever spend test funds, from an account used for experiments.
> - The mainnet payer is a different account, made for the mainnet run only (Step 7). Its key goes only in your shell
>   or in the secret of the GitHub environment `wasit-mainnet`, with a required reviewer.

## When something fails

| Message | What to do |
| --- | --- |
| `pinned.payTo is still the template's placeholder` | Step 2 (or Step 6, item 2, for mainnet). |
| `the facilitator … did not answer /supported` | Check `OZ_API_KEY`: it must be the key of the network in `X402_NETWORK`. If the reason is `fetch failed`, the facilitator was not reached: try again. |
| `X402_NETWORK is stellar:pubnet: set OZ_API_KEY` | Mainnet needs the OpenZeppelin mainnet key. |
| `cannot read wasit.config.json (ENOENT)` | Run Wasit from this folder, or pass `--config <path>`. |
| `a paying run there needs --mainnet` | You ran the mainnet environment without `--mainnet`. |
| `Wasit mainnet read-only not run` (a notice in the Actions run) | Add the repository secret `OZ_MAINNET_API_KEY` (Step 6). |
| `The seller did not answer on http://127.0.0.1:4414/health` (Actions) | The seller's own message is printed above it: usually `OZ_API_KEY` is not the mainnet key, or the mainnet `payTo` is still the placeholder. |
| The paid mainnet job stops before it signs | Start it by hand on `main`, with a deployed `https://` seller in the environment you named, and `WASIT_MAINNET_PAYER_SECRET` in the GitHub environment `wasit-mainnet`. The job summary says which rule stopped it. |
| `the service exited with code 2 before it answered` | The seller's own message is just above it. |
| `EADDRINUSE` (port already in use) | Another seller is still running on that port (4413 testnet, 4414 mainnet): stop it with Ctrl+C. |

## What was tested

On 2026-12-21, on Windows 11 with Node 24 and Windows PowerShell 5.1:

- `npm test`: 37 tests pass, among them the calculator against a stand-in facilitator: valid requests are answered
  and settled once; every refused request (see [API](#api)) is verified and not settled.

On 2026-12-22, on the same machine, with Wasit 0.8.0 on Stellar testnet (test funds only):

- `wasit run --read-only --start`: X402-01 to X402-05 pass.
- `wasit run --start`: X402-01 to X402-11 pass. X402-06 settled one payment of 0.01 USDC:
  [the transaction](https://stellar.expert/explorer/testnet/tx/f33d473b667ae789b851d213183106c4b2af32a7023cd1541303ae3ae5b10750).

On 2026-12-23, on Stellar mainnet: `wasit run --read-only --env mainnet`: X402-01 to X402-05 pass; nothing was paid or
signed. The paid checks on mainnet have not been run.

The full session is in [docs/ux-session.md](docs/ux-session.md). The starter's own test history
is in [its README](https://github.com/wasit-labs/wasit-starter#what-was-tested).

## License

MIT. See `LICENSE`.
