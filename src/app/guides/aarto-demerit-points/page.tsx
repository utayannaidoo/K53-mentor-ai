import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/landing/legal-page";

export const metadata: Metadata = {
  title: "AARTO demerit points: rollout status and what learners should know",
  description:
    "Where the AARTO rollout stands, why demerit points aren't being recorded yet, how the points system is designed to work (thresholds, suspension, cancellation), and what it will mean for learner drivers.",
};

export default function GuidePage() {
  return (
    <LegalPage
      articleSlug="aarto-demerit-points"
      quiz={{ categories: ["rules"] }}
      title="AARTO demerit points, explained"
      intro="AARTO's demerit points are not being recorded yet. Here is where the rollout stands as of 29 November 2026, how the points system is designed to work, and what it will mean for you once you're on the road."
      faq={[
        {
          question: "Are AARTO demerit points in force?",
          answer:
            "Not yet. As of 29 November 2026, the Department of Transport's most recent update places the demerit system in phase four, after national implementation in 2027, and gives no start date. A commencement announced for 1 August 2025 was withdrawn on 28 November 2025.",
        },
        {
          question: "How many demerit points before your licence is suspended?",
          answer:
            "The system is designed around a threshold of 15 points for a driving licence, and explainers of the system give 6 for a learner's licence. Each point over the threshold means three months' suspension. The thresholds are set in the AARTO regulations and could change before points start being recorded.",
        },
        {
          question: "Does paying an AARTO fine stop the demerit points?",
          answer:
            "No. Under the system's design, points are recorded when you pay the fine, when you apply to pay it in instalments, when an enforcement order is issued, or when you are convicted. Paying is one of the ways points are added, not a way to avoid them.",
        },
      ]}
    >
      <section>
        <h2>What AARTO is</h2>
        <p>
          AARTO, the <strong>Administrative Adjudication of Road Traffic Offences</strong> Act, is
          the law that moves traffic infringements into an administrative process, with a fine
          and an infringement notice, and adds a demerit-point scheme on top. It has been on the
          statute book for years, but its national rollout has been announced, changed and
          withdrawn more than once. That history is why this guide gives a dated status rather
          than a start date.
        </p>
      </section>
      <section>
        <h2>Where the rollout stands</h2>
        <p>As of 29 November 2026, according to the government's own published sources:</p>
        <ul>
          <li>
            A commencement announced for <strong>1 August 2025</strong> was{" "}
            <strong>withdrawn on 28 November 2025</strong>.
          </li>
          <li>
            <strong>Phase two</strong> launched on <strong>1 July 2026</strong> and operates in{" "}
            <strong>62 municipalities</strong>.
          </li>
          <li>
            <strong>Phase three</strong>, national implementation in the remaining{" "}
            <strong>151 municipalities</strong>, is planned for <strong>2027</strong>.
          </li>
          <li>
            <strong>Phase four</strong>, the demerit system, follows phase three. No date has been
            given.
          </li>
          <li>
            The <strong>AARTO Amendment Act of 2019</strong>, which brings in parts of the scheme
            such as a driver rehabilitation programme, is still listed as "to be proclaimed".
          </li>
        </ul>
        <p>
          Check the{" "}
          <a href="https://www.gov.za/documents/administrative-adjudication-road-traffic-offences-act">
            official AARTO Act status
          </a>{" "}
          and the Department of Transport's{" "}
          <a href="https://www.gov.za/news/speeches/minister-barbara-creecy-road-safety-practitioners-colloquium-02-sep-2026">
            latest published rollout update
          </a>{" "}
          before relying on any start date, including one in an older news report or on a site
          that still says points launched in 2025.
        </p>
      </section>
      <section>
        <h2>How the points system is designed to work</h2>
        <p>
          When phase four starts, every infringement in the AARTO schedule, which lists more than
          2&nbsp;600 of them, carries a fine and a number of demerit points scaled to how
          serious it is. The design, as published explainers describe it:
        </p>
        <ul>
          <li>
            <strong>When points are added.</strong> When you pay the fine, apply to pay it in
            instalments, have an enforcement order issued against you, or are convicted. Paying
            doesn't make the points go away; it is one of the ways they're recorded.
          </li>
          <li>
            <strong>The threshold.</strong> 15 points for a driving licence. Explainers give a
            lower threshold of 6 for a learner's licence.
          </li>
          <li>
            <strong>Going over.</strong> Each point over the threshold means{" "}
            <strong>three months' suspension</strong>.
          </li>
          <li>
            <strong>Points fading.</strong> Explainers describe one point coming off for every
            three months without a new one.
          </li>
          <li>
            <strong>Repeat suspensions.</strong> A licence can be suspended twice. Go over the
            threshold a third time and it is <strong>cancelled</strong>, and you start again with
            a learner's licence once the ban ends.
          </li>
          <li>
            <strong>Driving while suspended</strong> is a criminal offence.
          </li>
        </ul>
        <p>
          A worked example: a licensed driver with a threshold of 15 who reaches{" "}
          <strong>17 points</strong> is 2 over, so the licence is suspended for{" "}
          <strong>six months</strong>.
        </p>
        <p>
          We don't list point values for individual offences on this page. The tables in
          circulation disagree with each other, and some predate the current schedule, so a
          number we printed today could be wrong when points actually start.
        </p>
      </section>
      <section>
        <h2>Why learners should pay attention</h2>
        <p>
          If the lower learner threshold goes ahead, a learner has far less room than a licensed
          driver: 6 points against 15. A few serious infringements while you're practising
          could suspend the learner's licence you studied for. The habits that keep a learner well clear of that are the ones the K53
          test already examines: stopping fully at stop signs, keeping to the limit, and not
          skipping red robots.
        </p>
        <p>
          Phase two also matters now. In the 62 municipalities where AARTO already operates,
          infringements are handled through its administrative process, and paying early earns a
          discount on the fine. That part is live today, even though no points are being
          recorded yet.
        </p>
      </section>
      <section>
        <h2>Is this on the learner's test?</h2>
        <p>
          No. Regulation 104 says the learner's test covers the rules of the road, road traffic
          signs and vehicle controls, and AARTO's administration isn't among them. Treat it as
          context for when you're licensed, not exam-cramming material.
        </p>
      </section>
      <section>
        <h2>What to study now</h2>
        <p>
          Focus on the K53 syllabus: right-of-way order, stopping rules, speed limits and road
          signs. Those rules help you pass and are the same rules AARTO will enforce, whatever
          happens to the rollout schedule. Start with{" "}
          <Link href="/guides/k53-rules-of-the-road">the rules of the road and the numbers to know</Link>
          , then <Link href="/free-quiz">try the free K53 practice test</Link> to see which section
          needs work.
        </p>
      </section>
      <section>
        <h2>How we keep this page current</h2>
        <p>
          AARTO dates have moved before and will probably move again, so we re-check the
          government's Act status page and the Department of Transport's announcements before
          changing anything here. The date at the top of this page is the last time we did. If
          you see an official notice that changes the picture, email us and we'll update it.
        </p>
      </section>
    </LegalPage>
  );
}
