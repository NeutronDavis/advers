# Advers — Legal Documentation Gap Memo

**Prepared:** 11 December 2026
**Documents reviewed:** `Advers_Terms_of_Service_Effective_28_December_2026.docx` (v1.0), `Advers_Privacy_Policy_Effective_28_December_2026.docx` (v1.0)
**Platform reviewed:** `advers` Next.js application (public site, client portal, Booster workspace, admin)
**Status:** Internal working memo. Not legal advice. For review by Nigerian counsel.

---

## 1. Summary

Both documents are well-drafted, internally consistent and correctly framed against the
Nigeria Data Protection Act 2023, the NDPC GAID 2025, the ARCON Act 2022 and Nigerian
consumer protection law. They are **complete as documents** but **incomplete for this
product**.

Three findings drive this memo:

1. **46 bracketed placeholders** remain (19 in the Privacy Policy, 27 in the Terms). Under
   the documents' own publication note they must be completed, and the final text reviewed
   by Nigerian counsel, before publication. These are now centralised in one file
   (`src/content/legal/company.ts`) and cannot be forgotten silently — see §5.
2. **Six product areas are not covered** by the current wording, and all six are live in the
   codebase today: Booster payouts, wallet/escrow, recurring subscriptions, KYC documents,
   proof-of-work evidence and the business-client DPA.
3. **Several operational duties are assigned to Advers by its own policy but have no
   implemented process**: retention schedule, rights-request handling, 72-hour breach
   notification, cookie notice, NDPC registration assessment. A policy that promises a
   process the business does not run is a compliance risk in itself.

---

## 2. What is already correct

| Item | Status |
| --- | --- |
| Version numbering (`1.0`) matches the database field `User.termsVersion` | Correct |
| Effective date (28 December 2026) precedes all campaign and platform activity | Correct |
| Lawful-basis table (Privacy §6) covers every processing purpose in the app | Correct |
| Controller/processor distinction (Privacy §1.3, Terms §17.2) | Correct and product-aware |
| Fraud section (Terms §9) is prominent, repeated in the intro and in a banner | Correct |
| Advertiser warranties and substantiation duties (Terms §8) | Correct |
| Media Partner independence (Terms §11) | Correct |
| Limitation of liability and indemnity caps (Terms §21, §23) | Reasonable, subject to counsel review |
| No analytics, pixels or advertising cookies are deployed | Policy wording is accurate today |

---

## 3. Gap register

Priority: **P1** = should be resolved before the documents are published; **P2** = before
the related feature is marketed as available; **P3** = housekeeping.

| ID | Area | Gap | Where it bites | Priority |
| --- | --- | --- | --- | --- |
| G-01 | Boosters | No Booster terms: independent-contractor status, commission, acceptance, proof, rejection, disputes, payout holds, tax | `/booster/*`, `/portal/booster-jobs` | P1 |
| G-02 | Wallet & escrow | No terms for wallet funding, escrow release, withdrawals, chargebacks, failed transfers, dormancy | `/portal/wallet`, `Wallet`, `LedgerAccount`, `AdvertiserWithdrawal` | P1 |
| G-03 | Subscriptions | No auto-renewal, price-change, cancellation or failed-payment clause | `/portal/billing`, admin subscriptions | P1 |
| G-04 | KYC data | Payout bank details, BVN/tax IDs, ID documents and liveness evidence are not named in the Privacy Policy | `/booster/verification`, `BoosterProfile`, `PayoutDestination` | P1 |
| G-05 | Proof-of-work evidence | Job photos, geolocation and screen proof may capture bystanders and personal data; only "proof of display" is addressed | `BoosterDeliverable`, `MediaAsset` | P1 |
| G-06 | Business DPA | Both documents reference a data processing agreement that does not exist | Terms §17.2, Privacy §14 | P1 |
| G-07 | Retention schedule | Privacy §16 says Advers *must* set actual periods; none are set | Privacy §16, Schedule 1 | P1 |
| G-08 | Rights & breach process | 72-hour notification and rights-request turnaround are promised, not operationalised | Privacy §18, §19 | P1 |
| G-09 | NDPC registration / DPO | Privacy Schedule 2 asks the question; no answer is recorded | Privacy §24, Schedule 2 | P1 |
| G-10 | Cookie notice | No notice or preference tool exists; acceptable only while no non-essential tracking ships | Privacy §11 | P2 |
| G-11 | Payment channels | Terms Schedule 3 requires a list of approved company payment accounts | Terms §12.4 | P2 |
| G-12 | Entity naming | Footer previously read "Advers Inc."; now resolved automatically from the company profile | Site-wide | P3 |
| G-13 | Refund defaults | No default cancellation ladder when an Order is silent | Terms §13.1 | P2 |
| G-14 | Influencer disclosure | ARCON disclosure requirements are not addressed for creator content | `/portal/influencers` | P2 |
| G-15 | Consumer redress | FCCPA routes and the ARCON complaint path are not signposted | Terms §19, §25 | P3 |

