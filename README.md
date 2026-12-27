# PeptideLedger

> **ETHChiangmai & Longevity Hackathon 2026** — *Longevity Track* (with Optional *Kleros: Build the AI Economy* COA Escrow Contract)

**Live demo:** https://peptide-ledger.pages.dev · **Source:** https://github.com/OwenZhao9/peptide-ledger · **iOS app profile:** https://peptide-ledger.pages.dev/peptideledger.mobileconfig

**PeptideLedger** is a local-first, privacy-preserving PWA workbench for peptide reconstitution math, vial inventory & 28-day stability tracking, anatomical injection-site rotation, batch Certificate of Analysis (COA) quality verification, and evidence-based scientific education.

---

## Core Features

1. **Today Dashboard & Custom Scheduler**:
   - 7-day adherence strip, low-supply & 28-day cold-storage alerts, Next Dose focus card with live inline syringe gauge, and `+ Add Schedule` builder.
   - Quick Daily Wellness Check-In (Sleep, Energy, Resting HR, Notes).
2. **Precision Reconstitution Calculator**:
   - Supports `mg`, `mcg`, and `IU` units across `U-100 (1.0 mL / 0.5 mL / 0.3 mL)` and `U-40 (1.0 mL)` syringes.
   - Real-time graduated 3D syringe gauge (Three.js, lazy-loaded with the 2D SVG gauge as loading placeholder and WebGL fallback), concentration (`mg/mL`), doses per vial, safety overflow/sub-1U warnings, and `+ Save as Active Vial`.
3. **Interactive Site Rotation Body Map**:
   - Interactive 3D body figure (Three.js, lazy-loaded) with clickable front/back injection sites highlighting `Suggested`, `Used recently`, and `Rested` zones, automatically deducting logged volume from the active vial.
4. **Stack & COA Quality Ledger (+ Optional Kleros Escrow)**:
   - Active & unopened backup vial management with batch/lot tracking and COA quality verification cards (HPLC purity, endotoxin & heavy metals indicators).
   - `contracts/CoaBondEscrow.sol` (ERC-792 `IArbitrable`) is deployed on Arbitrum Sepolia (`0x17AdFe3724EaE100F815fA0746Db8bA505e044ed`) against the official Kleros V2 testnet arbitrator `KlerosCore` (`0xE8442307d36e9bf6aB27F1A009F95CE8E11C3479`). The Stack tab reads on-chain batches over public RPC and uses an EIP-1193 wallet to stake ETH bonds and open real Kleros disputes.
5. **Analytics, Half-Life Curve & Wearable CSV Import**:
   - 28-day adherence heatmap, mathematical exponential-decay half-life curve, past-dose backlogging, and wearable recovery CSV import (HRV / Sleep / RHR).
6. **Science Education & AI COA Lab Assistant**:
   - Peer-reviewed & preclinical compound reference cards clearly labeled by evidence level (`Clinical / Approved`, `Early Human`, `Preclinical / Animal`).
   - Offline rule-based COA parser + file upload (`.txt`/`.csv`) + AI extraction & literature Q&A locked against dosing advice. On the hosted site a rate-limited server-side proxy (`/api/chat`, Cloudflare Pages Function) provides a shared DeepSeek-backed assistant so visitors can try it without a key; adding your own key in Settings calls your provider directly from the browser instead. Only the submitted certificate text or question is sent to the model.
7. **100% Local-First Data Sovereignty (PWA)**:
   - All data stays in browser `localStorage` with JSON Export/Import backup. Installable PWA with 192/512 icons and a service worker that caches the app shell for offline use.
8. **iOS Home Screen App**:
   - `Get iOS App` in the header installs an Apple Web Clip configuration profile (`/peptideledger.mobileconfig`) that places PeptideLedger on the iPhone/iPad Home Screen in full screen, with the app icon embedded in the profile. Safari's Share → Add to Home Screen is available as a direct alternative.

---

## Run Locally

```bash
pnpm install
pnpm dev
```

Build for production:

```bash
pnpm build   # tsc && vite build
pnpm test    # vitest unit tests
pnpm lint    # eslint
```

Hosted assistant (optional, for local testing): create `.dev.vars` containing `DEEPSEEK_API_KEY=...` and run `pnpm build && npx wrangler pages dev dist`. The key is stored as a Cloudflare Pages secret in production and is never committed to the repository or shipped to the browser.

---

## Honest Disclosure & Safety Notice

- **Built from scratch** during ETHChiangmai & Longevity Hackathon 2026.
- **Sample Data**: Pre-loaded vials, schedules, and wearable CSV samples are clearly labeled as sample demo data for preview.
- **Kleros Module**: `CoaBondEscrow` is live on Arbitrum Sepolia at `0x17AdFe3724EaE100F815fA0746Db8bA505e044ed`, wired to the official Kleros V2 testnet `KlerosCore` at `0xE8442307d36e9bf6aB27F1A009F95CE8E11C3479`. On-chain test state: batch #0 (LOT-26A-119) has a 0.0005 ETH bond staked and a real Kleros dispute #279 opened; its ruling is still pending a Kleros jury and settles the bond via `rule()`. Testnet only, no real funds, and the contract is not audited.
- **Frontend Write Path**: Tested in Chrome with MetaMask (Account 1 `0x5e56e252589b2c0acd1e983ee75520c5eb71abad`): `Connect Wallet` → `Stake COA bond on-chain` → MetaMask transaction confirmation → `0x5964c82a852ac55f6ebe7306cd079fd5eccc59e457206a1a854546ac2d8d749f`, creating batch #1 with a 0.0005 ETH bond. The frontend reads the live base fee from the public RPC and passes an explicit `maxFeePerGas` on write calls.
- **Dispute #279 Evidence**: `ipfs://bafybeiblind-retest-81.4pct-vs-99.4pct` is a placeholder label used for the test challenge; no IPFS report was published behind it.
- **Hosted Assistant**: The shared proxy keeps the provider key server-side behind same-origin checks and an in-memory per-IP rate limit (20 requests / 10 minutes). Rate limiting is best-effort; set a spending cap on the DeepSeek dashboard before exposing it publicly.
- **3D Views**: The syringe and body figure are procedural Three.js models for visualization; they are not a medical anatomy reference.
- **Non-Medical Utility**: Calculation, inventory, and educational reference tool only. Not medical advice; does not recommend dosages or vendors.
