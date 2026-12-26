import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/landing/legal-page";

export const metadata: Metadata = {
  title: "K53 pass mark & test format explained (per-section pass marks)",
  description:
    "The K53 learner's test is 64 questions in three sections, and you must pass each section separately. The pass marks, worked examples of how people fail with a high total, and how to sit a mock test that shows if you're ready.",
};

export default function GuidePage() {
  return (
    <LegalPage
      articleSlug="k53-pass-mark-and-test-format"
      quiz={{}}
      title="K53 pass marks & test format, explained"
      intro="The single most misunderstood thing about the learner's test: there is no single pass mark. You must reach the pass mark in each of the three sections, and a strong total can't rescue a weak one."
      faq={[
        {
          question: "What is the pass mark for the K53 learner's test?",
          answer:
            "There are three: 6 out of 8 for vehicle controls, 23 out of 28 for road signs, signals and markings, and 22 out of 28 for rules of the road. You must reach all three. Together they add up to 51 out of 64, about 80%, but 51 only passes if it is made up the right way.",
        },
        {
          question: "Can I pass the learner's test if I fail one section?",
          answer:
            "No. Each section is marked on its own. A candidate with 28 out of 28 on signs and 21 out of 28 on rules has 57 in total, well over 51, and still fails, because rules of the road needs 22.",
        },
        {
          question: "How long is the K53 learner's test?",
          answer:
            "The format in use is 64 questions in 60 minutes, which is a little under a minute a question. The regulation itself doesn't set the number of questions or the time, so confirm with your testing centre if a centre tells you otherwise.",
        },
        {
          question: "Is the learner's test written on paper or on a computer?",
          answer:
            "Either. Regulation 104 allows the paper Theory Test for Learner's Licence (form TLL) or an approved electronic test, so it depends on your testing centre. The subjects and pass requirements are the same.",
        },
      ]}
    >
      <section>
        <h2>The format at a glance</h2>
        <p>
          The learner's test is <strong>64 multiple-choice questions</strong> in{" "}
          <strong>60 minutes</strong>, split into three sections. Each section has its own pass
          mark:
        </p>
        <ul>
          <li>
            <strong>Vehicle controls</strong>: 8 questions, pass mark <strong>6</strong>. You can
            afford 2 wrong.
          </li>
          <li>
            <strong>Road signs, signals &amp; markings</strong>: 28 questions, pass mark{" "}
            <strong>23</strong>. You can afford 5 wrong.
          </li>
          <li>
            <strong>Rules of the road</strong>: 28 questions, pass mark <strong>22</strong>. You
            can afford 6 wrong.
          </li>
        </ul>
        <p>
          Add the pass marks together and you get <strong>51 out of 64</strong>, about 80%. That
          is the lowest total that can pass, but it isn't a pass mark in its own right. Fail any
          one section and you fail the test, whatever your total.
        </p>
      </section>
      <section>
        <h2>What the regulation actually says</h2>
        <p>
          The rules for the test are in <strong>regulation 104</strong> of the National Road
          Traffic Regulations. It says the examiner must be satisfied that you know and
          understand three things: <strong>the rules of the road</strong>,{" "}
          <strong>the road traffic signs</strong>, and{" "}
          <strong>the controls of a vehicle of the class you're applying for</strong>. Those are
          the three sections.
        </p>
        <p>
          That last phrase matters. The controls questions follow your learner's code, so a
          motorcycle applicant (Code 1) is asked about a motorcycle's controls and a heavy-vehicle
          applicant (Code 3) about a heavy vehicle's. The signs and rules are the same road for
          everyone. Our guide to{" "}
          <Link href="/guides/which-licence-code-8-10-14">which licence code you need</Link>{" "}
          explains the three learner's codes.
        </p>
        <p>
          What the regulation does <em>not</em> print is the numbers. You won't find 64
          questions, 60 minutes or the section pass marks in regulations 99 to 105, and the
          government's learner's licence page doesn't list them either. The figures on this page
          are the format testing centres use and the one every study guide, including ours,
          follows. If your centre ever tells you something different, the centre is right.
        </p>
        <p>
          The regulation also says how the test may be done: on paper, using the{" "}
          <strong>Theory Test for Learner's Licence (form TLL)</strong>, or on an approved{" "}
          <strong>electronic test</strong>. An oral test is allowed only for an applicant who
          can't read or write, and only with permission from the provincial MEC.
        </p>
      </section>
      <section>
        <h2>How the per-section rule plays out</h2>
        <p>
          Four candidates, four results. Each line shows controls, signs and rules, then the
          total:
        </p>
        <ul>
          <li>
            <strong>6 + 23 + 22 = 51: pass.</strong> The bare minimum in every section. Nothing to
            spare, but it passes.
          </li>
          <li>
            <strong>8 + 28 + 21 = 57: fail.</strong> Perfect on controls and signs, one short on
            rules. Six marks over 51 and still a fail.
          </li>
          <li>
            <strong>5 + 28 + 28 = 61: fail.</strong> Three wrong out of eight on controls sinks a
            paper with only three mistakes in total.
          </li>
          <li>
            <strong>7 + 24 + 23 = 54: pass.</strong> Never perfect anywhere, but over the line in
            every section.
          </li>
        </ul>
        <p>
          The lesson from the middle two is the one most people learn too late: your best
          section can't lend marks to your worst. The candidate who scored 61 knew more road law
          than the one who scored 54, and only the one with 54 drove home with a learner's
          licence.
        </p>
      </section>
      <section>
        <h2>Why people fail</h2>
        <p>
          <strong>Controls has the smallest margin.</strong> With 8 questions and a pass mark of 6,
          three slips end the test. Those slips usually come from questions that sound like
          common sense, such as which pedal to press first or what a gauge warns you about, so
          people skip practising them. Our{" "}
          <Link href="/guides/k53-vehicle-controls">vehicle controls guide</Link> covers what the
          section asks.
        </p>
        <p>
          <strong>Rules of the road catches the most people.</strong> Most learners practise signs
          the hardest because signs are visual and feel like the real test. Rules is where the
          numbers live: speed limits, following distances, how far from an intersection you may
          park or stop, and who goes first at a four-way stop. Memorising old papers doesn't teach
          those, because a reworded question about the same rule looks new. Start with{" "}
          <Link href="/guides/k53-rules-of-the-road">the numbers to know</Link> and{" "}
          <Link href="/guides/four-way-stop-right-of-way">right of way</Link>.
        </p>
        <p>
          <strong>Signs punish guessing by name.</strong> Five wrong out of 28 sounds generous, but
          many signs look alike until you know what the shape and colour mean. A red ring forbids,
          a red triangle warns, and a blue disc commands. Once that system clicks, an unfamiliar
          sign stops being a guess. See{" "}
          <Link href="/guides/k53-road-signs-explained">road signs explained</Link> and{" "}
          <Link href="/guides/k53-road-markings">road markings</Link>.
        </p>
      </section>
      <section>
        <h2>Pacing: about 56 seconds a question</h2>
        <p>
          Sixty minutes for 64 questions is a little under a minute each. That is enough time if
          you know the material and not enough to reason a rule out from scratch on every
          question. Sign questions are usually the quickest, because you either recognise the
          sign or you don't. Rules questions take longer, because you have to recall a number and
          then check it against the situation described.
        </p>
        <p>
          Your score in each section is the number of questions you got right, so an unanswered
          question earns nothing. If a question stalls you, pick the best answer you have and
          keep moving. Running out of time with questions unanswered is the one mistake that
          costs marks you might otherwise have earned.
        </p>
      </section>
      <section>
        <h2>A practice plan built around the pass marks</h2>
        <p>
          Track your accuracy per section, not overall. A practice score of 85% overall can hide
          a rules score of 75%, which is 21 out of 28, a fail. If you're at 90% on signs and 70% on
          rules, more sign practice is wasted effort; your next hour belongs to your weakest
          section.
        </p>
        <p>
          Aim for a buffer, not the line. Test-day nerves cost most people a question or two, so
          practise until you're comfortably over the pass mark in every section, not just touching
          it. The ten-question <Link href="/free-quiz">free K53 practice test</Link> is a quick
          first look at which section would let you down.
        </p>
        <p>
          K53 Mentor's study plan works the same way: it looks at your per-section accuracy and
          puts your weakest section in front of you first, and its mock exams apply the real
          section pass marks, so a practice paper fails you for exactly the reasons the real one
          would.
        </p>
      </section>
      <section id="mock-test" className="scroll-mt-24">
        <h2>How to sit a mock test that means something</h2>
        <p>
          Answering ten questions over coffee shows whether you recognise the material. It
          doesn't show whether you can do it 64 times in a row on a clock. A mock only tells you
          that if you sit it the way you'll sit the real paper:
        </p>
        <ul>
          <li>
            <strong>One sitting, 64 questions, 60 minutes.</strong> No pausing, and nothing looked
            up until the end.
          </li>
          <li>
            <strong>Mark each section against its own pass mark.</strong> Write down three scores,
            not one: controls out of 8, signs out of 28, rules out of 28. If any one is under, the
            mock is a fail.
          </li>
          <li>
            <strong>Sort your mistakes into two piles.</strong> Things you didn't know need study.
            Things you knew but misread, often because <em>must</em>, <em>may</em> or{" "}
            <em>must not</em> slipped past you, need slower reading.
          </li>
          <li>
            <strong>Repair before you repeat.</strong> Spend the next few days on your weakest
            section, then sit another paper. A second mock the same evening mostly measures how
            tired you are.
          </li>
        </ul>
        <p>
          Between papers, compare your weakest section rather than your total. You're ready when
          every section clears its pass mark with room to spare on more than one paper in a row,
          not when one mock happens to go well.
        </p>
      </section>
      <section>
        <h2>Test-day scoring notes</h2>
        <ul>
          <li>Every question has exactly one correct option.</li>
          <li>Never leave a question blank: a blank earns nothing in any section.</li>
          <li>
            Centres run the test on paper (form TLL) or on an approved electronic test. The
            subjects and pass requirements are the same either way.
          </li>
          <li>
            If you pass and pay the issue fee, the government's service page says the learner's
            licence is issued the same day. If you don't pass, see{" "}
            <Link href="/guides/how-the-k53-learners-test-works#if-you-dont-pass">
              what to do after a fail
            </Link>
            .
          </li>
        </ul>
      </section>
    </LegalPage>
  );
}
