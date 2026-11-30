# Fact base — Learner's licence conditions and the eye test

Verified 18 November 2026 for the guides `learners-licence-eye-test` and
`learner-driver-freeway-rules`. Sources in the ranking this folder uses: the Act and its
regulations first, then government service pages, then the Motus manual and research.

- **[REG 99]** National Road Traffic Regulations, reg 99 (categories of learner's licence),
  <https://source.acts.co.za/national-road-traffic-act-1996/r225_99__categories_of_learner.php>
- **[REG 102]** reg 102 (eyesight standard), as reproduced by the Optometric Association of
  South Africa, <http://oasa.org.za/Regulation102.php>. The full table is also in
  `motus-manual-11ed.md` §6.
- **[GOV-LL]** gov.za, *Apply for a learner's licence*,
  <https://www.gov.za/services/driving-licence/apply-learners-licence>
- **[GOV-RN]** gov.za, *Renew driving licence*,
  <https://www.gov.za/services/driving-licence/renew-driving-licence>
- **[KZN-RN]** KwaZulu-Natal Department of Transport, licence renewal,
  <http://www.kzntransport.gov.za/licencing/licences/licence_renewal.htm>
- **[TAMENTI]** Tamenti et al., "Stakeholder perspectives on vision screening for drivers in
  Gauteng", *Health SA Gesondheid* (2025), <https://pmc.ncbi.nlm.nih.gov/articles/PMC11886461/>.
  Interviews with 15 managers and 15 examiners at 15 Gauteng DLTCs, August–October 2021.
- **[MOTUS]** *Official Motus Learner's and Driver's Manual*, 11th ed. (see `motus-manual-11ed.md`).

## Applying for and sitting the learner's test

Added 29 November 2026 for the guides `how-the-k53-learners-test-works`,
`k53-pass-mark-and-test-format` and `which-licence-code-8-10-14`. Sources read that day:

- **[REG 103]** reg 103, manner of application for a learner's licence,
  <https://source.acts.co.za/national-road-traffic-act-1996/r225_103__manner_of_applicatio.php>
- **[REG 104]** reg 104, manner and contents of the learner's test,
  <https://source.acts.co.za/national-road-traffic-act-1996/r225_104__manner_and_contents_.php>
  (104(3) as substituted by R.589 of 2009)
- **[REG 105]** reg 105, issue of a learner's licence,
  <https://source.acts.co.za/national-road-traffic-act-1996/r225_105__issue_of_learners_li.php>
- **[GOV-DL]** gov.za, *Apply for a driving licence*,
  <https://www.gov.za/services/driving-licence/apply-driving-licence>
- **[NATIS]** the RTMC online booking portal, <https://online.natis.gov.za/>, named on [GOV-LL].

What the regulation says:
- The examiner must be satisfied the applicant knows and understands **the rules of the road**,
  **the road traffic signs**, and **the controls of a motor vehicle of the class applied for**
  [REG 104(2)(a)]. So the controls questions differ by learner's code.
- The test is done on the paper **"Theory Test for Learner's Licence" (form TLL)** or an approved
  **Learner's Licence Electronic Test** [REG 104(3)].
- An **oral** test is allowed only for an applicant who is **illiterate**, and only with the
  **MEC's permission** [REG 104(4)].
- **Not in the regulation**: the number of questions, the time allowed and the pass marks.
  Regs 99–105 and gov.za are silent on them. The format below is the one in use and the one the
  app's mock exam mirrors (`EXAM_FORMAT` in `src/lib/constants.ts`); its sources are third-party
  ([k53-test.co.za](https://www.k53-test.co.za/writing-the-learners-licence-test),
  [nasi-ispani.co.za](https://www.nasi-ispani.co.za/the-k53-learners-test-basics-to-help-you-pass/),
  roadmap §sources). Guides must say the regulation doesn't print these numbers.
  - **64 questions, 60 minutes**: vehicle controls 8 (pass 6), road signs, signals and markings
    28 (pass 23), rules of the road 28 (pass 22). Failing any one section fails the test.
  - Derived: the three pass marks add to **51 of 64** (about 80%); 60 minutes over 64 questions
    is about **56 seconds a question**.
- Application at a **driving licence testing centre** on **form LL1** [REG 103(1)], with:
  **two identical photographs**, 40 mm × 30 mm, recent, head and shoulders, no headgear unless
  worn for religion [REG 103(1)(a)]; acceptable **identification** [(b)]; a **form MC** medical
  certificate only if aged **65 or older** [(c)]; and the **fee set by the province's MEC**
  [(d)]. gov.za asks for **black-and-white** photos and says to confirm the count with the
  centre [GOV-LL].
- gov.za also asks for **proof of residential address** such as a utility bill; if it isn't in
  your name, the account holder's **affidavit** with the bill attached; informal-settlement
  residents bring a **ward councillor's letter with an official date stamp** [GOV-LL]. The
  regulation doesn't list proof of address.
- **Booking**: at the nearest DLTC; gov.za says **Gauteng** residents should book **online** at
  online.natis.gov.za [GOV-LL; NATIS]. On test day bring the **booking receipt** and your ID
  [GOV-LL]. No fee amount is published nationally: "contact your local licensing office".
- If you miss the test date for reasons beyond your control, you pay the fee again for a new
  date, and must explain why on **form ATD** [REG 103(2)].
- **Issue**: gov.za says the licence is issued **the same day** if you pass and pay the issue fee
  [GOV-LL]; the regulation allows up to **2 working days**, on **form LL2** [REG 105(1)].
- Nothing in regs 99–105 or on gov.za sets a waiting period before rewriting after a fail.
- **Ages** [GOV-LL]: learner's Code 1 from **16** for a motorcycle up to **125 cm³**, **18** above
  that; Code 2 from **17**; Code 3 from **18**. Driving licence [GOV-DL]: A1 **17**; A, B, EB, C1,
  EC1 and EC **18**; C isn't listed (the Act's floor is 18, `heavy-licensing.md`).
- **Learner's codes** [REG 99(1)]: Code 1 motorcycle, tricycle or quadricycle; Code 2 vehicles
  up to 3 500 kg tare, and buses, minibuses and goods vehicles up to 3 500 kg GVM, combinations
  whose drawing vehicle is up to 3 500 kg, and tractors; Code 3 any motor vehicle or combination
  other than a motorcycle, tricycle or quadricycle.

## Learner's licence conditions

- A learner's licence holder must drive under the **direct personal supervision** of a person
  **seated next to them**, or immediately behind them where that isn't possible, who holds a
  licence — other than a learner's or similar licence — for that class of vehicle [REG 99(2)].
- The supervision requirement does **not** apply to a vehicle with no passenger seating or to a
  **motorcycle** [REG 99(2)].
- A motorcycle learner's licence does not allow carrying **another person** on a public road
  [REG 99(2)].
- A learner's licence does not allow carrying **persons for reward**, other than the supervisor
  [REG 99(2)].
- Reg 99 sets **no restriction on which public roads** a learner may use — freeways included.
  The freeway regulation (reg 323, in `rules.md`) doesn't list learners either. Motus says
  outright that a learner may drive on a freeway when accompanied by a holder of a valid
  licence of the same category [MOTUS p.64].
- Valid for **24 months** and **cannot be extended** [GOV-LL].
- If the vehicle needs a professional driving permit, the supervisor must hold one too [GOV-LL].

## The eye test — when and who

- The eye test is part of the **learner's licence application**, done at the testing centre —
  or you may have it done by a **qualified optometrist** and submit the form at the centre
  [GOV-LL]. It is not one of the 64 test questions.
- It is repeated at every **driving licence card renewal**: "you will undergo eye testing and
  your fingerprints will be taken" — or an optometrist's report can be submitted instead
  [GOV-RN]. KZN recommends an optometrist's test **not older than 3 months**; that is a
  provincial recommendation, so confirm with the centre [KZN-RN].
- A driving licence card is valid for **five years** from its date of issue [KZN-RN].
- Screening at the DLTC is done on a machine (older centres used Snellen charts, then the
  Orthorator; current units are the Live Capture Unit and Live Enrolment Unit), which displays
  an **"illiterate E"** [TAMENTI]. Motus calls it the tumbling-E optotype: a capital E turned to
  face different ways, so the reader reports direction, not a letter [MOTUS p.96]. The app's own
  research for `src/lib/vision/acuity.ts` records that the DLTC tests **each eye on its own and
  both together**.
- Gauteng DLTC staff reported screening machines **offline**, sometimes for two to three days
  (network faults, fibre theft, power cuts) [TAMENTI]. Participant reports, not measured
  downtime — say "staff reported", never quote a rate.

## The standard (regulation 102)

| Codes | Acuity, with or without correction | Field of vision |
|---|---|---|
| A1, A, B, EB | **6/12 in each eye** — or, where one eye is under 6/12 or blind, **6/9 in the other** | 70° temporal in each eye; or, where one eye is under 70° or blind, 115° total horizontal |
| C1, C, EC1, EC | **6/9 in each eye** — no one-eye alternative | 70° temporal in each eye |

[REG 102; cross-checked against TAMENTI]

- Codes C1/C/EC1/EC are the heavy codes taught as Code 10 and Code 14
  (`which-licence-code-8-10-14` guide).
- **Worked examples** (derived directly from the table):
  - 6/12 left, 6/36 right → **fails** codes A1/A/B/EB. The right eye is under 6/12, so the left
    must reach 6/9, and 6/12 doesn't. This is the case the widely repeated "6/12 in one eye"
    wording gets wrong.
  - 6/6 left, 6/36 right → **passes** codes A1/A/B/EB: the left eye clears 6/9. Fails the heavy
    codes, which need 6/9 in each eye.
  - 6/12 in both eyes → passes codes A1/A/B/EB, fails the heavy codes.
- Snellen notation: on the Motus chart 6/6 is 0% acuity loss, 6/12 is 15%, 6/60 is 80% — the
  larger the second number, the weaker the eye [MOTUS p.96].
- "With or without refractive correction" — glasses or contact lenses count [REG 102].
- In South Africa the only vision-related licence restriction is for **spectacles or contact
  lenses** [TAMENTI].
- A person who fails the standard may, **at their own expense**, be tested by a **registered
  optometrist or ophthalmologist**; the centre must accept that result if it accurately states
  the Snellen acuity and the field in degrees. If the result is still below the standard, the
  centre may not issue a licence **for the code applied for** [REG 102].
- When a driver is found visually unfit, managers described the licence code being
  **downgraded** rather than the person being refused outright, where they consent [TAMENTI].
- The minimum vision requirements have **not been revised since 1998** [TAMENTI]. Reg 102
  replaced the earlier reg 241 [REG 102].
