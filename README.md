# Quorum Keep

**Weighted 67% quorum countdowns and permissionless batch P-Chain top-ups for every Avalanche L1.**

**Live App:** https://quorum-keep.vercel.app | **Demo Video:** https://youtu.be/C7kaCsQWGcI | **Mainnet Census:** https://quorum-keep.vercel.app/proof | **Fuji Sandbox:** https://quorum-keep.vercel.app/try

---

## Why Quorum Keep Exists

Under Avalanche's ACP-77 continuous fee model, every Avalanche L1 validator drains AVAX from its P-Chain validation balance (~1.33 AVAX per 30 days at baseline dynamic fees) until its balance hits `0 AVAX` and P-Chain deactivates it automatically. If enough weighted validators deactivate before an operator tops them up, active consensus weight drops below **67%** and the L1 stalls.

On December 12, 2026, a full mainnet census of `data-api.avax.network/v1/networks/mainnet/l1Validators` measured this hazard across all **80 mainnet ACP-77 L1s** (**1,922 registered validators**):

- **1,433 of 1,922 validators (74.6%)** sit inactive at `0 AVAX`, including 7 entirely dead L1s (`coqnet`, `CXChain`, `deraalpha`, and 4 others).
- **2 live L1s are already below 67% active consensus weight today:** `CodeNekt` (`54.74%`, 8 of 14 nodes active) and `omnicoin` (`55.56%`, 5 of 7 nodes active).
- **8+ active L1s cross the 67% quorum-loss cliff within 5 to 18 days** at baseline burn (`Athera` 5.4d, `cyberia` 6.2d, `blerifymain` 8.6d, four `settlement` L1s at 7.6d to 11.5d, and `vlxL1` at 18d).
- **139 of 489 live validators (28.4%) across 13 L1s hold under 1.0 AVAX** (<22 days runway). Flagship gaming L1 **`beam`** has **78 of 89 validators (87.6%) below 1.0 AVAX**, starting to drop in ~3.5 hours (`0.0065 AVAX` lowest), while 11 anchor validators keep weighted quorum above 67%.

Builders Hub currently caps validator alerts at 20 manual NodeIDs per user (email-only, no fleet quorum countdown) and its Console top-up UI processes only **1 validator at a time**.

**Quorum Keep** turns raw P-Chain balances into a weighted 67% quorum clock and a zero-custody batch refill workflow. Because `IncreaseL1ValidatorBalanceTx` is permissionless on Avalanche P-Chain, any treasury signer, DAO ops script, or community member can top up an entire L1 fleet without touching validator signing keys.

---

## For Reviewers: Try It in 60 Seconds (No Sign-Up)

1. **Fleet Explorer (`/`):** Browse all 80 mainnet ACP-77 L1s sorted by operational urgency (`Below 67%` -> `<14d cliff` -> `<30d` -> `Stable` -> `Dead`), or toggle to Fuji testnet (`600` validators).
2. **Quorum Survival Simulator (`/l1/[subnetId]`):**
   - Click the **Simulate** card (`settlement`) to see the red `Current runway` curve drop below 67% in `7.6d` against the green `After batch refill` curve holding 100% until `60d`.
   - Open **`beam`** and toggle **`Weight %`** vs **`Nodes %`** to see why 78 of 89 nodes drop within 14 days while 11 heavy anchor nodes preserve 67% weight until 268d.
   - Stress-test the burn multiplier (`1x`, `2x`, `5x` ACP-77 dynamic fee surge), inspect exact AVAX + USD refill cost, sign sequential P-Chain transactions with Core Wallet, or copy a ready-to-run `platform-cli` bash runbook.
3. **Zero-Wallet Fuji Sandbox (`/try`):** Pick up to 3 live Fuji testnet validators and inspect verified `pChain.prepareIncreaseL1ValidatorBalanceTxn` payloads (or broadcast live on Fuji when `FUJI_PCHAIN_PRIVATE_KEY` is funded or Core Wallet is connected in Fuji mode).
4. **Reproducible Mainnet Evidence (`/proof`):** Compare the recorded Dec 12, 2026 baseline side-by-side with a live Glacier Data API re-query.

---

## CLI Usage (Headless CI & Ops Runbooks)

Quorum Keep includes a zero-dependency-on-browser CLI that reads live Avalanche Glacier data (with verified snapshot fallback) and exits with non-zero status when an L1 drops below your threshold:

