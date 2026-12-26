# PeptideLedger - 3-minute Demo Day script

Target pace: ~145 words per minute (~430 words total). Bracketed lines are stage directions, not spoken.

---

**[0:00 - 0:25] The problem**

"Good morning. Meet Alex. Alex is tracking a peptide protocol with three tools: a spreadsheet, a folder of lab certificate screenshots, and memory. Which vial did I draw from? Which site did I use last? Was that 10 units or 0.1 milliliters?

Now imagine getting one of those wrong. Reconstitution math mixes milligrams, micrograms and International Units across U-100 and U-40 syringes. One decimal slip changes what is in the syringe.

And the deeper problem: most trackers want your health data on their servers, and many quietly drift into telling you what dose to take and where to buy it."

**[0:25 - 0:55] The idea**

"PeptideLedger is the opposite of that. It is a local-first workbench that makes the arithmetic transparent, the records honest, and the education explicit. It never recommends a dose. It never recommends a vendor. And your data never leaves your browser.

Six modules, one source of truth: a single calculation feeds the syringe gauge, the doses-per-vial figure, and the saved vial. They cannot disagree."

**[0:55 - 2:05] Demo**

"Let me show you three moments.

First, the calculator. Five milligrams in two milliliters, drawing 250 micrograms. The live barrel shows 10 units, 0.100 milliliters, ten doses per vial. If I ask for more than the barrel holds, it stops me.

Second, logging a dose. I confirm the suggested site on the body map. That one action updates the schedule, deducts from the right vial, writes the log, and rotates the next suggestion. Skipping writes an audit entry too, so my adherence numbers stay honest.

Third, the Stack and Science views. Every vial carries a COA quality record I entered myself: purity, lab, endotoxin, heavy metals as Pass, Fail, or Not tested. Nothing is pre-filled, no lot number is invented. The literature cards label every compound as Clinical or Approved, Early Human, or Preclinical or Animal. And my decay curve is drawn only from my own logged entries. No entries, no curve.

The COA parser works offline, with no key. Add your own API key and an optional assistant extracts fields, locked to extraction and education. It refuses dosing requests."

**[2:05 - 2:35] Trust by design**

"Three design choices make this trustworthy.

One: local-first. Data lives in browser storage; JSON backup and import are validated, never mixed with stale state.

Two: honesty. Demo data is labeled as sample data. Nothing is fabricated.

Three: guardrails. No dose recommendations, no vendor links, no prescription features anywhere in the interface."

**[2:35 - 3:00] Kleros layer and close**

"For the Kleros track, we ship an ERC-792 escrow contract: an agent vouching for a batch stakes a bond, and a challenge goes to a Kleros court. The in-app panel is an interactive preview only. The contract is not deployed yet, and we say so.

PeptideLedger does not pretend to be medicine. It is the transparent ledger underneath better decisions. Thank you."

---

## Anticipated judge questions

1. **"Is this medical advice? Aren't you worried about liability?"**
   No. There are no dose recommendations, no protocols, no vendor links and no prescription features anywhere in the product. The calculator converts what the user enters; the evidence cards are labeled by evidence level; every screen states it is not medical advice.

2. **"How do you know the COA data is real?"**
   We do not claim it is. Every COA record is user-entered, with separate Pass / Fail / Not tested fields for endotoxin and heavy metals, and an explicit "I have reviewed this certificate" checkbox. We never fabricate a lab, a purity value or a lot number.

3. **"Is the AI safe? What stops it from giving dosing advice?"**
   The assistant is optional and bring-your-own-key; without a key, the rule-based offline parser still extracts fields deterministically. The system prompt limits the AI to verbatim extraction or education, forbids dosing and vendor advice, and tells it not to invent citations. Errors such as 401 or 429 are surfaced, not hidden.

4. **"Is the Kleros part real, or just a mock-up?"**
   The Solidity contract `CoaBondEscrow.sol` exists in the repository. The in-app panel is clearly labeled as an interactive contract-flow preview; the contract is not deployed to a testnet or mainnet yet.

5. **"Why local-first? What happens if a user loses their device?"**
   No server means no central honeypot of sensitive health data. Users get one-click JSON export and validated import. The trade-off is real: no cross-device sync, and backup is the user's responsibility.

6. **"How is this different from a spreadsheet or existing peptide trackers?"**
   One shared calculation across gauge, inventory and logs; atomic dose logging that updates schedule, vial volume, site rotation and audit history together; evidence levels on every compound; and a COA record that separates what was measured from what was assumed. Most trackers also upsell or advise; we do neither.

7. **"What is the half-life curve actually showing?"**
   It is an illustrative exponential-decay model computed only from the user's own logged entries for that compound, with the half-life stated on screen. It is not a pharmacokinetic prediction and shows nothing when there are no logs.

8. **"Does it work offline and on mobile?"**
   The interface is responsive with a mobile bottom navigation, and it is installable as a PWA. All logic runs in the browser; no network call is needed except the optional AI features.

9. **"What is the business or sustainability model?"**
   The core ledger can stay free and local. Credible paths are a paid clinic or coach workspace with shared reporting, and white-label deployments for research or telehealth organizations that need COA record-keeping without holding patient data.

10. **"What would you build next?"**
    Three things: a testnet deployment of the escrow contract with a real dispute flow, optional encrypted sync for multi-device backup, and exportable adherence reports a clinician can read in under a minute.

11. **"How do you handle IU and unit conversions safely?"**
    IU-to-mass ratios vary by compound, so the calculator states the reference assumption on screen and asks the user to verify the product label; it never hides the conversion.

12. **"What was the hardest engineering problem?"**
    Keeping the math honest everywhere: one pure calculation feeds the gauge, doses per vial and saved vial, and logging is atomic so the ledger cannot drift from reality. The second was keeping the AI useful without letting it advise.
