# PeptideLedger

> **ETHChiangmai & Longevity Hackathon 2026** — *Longevity Track* (with Optional *Kleros: Build the AI Economy* COA Escrow Contract)

**Live demo:** https://peptide-ledger.pages.dev · **Source:** https://github.com/OwenZhao9/peptide-ledger

**PeptideLedger** is a local-first, privacy-preserving PWA workbench for peptide reconstitution math, vial inventory & 28-day stability tracking, anatomical injection-site rotation, batch Certificate of Analysis (COA) quality verification, and evidence-based scientific education.

---

## Core Features

1. **Today Dashboard & Custom Scheduler**:
   - 7-day adherence strip, low-supply & 28-day cold-storage alerts, Next Dose focus card with live inline syringe gauge, and `+ Add Schedule` builder.
   - Quick Daily Wellness Check-In (Sleep, Energy, Resting HR, Notes).
2. **Precision Reconstitution Calculator**:
   - Supports `mg`, `mcg`, and `IU` units across `U-100 (1.0 mL / 0.5 mL / 0.3 mL)` and `U-40 (1.0 mL)` syringes.
   - Real-time graduated SVG syringe gauge, concentration (`mg/mL`), doses per vial, safety overflow/sub-1U warnings, and `+ Save as Active Vial`.
3. **Interactive Site Rotation Body Map**:
   - Front & Back anatomical SVG selector highlighting `Suggested`, `Used recently`, and `Rested` zones, automatically deducting logged volume from the active vial.
4. **Stack & COA Quality Ledger (+ Optional Kleros Escrow)**:
   - Active & unopened backup vial management with batch/lot tracking and COA quality verification cards (HPLC purity, endotoxin & heavy metals indicators).
   - Includes `contracts/CoaBondEscrow.sol` (ERC-792 `IArbitrable`) and an interactive local preview of the COA bond & Kleros dispute flow.
5. **Analytics, Half-Life Curve & Wearable CSV Import**:
   - 28-day adherence heatmap, mathematical exponential-decay half-life curve, past-dose backlogging, and wearable recovery CSV import (HRV / Sleep / RHR).
6. **Science Education & AI COA Lab Assistant**:
   - Peer-reviewed & preclinical compound reference cards clearly labeled by evidence level (`Clinical / Approved`, `Early Human`, `Preclinical / Animal`).
   - Offline rule-based COA parser + file upload (`.txt`/`.csv`) + optional browser-direct BYOK AI extraction & literature Q&A (strictly locked against medical dosing advice).
7. **100% Local-First Data Sovereignty (PWA)**:
   - All data stays in browser `localStorage` with JSON Export/Import backup and `manifest.webmanifest` for Home Screen installation.

---

## Run Locally

```bash
pnpm install
pnpm dev
```

Build for production:

```bash
pnpm build
```

---

## Honest Disclosure & Safety Notice

- **Built from scratch** during ETHChiangmai & Longevity Hackathon 2026.
- **Sample Data**: Pre-loaded vials, schedules, and wearable CSV samples are clearly labeled as sample demo data for preview.
- **Kleros Module**: `contracts/CoaBondEscrow.sol` provides the Solidity ERC-792 `IArbitrable` contract; the in-app Kleros panel is an interactive contract-flow preview (no live mainnet funds).
- **Non-Medical Utility**: Calculation, inventory, and educational reference tool only. Not medical advice; does not recommend dosages or vendors.
