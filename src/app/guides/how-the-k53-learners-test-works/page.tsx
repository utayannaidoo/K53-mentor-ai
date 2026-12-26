import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/landing/legal-page";

export const metadata: Metadata = {
  title: "How the K53 learner's licence test works (South Africa)",
  description:
    "The SA learner's licence from start to finish: which code to apply for and from what age, the documents and form LL1, booking at the DLTC, the eye test, test day, what to do if you fail, and the rules once you pass.",
};

export default function GuidePage() {
  return (
    <LegalPage
      articleSlug="how-the-k53-learners-test-works"
      quiz={{}}
      title="How the K53 learner's licence test works"
      intro="If you've never sat the learner's test, here is the whole process, from choosing the right code to driving away with a learner's licence, taken from the regulations and the government's own service pages rather than from folklore."
      faq={[
        {
          question: "How old do you have to be to get a learner's licence in South Africa?",
          answer:
            "It depends on the code. You can get a Code 1 learner's licence for a motorcycle up to 125 cm³ from 16, and for a bigger motorcycle from 18. Code 2, for cars and other light vehicles, is from 17. Code 3, for heavy vehicles, is from 18. The age that counts is your age on the date of the test.",
        },
        {
          question: "How long is a learner's licence valid?",
          answer:
            "24 months, and the government's service page says it cannot be extended. You need to pass your driving test inside that window, or apply for a new learner's licence and write the test again.",
        },
        {
          question: "Can I book my learner's test online?",
          answer:
            "In Gauteng, yes: the government's service page says Gauteng residents should apply online on the NaTIS portal at online.natis.gov.za. Elsewhere you book at your nearest driving licence testing centre.",
        },
        {
          question: "Do I need proof of address for the learner's licence?",
          answer:
            "The government's service page asks for proof of residential address, such as a utility bill. If the bill isn't in your name, bring an affidavit from the account holder with the bill attached. If you live in an informal settlement, a letter from your ward councillor with an official date stamp is accepted.",
        },
        {
          question: "What happens if you fail the learner's licence test?",
          answer:
            "You rebook at a testing centre, pay the retest fee it sets and write again. Neither the regulations nor the government's service page sets a waiting period, so the next open date decides how soon that is.",
        },
      ]}
    >
      <section>
        <h2>The short version</h2>
        <ul>
          <li>Work out which learner's code you need, and check you're old enough.</li>
          <li>Gather your documents: ID, two photographs, proof of address and the fee.</li>
          <li>Book a test date at a driving licence testing centre (DLTC), or online in Gauteng.</li>
          <li>Pass the eye test, at the centre or with an optometrist beforehand.</li>
          <li>Write the test: 64 questions in three sections, each with its own pass mark.</li>
          <li>Pass, pay the issue fee and collect your learner's licence.</li>
          <li>Practise with a licensed supervisor, then book your driving test within 24 months.</li>
        </ul>
      </section>
      <section>
        <h2>Step 1: pick the right learner's code</h2>
        <p>
          There are three learner's licences, set out in <strong>regulation 99</strong> of the
          National Road Traffic Regulations:
        </p>
        <ul>
          <li>
            <strong>Code 1</strong>: motorcycles, motor tricycles and quadricycles. From{" "}
            <strong>16</strong> for a motorcycle up to 125&nbsp;cm³, and from{" "}
            <strong>18</strong> above that.
          </li>
          <li>
            <strong>Code 2</strong>: cars and other light vehicles up to 3&nbsp;500&nbsp;kg, which
            includes minibuses, buses and goods vehicles up to 3&nbsp;500&nbsp;kg GVM. This is the
            learner's for the licence everyone calls Code 8. From <strong>17</strong>.
          </li>
          <li>
            <strong>Code 3</strong>: any motor vehicle or combination other than a motorcycle,
            tricycle or quadricycle, so trucks and buses over 3&nbsp;500&nbsp;kg. From{" "}
            <strong>18</strong>.
          </li>
        </ul>
        <p>
          The ages are your age <em>on the date of the test</em>, not when you book. If you're
          not sure which code you need, our guide to{" "}
          <Link href="/guides/which-licence-code-8-10-14">Code 8, Code 10 and Code 14</Link>{" "}
          translates the old numbers into the codes on the forms.
        </p>
      </section>
      <section>
        <h2>Step 2: gather your documents</h2>
        <p>
          You apply at the testing centre on <strong>form LL1</strong>, the application for a
          learner's licence, which you fill in there. Bring:
        </p>
        <ul>
          <li>
            <strong>Your ID</strong>. The regulation asks for acceptable identification.
          </li>
          <li>
            <strong>Two identical photographs</strong>, 40&nbsp;mm × 30&nbsp;mm, recent, head and
            shoulders, without headgear unless you wear it for religious reasons. The government
            page asks for black-and-white photos and suggests confirming with the centre how many
            it wants before you have them taken.
          </li>
          <li>
            <strong>Proof of residential address</strong>, such as a utility bill. If it isn't in
            your name, bring the account holder's affidavit with the bill attached. In an
            informal settlement, a dated, stamped letter from your ward councillor.
          </li>
          <li>
            <strong>The booking fee</strong>. Each province sets its own fees, so there's no
            national price: ask your licensing office.
          </li>
          <li>
            <strong>A medical certificate (form MC)</strong>, but only if you're{" "}
            <strong>65 or older</strong>.
          </li>
        </ul>
      </section>
      <section>
        <h2>Step 3: book a test date</h2>
        <p>
          Outside Gauteng, you go to your nearest DLTC to book a date and confirm the booking. In
          Gauteng, the government's service page says to apply online on the{" "}
          <strong>NaTIS portal</strong> at online.natis.gov.za. Either way, keep the booking
          receipt: you need it on the day.
        </p>
        <p>
          The next open date isn't always soon, so book when you start studying rather than
          when you feel ready. A date in the diary is also the best motivation to study. If you
          then miss the date for reasons beyond your control, regulation 103 says you pay the fee
          again for a new date and explain why on <strong>form ATD</strong>.
        </p>
      </section>
      <section>
        <h2>Step 4: the eye test</h2>
        <p>
          Before you write, your eyesight is checked against <strong>regulation 102</strong>. The
          centre can screen you on a machine on the day, or you can have the test done by a
          qualified optometrist and hand in the form. For codes 1 and 2 you need{" "}
          <strong>6/12 in each eye</strong> (or 6/9 in the better eye if the other is weaker),
          with or without glasses. The heavy codes need <strong>6/9 in each eye</strong>. Glasses
          and contact lenses count. Our{" "}
          <Link href="/guides/learners-licence-eye-test">eye test guide</Link> explains the
          standard and what happens if you fall short.
        </p>
      </section>
      <section>
        <h2>Step 5: test day</h2>
        <p>
          Bring your ID and the booking receipt. An examiner for driving licences runs the test,
          which <strong>regulation 104</strong> says must show that you know and understand the
          rules of the road, the road traffic signs, and the controls of a vehicle of the class
          you applied for.
        </p>
        <p>
          The format in use is <strong>64 multiple-choice questions</strong> in{" "}
          <strong>60 minutes</strong>, in three sections:
        </p>
        <ul>
          <li>Vehicle controls: 8 questions, pass mark 6.</li>
          <li>Road signs, signals and markings: 28 questions, pass mark 23.</li>
          <li>Rules of the road: 28 questions, pass mark 22.</li>
        </ul>
        <p>
          You must pass every section on its own: a brilliant score on signs cannot rescue a weak
          score on rules. The regulation itself doesn't print these numbers; our{" "}
          <Link href="/guides/k53-pass-mark-and-test-format">pass mark guide</Link> explains why
          and works through how people fail with a high total.
        </p>
        <p>
          Depending on the centre, you write on paper (the <strong>form TLL</strong> theory test)
          or on an approved electronic test. An oral test is only allowed for an applicant who
          can't read or write, and only with permission from the provincial MEC.
        </p>
      </section>
      <section>
        <h2>Step 6: after you pass</h2>
        <p>
          Pay the issue fee and, according to the government's service page, you get your
          learner's licence <strong>the same day</strong>. It is valid for{" "}
          <strong>24 months</strong> and <strong>cannot be extended</strong>, so your driving test
          has to happen inside that window. While you hold it, regulation 99 sets the rules:
        </p>
        <ul>
          <li>
            You must drive under the direct supervision of someone who holds a full licence for
            that class of vehicle, seated next to you (or directly behind you where that isn't
            possible).
          </li>
          <li>
            That doesn't apply on a motorcycle, or in a vehicle with no passenger seat.
          </li>
          <li>A motorcycle learner may not carry a passenger.</li>
          <li>You may not carry anyone for payment, other than your supervisor.</li>
          <li>
            If the vehicle needs a professional driving permit, your supervisor needs one too.
          </li>
        </ul>
        <p>
          Nothing in the regulations keeps a supervised learner off particular roads, freeways
          included. Our guide to{" "}
          <Link href="/guides/learner-driver-freeway-rules">freeway rules for learners</Link>{" "}
          covers what changes there.
        </p>
      </section>
      <section id="if-you-dont-pass" className="scroll-mt-24">
        <h2>If you don't pass</h2>
        <p>
          Neither the regulations nor the government's service page sets a waiting period before
          you can write again. You rebook at a DLTC and pay the retest fee, which your centre
          sets, so the next open date usually decides how soon you're back. You also haven't used
          up any of the 24 months: a learner's licence is only issued once you pass.
        </p>
        <p>
          Before you rebook, ask the centre how you did in each section, and plan from that:
        </p>
        <ul>
          <li>
            <strong>Start with the section you failed.</strong> You need 6 of 8 on controls, 23 of
            28 on signs and 22 of 28 on rules, so an extra mark or two in the right section can
            be the whole difference.
          </li>
          <li>
            <strong>Keep the other two warm.</strong> You need all three pass marks on the day,
            and a section you stop practising slips.
          </li>
          <li>
            <strong>Prove it on a full paper first.</strong> Sit a{" "}
            <Link href="/guides/k53-pass-mark-and-test-format#mock-test">timed mock test</Link>{" "}
            and mark each section separately before you pay for another date.
          </li>
        </ul>
      </section>
      <section>
        <h2>How to prepare (the honest version)</h2>
        <p>
          Most people fail not because the material is hard but because they memorise a stack of
          old question papers instead of learning the system behind the answers. Signs follow
          patterns: the shape and colour tell you a sign's job before you read it. The rules are a
          small set of principles applied over and over. Practise with feedback, because knowing{" "}
          <em>why</em> an answer is right is what survives exam pressure.
        </p>
        <p>
          The ten-question <Link href="/free-quiz">free K53 practice test</Link> is a quick way
          to see which section needs the most work. After that, rehearse a full, timed paper: here
          is{" "}
          <Link href="/guides/k53-pass-mark-and-test-format#mock-test">
            how to sit a mock test that means something
          </Link>
          .
        </p>
      </section>
    </LegalPage>
  );
}