```bash
# Audit all 80 mainnet ACP-77 L1s sorted by quorum urgency
pnpm check-l1

# Inspect Beam's 89 validators and compute a 60-day refill plan
pnpm check-l1 beam --target 60

# Stress-test a fleet under a 2x ACP-77 dynamic fee surge
pnpm check-l1 settlement --below 30 --target 60 --fee-mult 2

# Emit a copy-pasteable platform-cli bash runbook for CI or multisig ops
pnpm check-l1 settlement --target 60 --emit-sh > refill-settlement.sh

# Audit Fuji testnet fleets
pnpm check-l1 --network fuji
```

---

## Local Development

Requirements: Node.js `>= 20`, `pnpm >= 9`.

```bash
pnpm install
cp .env.example .env.local   # optional: add FUJI_PCHAIN_PRIVATE_KEY for live Fuji broadcasts on /try
pnpm test                    # run Vitest ACP-77 quorum math & batch planner tests
pnpm dev                     # start local server at http://localhost:3171
```

Refresh the bundled Mainnet and Fuji fallback snapshots directly from Avalanche Glacier API + CoinGecko:

```bash
pnpm snapshot
```

---

## Architecture & Key Files

| Path | Role |
|---|---|
| `src/lib/acp77.ts` | Pure ACP-77 burn engine (`44,333,333.33 nAVAX/day` baseline), weighted 67% quorum-loss timeline walk, refill batch planner, `platform-cli` bash generator, and `@avalanche-sdk/client` JSON payload builder |
| `src/lib/avalanche.ts` | Live Glacier Data API client (`/l1Validators`, `/blockchains`) + CoinGecko AVAX spot price + 5-minute in-memory cache + verified Dec 12, 2026 snapshot fallback |
| `src/lib/chains.ts` | Clean Mainnet and Fuji chain descriptors for `@avalanche-sdk/client` |
| `src/lib/core-wallet.ts` | Browser Core Wallet sequential `IncreaseL1ValidatorBalanceTx` runner using `createWalletClient` from `@avalanche-sdk/client` + P-Chain `Committed` status poller |
| `src/lib/pchain-fuji.ts` | Server-side Fuji P-Chain dry-run verifier (`platform.getFeeState`) and rate-capped live Fuji broadcaster |
| `scripts/quorum-cli.ts` | Standalone CLI (`pnpm check-l1`) with `--below`, `--target`, `--fee-mult`, `--include-dead`, and `--emit-sh` |
| `tests/acp77.test.ts` | 7 Vitest unit tests covering weighted 67% drops, unequal weights, partially dead L1s, 2x/5x fee surges, batch top-ups, and dead-node revival |

### Upstream SDK Note (`@avalanche-sdk/client@0.1.4`)

While integrating `@avalanche-sdk/client@0.1.4` with Next.js 15 and `viem@2.37.6`, we caught a build-breaking barrel export: `dist/_esm/chains/index.js` re-exports `ekta` from `viem/chains`, which was removed in newer `viem` releases. Quorum Keep avoids the broken barrel cleanly in `src/lib/chains.ts`, and fixing this upstream in Ava Labs' SDK repo is included in Milestone 1 of our grant plan.

---

## Honest Limitations & Grant Roadmap

- **Current live scope (Milestone 0, already shipped):** Live 80-L1 Mainnet & Fuji census, weighted 67% quorum-loss simulator, Core Wallet sequential batch top-up runner, `platform-cli` runbook export, CLI (`pnpm check-l1`), and Fuji sandbox.
- **What is not live yet (funded by the $6,000 Team1 Mini Grant across 6 weeks):**
  - **Milestone 1 ($2,000, Weeks 1-2):** Published `@quorum-keep/cli` npm package, GitHub Action & webhook/Telegram/Slack quorum-cliff alerting (no 20-NodeID cap), live P-Chain `getFeeState` dynamic rate tracking in the UI, and an upstream PR fixing `@avalanche-sdk/client`'s `ekta` re-export.
  - **Milestone 2 ($2,000, Weeks 3-4):** C-Chain treasury-to-P-Chain automated refill keeper (funding P-Chain validator refills from an L1 team's C-Chain AVAX/USDC multisig via Safe/spend-capped relayer without exposing validator keys).
  - **Milestone 3 ($2,000, Weeks 5-6):** Onboard 3+ live Avalanche L1 operator teams on mainnet, publish security review & operator runbooks, and release a public 30-day post-mortem showing prevented validator deactivations.

## License

MIT