---

## 4. Detailed notes

### G-01 — Booster engagement terms (P1)

The app treats Boosters as an earning workforce: applications, deliverables, ratings,
disputes, withdrawal requests and team structures all exist. The Terms treat Media Partners
as independent businesses (Terms §11.4) but never define a Booster, a commission, a
deliverable standard or a payout hold.

Counsel should decide whether to add a **Booster Terms schedule** or a separate linked
document. At minimum it must cover:

- status as an independent contractor, not an employee or agent;
- how commission and fees are set, when they vest, and what evidence is required;
- the review window, rejection, rework and dispute route;
- grounds for withholding a payout (fraud, duplicate proof, suspected manipulation);
- tax responsibility and any statutory reporting obligation on Advers;
- account suspension and termination, including removal from the marketplace.

### G-02 — Wallet and escrow terms (P1)

Terms §12 covers invoices and settlement but not the product's wallet. The app funds
campaigns from a wallet, holds the balance against milestone delivery and releases payouts.
Counsel should address:

- whether the wallet balance is client money, a prepayment or a credit;
- deposit confirmation rules (Terms §12.3 already says a transfer screenshot is not proof);
- withdrawal timing, minimums, fees and failed-transfer handling;
- chargebacks, reversals and negative balances;
- dormancy, account closure and unclaimed balances;
- how escrow interacts with the cancellation ladder in Terms §13.

Related: Privacy §4.5 should explicitly name wallet balances, deposit references, payout
account details and reconciliation records.

### G-03 — Subscription billing (P1)

Recurring billing needs its own clause set, separate from one-off Orders:

- billing cycle, auto-renewal and the renewal reminder;
- price-change notice period;
- cancellation method and the point at which cancellation takes effect;
- failed payment, retry and suspension sequence;
- what happens to an active campaign funded by a lapsed subscription.

Nigerian consumer protection expects recurring charges to be disclosed clearly and
cancellation to be no harder than sign-up. The current documents are silent, and Terms
§13.1 defaults to a case-by-case assessment.

### G-04 — KYC and payout data (P1)

Verification uploads and payout destinations are collected today, but Privacy §4.1–4.10
only reach them through generic phrases ("documents submitted for verification",
"verification records"). Sensitive financial identifiers deserve explicit treatment:

- what is collected (government ID, selfie/liveness, BVN or bank verification, tax ID,
  payout account name and number);
- why (identity verification, fraud prevention, payout execution, statutory obligations);
- lawful basis and whether consent is the right basis for mandatory verification;
- who receives it (payment provider, verification vendor, bank);
- retention: keep only as long as the statutory and dispute window requires;
- access controls and prohibition on storing documents in uncontrolled spreadsheets
  (Privacy §17.3 already states the principle — name KYC explicitly).

### G-05 — Proof-of-work evidence (P1)

Booster deliverables and media assets can include photographs and video of public places,
and potentially of identifiable people. Privacy §13.2 briefly mentions delivery evidence
but does not address:

- capture guidance for Boosters (avoid identifiable bystanders where practicable);
- whether geolocation metadata is retained and for how long;
- reuse of evidence for marketing or case studies (Terms §15.4 requires permission —
  confirm it extends to Booster-submitted photos);
- takedown handling if a member of the public appears in published proof.

### G-06 — Data Processing Agreement (P1)

Terms §17.2 and Privacy §14 both require a DPA where Advers processes on documented client
instructions, and Privacy §14.2 lists its required contents. No DPA exists.

Deliverable: a standard DPA template offered to business clients, covering subject matter,
duration, data types, sub-processors, security, breach assistance, rights assistance,
deletion/return and transfer safeguards. It should be appendable to the Terms without a
bespoke negotiation for every client.

### G-07 — Retention schedule (P1)

Privacy §16 is explicit that the table describes *criteria*, not periods, and that Advers
"must set and document actual periods". Counsel or the policy owner should sign off a
schedule with fixed periods per record class, including:

| Record class | Suggested driver |
| --- | --- |
| Account and profile | Life of account + dispute window |
| Orders, invoices, payment records | Tax and company-records statute |
| Campaign assets and proof | Campaign term + evidence window |
| Security and access logs | Security monitoring need |
| KYC documents | Statutory verification and dispute window |
| Complaints, fraud, legal files | Resolution + limitation period |
| Marketing suppression list | Until opt-out is no longer needed |

The schedule should state the limitation period assumption used.

### G-08 — Rights and breach operations (P1)

The Privacy Policy commits to a response "within the time required by applicable law" and
to 72-hour breach notification. Neither has an owner, a template or a tracker. Recommend:

- a rights-request intake that records date received, identity verification, decision and
  response date;
- a privacy mailbox with an escalation path, not a shared inbox;
- a breach runbook with severity criteria, the 72-hour clock start point, the NDPC
  notification template and the customer communication template;
- a breach register (Privacy §18.4 requires records).

### G-09 — NDPC registration and DPO (P1)

Privacy Schedule 2 correctly warns against assuming a policy satisfies registration or
audit duties. Two determinations must be recorded before launch:

1. whether Advers meets the current NDPC criteria for a controller or processor of **major
   importance** (turnover and data-subject thresholds), and therefore must register;
2. whether a **Data Protection Officer** must be designated. If one is appointed, the name
   and contact must replace the placeholder.

### G-10 — Cookie notice (P2)

Today the site sets only the session cookie and a theme preference — both strictly
necessary — so the conditional wording in Privacy §11 is accurate. The moment analytics,
retargeting or a chat widget is added, a consent banner and a cookie table become mandatory.
Recommend shipping the notice ahead of any such integration rather than after.

### G-11 — Approved payment channels (P2)

Terms §12.4 warns clients not to pay into a personal account, but the document provides no
list of approved accounts. Schedule 3 asks for one. Publish a short "how to pay Advers"
page or appendix listing official account names and numbers, and require any change to be
announced through a signed notice.

### G-12 — Entity naming (P3)

The footer previously said "© 2026 Advers Inc.", which conflicts with a Nigerian
CAC-registered entity. It now renders the legal name from the company profile and falls back
to "Advers" while that value is unset. Confirm the trading name is used consistently in
invoices, emails and the platform.

### G-13 — Refund defaults (P2)

Terms §13.1 refers to the Order first and falls back to a case-by-case assessment. Consider
publishing a default ladder (for example: full refund before production, partial after
creative approval, none after media booking) so clients can predict outcomes and support
staff apply a consistent rule.

### G-14 — Influencer disclosure (P2)

Influencer and creator campaigns are live. ARCON and FCCPA expectations around
advertisement disclosure (`#ad`, "paid partnership") and prohibited claims should be stated
in both the Terms and the creator-facing flow.

### G-15 — Consumer redress (P3)

Terms §19 and §25 preserve consumer rights but do not signpost the FCCPA or ARCON complaint
routes. A short "how to complain" section with the regulator links would strengthen the
document and reduce escalations.

---

## 5. Implementation status in this repository

| Item | Where | Status |
| --- | --- | --- |
| Typed legal content generated from both `.docx` files | `src/content/legal/terms.ts`, `privacy.ts` | Done — wording verified word-for-word against source |
| Central placeholder profile | `src/content/legal/company.ts` | Done — 26 unique tokens mapped to 17 fields |
| Public legal pages | `/legal`, `/legal/terms`, `/legal/privacy` | Done — static, printable, table of contents |
| Internal-only schedules excluded from publication | `audience: "internal"` | Done — Privacy Schedule 2, Terms Schedule 3 |
| Draft banner while placeholders remain | `DraftNotice` | Done — disappears automatically when complete |
| Pre-publication guard | `npm run legal:check` (add `-- --strict` in CI) | Done — currently reports 26 outstanding |
| Versioned acceptance + audit trail | `LegalAcceptance`, `User.privacyVersion` | Done — migration applied |
| Re-acceptance gate | `/legal/accept`, portal/booster/admin layouts | Done |
| Links from signup, invite, footer, portal, booster | UI | Done |

**Not done, deliberately:** the six gaps above are wording and process decisions for
counsel, not engineering tasks. No clause has been invented to paper over them.

---

## 6. Recommended document set at launch

1. Terms of Service (this document, gaps closed).
2. Privacy Policy (this document, gaps closed).
3. Data Processing Agreement (template, G-06).
4. Booster Terms or a Booster schedule (G-01).
5. Cookie Notice (before any non-essential tracking, G-10).
6. Sub-processor and international transfer list (Privacy §15.4).
7. Internal retention schedule (G-07).
8. Internal breach and rights-request runbooks (G-08).
9. "How to pay Advers" appendix (G-11).

---

## 7. Decisions requested from management

1. Confirm the CAC-registered legal name, legal form, RC number and registered address.
2. Confirm the six monitored mailboxes and the official phone number.
3. Decide whether a Data Protection Officer is appointed, and who owns privacy operationally.
4. Approve or reject a Booster Terms schedule as a separate document.
5. Confirm whether wallet balances are client money, prepayment or credit (G-02).
6. Confirm subscription auto-renewal and the cancellation method (G-03).
7. Commission Nigerian counsel review of the final text before the 28 December 2026
   effective date.

---

*Prepared from a line-by-line comparison of the two `.docx` documents against the current
codebase. Section references use the numbering in the source documents.*
